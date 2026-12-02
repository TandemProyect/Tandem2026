using Desing.Repositories.RepositoryAtk60.ModulosATK60;
using Desing.Repositories.RepositoryCommun;
using Newtonsoft.Json.Linq;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Runtime.CompilerServices;

namespace Desing.Repositories.Repository_Desing_2.Atk60
{
    /// <summary>
    /// Paneles concretos que el usuario cambia por otros (Asistente IA).
    /// Atributo del muro <c>_PanelReplace</c>, lista de reglas:
    /// <list type="bullet">
    /// <item>Una pieza: { alongMm, upMm, pieceWidthMm, pieceHeightMm, orientation, useMm:[600,300] } — parte ese panel.</item>
    /// <item>Vano (varios paneles contiguos): { alongMm, upMm, spanMm, pieceHeightMm, orientation:"Vertical",
    ///   useOrientation:"Vertical"|"Tumbado", useMm:[...] }.
    ///   Vertical: useMm suma spanMm (anchos de pie). Tumbado: useMm suma pieceHeightMm (altos de banda) y cada uno abarca spanMm.</item>
    /// </list>
    /// </summary>
    internal sealed class Atk60PanelReplace
    {
        private const double AlongToleranceMm = 2d;
        private static readonly int[] Widths = { 900, 750, 600, 450, 300 };
        private static readonly ConditionalWeakTable<Desing2FormworkWallDto, Atk60PanelReplace> Cache =
            new ConditionalWeakTable<Desing2FormworkWallDto, Atk60PanelReplace>();
        private static readonly Atk60PanelReplace None = new Atk60PanelReplace();

        internal readonly List<Rule> Rules = new List<Rule>();

        internal sealed class Rule
        {
            internal double AlongMm;
            internal int UpMm;
            internal int PieceWidthMm;
            internal int PieceHeightMm;
            internal string Orientation;
            /// <summary>Si &gt; 0, sustituye todos los paneles de pie del vano [AlongMm, AlongMm+SpanMm).</summary>
            internal int SpanMm;
            /// <summary>Orientación de las piezas nuevas del vano (Vertical o Tumbado). Por defecto Vertical.</summary>
            internal string UseOrientation;
            internal readonly List<int> UseMm = new List<int>();
            internal int Applied;

            internal bool IsSpan { get { return SpanMm > 0; } }
        }

        /// <summary>Reglas del muro, o null si el muro no trae <c>_PanelReplace</c> válido.</summary>
        internal static Atk60PanelReplace For(Desing2FormworkWallDto wall)
        {
            if (wall == null || wall.Attributes == null || wall.Attributes.Extra == null)
            {
                return null;
            }

            var found = Cache.GetValue(wall, Parse);
            return found == null || found.Rules.Count == 0 ? null : found;
        }

        /// <summary>
        /// Módulo con los paneles de las reglas cambiados. Si ninguna regla casa con este módulo,
        /// devuelve el mismo objeto <paramref name="layout"/> (no se copia ni se toca).
        /// </summary>
        internal Modulo270Layout Apply(Modulo270Layout layout, double moduleBaseAlongMm)
        {
            if (layout == null || layout.Pieces == null || layout.Pieces.Count == 0 || Rules.Count == 0)
            {
                return layout;
            }

            var spanHit = ApplySpanRules(layout, moduleBaseAlongMm);
            if (spanHit != null)
            {
                return spanHit;
            }

            List<Modulo270PieceLayout> pieces = null;
            for (var i = 0; i < layout.Pieces.Count; i++)
            {
                var piece = layout.Pieces[i];
                var rule = piece != null ? MatchPiece(piece, moduleBaseAlongMm + piece.AlongOffsetMm) : null;
                if (rule == null)
                {
                    if (pieces != null)
                    {
                        pieces.Add(piece);
                    }

                    continue;
                }

                if (pieces == null)
                {
                    pieces = new List<Modulo270PieceLayout>();
                    for (var k = 0; k < i; k++)
                    {
                        pieces.Add(layout.Pieces[k]);
                    }
                }

                var offset = 0;
                for (var u = 0; u < rule.UseMm.Count; u++)
                {
                    pieces.Add(Modulo270HeightPanelCatalog.ResizePanelPiece(piece, rule.UseMm[u], offset));
                    offset += rule.UseMm[u];
                }

                rule.Applied++;
            }

            if (pieces == null)
            {
                return layout;
            }

            return new Modulo270Layout { CatalogHeightMm = layout.CatalogHeightMm, Pieces = pieces };
        }

