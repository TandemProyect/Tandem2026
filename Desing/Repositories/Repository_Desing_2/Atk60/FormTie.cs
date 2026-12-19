using Desing.Repositories.RepositoryAtk60.ModulosATK60;
using Desing.Repositories.RepositoryCommun;
using System;
using System.Collections.Generic;

namespace Desing.Repositories.Repository_Desing_2.Atk60
{
    /// <summary>
    /// Tirante completo: placa, tuerca y barra Dywidag.
    /// La placa va en el agujero, a 120 mm de la cara. La barra cruza por el centro del muro.
    /// El panel tumbado del que nace el encofrado lleva el tirante en el canto de abajo,
    /// con la placa de ala y la tuerca. El agujero de arriba de ese 1,20 no existe.
    /// </summary>
    internal static class FormTie
    {
        private const double HoleInsetMm = 43.714d;
        internal static double JointPanelHoleInsetMm { get { return HoleInsetMm; } }
        private const string PlatePath = "../../Content/DesignTools/Stl/ATK60/10443020.stl";
        private const string WingPath = "../../Content/DesignTools/Stl/ATK60/1920894.stl";
        private const string NutPath = "../../Content/DesignTools/Stl/ATK60/7238001.stl";
        private const string BarPath = "../../Content/DesignTools/Stl/ATK60/dywidag.stl";

        internal static void PlaceJointColumn(
            List<Atk60ElementPaintItem> outElements,
            Atk60WallPaintAnchor anchor,
            string idWall,
            double alongMm,
            double yawRad,
            double ux,
            double uz,
            double faceSign,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm,
            bool showPrimary = true,
            bool showOpposite = true)
        {
            if (outElements == null || anchor == null || (!showPrimary && !showOpposite))
            {
                return;
            }

            var heights = WallJointTieHeights(wallHeightMm);
            for (var i = 0; i < heights.Count; i++)
            {
                var upMm = heights[i];
                Atk60FaceInsertion.BothFaces(
                    outElements, anchor, idWall, PlatePath,
                    alongMm, upMm, yawRad, ux, uz, faceSign,
                    wallHeightMm, wallThicknessMm, wallLengthMm,
                    Atk60FaceInsertion.PanelFaceMm, 0d, "10443020", "zinc",
                    false, showPrimary, showOpposite);
                PlaceBar(
                    outElements, anchor, idWall,
                    alongMm, upMm, yawRad, ux, uz, faceSign,
                    wallHeightMm, wallThicknessMm, wallLengthMm);
            }
        }

