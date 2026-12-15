using Desing.Repositories.RepositoryAtk60.ModulosATK60;
using Desing.Repositories.RepositoryCommun;
using System;
using System.Collections.Generic;

namespace Desing.Repositories.Repository_Desing_2.Atk60
{
    /// <summary>
    /// Grapa fija en las juntas y grapa regulable en el remate de madera.
    /// </summary>
    internal static class PanelClamp
    {
        private const string FixedPath = "../../Content/DesignTools/Stl/ATK60/10004220.stl";
        private const string FixedCode = "10004220";
        private const string AdjustablePath = "../../Content/DesignTools/Stl/ATK60/10000221.stl";
        private const string AdjustableCode = "10000221";
        private const string AdjustableSlidePath = "../../Content/DesignTools/Stl/ATK60/10000221-2.stl";
        private const string AdjustableSlideCode = "10000221B";

        internal static void PlaceOnModule(
            List<Atk60ElementPaintItem> outElements,
            Modulo270Layout layout,
            Atk60WallPaintAnchor anchor,
            double moduleBaseAlongMm,
            double moduleLengthMm,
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
            bool suppressModuleEndJoint = false,
            bool clampStackedSeams = false)
        {
            var pieces = layout.Pieces;
            for (var pi = 0; pi < pieces.Count; pi++)
            {
                var piece = pieces[pi];
                var tumbado = string.Equals(piece.Orientation, "Tumbado", StringComparison.OrdinalIgnoreCase);
                if (!tumbado)
                {
                    if (clampStackedSeams && piece.UpOffsetMm > 1d)
                    {
                        PlaceStackedSeam(
                            outElements, piece, anchor, moduleBaseAlongMm,
                            yawRad, ux, uz, faceSign,
                            wallHeightMm, wallThicknessMm, wallLengthMm, idWall);
                    }

                    var localJoint = piece.AlongOffsetMm + piece.PieceWidthMm;
                    if (suppressModuleEndJoint && Math.Abs(localJoint - moduleLengthMm) < 25d)
                    {
                        continue;
                    }

                    if (!IsInternalJoint(pieces, pi, localJoint, moduleLengthMm, moduleIndex, countInWall, moduleBaseAlongMm, wallLengthMm))
                    {
                        continue;
                    }

                    var alongMm = moduleBaseAlongMm + localJoint;
                    // De pie: estaciones del panel (1,20 → 200/800), no del hormigón
                    // más bajo. Capar al muro dejaba las grapas abajo, como tumbado.
                    var heights = VerticalHeightsMm(piece.PieceHeightMm);
                    for (var hi = 0; hi < heights.Length; hi++)
                    {
                        var upMm = piece.UpOffsetMm + heights[hi];
                        Atk60FaceInsertion.BothFaces(
                            outElements, anchor, idWall, FixedPath,
                            alongMm, upMm, yawRad, ux, uz, faceSign,
                            wallHeightMm, wallThicknessMm, wallLengthMm,
                            Atk60FaceInsertion.PanelFaceMm, 0d, FixedCode, "zinc");
                    }
                }
                else
                {
                    // Sin panel debajo no hay junta: la grapa no se deja en el canto libre.
                    var panelBelow = piece.UpOffsetMm > 1d && PieceBelow(pieces, piece);
                    if (panelBelow)
                    {
                        // El lado largo es el ancho: 2,70, 2,40 o 1,20. Mismas estaciones que de pie.
                        var seamAlong = VerticalHeightsMm(piece.PieceWidthMm);
                        for (var si = 0; si < seamAlong.Length; si++)
                        {
                            var local = seamAlong[si];
                            if (local < 80d || local > piece.PieceWidthMm - 80d)
                            {
                                continue;
                            }

                            var seamAlongMm = moduleBaseAlongMm + piece.AlongOffsetMm + local;
                            if (seamAlongMm < 30d || seamAlongMm > wallLengthMm - 30d)
                            {
                                continue;
                            }

                            Atk60FaceInsertion.BothFaces(
                                outElements, anchor, idWall, FixedPath,
                                seamAlongMm, piece.UpOffsetMm, yawRad, ux, uz, faceSign,
                                wallHeightMm, wallThicknessMm, wallLengthMm,
                                Atk60FaceInsertion.PanelFaceMm, -Math.PI * 0.5, FixedCode, "zinc");
                        }
                    }

                    var endJoint = piece.AlongOffsetMm + piece.PieceWidthMm;
                    if (suppressModuleEndJoint && Math.Abs(endJoint - moduleLengthMm) < 25d)
                    {
                        continue;
                    }

                    if (IsInternalJoint(pieces, pi, endJoint, moduleLengthMm, moduleIndex, countInWall, moduleBaseAlongMm, wallLengthMm))
                    {
                        var heights = VerticalHeightsMm(piece.PieceHeightMm);
                        for (var hi = 0; hi < heights.Length; hi++)
                        {
                            Atk60FaceInsertion.BothFaces(
                                outElements, anchor, idWall, FixedPath,
                                moduleBaseAlongMm + endJoint,
                                piece.UpOffsetMm + heights[hi],
                                yawRad, ux, uz, faceSign,
                                wallHeightMm, wallThicknessMm, wallLengthMm,
                                Atk60FaceInsertion.PanelFaceMm, 0d, FixedCode, "zinc");
                        }
                    }
                }
            }
        }