        /// <summary>Aplica reglas de vano (span). Null si ninguna toca este módulo.</summary>
        private Modulo270Layout ApplySpanRules(Modulo270Layout layout, double moduleBaseAlongMm)
        {
            List<Modulo270PieceLayout> pieces = null;
            var removed = new bool[layout.Pieces.Count];
            var any = false;

            for (var r = 0; r < Rules.Count; r++)
            {
                var rule = Rules[r];
                if (rule == null || !rule.IsSpan)
                {
                    continue;
                }

                var spanStart = rule.AlongMm;
                var spanEnd = rule.AlongMm + rule.SpanMm;
                var matched = 0;
                for (var i = 0; i < layout.Pieces.Count; i++)
                {
                    if (removed[i])
                    {
                        continue;
                    }

                    var piece = layout.Pieces[i];
                    if (piece == null || !SpanPieceMatch(rule, piece, moduleBaseAlongMm + piece.AlongOffsetMm))
                    {
                        continue;
                    }

                    removed[i] = true;
                    matched++;
                }

                if (matched == 0)
                {
                    continue;
                }

                any = true;
                if (pieces == null)
                {
                    pieces = new List<Modulo270PieceLayout>();
                }

                var along0 = (int)Math.Round(spanStart - moduleBaseAlongMm);
                var useTumbado = string.Equals(rule.UseOrientation, "Tumbado", StringComparison.OrdinalIgnoreCase);
                if (useTumbado)
                {
                    var up = rule.UpMm;
                    for (var u = 0; u < rule.UseMm.Count; u++)
                    {
                        pieces.Add(Modulo270HeightPanelCatalog.CreateTumbadoPiece(
                            rule.UseMm[u], rule.SpanMm, along0, up));
                        up += rule.UseMm[u];
                    }
                }
                else
                {
                    var along = along0;
                    for (var u = 0; u < rule.UseMm.Count; u++)
                    {
                        pieces.Add(Modulo270HeightPanelCatalog.CreateVerticalPiece(
                            rule.UseMm[u], rule.PieceHeightMm, along, rule.UpMm));
                        along += rule.UseMm[u];
                    }
                }

                rule.Applied++;
            }

            if (!any)
            {
                return null;
            }

            for (var i = 0; i < layout.Pieces.Count; i++)
            {
                if (removed[i])
                {
                    continue;
                }

                var piece = layout.Pieces[i];
                if (piece == null)
                {
                    continue;
                }

                /* Pieza suelta (sin vano): sigue la regla de una pieza si casa. */
                var single = MatchPiece(piece, moduleBaseAlongMm + piece.AlongOffsetMm);
                if (single != null)
                {
                    var offset = 0;
                    for (var u = 0; u < single.UseMm.Count; u++)
                    {
                        pieces.Add(Modulo270HeightPanelCatalog.ResizePanelPiece(piece, single.UseMm[u], offset));
                        offset += single.UseMm[u];
                    }

                    single.Applied++;
                }
                else
                {
                    pieces.Add(piece);
                }
            }

            pieces.Sort(delegate (Modulo270PieceLayout a, Modulo270PieceLayout b)
            {
                if (a == null && b == null) return 0;
                if (a == null) return -1;
                if (b == null) return 1;
                var c = a.AlongOffsetMm.CompareTo(b.AlongOffsetMm);
                return c != 0 ? c : a.UpOffsetMm.CompareTo(b.UpOffsetMm);
            });
            return new Modulo270Layout { CatalogHeightMm = layout.CatalogHeightMm, Pieces = pieces };
        }

