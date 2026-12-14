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
                    var tumbadoAlongs = new[] { alongInset, piece.PieceWidthMm - alongInset };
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