        /// <summary>
        /// Junta horizontal entre un panel de pie apilado y el de debajo (módulo estrecho, muro curvo):
        /// grapas fijas giradas 90° en la junta, a 200 mm de cada canto (NEVI 3.1.2; el rigidizador va al
        /// centro). Panel de menos de 0,60: una, a un cuarto del ancho.
        /// </summary>
        private static void PlaceStackedSeam(
            List<Atk60ElementPaintItem> outElements,
            Modulo270PieceLayout piece,
            Atk60WallPaintAnchor anchor,
            double moduleBaseAlongMm,
            double yawRad,
            double ux,
            double uz,
            double faceSign,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm,
            string idWall)
        {
            var width = (double)piece.PieceWidthMm;
            var locals = width >= 600d ? new[] { 200d, width - 200d } : new[] { width * 0.25d };
            for (var i = 0; i < locals.Length; i++)
            {
                Atk60FaceInsertion.BothFaces(
                    outElements, anchor, idWall, FixedPath,
                    moduleBaseAlongMm + piece.AlongOffsetMm + locals[i], piece.UpOffsetMm,
                    yawRad, ux, uz, faceSign,
                    wallHeightMm, wallThicknessMm, wallLengthMm,
                    Atk60FaceInsertion.PanelFaceMm, -Math.PI * 0.5, FixedCode, "zinc");
            }
        }

