using Desing.Helpers;
using Desing.Repositories.RepositoryDesing2;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Web.Mvc;

namespace Desing.Controllers
{
    /// <summary>
    /// US «Generar plano de montaje»: sello (cajetín) de la hoja.
    /// Apartados 1–2: pie y logo propios de la empresa. Apartado 3: valores propios del sello por diseño
    /// (TSql_Design_V2.TextAssemblyStampJson), editables; la primera vez se rellenan con las ayudas (cliente, obra y
    /// nº de la oferta, sector, sistema) y se guardan, así no cambian si luego cambia el cliente. 4 fijo, 5 detalle.
    /// </summary>
    public partial class Desing_2Controller
    {
        /// <summary>Campos editables del sello y su largo máximo.</summary>
        private static readonly Dictionary<string, int> StampKeys = new Dictionary<string, int>
        {
            { "client", 250 }, { "jobside", 250 }, { "sector", 250 }, { "system", 250 },
            { "date", 30 }, { "offerNumber", 100 }, { "revision", 30 }
        };

        private string StampLogoUrl(string path)
        {
            if (string.IsNullOrWhiteSpace(path)) return "";
            var normalized = IntranetFileHelper.NormalizeUploadedWebPath(path);
            return IntranetFileHelper.ResolvePublicUrl(Url, normalized) ?? "";
        }

        private static string Clean(string value)
        {
            return string.IsNullOrWhiteSpace(value) ? "" : value.Trim();
        }

        /// <summary>Solo las claves conocidas, recortadas. null si el JSON no se puede leer.</summary>
        private static Dictionary<string, string> ParseStampValues(string json)
        {
            if (string.IsNullOrWhiteSpace(json)) return null;
            Dictionary<string, string> raw;
            try { raw = JsonConvert.DeserializeObject<Dictionary<string, string>>(json); }
            catch (JsonException) { return null; }
            if (raw == null) return null;
            var clean = new Dictionary<string, string>();
            foreach (var key in StampKeys)
            {
                string value;
                var s = raw.TryGetValue(key.Key, out value) ? Clean(value) : "";
                clean[key.Key] = s.Length > key.Value ? s.Substring(0, key.Value) : s;
            }
            return clean;
        }

        [HttpGet]
        public JsonResult AssemblyStamp(long designId)
        {
            try
            {
                var repository = new AssemblyStampRepository(db);
                var row = repository.Load(designId, IntranetAuditHelper.ResolveCurrentUserId(User));
                if (row == null)
                {
                    return Json(new { ok = false, message = "Diseño no encontrado." }, JsonRequestBehavior.AllowGet);
                }

                // Ayudas: datos actuales del diseño y su oferta. Solo se copian al sello la primera vez o a petición.
                var helpers = new Dictionary<string, string>
                {
                    { "client", Clean(row.ClientLabel) },
                    { "jobside", Clean(row.JobsideLabel) },
                    { "sector", Clean(row.Sector) },
                    { "system", Clean(row.SystemLabel) },
                    { "date", "" },
                    { "offerNumber", Clean(row.OfferNumber) },
                    { "revision", "0" }
                };
                var values = ParseStampValues(row.StampJson);
                if (values == null)
                {
                    values = ParseStampValues(JsonConvert.SerializeObject(helpers));
                    repository.SaveStamp(designId, JsonConvert.SerializeObject(values), values["sector"]);
                }

                return Json(new
                {
                    ok = true,
                    addressHtml = StampHtml.Sanitize(row.CompanyStampAddressHtml),
                    logoUrl = StampLogoUrl(row.CompanyStampLogo),
                    logoBack = Clean(row.CompanyLogoBackColor),
                    values = values,
                    helpers = helpers
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        /// <summary>Guarda los valores del sello que ha escrito el usuario (JSON con las claves de <see cref="StampKeys"/>).</summary>
        [HttpPost]
        public JsonResult SaveAssemblyStamp(long designId, string values)
        {
            try
            {
                var clean = ParseStampValues(values);
                if (clean == null)
                {
                    return Json(new { ok = false, message = "Datos del sello no válidos." });
                }
                var n = new AssemblyStampRepository(db).SaveStamp(designId, JsonConvert.SerializeObject(clean), clean["sector"]);
                return Json(new { ok = n > 0, values = clean, message = n > 0 ? "" : "Diseño no encontrado." });
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message });
            }
        }
    }
}
