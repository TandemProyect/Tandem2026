using Desing.Helpers;
using Desing.Repositories.RepositoryDesing2;
using System;
using System.Web.Mvc;

namespace Desing.Controllers
{
    /// <summary>
    /// US «Generar plano de montaje»: datos del sello (cajetín) de la hoja y sector del diseño.
    /// Apartados 1–2 empresa, 3 diseño/oferta, 4 fijo (en el cliente), 5 detalle arrastrado.
    /// </summary>
    public partial class Desing_2Controller
    {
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

        [HttpGet]
        public JsonResult AssemblyStamp(long designId)
        {
            try
            {
                var row = new AssemblyStampRepository(db).Load(designId, IntranetAuditHelper.ResolveCurrentUserId(User));
                if (row == null)
                {
                    return Json(new { ok = false, message = "Diseño no encontrado." }, JsonRequestBehavior.AllowGet);
                }

                return Json(new
                {
                    ok = true,
                    // Apartado 1 y 2: propios del sello, independientes del logo y la dirección de la empresa.
                    addressHtml = StampHtml.Sanitize(row.CompanyStampAddressHtml),
                    logoUrl = StampLogoUrl(row.CompanyStampLogo),
                    logoBack = Clean(row.CompanyLogoBackColor),
                    client = Clean(row.ClientLabel),
                    jobside = Clean(row.JobsideLabel),
                    sector = Clean(row.Sector),
                    system = Clean(row.SystemLabel),
                    offerNumber = Clean(row.OfferNumber)
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        /// <summary>Apartado 3C: sector del diseño (TSql_Design_V2.TextSector).</summary>
        [HttpPost]
        public JsonResult SaveDesignSector(long designId, string sector)
        {
            try
            {
                var n = new AssemblyStampRepository(db).SaveSector(designId, sector);
                return Json(new { ok = n > 0, sector = Clean(sector) });
            }
            catch (Exception ex)
            {
                return Json(new { ok = false, message = ex.Message });
            }
        }
    }
}
