using DAL;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web;
using System.Web.Caching;

namespace Desing.Helpers
{
    /// <summary>Fila de <c>TSql_DevelopIssueState</c> y modelo de Configuración › Estados de US y Bugs.</summary>
    public class DevelopIssueStateRow
    {
        public long IdObject { get; set; }
        public string TextCode { get; set; }
        public string TextLabel { get; set; }
        public string TextLabelEn { get; set; }
        public string TextColor { get; set; }
        public int NumberOrder { get; set; }
        public bool Is_Active { get; set; }
        /// <summary>US y bugs sin borrar que están en este estado (solo en la lista de Configuración).</summary>
        public int NumberIssues { get; set; }
        public string LinkMadeBy { get; set; }
        public string LinModifiedBy { get; set; }
        public DateTime AddDateMade { get; set; }
        public DateTime? AddLastDateChange { get; set; }
        public long Ntimeschanged { get; set; }
    }

    /// <summary>
    /// Estados de US y Bugs: los manda <c>TSql_DevelopIssueState</c> (caché de 5 min que se vacía al guardar).
    /// <c>TextCode</c> es lo que guarda <c>TSql_DevelopIssue.TextState</c> y no cambia; el resto se edita en
    /// Configuración (<c>DevelopIssueStateController</c>). Pestañas y desplegables usan solo los activos;
    /// una US o bug en un estado desactivado conserva su nombre y su color.
    /// Sin la tabla, los cuatro estados de antes con el texto de <c>Resources.DevelopIssue</c>.
    /// </summary>
    public static class DevelopIssueStates
    {
        public const int MaxCodeLength = 20;
        private const string CacheKey = "DevelopIssueStates";
        private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(5);
        // Código y color van tal cual a CSS y HTML: solo se admite este formato.
        private static readonly Regex CodePattern = new Regex("^[A-Z0-9_]{1,20}$");
        private static readonly Regex ColorPattern = new Regex("^#[0-9a-fA-F]{6}$");

        private const string SelectColumns = @"
SELECT s.IdObject, s.TextCode, s.TextLabel, s.TextLabelEn, s.TextColor, s.NumberOrder, s.Is_Active,
       (SELECT COUNT(*) FROM dbo.TSql_DevelopIssue i WHERE i.TextState = s.TextCode AND i.Is_Delete = 0) AS NumberIssues,
       s.LinkMadeBy, s.LinModifiedBy, s.AddDateMade, s.AddLastDateChange, s.Ntimeschanged
  FROM dbo.TSql_DevelopIssueState s";

        /// <summary>Estados sin borrar, activos o no, en su orden.</summary>
        public static List<DevelopIssueStateRow> All()
        {
            var cached = HttpRuntime.Cache[CacheKey] as List<DevelopIssueStateRow>;
            if (cached != null) return cached;

            List<DevelopIssueStateRow> rows;
            try
            {
                using (var db = new ConexionData())
                {
                    rows = TableExists(db) ? Load(db) : Defaults();
                }
            }
            catch (Exception)
            {
                // Sin base no se guarda en caché: se reintenta en la próxima petición.
                return Defaults();
            }

            rows = rows.Where(r => IsCode(r.TextCode) && IsColor(r.TextColor)).ToList();
            if (!rows.Any(r => r.Is_Active)) rows = Defaults();
            HttpRuntime.Cache.Insert(CacheKey, rows, null, DateTime.UtcNow.Add(CacheDuration), Cache.NoSlidingExpiration);
            return rows;
        }

        /// <summary>Estados activos, en su orden: una pestaña y una opción de los desplegables por cada uno.</summary>
        public static List<DevelopIssueStateRow> Active()
        {
            return All().Where(s => s.Is_Active).ToList();
        }

        public static void Invalidate()
        {
            HttpRuntime.Cache.Remove(CacheKey);
        }

        /// <summary>Estado por código, activo o no.</summary>
        public static DevelopIssueStateRow Find(string code)
        {
            return string.IsNullOrEmpty(code) ? null : All().FirstOrDefault(s => s.TextCode == code);
        }

        public static bool IsActive(string code)
        {
            var row = Find(code);
            return row != null && row.Is_Active;
        }

        /// <summary>Orden del estado para ordenar la lista de US y Bugs (al final si no existe).</summary>
        public static int Order(string code)
        {
            var row = Find(code);
            return row != null ? row.NumberOrder : int.MaxValue;
        }

