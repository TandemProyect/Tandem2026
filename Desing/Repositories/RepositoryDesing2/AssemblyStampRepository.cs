using DAL;
using System;
using System.Data.SqlClient;
using System.Text;
using System.Text.RegularExpressions;
using System.Linq;

namespace Desing.Repositories.RepositoryDesing2
{
    /// <summary>Datos del sello (cajetín) del plano de montaje de un diseño.</summary>
    public sealed class AssemblyStampRow
    {
        public string CompanyStampAddressHtml { get; set; }
        public string CompanyStampLogo { get; set; }
        public string CompanyLogoBackColor { get; set; }
        public string ClientLabel { get; set; }
        public string JobsideLabel { get; set; }
        public string OfferNumber { get; set; }
        public string Sector { get; set; }
        public string SystemLabel { get; set; }
        /// <summary>Valores propios del sello (TSql_Design_V2.TextAssemblyStampJson); null = aún no se han fijado.</summary>
        public string StampJson { get; set; }
    }

    /// <summary>
    /// Sello del plano de montaje. Empresa = la del empleado del usuario: pie y logo propios del sello (apartados 1 y 2),
    /// independientes del logo y la dirección de la empresa; cliente, obra y nº de oferta =
    /// la oferta del diseño (TSql_Design_V2.LinkOffers); sector = TSql_Design_V2.TextSector; sistema = el de la última
    /// oferta de cliente del diseño o, si no hay, el primero activo de la empresa.
    /// SQL directo: las columnas nuevas no están en Model.edmx.
    /// </summary>
    public sealed class AssemblyStampRepository
    {
        private readonly ConexionData _db;

        public AssemblyStampRepository(ConexionData db)
        {
            _db = db;
        }

        public AssemblyStampRow Load(long designId, string userId)
        {
            return _db.Database.SqlQuery<AssemblyStampRow>(
                @"SELECT c.TextStampAddressHtml AS CompanyStampAddressHtml,
                         c.TextStampLogo AS CompanyStampLogo, c.TextStampLogoBackColor AS CompanyLogoBackColor,
                         COALESCE(cl.TextLabel, cj.TextLabel) AS ClientLabel, j.TextLabel AS JobsideLabel,
                         o.AddOfferNumber AS OfferNumber, d.TextSector AS Sector,
                         COALESCE(sOffer.TextLabel, sCompany.TextLabel) AS SystemLabel,
                         d.TextAssemblyStampJson AS StampJson
                  FROM dbo.TSql_Design_V2 d
                  LEFT JOIN dbo.TSql_Offers o ON o.IdObject = d.LinkOffers
                  LEFT JOIN dbo.TSql_Jobside j ON j.IdObject = o.LinkJobside
                  LEFT JOIN dbo.TSql_Client_V2 cl ON cl.IdObject = o.LinkClient_V2
                  LEFT JOIN dbo.TSql_Client_V2 cj ON cj.IdObject = j.LinkClient_V2
                  OUTER APPLY (SELECT TOP 1 e.LinCompany FROM dbo.TSql_Employee e
                               WHERE e.LinAspNetUsert = @user AND e.AttIsDeleted = 0 ORDER BY e.SysObjectID) emp
                  LEFT JOIN dbo.TSql_Company c ON c.SysObjectID = emp.LinCompany AND c.BitIsDeleted = 0
                  OUTER APPLY (SELECT TOP 1 s.TextLabel FROM dbo.TSql_ClientOffer co
                               JOIN dbo.TSql_System s ON s.IdObject = co.LinkSystem
                               WHERE co.LinkDesign = d.SysObjectID AND co.Is_Delete = 0 ORDER BY co.IdObject DESC) sOffer
                  OUTER APPLY (SELECT TOP 1 s.TextLabel FROM dbo.TSql_System s
                               WHERE s.LinkCompany = c.SysObjectID AND s.AddIsActive = 1 ORDER BY s.IdObject) sCompany
                  WHERE d.SysObjectID = @design;",
                new SqlParameter("@design", designId),
                new SqlParameter("@user", userId ?? "")).FirstOrDefault();
        }

        /// <summary>Guarda los valores del sello del diseño (JSON ya limpio) y su sector en TextSector.</summary>
        public int SaveStamp(long designId, string json, string sector)
        {
            var s = (sector ?? "").Trim();
            if (s.Length > 250) s = s.Substring(0, 250);
            return _db.Database.ExecuteSqlCommand(
                "UPDATE dbo.TSql_Design_V2 SET TextAssemblyStampJson = @json, TextSector = @sector WHERE SysObjectID = @design;",
                new SqlParameter("@json", json ?? ""),
                new SqlParameter("@sector", s.Length == 0 ? (object)DBNull.Value : s),
                new SqlParameter("@design", designId));
        }