        internal static void Place(
            List<Atk60ElementPaintItem> outElements,
            Modulo270Layout layout,
            Atk60WallPaintAnchor anchor,
            double moduleBaseAlongMm,
            int moduleIndex,
            int countInWall,
            double yawRad,
            double ux,
            double uz,
            double faceSign,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm,
            string idWall,
            bool tiesBeyondWall = false,
            bool trimStartTie = false,
            bool trimEndTie = false,
            double trimStartJointMm = 0d,
            double trimEndJointMm = -1d,
            bool skipStartTie = false,
            bool skipFreeEndTie = false,
            bool stackedPanelTies = false,
            bool keepStartTie = false,
            bool keepEndTie = false)
        {
            var isLast = moduleIndex >= countInWall;
            double rightmost = -1d;
            foreach (var piece in layout.Pieces)
            {
                if (IsTumbado(piece))
                {
                    continue;
                }

                var end = piece.AlongOffsetMm + piece.PieceWidthMm;
                if (end > rightmost)
                {
                    rightmost = end;
                }
            }

            foreach (var piece in layout.Pieces)
            {
                if (IsTumbado(piece))
                {
                    var below = Touching(layout.Pieces, piece, true);
                    var above = Touching(layout.Pieces, piece, false);
                    var belowTumbado = below != null && IsTumbado(below);
                    var aboveTumbado = above != null && IsTumbado(above);
                    var belowVertical = below != null && !IsTumbado(below);
                    var topHole = piece.PieceHeightMm - HoleInsetMm;
                    var rows = new List<double>();
                    var wing = false;
                    if (belowTumbado)
                    {
                        // Junta con el tumbado de abajo: un tirante en el canto bajo.
                        rows.Add(HoleInsetMm);
                    }
                    else if (aboveTumbado && !belowVertical && piece.UpOffsetMm >= 1d)
                    {
                        continue;
                    }
                    else
                    {
                        // El que nace en el suelo: canto de abajo, con placa de ala y tuerca.
                        rows.Add(HoleInsetMm);
                        wing = piece.UpOffsetMm < 1d;
                    }

                    // Los dos de arriba, en el canto alto junto a los postes.
                    // A 350 mm el 1,20 no tiene agujero.
                    if (above == null && topHole > HoleInsetMm + 1d)
                    {
                        rows.Add(topHole);
                    }

                    var alongInset = piece.PieceWidthMm < 2000
                        ? HoleInsetMm
                        : TumbadoAlongInsetMm(piece.PieceWidthMm);
                    // El 1,20 tumbado lleva el tirante en las cartelas de esquina:
                    // 350 mm del pie y 50 mm de la cabeza (1 150), arriba y abajo.
                    double[] tumbadoAlongs;
                    if (piece.PieceWidthMm >= 1000 && piece.PieceWidthMm < 2000)
                    {
                        tumbadoAlongs = new[] { 350d, piece.PieceWidthMm - 50d };
                    }
                    else
                    {
                        tumbadoAlongs = new[] { alongInset, piece.PieceWidthMm - alongInset };
                    }
                    // Tumbado de 1,20 junto al extremo de un muro de menos de 0,30 (madera en el tape): el
                    // tirante de ese canto cae junto al tablón y se quita. Ese canto pasa a su agujero
                    // interior (350 mm del extremo); el canto de la junta con el módulo vecino no cambia.
                    var pieceStartMm = moduleBaseAlongMm + piece.AlongOffsetMm;
                    var innerInset = TumbadoAlongInsetMm(piece.PieceWidthMm);
                    if (innerInset > alongInset + 1d)
                    {
                        if (DroppedAtWallEnd(pieceStartMm + tumbadoAlongs[0], tiesBeyondWall, wallThicknessMm, wallLengthMm))
                        {
                            tumbadoAlongs[0] = innerInset;
                        }

                        if (DroppedAtWallEnd(pieceStartMm + tumbadoAlongs[1], tiesBeyondWall, wallThicknessMm, wallLengthMm))
                        {
                            tumbadoAlongs[1] = piece.PieceWidthMm - innerInset;
                        }
                    }

                    var pieceTop = piece.UpOffsetMm + piece.PieceHeightMm;
                    var heightLimit = wallHeightMm > pieceTop ? wallHeightMm : pieceTop;
                    PlaceRow(
                        outElements, anchor, idWall, pieceStartMm,
                        piece.UpOffsetMm, tumbadoAlongs,
                        rows.ToArray(),
                        wing, yawRad, ux, uz, faceSign,
                        heightLimit, wallThicknessMm, wallLengthMm, piece.PieceWidthMm, tiesBeyondWall, trimStartTie, trimEndTie, trimStartJointMm, trimEndJointMm,
                        false, false, PanelBackMm(piece.ElementCode));
                    continue;
                }

                var heights = VerticalHeights(piece.PieceHeightMm);
                if (heights.Length == 0)
                {
                    continue;
                }

                var alongs = new List<double>();
                var atPanelStart = moduleIndex <= 1 && piece.AlongOffsetMm < 1d;
                if (!(skipStartTie && atPanelStart))
                {
                    alongs.Add(HoleInsetMm);
                }

                // El tirante del canto solo lo lleva el TapeS2.
                // Angular, unión y grapas cierran el panel sin ese tirante.
                var atFreeEnd = !skipFreeEndTie
                    && isLast
                    && Math.Abs((piece.AlongOffsetMm + piece.PieceWidthMm) - rightmost) < 1d;
                if (atFreeEnd)
                {
                    alongs.Add(piece.PieceWidthMm - HoleInsetMm);
                }

                // Panel de pie más alto que el hormigón (muro 0,60 con panel 1,20; o apilado
                // curvo): tirantes 350/1150 al borde del panel. Capar a wallHeightMm borraba el de arriba.
                var verticalTop = piece.UpOffsetMm + piece.PieceHeightMm;
                var verticalLimit = wallHeightMm > verticalTop ? wallHeightMm : verticalTop;

                // TapeS3: la madera va por fuera del canto; el panel de pie no tiene agujero
                // interior, así que su tirante a 43,7 mm del extremo se queda.
                PlaceRow(
                    outElements, anchor, idWall, moduleBaseAlongMm + piece.AlongOffsetMm,
                    piece.UpOffsetMm, alongs.ToArray(), heights,
                    false, yawRad, ux, uz, faceSign,
                    verticalLimit, wallThicknessMm, wallLengthMm, piece.PieceWidthMm, tiesBeyondWall, trimStartTie, trimEndTie, trimStartJointMm, trimEndJointMm,
                    keepStartTie, keepEndTie, PanelBackMm(piece.ElementCode));
            }
        }