        /// <summary>Códigos para un desplegable: los activos y, si no lo es, el actual de la US o bug.</summary>
        public static List<string> ChoicesFor(string currentCode)
        {
            var codes = Active().Select(s => s.TextCode).ToList();
            if (!string.IsNullOrEmpty(currentCode) && !codes.Contains(currentCode)) codes.Insert(0, currentCode);
            return codes;
        }

        /// <summary>Nombre en el idioma de la interfaz; en inglés, si no hay nombre inglés, el español.</summary>
        public static string Text(DevelopIssueStateRow row)
        {
            if (row == null) return "";
            var english = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";
            if (english && !string.IsNullOrWhiteSpace(row.TextLabelEn)) return row.TextLabelEn;
            return string.IsNullOrWhiteSpace(row.TextLabel) ? row.TextCode : row.TextLabel;
        }

        public static bool IsCode(string code) => code != null && CodePattern.IsMatch(code);

        public static bool IsColor(string color) => color != null && ColorPattern.IsMatch(color);

        /// <summary>Color con transparencia, para fondos claros («rgba(14,165,233,0.14)»).</summary>
        public static string Rgba(string hex, double alpha)
        {
            int r, g, b;
            Channels(hex, out r, out g, out b);
            return string.Format(CultureInfo.InvariantCulture, "rgba({0},{1},{2},{3:0.##})", r, g, b, alpha);
        }

        /// <summary>El mismo color más oscuro, para el texto sobre su fondo claro.</summary>
        public static string Shade(string hex, double factor)
        {
            int r, g, b;
            Channels(hex, out r, out g, out b);
            return string.Format(CultureInfo.InvariantCulture, "#{0:x2}{1:x2}{2:x2}",
                (int)Math.Round(r * factor), (int)Math.Round(g * factor), (int)Math.Round(b * factor));
        }

        /// <summary>
        /// Código a partir del nombre: mayúsculas sin acentos, «_» en lugar de espacios y signos, como mucho 20,
        /// y «_2», «_3»… si ya existe (también entre los borrados: el código es único en la tabla).
        /// </summary>
        public static string NewCode(ConexionData db, string name)
        {
            var code = CodeFromName(name);
            var used = new HashSet<string>(
                db.Database.SqlQuery<string>("SELECT TextCode FROM dbo.TSql_DevelopIssueState").ToList(),
                StringComparer.OrdinalIgnoreCase);
            var candidate = code;
            for (var n = 2; used.Contains(candidate); n++)
            {
                var suffix = "_" + n.ToString(CultureInfo.InvariantCulture);
                var head = code.Length + suffix.Length > MaxCodeLength ? code.Substring(0, MaxCodeLength - suffix.Length) : code;
                candidate = head + suffix;
            }
            return candidate;
        }