        /// <summary>Datos de la empresa del sello que no están en el modelo EF (formulario de Empresa).</summary>
        public CompanyStampFields LoadCompany(long companyId)
        {
            return _db.Database.SqlQuery<CompanyStampFields>(
                @"SELECT TextStampAddressHtml, TextStampLogo, TextStampLogoBackColor
                  FROM dbo.TSql_Company WHERE SysObjectID = @id;",
                new SqlParameter("@id", companyId)).FirstOrDefault() ?? new CompanyStampFields();
        }

        public int SaveCompany(long companyId, CompanyStampFields f)
        {
            f = f ?? new CompanyStampFields();
            return _db.Database.ExecuteSqlCommand(
                @"UPDATE dbo.TSql_Company SET TextStampAddressHtml = @address,
                         TextStampLogo = @logo, TextStampLogoBackColor = @back
                  WHERE SysObjectID = @id;",
                Param("@address", StampHtml.Sanitize(f.TextStampAddressHtml), 4000),
                Param("@logo", f.TextStampLogo, 500), Param("@back", f.TextStampLogoBackColor, 9),
                new SqlParameter("@id", companyId));
        }

        private static SqlParameter Param(string name, string value, int max)
        {
            var s = (value ?? "").Trim();
            if (s.Length > max) s = s.Substring(0, max);
            return new SqlParameter(name, s.Length == 0 ? (object)DBNull.Value : s);
        }
    }

    public sealed class CompanyStampFields
    {
        /// <summary>Pie del sello (apartado 1): HTML limpio con negrita, cursiva, subrayado, líneas y alineación.</summary>
        /// <remarks>AllowHtml: el editor envía HTML; se limpia con StampHtml.Sanitize antes de guardar y al leer.</remarks>
        [System.Web.Mvc.AllowHtml]
        public string TextStampAddressHtml { get; set; }
        public string TextStampLogo { get; set; }
        public string TextStampLogoBackColor { get; set; }
    }

    /// <summary>
    /// Limpia el HTML del pie del sello (viene de un editor contenteditable): solo deja b, strong, i, em, u, br, div y p,
    /// y en div/p solo la alineación. El resto de etiquetas se quitan (su texto se queda); script y style, con su contenido.
    /// </summary>
    public static class StampHtml
    {
        private static readonly Regex Dangerous = new Regex(@"<(script|style)\b[^>]*>.*?</\1\s*>", RegexOptions.IgnoreCase | RegexOptions.Singleline);
        private static readonly Regex Tag = new Regex(@"<(/?)([a-zA-Z0-9]+)([^>]*)>|<!--.*?-->", RegexOptions.Singleline);
        private static readonly Regex Align = new Regex(@"text-align\s*:\s*(left|center|right|justify)", RegexOptions.IgnoreCase);
        private static readonly Regex FontSize = new Regex(@"size\s*=\s*[""']?([1-7])", RegexOptions.IgnoreCase);

        /// <summary>Pie del sello: b/i/u, saltos y alineación (sin justificar).</summary>
        public static string Sanitize(string html)
        {
            return Clean(html, false);
        }

        /// <summary>Leyendas de texto: además listas (ul/ol/li), justificado y tamaño (font size 1–7).</summary>
        public static string SanitizeRich(string html)
        {
            return Clean(html, true);
        }

        private static string Clean(string html, bool rich)
        {
            if (string.IsNullOrWhiteSpace(html)) return "";
            var src = Dangerous.Replace(html, "");
            var sb = new StringBuilder();
            var last = 0;
            foreach (Match m in Tag.Matches(src))
            {
                sb.Append(Text(src.Substring(last, m.Index - last)));
                last = m.Index + m.Length;
                if (!m.Groups[2].Success) continue;
                var name = m.Groups[2].Value.ToLowerInvariant();
                var close = m.Groups[1].Value == "/";
                if (name == "strong") name = "b";
                if (name == "em") name = "i";
                if (name == "br") { if (!close) sb.Append("<br>"); continue; }
                var basic = name == "b" || name == "i" || name == "u" || name == "div" || name == "p";
                var extra = rich && (name == "ul" || name == "ol" || name == "li" || name == "font");
                if (!basic && !extra) continue;
                if (close) { sb.Append("</").Append(name).Append('>'); continue; }
                var a = (name == "div" || name == "p" || name == "li") ? Align.Match(m.Groups[3].Value) : Match.Empty;
                if (a.Success && !rich && a.Groups[1].Value.ToLowerInvariant() == "justify") a = Match.Empty;
                sb.Append('<').Append(name);
                if (a.Success) sb.Append(" style=\"text-align:").Append(a.Groups[1].Value.ToLowerInvariant()).Append('"');
                if (name == "font")
                {
                    var size = FontSize.Match(m.Groups[3].Value);
                    if (size.Success) sb.Append(" size=\"").Append(size.Groups[1].Value).Append('"');
                }
                sb.Append('>');
            }
            sb.Append(Text(src.Substring(last)));
            return sb.ToString().Trim();
        }

        /// <summary>Texto entre etiquetas: un «&lt;» o «&gt;» suelto se codifica.</summary>
        private static string Text(string s)
        {
            return s.Replace("<", "&lt;").Replace(">", "&gt;");
        }
    }
}