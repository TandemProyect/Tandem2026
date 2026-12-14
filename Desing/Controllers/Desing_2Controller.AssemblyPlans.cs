using Desing.Helpers;
using Desing.Repositories.RepositoryDesing2;
using Newtonsoft.Json.Linq;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Web;
using System.Web.Mvc;

namespace Desing.Controllers
{
    /// <summary>
    /// US «Generar plano de montaje»: guardar el PDF general (hoja A0–A4) y el PDF de cada vista,
    /// listarlos (por diseño o por oferta), abrirlos y borrarlos. Tablas TSql_DesignAssemblyPlan(+View).
    /// </summary>
    public partial class Desing_2Controller
    {
        private const string AssemblyPlanFolder = "~/Files/AssemblyPlan/";
        private static readonly HashSet<string> AssemblyViewKinds =
            new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "face", "perspective", "capture", "capture-scaled", "detail", "legend" };

        private static bool LooksLikePdf(HttpPostedFileBase file)
        {
            if (file == null || file.ContentLength < 5) return false;
            var head = new byte[5];
            var pos = file.InputStream.Position;
            var read = file.InputStream.Read(head, 0, 5);
            file.InputStream.Position = pos;
            return read == 5 && head[0] == (byte)'%' && head[1] == (byte)'P' && head[2] == (byte)'D' && head[3] == (byte)'F';
        }

        private static string SafeFilePart(string value, string fallback)
        {
            var s = (value ?? "").Trim();
            foreach (var c in Path.GetInvalidFileNameChars()) s = s.Replace(c, '-');
            s = s.Replace(' ', '-');
            if (s.Length > 80) s = s.Substring(0, 80);
            return string.IsNullOrEmpty(s) ? fallback : s;
        }

        /// <summary>Guarda el PDF en ~/Files/AssemblyPlan/año/diseño/ con nombre único. Devuelve la ruta virtual.</summary>
        private string SaveAssemblyPdf(HttpPostedFileBase file, long designId)
        {
            var year = DateTime.Now.Year.ToString(CultureInfo.InvariantCulture);
            var folderRel = AssemblyPlanFolder + year + "/" + designId.ToString(CultureInfo.InvariantCulture) + "/";
            var folderPhysical = Server.MapPath(folderRel);
            Directory.CreateDirectory(folderPhysical);
            var leaf = Guid.NewGuid().ToString("N", CultureInfo.InvariantCulture) + ".pdf";
            file.SaveAs(Path.Combine(folderPhysical, leaf));
            return folderRel + leaf;
        }