        internal static string CodeFromName(string name)
        {
            var sb = new StringBuilder();
            foreach (var ch in (name ?? "").Normalize(NormalizationForm.FormD))
            {
                if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark) continue;
                var c = char.ToUpperInvariant(ch);
                sb.Append((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') ? c : '_');
            }
            var code = Regex.Replace(sb.ToString(), "_+", "_").Trim('_');
            if (code.Length > MaxCodeLength) code = code.Substring(0, MaxCodeLength).TrimEnd('_');
            return code.Length == 0 ? "STATE" : code;
        }

        public static bool TableExists(ConexionData db)
        {
            return db.Database.SqlQuery<int>(
                "SELECT CASE WHEN OBJECT_ID(N'dbo.TSql_DevelopIssueState', N'U') IS NULL THEN 0 ELSE 1 END").First() == 1;
        }

        /// <summary>Estados sin borrar, activos o no, en su orden.</summary>
        public static List<DevelopIssueStateRow> Load(ConexionData db)
        {
            return db.Database.SqlQuery<DevelopIssueStateRow>(SelectColumns + @"
 WHERE s.Is_Delete = 0
 ORDER BY s.NumberOrder, s.IdObject").ToList();
        }

        public static DevelopIssueStateRow Get(ConexionData db, long id)
        {
            return db.Database.SqlQuery<DevelopIssueStateRow>(SelectColumns + @"
 WHERE s.IdObject = @p0 AND s.Is_Delete = 0", id).FirstOrDefault();
        }

        /// <summary>Otro estado sin borrar con el mismo nombre (sin distinguir mayúsculas).</summary>
        public static bool NameExists(ConexionData db, string name, long excludeId)
        {
            return db.Database.SqlQuery<int>(@"
SELECT COUNT(*) FROM dbo.TSql_DevelopIssueState
 WHERE Is_Delete = 0 AND TextLabel = @p0 AND IdObject <> @p1", name, excludeId).First() > 0;
        }

        /// <summary>Estados activos sin contar <paramref name="excludeId"/>.</summary>
        public static int ActiveCount(ConexionData db, long excludeId)
        {
            return db.Database.SqlQuery<int>(@"
SELECT COUNT(*) FROM dbo.TSql_DevelopIssueState
 WHERE Is_Delete = 0 AND Is_Active = 1 AND IdObject <> @p0", excludeId).First();
        }

        /// <summary>Siguiente orden libre: 10 más que el mayor.</summary>
        public static int NextOrder(ConexionData db)
        {
            return db.Database.SqlQuery<int>(
                "SELECT ISNULL(MAX(NumberOrder), 0) + 10 FROM dbo.TSql_DevelopIssueState WHERE Is_Delete = 0").First();
        }

        public static long Insert(ConexionData db, DevelopIssueStateRow row, string userId)
        {
            return db.Database.SqlQuery<long>(@"
INSERT INTO dbo.TSql_DevelopIssueState
    (TextLabel, TextCode, TextLabelEn, TextColor, NumberOrder,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
OUTPUT INSERTED.IdObject
VALUES (@p0, @p1, @p2, @p3, @p4, 0, @p5, @p6, NULL, GETDATE(), NULL, 0)",
                row.TextLabel, row.TextCode, LabelEnParam(row), row.TextColor.ToLowerInvariant(), row.NumberOrder,
                row.Is_Active, userId ?? "system").Single();
        }

        /// <summary>Cambia nombre, nombre inglés, color, orden y activo. Si nada cambia, no toca la fila ni su auditoría.</summary>
        public static int Update(ConexionData db, DevelopIssueStateRow row, string userId)
        {
            return db.Database.ExecuteSqlCommand(@"
UPDATE dbo.TSql_DevelopIssueState
   SET TextLabel = @p1, TextLabelEn = @p2, TextColor = @p3, NumberOrder = @p4, Is_Active = @p5,
       LinModifiedBy = @p6, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
 WHERE IdObject = @p0 AND Is_Delete = 0
   AND (TextLabel COLLATE Latin1_General_BIN <> @p1
        OR ISNULL(TextLabelEn, N'') COLLATE Latin1_General_BIN <> ISNULL(@p2, N'')
        OR TextColor COLLATE Latin1_General_BIN <> @p3
        OR NumberOrder <> @p4
        OR Is_Active <> @p5)",
                row.IdObject, row.TextLabel, LabelEnParam(row), row.TextColor.ToLowerInvariant(), row.NumberOrder,
                row.Is_Active, userId ?? "system");
        }

        public static int SetActive(ConexionData db, long id, bool active, string userId)
        {
            return db.Database.ExecuteSqlCommand(@"
UPDATE dbo.TSql_DevelopIssueState
   SET Is_Active = @p1, LinModifiedBy = @p2, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
 WHERE IdObject = @p0 AND Is_Delete = 0 AND Is_Active <> @p1", id, active, userId ?? "system");
        }

        private static object LabelEnParam(DevelopIssueStateRow row)
        {
            return string.IsNullOrWhiteSpace(row.TextLabelEn) ? (object)DBNull.Value : row.TextLabelEn;
        }

        private static List<DevelopIssueStateRow> Defaults()
        {
            return new List<DevelopIssueStateRow>
            {
                Default("OPEN", "#0ea5e9", 10),
                Default("DEBATE", "#9333ea", 20),
                Default("IN_PROGRESS", "#f59e0b", 40),
                Default("CLOSED", "#16a34a", 60)
            };
        }

        private static DevelopIssueStateRow Default(string code, string color, int order)
        {
            var rm = Resources.DevelopIssue.ResourceManager;
            return new DevelopIssueStateRow
            {
                TextCode = code,
                TextLabel = rm.GetString("State_" + code, CultureInfo.InvariantCulture) ?? code,
                TextLabelEn = rm.GetString("State_" + code, CultureInfo.GetCultureInfo("en")),
                TextColor = color,
                NumberOrder = order,
                Is_Active = true
            };
        }

        private static void Channels(string hex, out int r, out int g, out int b)
        {
            if (!IsColor(hex)) hex = "#64748b";
            r = Convert.ToInt32(hex.Substring(1, 2), 16);
            g = Convert.ToInt32(hex.Substring(3, 2), 16);
            b = Convert.ToInt32(hex.Substring(5, 2), 16);
        }
    }
}