        private static bool SpanPieceMatch(Rule rule, Modulo270PieceLayout piece, double alongMm)
        {
            if (string.Equals(piece.Orientation ?? "Vertical", "Tumbado", StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            if (Math.Abs(rule.UpMm - piece.UpOffsetMm) > 2
                || rule.PieceHeightMm != piece.PieceHeightMm)
            {
                return false;
            }

            var mid = alongMm + (piece.PieceWidthMm * 0.5);
            return mid >= rule.AlongMm - AlongToleranceMm
                && mid <= rule.AlongMm + rule.SpanMm + AlongToleranceMm;
        }

        private Rule MatchPiece(Modulo270PieceLayout piece, double alongMm)
        {
            for (var r = 0; r < Rules.Count; r++)
            {
                var rule = Rules[r];
                if (rule.IsSpan)
                {
                    continue;
                }

                if (Math.Abs(rule.AlongMm - alongMm) <= AlongToleranceMm
                    && Math.Abs(rule.UpMm - piece.UpOffsetMm) <= 2
                    && rule.PieceWidthMm == piece.PieceWidthMm
                    && rule.PieceHeightMm == piece.PieceHeightMm
                    && string.Equals(rule.Orientation ?? "Vertical", piece.Orientation ?? "Vertical", StringComparison.OrdinalIgnoreCase))
                {
                    return rule;
                }
            }

            return null;
        }

        private static Atk60PanelReplace Parse(Desing2FormworkWallDto wall)
        {
            JToken raw;
            if (!wall.Attributes.Extra.TryGetValue("_PanelReplace", out raw) || raw == null || raw.Type == JTokenType.Null)
            {
                return None;
            }

            try
            {
                if (raw.Type == JTokenType.String)
                {
                    var text = raw.Value<string>();
                    if (string.IsNullOrWhiteSpace(text))
                    {
                        return None;
                    }

                    raw = JToken.Parse(text);
                }

                var list = raw as JArray;
                if (list == null)
                {
                    return None;
                }

                var result = new Atk60PanelReplace();
                foreach (var item in list)
                {
                    var obj = item as JObject;
                    var rule = obj != null ? ParseRule(obj) : null;
                    if (rule != null)
                    {
                        result.Rules.Add(rule);
                    }
                }

                return result;
            }
            catch
            {
                return None;
            }
        }

        private static Rule ParseRule(JObject obj)
        {
            var rule = new Rule
            {
                AlongMm = Num(obj["alongMm"], double.NaN),
                UpMm = (int)Math.Round(Num(obj["upMm"], 0d)),
                PieceWidthMm = (int)Math.Round(Num(obj["pieceWidthMm"], 0d)),
                PieceHeightMm = (int)Math.Round(Num(obj["pieceHeightMm"], 0d)),
                SpanMm = (int)Math.Round(Num(obj["spanMm"], 0d)),
                Orientation = obj["orientation"] != null && obj["orientation"].Type == JTokenType.String
                    ? obj["orientation"].Value<string>()
                    : "Vertical",
                UseOrientation = obj["useOrientation"] != null && obj["useOrientation"].Type == JTokenType.String
                    ? obj["useOrientation"].Value<string>()
                    : "Vertical",
            };
            if (double.IsNaN(rule.AlongMm) || rule.PieceHeightMm <= 0)
            {
                return null;
            }

            var use = obj["useMm"] as JArray;
            if (use == null || use.Count < 1)
            {
                return null;
            }

            var sum = 0;
            foreach (var u in use)
            {
                var mm = (int)Math.Round(Num(u, 0d));
                if (Array.IndexOf(Widths, mm) < 0)
                {
                    return null;
                }

                rule.UseMm.Add(mm);
                sum += mm;
            }

            if (rule.IsSpan)
            {
                if (rule.SpanMm < 300)
                {
                    return null;
                }

                var useTumbado = string.Equals(rule.UseOrientation, "Tumbado", StringComparison.OrdinalIgnoreCase);
                var need = useTumbado ? rule.PieceHeightMm : rule.SpanMm;
                if (sum != need || rule.UseMm.Count < 1)
                {
                    return null;
                }

                if (rule.PieceWidthMm <= 0)
                {
                    rule.PieceWidthMm = rule.SpanMm;
                }

                return rule;
            }

            if (rule.PieceWidthMm <= 0 || rule.UseMm.Count < 2)
            {
                return null;
            }

            var tumbado = string.Equals(rule.Orientation, "Tumbado", StringComparison.OrdinalIgnoreCase);
            var nominal = tumbado ? rule.PieceHeightMm : rule.PieceWidthMm;
            return sum == nominal ? rule : null;
        }

        private static double Num(JToken token, double fallback)
        {
            if (token != null && (token.Type == JTokenType.Integer || token.Type == JTokenType.Float))
            {
                var direct = token.Value<double>();
                return double.IsNaN(direct) || double.IsInfinity(direct) ? fallback : direct;
            }

            double value;
            if (token == null || token.Type == JTokenType.Null
                || !double.TryParse(token.ToString(), NumberStyles.Float, CultureInfo.InvariantCulture, out value)
                || double.IsInfinity(value))
            {
                return fallback;
            }

            return value;
        }
    }
}