        /// <summary>
        /// Grapa fija en la junta del TapeS2. Ese canto queda fuera del muro,
        /// así que la junta entre módulos no la ve PlaceOnModule.
        /// </summary>
        internal static void PlaceBeyondWall(
            List<Atk60ElementPaintItem> outElements,
            Atk60WallPaintAnchor anchor,
            string idWall,
            double alongMm,
            Modulo270Layout layout,
            double yawRad,
            double ux,
            double uz,
            double faceSign,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm)
        {
            if (layout == null || layout.Pieces == null)
            {
                return;
            }

            for (var pi = 0; pi < layout.Pieces.Count; pi++)
            {
                var piece = layout.Pieces[pi];
                if (string.Equals(piece.Orientation, "Tumbado", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var heights = VerticalHeightsMm(piece.PieceHeightMm);
                for (var hi = 0; hi < heights.Length; hi++)
                {
                    Atk60FaceInsertion.BothFaces(
                        outElements, anchor, idWall, FixedPath,
                        alongMm, piece.UpOffsetMm + heights[hi], yawRad, ux, uz, faceSign,
                        wallHeightMm, wallThicknessMm, wallLengthMm,
                        Atk60FaceInsertion.PanelFaceMm, 0d, FixedCode, "zinc");
                }
            }
        }

        /// <summary>
        /// Grapa regulable del remate. La madera no pasa de 0,15.
        /// El 600 es el recorrido de la grapa, no un permiso para alargar el tablón.
        /// </summary>
        /// <summary>
        /// Dos remates seguidos en la misma cara (p. ej. los dos tablones de la cara interior de una esquina)
        /// son un solo tablón: una grapa variable de punta a punta. Cada uno ponía la suya y en el canto común
        /// coincidían la deslizante de uno y el cuerpo del otro, girados: se quitan esas dos (15/12/2026).
        /// </summary>
        internal static void MergeContiguousRemateClamps(List<Atk60ElementPaintItem> elements)
        {
            if (elements == null || elements.Count == 0)
            {
                return;
            }

            var woods = new List<Atk60ElementPaintItem>();
            foreach (var e in elements)
            {
                if (e != null && !e.IsEndTape && e.PieceWidthMm > 1d
                    && string.Equals(e.ElementCode, "REMATE_WOOD", StringComparison.OrdinalIgnoreCase))
                {
                    woods.Add(e);
                }
            }

            var seams = new List<Atk60ElementPaintItem>();
            for (var i = 0; i < woods.Count; i++)
            {
                for (var j = 0; j < woods.Count; j++)
                {
                    var a = woods[i];
                    var b = woods[j];
                    if (i == j || a.IsMirrored != b.IsMirrored || !string.Equals(a.IdWall, b.IdWall, StringComparison.Ordinal))
                    {
                        continue;
                    }

                    if (Math.Abs((a.LocalAlongMm + a.PieceWidthMm) - b.LocalAlongMm) <= 3d)
                    {
                        seams.Add(b);
                    }
                }
            }

            if (seams.Count == 0)
            {
                return;
            }

            elements.RemoveAll(e =>
            {
                if (e == null || (e.ElementCode != AdjustableCode && e.ElementCode != AdjustableSlideCode))
                {
                    return false;
                }

                foreach (var b in seams)
                {
                    if (e.IsMirrored == b.IsMirrored
                        && string.Equals(e.IdWall, b.IdWall, StringComparison.Ordinal)
                        && Math.Abs(e.LocalAlongMm - b.LocalAlongMm) <= 3d)
                    {
                        return true;
                    }
                }

                return false;
            });
        }

        internal static void PlaceOnEndFiller(
            List<Atk60ElementPaintItem> outElements,
            Atk60WallPaintAnchor anchor,
            string idWall,
            double startAlongMm,
            double fillerLengthMm,
            double yawRad,
            double ux,
            double uz,
            double faceSign,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm,
            bool showPrimary = true,
            bool showOpposite = true,
            bool uprightOnOppositeFace = false)
        {
            if (fillerLengthMm < 10d || fillerLengthMm > 600d || (!showPrimary && !showOpposite))
            {
                return;
            }

            var heights = EndFillerHeightsMm(wallHeightMm);
            var slideAlongMm = startAlongMm + fillerLengthMm;
            for (var hi = 0; hi < heights.Length; hi++)
            {
                Atk60FaceInsertion.BothFaces(
                    outElements, anchor, idWall, AdjustablePath,
                    startAlongMm, heights[hi], yawRad, ux, uz, faceSign,
                    wallHeightMm, wallThicknessMm, wallLengthMm,
                    Atk60FaceInsertion.PanelFaceMm, 0d, AdjustableCode, "zinc",
                    uprightOnOppositeFace, showPrimary, showOpposite);
                Atk60FaceInsertion.BothFaces(
                    outElements, anchor, idWall, AdjustableSlidePath,
                    slideAlongMm, heights[hi], yawRad, ux, uz, faceSign,
                    wallHeightMm, wallThicknessMm, wallLengthMm,
                    Atk60FaceInsertion.PanelFaceMm, 0d, AdjustableSlideCode, "zinc",
                    uprightOnOppositeFace, showPrimary, showOpposite);
            }
        }

        private static bool PieceBelow(List<Modulo270PieceLayout> pieces, Modulo270PieceLayout piece)
        {
            if (pieces == null || piece == null)
            {
                return false;
            }

            var bottom = piece.UpOffsetMm;
            var start = piece.AlongOffsetMm;
            var end = start + piece.PieceWidthMm;
            for (var i = 0; i < pieces.Count; i++)
            {
                var other = pieces[i];
                if (other == null || ReferenceEquals(other, piece))
                {
                    continue;
                }

                var otherTop = other.UpOffsetMm + other.PieceHeightMm;
                if (Math.Abs(otherTop - bottom) > 25d)
                {
                    continue;
                }

                var otherStart = other.AlongOffsetMm;
                var otherEnd = otherStart + other.PieceWidthMm;
                if (otherEnd > start + 25d && otherStart < end - 25d)
                {
                    return true;
                }
            }

            return false;
        }

        private static bool IsInternalJoint(
            List<Modulo270PieceLayout> pieces,
            int pieceIndex,
            double localJointMm,
            double moduleLengthMm,
            int moduleIndex,
            int countInWall,
            double moduleBaseAlongMm,
            double wallLengthMm)
        {
            var alongMm = moduleBaseAlongMm + localJointMm;
            if (alongMm < 30d || alongMm > wallLengthMm - 30d)
            {
                return false;
            }

            for (var i = 0; i < pieces.Count; i++)
            {
                if (i == pieceIndex)
                {
                    continue;
                }

                if (Math.Abs(pieces[i].AlongOffsetMm - localJointMm) < 25d)
                {
                    return true;
                }
            }

            return moduleIndex < countInWall && Math.Abs(localJointMm - moduleLengthMm) < 25d;
        }

        /// <summary>
        /// Alturas de la junta vertical normal. Compensación, escuadra G
        /// y la grapa de más junto a la esquina: agente-grapas-atk60.md.
        /// </summary>
        private static double[] VerticalHeightsMm(int pieceHeightMm)
        {
            if (pieceHeightMm >= 2500)
            {
                // NEVI 3.1.1 y Desing antiguo (cm 45, 135, 225).
                // No usar 550 ni 2150: ahí está el tirante y la grapa choca.
                return new[] { 450d, 1350d, 2250d };
            }

            if (pieceHeightMm >= 2000)
            {
                // 2,40 m: dos grapas. El tirante va a 550 y 1850.
                return new[] { 400d, 2000d };
            }

            if (pieceHeightMm >= 1000)
            {
                // 1,20 m: dos grapas. El tirante va a 350 y 1150 (NEVI p. 12).
                return new[] { 200d, 800d };
            }

            // Por debajo de 1,20 también dos: una cerca del pie y otra de la cabeza.
            return TwoUnions(pieceHeightMm);
        }

        private static double[] TwoUnions(double heightMm)
        {
            if (heightMm < 80d)
            {
                return new[] { Math.Max(20d, heightMm * 0.5) };
            }

            var low = Math.Min(200d, heightMm * 0.3);
            var high = heightMm - low;
            if (high < low + 60d)
            {
                low = heightMm * 0.3;
                high = heightMm * 0.7;
            }

            return new[] { low, high };
        }

        private static double[] EndFillerHeightsMm(double wallHeightMm)
        {
            var height = (int)Math.Round(wallHeightMm);
            if (height < 200)
            {
                return new double[0];
            }

            var found = new List<double>();
            var n = (height + 299) / 2700;
            var rest = height - (2700 * n);
            var baseMm = 0;
            for (var i = 0; i < n; i++)
            {
                AddHeight(found, baseMm + 450d, height);
                AddHeight(found, baseMm + 1350d, height);
                AddHeight(found, baseMm + 2250d, height);
                baseMm += 2700;
            }

            if (rest > 0 && rest <= 1200)
            {
                AddHeight(found, baseMm + 200d, height);
                AddHeight(found, baseMm + 700d, height);
            }
            else if (rest > 1200 && rest <= 2400)
            {
                AddHeight(found, baseMm + 450d, height);
                AddHeight(found, baseMm + 1900d, height);
            }

            return found.ToArray();
        }

        private static void AddHeight(List<double> found, double upMm, int wallHeightMm)
        {
            if (upMm >= 10d && upMm <= wallHeightMm)
            {
                found.Add(upMm);
            }
        }
    }
}