        private static void PlaceRow(
            List<Atk60ElementPaintItem> outElements,
            Atk60WallPaintAnchor anchor,
            string idWall,
            double alongOriginMm,
            double upOriginMm,
            double[] alongLocal,
            double[] heightsMm,
            bool wingOnLowRow,
            double yawRad,
            double ux,
            double uz,
            double faceSign,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm,
            double moduleLengthMm,
            bool tiesBeyondWall = false,
            bool trimStartTie = false,
            bool trimEndTie = false,
            double trimStartJointMm = 0d,
            double trimEndJointMm = -1d,
            bool keepStartTie = false,
            bool keepEndTie = false,
            double faceGapMm = Atk60FaceInsertion.PanelFaceMm)
        {
            foreach (var local in alongLocal)
            {
                if (local < -1d || local > moduleLengthMm + 1d)
                {
                    continue;
                }

                var alongMm = alongOriginMm + local;
                if (!tiesBeyondWall && (alongMm < -1d || alongMm > wallLengthMm + 1d))
                {
                    continue;
                }

                // TapeS2: el suplemento ya trae su tirante. El del panel
                // anterior, a 44 mm del canto, queda duplicado.
                var endJointMm = trimEndJointMm >= 0d ? trimEndJointMm : wallLengthMm;
                if (trimEndTie && endJointMm > 1d
                    && alongMm > endJointMm - 100d && alongMm < endJointMm + 20d)
                {
                    continue;
                }

                if (trimStartTie && alongMm > trimStartJointMm - 20d && alongMm < trimStartJointMm + 100d)
                {
                    continue;
                }

                // Menos de 0,30: el cierre lo pone el tablón del extremo.
                // El suplemento del TapeS2 sí usa ese tirante de fin de panel, y el panel
                // de pie del TapeS3 también (keepStartTie / keepEndTie).
                if (DroppedAtWallEnd(alongMm, tiesBeyondWall, wallThicknessMm, wallLengthMm)
                    && !(keepStartTie && alongMm < 100d)
                    && !(keepEndTie && alongMm > wallLengthMm - 100d))
                {
                    continue;
                }

                foreach (var height in heightsMm)
                {
                    var wing = wingOnLowRow && height < 50d;
                    var upMm = upOriginMm + height;
                    if (height < 0d || upMm < -1d || upMm > wallHeightMm + 1d)
                    {
                        continue;
                    }

                    var path = wing ? WingPath : PlatePath;
                    var code = wing ? "1920894" : "10443020";
                    var plateUpMm = upMm + (wing ? 10d : 0d);
                    Atk60FaceInsertion.BothFaces(
                        outElements, anchor, idWall, path,
                        alongMm, plateUpMm, yawRad, ux, uz, faceSign,
                        wallHeightMm, wallThicknessMm, wallLengthMm,
                        faceGapMm, 0d, code, "zinc");
                    PlaceBar(
                        outElements, anchor, idWall,
                        alongMm, upMm, yawRad, ux, uz, faceSign,
                        wallHeightMm, wallThicknessMm, wallLengthMm);
                    if (!wing)
                    {
                        continue;
                    }

                    Atk60FaceInsertion.BothFaces(
                        outElements, anchor, idWall, NutPath,
                        alongMm, upMm, yawRad, ux, uz, faceSign,
                        wallHeightMm, wallThicknessMm, wallLengthMm,
                        faceGapMm, 0d, "7238001", "zinc");
                }
            }
        }