        private bool TryAssemblyPhysicalPath(string virtualPath, out string physical)
        {
            physical = null;
            if (string.IsNullOrWhiteSpace(virtualPath) || !virtualPath.StartsWith(AssemblyPlanFolder, StringComparison.OrdinalIgnoreCase)) return false;
            var full = Path.GetFullPath(Server.MapPath(virtualPath));
            var root = Path.GetFullPath(Server.MapPath(AssemblyPlanFolder));
            if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !System.IO.File.Exists(full)) return false;
            physical = full;
            return true;
        }

        /// <summary>
        /// POST multipart: designId, name (nombre del .dwg) y archivo «dxf» (plano de montaje en líneas y textos, sin bloques,
        /// generado por desing2-assembly-dxf.js). Lo pasa a DWG con ODA y lo devuelve para descargar; no se guarda.
        /// </summary>
        [HttpPost]
        public ActionResult ExportAssemblyPlanDwg()
        {
            string workDir = null;
            try
            {
                long designId;
                if (!long.TryParse(Request.Form["designId"], NumberStyles.Integer, CultureInfo.InvariantCulture, out designId) || designId <= 0)
                {
                    return Json(new { ok = false, message = "Diseño no indicado." });
                }
                var file = Request.Files["dxf"];
                if (file == null || file.ContentLength < 20)
                {
                    return Json(new { ok = false, message = "Falta el dibujo del plano." });
                }
                var leaf = SafeFilePart(Path.GetFileNameWithoutExtension(Request.Form["name"] ?? ""), "Plano-montaje-" + designId.ToString(CultureInfo.InvariantCulture)) + ".dwg";
                workDir = Services.Desing2DwgConverter.CreateWorkDir();
                var dxfPath = Path.Combine(workDir, "plano.dxf");
                file.SaveAs(dxfPath);
                string dwgPath;
                string errorCode;
                string errorDetail;
                if (!Services.Desing2DwgConverter.TryConvertDxfToDwg(dxfPath, workDir, out dwgPath, out errorCode, out errorDetail))
                {
                    var message = errorCode == "oda_missing"
                        ? "No está instalado ODA File Converter en el servidor (" + Services.Desing2DwgConverter.OdaDownloadUrl + ")."
                        : errorCode == "convert_timeout"
                            ? "La conversión a DWG tardó demasiado (Desing2:OdaFileConverterTimeoutMs)."
                            : "No se pudo convertir el plano a DWG.";
                    return Json(new { ok = false, errorCode = errorCode, message = message, detail = errorDetail });
                }
                return File(System.IO.File.ReadAllBytes(dwgPath), "application/acad", leaf);
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message });
            }
            finally
            {
                try
                {
                    if (workDir != null && Directory.Exists(workDir)) Directory.Delete(workDir, true);
                }
                catch (Exception)
                {
                    // Carpeta temporal: si queda bloqueada, no impide la descarga.
                }
            }
        }

        /// <summary>
        /// POST multipart: designId, name, paper, scale, layoutJson, signature, views (JSON [{label, kind, sourceId, scale, style, file}]),
        /// archivo «plan» (PDF de la hoja) y un archivo por vista (el nombre del campo va en views[i].file).
        /// </summary>
        [HttpPost]
        public JsonResult SaveAssemblyPlan()
        {
            var saved = new List<string>();
            try
            {
                long designId;
                if (!long.TryParse(Request.Form["designId"], NumberStyles.Integer, CultureInfo.InvariantCulture, out designId) || designId <= 0)
                {
                    return Json(new { ok = false, message = "Diseño no indicado." });
                }
                if (new DesignWallRepository(db).FindActiveDesign(designId) == null)
                {
                    return Json(new { ok = false, message = "Diseño no encontrado." });
                }
                var paper = (Request.Form["paper"] ?? "").Trim().ToUpperInvariant();
                if (!new[] { "A0", "A1", "A2", "A3", "A4" }.Contains(paper))
                {
                    return Json(new { ok = false, message = "Formato no válido." });
                }
                var planFile = Request.Files["plan"];
                if (!LooksLikePdf(planFile))
                {
                    return Json(new { ok = false, message = "Falta el PDF del plano." });
                }

                var name = (Request.Form["name"] ?? "").Trim();
                if (string.IsNullOrEmpty(name)) name = "Plano de montaje " + DateTime.Now.ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);

                var views = new List<DesignAssemblyPlanViewInput>();
                var viewsRaw = Request.Form["views"];
                var viewArray = string.IsNullOrWhiteSpace(viewsRaw) ? new JArray() : JArray.Parse(viewsRaw);
                var planPath = SaveAssemblyPdf(planFile, designId);
                saved.Add(planPath);
                foreach (var token in viewArray.OfType<JObject>())
                {
                    var field = (string)token["file"];
                    var file = string.IsNullOrEmpty(field) ? null : Request.Files[field];
                    if (!LooksLikePdf(file)) continue;
                    var kind = (string)token["kind"] ?? "";
                    if (!AssemblyViewKinds.Contains(kind)) kind = "capture";
                    var label = ((string)token["label"] ?? "").Trim();
                    if (string.IsNullOrEmpty(label)) label = kind;
                    int scaleValue;
                    var scaleText = (string)token["scale"];
                    int? scale = int.TryParse(scaleText, NumberStyles.Integer, CultureInfo.InvariantCulture, out scaleValue) && scaleValue > 0 ? scaleValue : (int?)null;
                    var path = SaveAssemblyPdf(file, designId);
                    saved.Add(path);
                    views.Add(new DesignAssemblyPlanViewInput
                    {
                        Label = label,
                        Kind = kind,
                        SourceId = (string)token["sourceId"],
                        Scale = scale,
                        Style = (string)token["style"],
                        FileName = SafeFilePart(label, "vista") + (scale.HasValue ? "-1-" + scale.Value.ToString(CultureInfo.InvariantCulture) : "") + ".pdf",
                        Path = path,
                        Bytes = file.ContentLength
                    });
                }

                var userId = IntranetAuditHelper.ResolveCurrentUserId(User);
                long planId;
                using (var trans = db.Database.BeginTransaction())
                {
                    planId = new DesignAssemblyPlanRepository(db).Insert(
                        designId, name, paper, Request.Form["scale"],
                        SafeFilePart(name, "Plano-montaje") + "-" + paper + ".pdf",
                        planPath, planFile.ContentLength, Request.Form["layoutJson"], Request.Form["signature"], views, userId);
                    trans.Commit();
                }
                return Json(new { ok = true, id = planId, name = name, views = views.Count });
            }
            catch (Exception ex)
            {
                foreach (var p in saved)
                {
                    try
                    {
                        string physical;
                        if (TryAssemblyPhysicalPath(p, out physical)) System.IO.File.Delete(physical);
                    }
                    catch
                    {
                        // Archivo huérfano: no bloquea la respuesta.
                    }
                }
                return Json(new { ok = false, message = ex.Message });
            }
        }

        /// <summary>Planos guardados de un diseño (<paramref name="designId"/>) o de todos los diseños de una oferta.</summary>
        [HttpGet]
        public JsonResult ListAssemblyPlans(long? designId, long? offerId)
        {
            try
            {
                var rows = new DesignAssemblyPlanRepository(db).List(designId, offerId);
                var data = rows.Select(p => new
                {
                    id = p.IdObject,
                    designId = p.LinkDesign_V2,
                    design = p.DesignLabel,
                    name = p.TextLabel,
                    paper = p.TextPaper,
                    scale = p.TextScale,
                    bytes = p.NumberFileBytes,
                    signature = p.TextDesignSignature,
                    date = p.AddDateMade.ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture),
                    user = p.MadeByName,
                    url = Url.Action("AssemblyPlanFile", "Desing_2", new { id = p.IdObject }),
                    views = (p.Views ?? new List<DesignAssemblyPlanViewRow>()).Select(v => new
                    {
                        id = v.IdObject,
                        name = v.TextLabel,
                        kind = v.TextKind,
                        scale = v.NumberScale,
                        style = v.TextStyle,
                        bytes = v.NumberFileBytes,
                        url = Url.Action("AssemblyPlanFile", "Desing_2", new { id = v.IdObject, view = true })
                    })
                });
                return Json(new { ok = true, plans = data }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        /// <summary>Abre el PDF del plano o de una vista (en línea, en otra pestaña del navegador).</summary>
        [HttpGet]
        public ActionResult AssemblyPlanFile(long id, bool view = false)
        {
            var file = new DesignAssemblyPlanRepository(db).FindFile(id, view);
            string physical;
            if (file == null || new DesignWallRepository(db).FindActiveDesign(file.LinkDesign_V2) == null || !TryAssemblyPhysicalPath(file.TextPath, out physical))
            {
                return HttpNotFound();
            }
            Response.AppendHeader("Content-Disposition", "inline; filename=\"" + (file.TextFileName ?? "plano.pdf").Replace("\"", "") + "\"");
            return File(physical, "application/pdf");
        }

        /// <summary>Borrado lógico de un plano guardado y de sus vistas.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public JsonResult DeleteAssemblyPlan(long id)
        {
            try
            {
                var repository = new DesignAssemblyPlanRepository(db);
                var designId = repository.DesignOfPlan(id);
                if (!designId.HasValue || new DesignWallRepository(db).FindActiveDesign(designId.Value) == null)
                {
                    return Json(new { ok = false, message = "Plano no encontrado." });
                }
                repository.SoftDelete(id, IntranetAuditHelper.ResolveCurrentUserId(User));
                return Json(new { ok = true });
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message });
            }
        }
    }
}
