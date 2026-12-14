using Desing.Helpers;
using Desing.Repositories.RepositoryDesing2;
using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Web;
using System.Web.Mvc;

namespace Desing.Controllers
{
    /// <summary>
    /// US «Generar plano de montaje»: detalles (PDF) y leyendas (Word .docx) globales para la hoja de «Generar PDF».
    /// Tabla TSql_AssemblyAttachment; archivos en ~/Files/AssemblyAttachment/&lt;kind&gt;/.
    /// </summary>
    public partial class Desing_2Controller
    {
        private const string AssemblyAttachmentFolder = "~/Files/AssemblyAttachment/";

        /// <summary>PDF empieza por «%PDF»; .docx es un ZIP («PK»).</summary>
        private static bool AttachmentHeaderOk(HttpPostedFileBase file, string ext)
        {
            if (file == null || file.ContentLength < 4) return false;
            var head = new byte[4];
            var pos = file.InputStream.Position;
            var read = file.InputStream.Read(head, 0, 4);
            file.InputStream.Position = pos;
            if (read < 4) return false;
            if (ext == ".pdf") return head[0] == (byte)'%' && head[1] == (byte)'P' && head[2] == (byte)'D' && head[3] == (byte)'F';
            return head[0] == (byte)'P' && head[1] == (byte)'K';
        }

        private bool TryAttachmentPhysicalPath(string virtualPath, out string physical)
        {
            physical = null;
            if (string.IsNullOrWhiteSpace(virtualPath) || !virtualPath.StartsWith(AssemblyAttachmentFolder, StringComparison.OrdinalIgnoreCase)) return false;
            var full = Path.GetFullPath(Server.MapPath(virtualPath));
            var root = Path.GetFullPath(Server.MapPath(AssemblyAttachmentFolder));
            if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !System.IO.File.Exists(full)) return false;
            physical = full;
            return true;
        }

        private object AttachmentJson(AssemblyAttachmentRow a)
        {
            return new
            {
                id = a.IdObject,
                kind = a.TextKind,
                name = a.TextLabel,
                fileName = a.TextFileName,
                ext = a.TextExtension,
                bytes = a.NumberFileBytes,
                html = a.TextHtml == null ? null : StampHtml.SanitizeRich(a.TextHtml),
                url = a.TextHtml == null ? Url.Action("AssemblyAttachmentFile", "Desing_2", new { id = a.IdObject }) : null
            };
        }

        /// <summary>Sube un detalle (kind = detail, .pdf) o una leyenda (kind = legend, .docx).</summary>
        [HttpPost]
        public JsonResult UploadAssemblyAttachment(string kind, HttpPostedFileBase file)
        {
            try
            {
                kind = (kind ?? "").Trim().ToLowerInvariant();
                if (!AssemblyAttachmentRepository.Kinds.Contains(kind))
                {
                    return Json(new { ok = false, message = "Tipo no válido." });
                }
                if (file == null || file.ContentLength <= 0)
                {
                    return Json(new { ok = false, message = "No hay archivo." });
                }
                var ext = (Path.GetExtension(file.FileName) ?? "").ToLowerInvariant();
                var wanted = kind == "detail" ? ".pdf" : ".docx";
                if (ext != wanted || !AttachmentHeaderOk(file, ext))
                {
                    return Json(new { ok = false, message = kind == "detail" ? "El detalle debe ser un PDF." : "La leyenda debe ser un Word .docx." });
                }

                var folderRel = AssemblyAttachmentFolder + kind + "/";
                var folderPhysical = Server.MapPath(folderRel);
                Directory.CreateDirectory(folderPhysical);
                var leaf = Guid.NewGuid().ToString("N", CultureInfo.InvariantCulture) + ext;
                var physical = Path.Combine(folderPhysical, leaf);
                file.SaveAs(physical);

                var fileName = Path.GetFileName(file.FileName) ?? leaf;
                var label = Path.GetFileNameWithoutExtension(fileName);
                if (string.IsNullOrWhiteSpace(label)) label = kind;
                try
                {
                    var repository = new AssemblyAttachmentRepository(db);
                    var id = repository.Insert(kind, label, fileName, ext, folderRel + leaf, file.ContentLength, IntranetAuditHelper.ResolveCurrentUserId(User));
                    return Json(new { ok = true, item = AttachmentJson(repository.Find(id)) });
                }
                catch
                {
                    try { System.IO.File.Delete(physical); } catch { /* huérfano */ }
                    throw;
                }
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message });
            }
        }

        /// <summary>
        /// Leyenda escrita en la aplicación (pestaña «Leyendas»): crea (id vacío) o cambia una. El HTML del editor
        /// se limpia con StampHtml.SanitizeRich (negrita, cursiva, subrayado, alineación y justificado, listas, tamaño).
        /// </summary>
        [HttpPost]
        [ValidateInput(false)]
        public JsonResult SaveAssemblyLegendText(long? id, string name, string html)
        {
            try
            {
                var clean = StampHtml.SanitizeRich(html);
                if (string.IsNullOrWhiteSpace(System.Text.RegularExpressions.Regex.Replace(clean, "<[^>]+>|&nbsp;", "")))
                {
                    return Json(new { ok = false, message = "El texto está vacío." });
                }
                var label = string.IsNullOrWhiteSpace(name) ? "Leyenda" : name.Trim();
                var repository = new AssemblyAttachmentRepository(db);
                var user = IntranetAuditHelper.ResolveCurrentUserId(User);
                long rowId;
                if (id.HasValue && id.Value > 0)
                {
                    if (repository.UpdateText(id.Value, label, clean, user) == 0)
                    {
                        return Json(new { ok = false, message = "No encontrado." });
                    }
                    rowId = id.Value;
                }
                else
                {
                    rowId = repository.InsertText(label, clean, user);
                }
                return Json(new { ok = true, item = AttachmentJson(repository.Find(rowId)) });
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message });
            }
        }

        /// <summary>Detalles y leyendas activos (todos los diseños los ven).</summary>
        [HttpGet]
        public JsonResult ListAssemblyAttachments(string kind)
        {
            try
            {
                var k = string.IsNullOrWhiteSpace(kind) ? null : kind.Trim().ToLowerInvariant();
                var rows = new AssemblyAttachmentRepository(db).List(k);
                return Json(new { ok = true, items = rows.Select(AttachmentJson) }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        /// <summary>El archivo del detalle o la leyenda (el visor lo pinta en el navegador).</summary>
        [HttpGet]
        public ActionResult AssemblyAttachmentFile(long id)
        {
            var row = new AssemblyAttachmentRepository(db).Find(id);
            string physical;
            if (row == null || !TryAttachmentPhysicalPath(row.TextPath, out physical))
            {
                return HttpNotFound();
            }
            var mime = row.TextExtension == ".pdf"
                ? "application/pdf"
                : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            Response.AppendHeader("Content-Disposition", "inline; filename=\"" + (row.TextFileName ?? "archivo").Replace("\"", "") + "\"");
            return File(physical, mime);
        }

        /// <summary>Borrado lógico de un detalle o una leyenda.</summary>
        [HttpPost]
        public JsonResult DeleteAssemblyAttachment(long id)
        {
            try
            {
                var repository = new AssemblyAttachmentRepository(db);
                if (repository.Find(id) == null)
                {
                    return Json(new { ok = false, message = "No encontrado." });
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