        /// <summary>
        /// Espalda del marco del panel (mm desde la cara del hormigón), medida en su GLB
        /// (Content/DesignTools/Atk-60NewGeneration/GLB, Z máx). El visor pinta el panel con
        /// el origen del GLB en la cara y los modelos no tienen todos 120 mm: con la placa fija
        /// a 120 se quedaba metida en el 0,30 (127) y en el 0,90 (135). Sin dato: 120.
        /// </summary>
        private static double PanelBackMm(string elementCode)
        {
            var code = (elementCode ?? string.Empty).Trim();
            if (code.StartsWith("PANEL_", StringComparison.OrdinalIgnoreCase))
            {
                code = code.Substring(6);
            }

            switch (code)
            {
                case "12304211": return 118d;
                case "12454212": return 118d;
                case "12604213": return 121d;
                case "12754120": return 122d;
                case "12904215": return 121d;
                case "24304244": return 128d;
                case "24454243": return 123d;
                case "24604242": return 121d;
                case "24754224": return 127d;
                case "24904240": return 127d;
                case "27304205": return 127d;
                case "27454206": return 120d;
                case "27604207": return 120d;
                case "27754219": return 120d;
                case "27904209": return 135d;
                default: return Atk60FaceInsertion.PanelFaceMm;
            }
        }

        private static void PlaceBar(
            List<Atk60ElementPaintItem> outElements,
            Atk60WallPaintAnchor anchor,
            string idWall,
            double alongMm,
            double upMm,
            double yawRad,
            double ux,
            double uz,
            double faceSign,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm)
        {
            var jointX = anchor.X + (ux * alongMm);
            var jointY = anchor.Y + upMm;
            var jointZ = anchor.Z + (uz * alongMm);
            var mid = wallThicknessMm * 0.5d;
            var primaryYaw = -yawRad + (faceSign < 0d ? Math.PI : 0d);
            Atk60FaceInsertion.OneFace(
                outElements, anchor, idWall, BarPath,
                jointX - (anchor.NormalX * mid),
                jointY,
                jointZ - (anchor.NormalZ * mid),
                primaryYaw,
                0d,
                anchor.NormalX,
                anchor.NormalZ,
                faceSign,
                false,
                alongMm,
                upMm,
                wallHeightMm,
                wallThicknessMm,
                wallLengthMm,
                BarCode(wallThicknessMm),
                "zinc");
        }

        /// <summary>
        /// Limpieza de tirantes de los muros rectos (15/12/2026). Por muro y altura:
        /// 1) un solo tirante por punto (salían duplicados en el mismo sitio, con la placa a 120 y a la
        ///    espalda del marco): se queda la placa más exterior de cada cara;
        /// 2) en un remate entre dos paneles con las caras desfasadas (esquina L) cada cara ponía los suyos y
        ///    salían 3 o 4 seguidos a menos de 150 mm: bastan dos, los de fuera.
        /// Una junta normal lleva uno solo y un panel de 0,30 los tiene a 212 mm: no se tocan.
        /// </summary>
        internal static void Tidy(List<Atk60ElementPaintItem> elements, ISet<string> skipWalls = null)
        {
            if (elements == null || elements.Count == 0)
            {
                return;
            }

            const double sameMm = 2d;
            const double clusterMm = 150d;
            var bars = new List<Atk60ElementPaintItem>();
            foreach (var e in elements)
            {
                if (e != null && IsTieBar(e.ElementCode) && (skipWalls == null || !skipWalls.Contains(e.IdWall ?? string.Empty)))
                {
                    bars.Add(e);
                }
            }

            var remove = new HashSet<Atk60ElementPaintItem>();
            var ensureBothPlates = new List<Atk60ElementPaintItem>();
            foreach (var group in GroupBars(bars))
            {
                group.Sort((a, b) => a.LocalAlongMm.CompareTo(b.LocalAlongMm));
                var points = new List<List<Atk60ElementPaintItem>>();
                foreach (var bar in group)
                {
                    var last = points.Count > 0 ? points[points.Count - 1] : null;
                    if (last != null && Math.Abs(last[0].LocalAlongMm - bar.LocalAlongMm) <= sameMm)
                    {
                        last.Add(bar);
                    }
                    else
                    {
                        points.Add(new List<Atk60ElementPaintItem> { bar });
                    }
                }

                var start = 0;
                while (start < points.Count)
                {
                    var end = start;
                    while (end + 1 < points.Count
                        && points[end + 1][0].LocalAlongMm - points[end][0].LocalAlongMm < clusterMm)
                    {
                        end++;
                    }

                    var valid = end > start ? ValidInCluster(elements, points, start, end) : null;
                    for (var i = start; i <= end; i++)
                    {
                        var drop = valid != null && !valid.Contains(i);
                        for (var k = 0; k < points[i].Count; k++)
                        {
                            if (drop || k > 0)
                            {
                                remove.Add(points[i][k]);
                            }
                        }

                        var first = points[i][0];
                        if (drop)
                        {
                            MarkCompanions(elements, first, remove, true);
                        }
                        else if (points[i].Count > 1)
                        {
                            MarkCompanions(elements, first, remove, false);
                        }

                        if (!drop && end > start)
                        {
                            ensureBothPlates.Add(first);
                        }
                    }

                    start = end + 1;
                }
            }

            // Juan 17/12: en remate con rigidizador basta un tirante. Los de cada panel
            // quedan a remate+~87 mm (>150) y el cluster de arriba no los juntaba.
            DropExtraTiesAcrossRemate(elements, bars, remove);

            if (remove.Count > 0)
            {
                elements.RemoveAll(remove.Contains);
            }

            foreach (var bar in ensureBothPlates)
            {
                MirrorMissingPlate(elements, bar);
            }
        }

        /// <summary>
        /// Un remate: como mucho un tirante por altura (el más centrado). Juan 17/12/2026.
        /// </summary>
        private static void DropExtraTiesAcrossRemate(
            List<Atk60ElementPaintItem> elements,
            List<Atk60ElementPaintItem> bars,
            HashSet<Atk60ElementPaintItem> remove)
        {
            // ±43,7 del canto + margen: antes 55 dejaba fuera algún tirante del panel.
            const double padMm = 90d;
            foreach (var wood in elements)
            {
                if (wood == null || wood.IsEndTape
                    || !string.Equals(wood.ElementCode, "REMATE_WOOD", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var lo = wood.LocalAlongMm - padMm;
                var hi = wood.LocalAlongMm + wood.PieceWidthMm + padMm;
                var wall = wood.IdWall;
                var byUp = new Dictionary<long, List<Atk60ElementPaintItem>>();
                for (var bi = 0; bi < bars.Count; bi++)
                {
                    var bar = bars[bi];
                    if (bar == null || remove.Contains(bar)
                        || !string.Equals(bar.IdWall, wall, StringComparison.Ordinal)
                        || bar.LocalAlongMm < lo || bar.LocalAlongMm > hi)
                    {
                        continue;
                    }

                    var key = (long)Math.Round(bar.LocalUpMm);
                    List<Atk60ElementPaintItem> list;
                    if (!byUp.TryGetValue(key, out list))
                    {
                        list = new List<Atk60ElementPaintItem>();
                        byUp[key] = list;
                    }

                    list.Add(bar);
                }

                var mid = wood.LocalAlongMm + (wood.PieceWidthMm * 0.5d);
                foreach (var list in byUp.Values)
                {
                    if (list.Count <= 1)
                    {
                        continue;
                    }

                    var keep = list[0];
                    var best = Math.Abs(keep.LocalAlongMm - mid);
                    for (var i = 1; i < list.Count; i++)
                    {
                        var d = Math.Abs(list[i].LocalAlongMm - mid);
                        if (d < best)
                        {
                            best = d;
                            keep = list[i];
                        }
                    }

                    for (var i = 0; i < list.Count; i++)
                    {
                        if (ReferenceEquals(list[i], keep))
                        {
                            continue;
                        }

                        remove.Add(list[i]);
                        MarkCompanions(elements, list[i], remove, true);
                    }
                }
            }
        }

        /// <summary>
        /// Remate con las caras desfasadas (esquina): de los tirantes seguidos valen los que en cada cara caen en
        /// un agujero de panel (43,7 mm de su canto) o en la madera del remate, nunca en el cuerpo de un panel.
        /// Así el tirante entra por el remate más pequeño y el agujero del panel de la otra cara (15/12/2026).
        /// </summary>
        private static HashSet<int> ValidInCluster(
            List<Atk60ElementPaintItem> elements,
            List<List<Atk60ElementPaintItem>> points,
            int start,
            int end)
        {
            var wall = points[start][0].IdWall;
            var lo = points[start][0].LocalAlongMm - 1000d;
            var hi = points[end][0].LocalAlongMm + 1000d;
            var panels = new List<Atk60ElementPaintItem>();
            var woods = new List<Atk60ElementPaintItem>();
            foreach (var e in elements)
            {
                if (e == null || !string.Equals(e.IdWall, wall, StringComparison.Ordinal)
                    || e.LocalAlongMm > hi || e.LocalAlongMm + e.PieceWidthMm < lo)
                {
                    continue;
                }

                if (string.Equals(e.ElementType, "Panel", StringComparison.OrdinalIgnoreCase)
                    && (e.ElementCode ?? string.Empty).StartsWith("PANEL_", StringComparison.Ordinal))
                {
                    panels.Add(e);
                }
                else if (string.Equals(e.ElementCode, "REMATE_WOOD", StringComparison.OrdinalIgnoreCase) && !e.IsEndTape)
                {
                    woods.Add(e);
                }
            }

            var scores = new Dictionary<int, int>();
            for (var i = start; i <= end; i++)
            {
                var p = points[i][0].LocalAlongMm;
                var a = FaceFit(p, false, panels, woods);
                var b = FaceFit(p, true, panels, woods);
                // Entra por el agujero de un panel y sale por agujero o por la madera del remate de la otra cara.
                // Madera en las dos caras no vale: no hay agujero que lo sujete (Juan, 15/12/2026).
                if (a == 0 || b == 0 || (a != 3 && b != 3))
                {
                    continue;
                }

                scores[i] = (a == 3 ? 1 : 0) + (b == 3 ? 1 : 0);
            }

            var order = new List<int>(scores.Keys);
            if (order.Count == 0)
            {
                for (var i = start; i <= end; i++)
                {
                    order.Add(i);
                    scores[i] = 0;
                }
            }

            order.Sort((x, y) => scores[y] != scores[x] ? scores[y].CompareTo(scores[x]) : x.CompareTo(y));
            // Nunca dos tirantes a menos de 150 mm: con los paneles unidos (o un remate estrecho) sobra uno.
            var valid = new HashSet<int>();
            foreach (var k in order)
            {
                var p = points[k][0].LocalAlongMm;
                var clash = false;
                foreach (var v in valid)
                {
                    if (Math.Abs(points[v][0].LocalAlongMm - p) < MinTieSpacingMm)
                    {
                        clash = true;
                        break;
                    }
                }

                if (!clash)
                {
                    valid.Add(k);
                }
            }

            return valid;
        }

        /// <summary>Separación mínima entre dos tirantes seguidos (15/12/2026).</summary>
        private const double MinTieSpacingMm = 150d;

        /// <summary>0 = cuerpo de un panel (no vale), 1 = nada, 2 = madera del remate, 3 = agujero de panel.</summary>
        private static int FaceFit(double p, bool mirrored, List<Atk60ElementPaintItem> panels, List<Atk60ElementPaintItem> woods)
        {
            foreach (var w in woods)
            {
                if (w.IsMirrored == mirrored && p > w.LocalAlongMm - 5d && p < w.LocalAlongMm + w.PieceWidthMm + 5d)
                {
                    return 2;
                }
            }

            foreach (var pan in panels)
            {
                if (pan.IsMirrored != mirrored)
                {
                    continue;
                }

                var s = pan.LocalAlongMm;
                var e = s + pan.PieceWidthMm;
                if (p <= s + 1d || p >= e - 1d)
                {
                    continue;
                }

                return Math.Abs(p - (s + HoleInsetMm)) < 3d || Math.Abs(p - (e - HoleInsetMm)) < 3d ? 3 : 0;
            }

            return 1;
        }

        /// <summary>Si el tirante solo tiene placa en una cara (pasa por la madera de la otra), se pone la simétrica.</summary>
        private static void MirrorMissingPlate(List<Atk60ElementPaintItem> elements, Atk60ElementPaintItem bar)
        {
            Atk60ElementPaintItem primary = null;
            Atk60ElementPaintItem opposite = null;
            foreach (var e in elements)
            {
                if (e == null || e.ElementCode != "10443020" || !string.Equals(e.IdWall, bar.IdWall, StringComparison.Ordinal)
                    || !string.Equals(e.ElementType, "Union", StringComparison.OrdinalIgnoreCase)
                    || Math.Abs(e.LocalAlongMm - bar.LocalAlongMm) > 2d || Math.Abs(e.LocalUpMm - bar.LocalUpMm) > 2d)
                {
                    continue;
                }

                if (e.IsMirrored)
                {
                    opposite = e;
                }
                else
                {
                    primary = e;
                }
            }

            var source = primary ?? opposite;
            if (source == null || (primary != null && opposite != null))
            {
                return;
            }

            var d = ((source.X - bar.X) * source.NormalX) + ((source.Z - bar.Z) * source.NormalZ);
            elements.Add(new Atk60ElementPaintItem
            {
                IdWall = source.IdWall,
                ElementType = source.ElementType,
                ElementCode = source.ElementCode,
                Orientation = source.Orientation,
                ImportPath = source.ImportPath,
                Color = source.Color,
                X = source.X - (2d * d * source.NormalX),
                Y = source.Y,
                Z = source.Z - (2d * d * source.NormalZ),
                RotX = source.RotX,
                RotY = source.RotY + Math.PI,
                RotZ = source.RotZ,
                NormalX = -source.NormalX,
                NormalZ = -source.NormalZ,
                FaceSign = -source.FaceSign,
                IsMirrored = !source.IsMirrored,
                WallHeightMm = source.WallHeightMm,
                WallThicknessMm = source.WallThicknessMm,
                WallLengthMm = source.WallLengthMm,
                PieceWidthMm = source.PieceWidthMm,
                PieceHeightMm = source.PieceHeightMm,
                LocalAlongMm = source.LocalAlongMm,
                LocalUpMm = source.LocalUpMm,
                BaseRotZ = source.BaseRotZ,
                UseStrictPose = source.UseStrictPose,
            });
        }

        private static bool IsTieBar(string code)
        {
            if (string.IsNullOrEmpty(code) || code.Length != 6 || !code.StartsWith("230", StringComparison.Ordinal))
            {
                return false;
            }

            for (var i = 3; i < code.Length; i++)
            {
                if (code[i] < '0' || code[i] > '9')
                {
                    return false;
                }
            }

            return true;
        }

        private static IEnumerable<List<Atk60ElementPaintItem>> GroupBars(List<Atk60ElementPaintItem> bars)
        {
            var groups = new Dictionary<string, List<Atk60ElementPaintItem>>();
            foreach (var bar in bars)
            {
                var key = (bar.IdWall ?? string.Empty) + "|" + Math.Round(bar.LocalUpMm);
                List<Atk60ElementPaintItem> list;
                if (!groups.TryGetValue(key, out list))
                {
                    list = new List<Atk60ElementPaintItem>();
                    groups[key] = list;
                }

                list.Add(bar);
            }

            return groups.Values;
        }

        /// <summary>
        /// Placas y tuercas del tirante <paramref name="bar"/>. Con <paramref name="all"/> se quitan todas;
        /// si no, solo las repetidas: por cara se queda la más alejada del eje (la de la espalda del marco).
        /// </summary>
        private static void MarkCompanions(
            List<Atk60ElementPaintItem> elements,
            Atk60ElementPaintItem bar,
            HashSet<Atk60ElementPaintItem> remove,
            bool all)
        {
            var best = new Dictionary<string, Atk60ElementPaintItem>();
            var bestDist = new Dictionary<string, double>();
            foreach (var e in elements)
            {
                if (e == null || ReferenceEquals(e, bar) || !string.Equals(e.IdWall, bar.IdWall, StringComparison.Ordinal))
                {
                    continue;
                }

                var code = e.ElementCode ?? string.Empty;
                if (code != "10443020" && code != "1920894" && code != "7238001")
                {
                    continue;
                }

                if (!string.Equals(e.ElementType, "Union", StringComparison.OrdinalIgnoreCase)
                    || Math.Abs(e.LocalAlongMm - bar.LocalAlongMm) > 2d
                    || Math.Abs(e.LocalUpMm - bar.LocalUpMm) > 15d)
                {
                    continue;
                }

                if (all)
                {
                    remove.Add(e);
                    continue;
                }

                var key = code + "|" + Math.Round(e.NormalX, 2) + "|" + Math.Round(e.NormalZ, 2);
                var dist = Math.Sqrt(((e.X - bar.X) * (e.X - bar.X)) + ((e.Z - bar.Z) * (e.Z - bar.Z)));
                Atk60ElementPaintItem kept;
                if (!best.TryGetValue(key, out kept))
                {
                    best[key] = e;
                    bestDist[key] = dist;
                }
                else if (dist > bestDist[key])
                {
                    remove.Add(kept);
                    best[key] = e;
                    bestDist[key] = dist;
                }
                else
                {
                    remove.Add(e);
                }
            }
        }

        private static string BarCode(double wallThicknessMm)
        {
            var span = wallThicknessMm + 240d + 150d + 100d;
            int step;
            if (span > 2400d)
            {
                step = 2500;
            }
            else if (span <= 500d)
            {
                step = 500;
            }
            else
            {
                step = (int)(Math.Ceiling(span / 100d) * 100d);
            }

            return "230" + (step / 10).ToString("000");
        }

        /// <summary>Tirante a menos de 100 mm del extremo de un muro de menos de 0,30: lo cierra el tablón.</summary>
        private static bool DroppedAtWallEnd(double alongMm, bool tiesBeyondWall, double wallThicknessMm, double wallLengthMm)
        {
            return !tiesBeyondWall
                && wallThicknessMm < 300d
                && (alongMm < 100d || (wallLengthMm > 1d && alongMm > wallLengthMm - 100d));
        }

        /// <summary>
        /// Misma distancia al extremo que el panel vertical de esa longitud:
        /// 550 mm en 2,40 y 2,70; 350 mm en 1,20.
        /// </summary>
        private static double TumbadoAlongInsetMm(int pieceWidthMm)
        {
            if (pieceWidthMm >= 2000)
            {
                return 550d;
            }

            if (pieceWidthMm >= 1000)
            {
                return 350d;
            }

            return HoleInsetMm;
        }

        /// <summary>
        /// Taladros del panel de pie (NEVI p. 9-14): 2,70 → 550 / 2 150; 2,40 → 550 / 1 850;
        /// 1,20 → 350 del pie y 50 de la cabeza (1 150). El 1,20 no es simétrico.
        /// </summary>
        private static double[] VerticalHeights(int pieceHeightMm)
        {
            double fromFoot;
            double fromHead;
            if (pieceHeightMm >= 2000)
            {
                fromFoot = 550d;
                fromHead = 550d;
            }
            else if (pieceHeightMm >= 1000)
            {
                fromFoot = 350d;
                fromHead = 50d;
            }
            else
            {
                return new double[0];
            }

            var top = pieceHeightMm - fromHead;
            if (top <= fromFoot + 1d)
            {
                return new[] { fromFoot };
            }

            return new[] { fromFoot, top };
        }

        private static bool IsTumbado(Modulo270PieceLayout piece)
        {
            return piece != null
                && string.Equals(piece.Orientation, "Tumbado", StringComparison.OrdinalIgnoreCase);
        }

        private static Modulo270PieceLayout Touching(
            IList<Modulo270PieceLayout> pieces,
            Modulo270PieceLayout piece,
            bool below)
        {
            var boundary = below
                ? piece.UpOffsetMm
                : piece.UpOffsetMm + piece.PieceHeightMm;
            for (var i = 0; i < pieces.Count; i++)
            {
                var other = pieces[i];
                if (other == null || ReferenceEquals(other, piece))
                {
                    continue;
                }

                var otherEdge = below
                    ? other.UpOffsetMm + other.PieceHeightMm
                    : other.UpOffsetMm;
                if (Math.Abs(otherEdge - boundary) < 25d)
                {
                    return other;
                }
            }

            return null;
        }

        private static List<double> WallJointTieHeights(double wallHeightMm)
        {
            var found = new List<double>();
            var total = (int)Math.Round(wallHeightMm);
            if (total < 1000)
            {
                return found;
            }

            var full = total / 2700;
            var rest = total - (full * 2700);
            var offset = 0d;
            for (var i = 0; i < full; i++)
            {
                AddPieceTieHeights(found, 2700, offset);
                offset += 2700d;
            }

            if (rest >= 1000)
            {
                AddPieceTieHeights(found, rest, offset);
            }

            return found;
        }

        private static void AddPieceTieHeights(List<double> found, int pieceHeightMm, double offsetMm)
        {
            var heights = VerticalHeights(pieceHeightMm);
            for (var i = 0; i < heights.Length; i++)
            {
                found.Add(offsetMm + heights[i]);
            }
        }
    }
}
