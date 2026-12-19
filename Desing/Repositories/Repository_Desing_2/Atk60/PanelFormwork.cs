using Desing.Repositories.RepositoryAtk60.ModulosATK60;
using Desing.Repositories.RepositoryCommun;
using System;
using System.Collections.Generic;

namespace Desing.Repositories.Repository_Desing_2.Atk60
{
    /// <summary>
    /// Encofrado de paneles. Las dos caras del muro.
    /// </summary>
    internal static class PanelFormwork
    {
        internal static void Place(
            List<Atk60ElementPaintItem> outElements,
            Modulo270PieceLayout piece,
            Modulo270Layout layout,
            int pieceIndex,
            Atk60WallPaintAnchor anchor,
            string idWall,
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
            bool showPrimary = true,
            bool showOpposite = true)
        {
            var renderYawRad = -yawRad;
            var alongMm = moduleBaseAlongMm + piece.AlongOffsetMm;
            var baseX = anchor.X + (ux * alongMm);
            var isTumbado = string.Equals(piece.Orientation, "Tumbado", StringComparison.OrdinalIgnoreCase);
            var baseY = anchor.Y + piece.UpOffsetMm + (isTumbado ? piece.PieceHeightMm : 0d);
            var baseZ = anchor.Z + (uz * alongMm);
            var faceIsRightSide = faceSign < 0d;
            // El 2,70 tumbado tiene taladros simétricos (550 y 2 150): girarlo 180°
            // en la cara opuesta los deja enfrente. El 1,20 (550) y el 2,40 (550,
            // 1 350 y 2 150) no: ese giro manda el taladro a 650 / 1 050 / 1 850 y
            // el tirante no cruza. Esas piezas conservan el sentido del largo.
            var keepAlong = isTumbado && piece.PieceWidthMm != 2700;

            if (keepAlong)
            {
                if (showPrimary)
                {
                    PlaceAlongFace(
                        outElements, piece, layout, pieceIndex, anchor, idWall,
                        baseX, baseZ, anchor.NormalX, anchor.NormalZ, anchor.FaceSign, false,
                        ux, uz, moduleLengthMm, moduleIndex, countInWall,
                        wallHeightMm, wallThicknessMm, wallLengthMm, alongMm);
                }

                if (showOpposite)
                {
                    PlaceAlongFace(
                        outElements, piece, layout, pieceIndex, anchor, idWall,
                        baseX - (anchor.NormalX * wallThicknessMm),
                        baseZ - (anchor.NormalZ * wallThicknessMm),
                        -anchor.NormalX, -anchor.NormalZ, -anchor.FaceSign, true,
                        ux, uz, moduleLengthMm, moduleIndex, countInWall,
                        wallHeightMm, wallThicknessMm, wallLengthMm, alongMm);
                }

                return;
            }

            var primaryX = baseX + (faceIsRightSide ? ux * piece.PieceWidthMm : 0d);
            var primaryZ = baseZ + (faceIsRightSide ? uz * piece.PieceWidthMm : 0d);
            var primaryRotY = renderYawRad + (faceIsRightSide ? Math.PI : 0d);
            var oppositeBaseX = baseX - (anchor.NormalX * wallThicknessMm);
            var oppositeBaseZ = baseZ - (anchor.NormalZ * wallThicknessMm);
            var oppositeX = oppositeBaseX + (!faceIsRightSide ? ux * piece.PieceWidthMm : 0d);
            var oppositeZ = oppositeBaseZ + (!faceIsRightSide ? uz * piece.PieceWidthMm : 0d);
            var oppositeRotY = renderYawRad + (!faceIsRightSide ? Math.PI : 0d);

            if (showPrimary)
            {
                outElements.Add(Create(
                    piece, layout, pieceIndex, anchor, idWall,
                    primaryX, baseY, primaryZ, anchor.RotX, primaryRotY, anchor.RotZ,
                    anchor.NormalX, anchor.NormalZ, anchor.FaceSign, false,
                    moduleLengthMm, moduleIndex, countInWall,
                    wallHeightMm, wallThicknessMm, wallLengthMm,
                    alongMm));
            }

            if (!showOpposite)
            {
                return;
            }

            outElements.Add(Create(
                piece, layout, pieceIndex, anchor, idWall,
                oppositeX, baseY, oppositeZ, anchor.RotX, oppositeRotY, anchor.RotZ,
                -anchor.NormalX, -anchor.NormalZ, -anchor.FaceSign, true,
                moduleLengthMm, moduleIndex, countInWall,
                wallHeightMm, wallThicknessMm, wallLengthMm,
                alongMm));
        }

        /// <summary>
        /// Tumbado cuyo taladro no es simétrico: el largo local sigue el eje del muro
        /// en las dos caras. La cara cuyo espesor no sale hacia fuera se voltea sobre
        /// ese eje (queda cabeza abajo) y el origen baja al pie de la pieza.
        /// </summary>
        private static void PlaceAlongFace(
            List<Atk60ElementPaintItem> outElements,
            Modulo270PieceLayout piece,
            Modulo270Layout layout,
            int pieceIndex,
            Atk60WallPaintAnchor anchor,
            string idWall,
            double faceX,
            double faceZ,
            double normalX,
            double normalZ,
            double faceSign,
            bool mirrored,
            double ux,
            double uz,
            double moduleLengthMm,
            int moduleIndex,
            int countInWall,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm,
            double alongMm)
        {
            // Ejes locales en mundo: X = U × N, Y = U (largo), Z = N (espesor hacia fuera).
            var localXx = 0d;
            var localXy = (uz * normalX) - (ux * normalZ);
            var localXz = 0d;
            var upright = localXy < 0d;
            var y = anchor.Y + piece.UpOffsetMm + (upright ? piece.PieceHeightMm : 0d);
            double rotX;
            double rotY;
            double rotZ;
            EulerXyzFromBasis(
                localXx, localXy, localXz,
                ux, 0d, uz,
                normalX, 0d, normalZ,
                out rotX, out rotY, out rotZ);
            outElements.Add(Create(
                piece, layout, pieceIndex, anchor, idWall,
                faceX, y, faceZ, rotX, rotY, rotZ - piece.BaseRotZ,
                normalX, normalZ, faceSign, mirrored,
                moduleLengthMm, moduleIndex, countInWall,
                wallHeightMm, wallThicknessMm, wallLengthMm,
                alongMm));
        }

        /// <summary>
        /// Euler XYZ de Three.js a partir de los ejes locales ya girados.
        /// </summary>
        private static void EulerXyzFromBasis(
            double xx, double xy, double xz,
            double yx, double yy, double yz,
            double zx, double zy, double zz,
            out double ex, out double ey, out double ez)
        {
            var m13 = zx;
            if (m13 > 1d)
            {
                m13 = 1d;
            }
            else if (m13 < -1d)
            {
                m13 = -1d;
            }

            ey = Math.Asin(m13);
            if (Math.Abs(m13) < 0.9999999d)
            {
                ex = Math.Atan2(-zy, zz);
                ez = Math.Atan2(-yx, xx);
            }
            else
            {
                ex = Math.Atan2(yz, yy);
                ez = 0d;
            }
        }

        private static Atk60ElementPaintItem Create(
            Modulo270PieceLayout piece,
            Modulo270Layout layout,
            int pieceIndex,
            Atk60WallPaintAnchor anchor,
            string idWall,
            double x,
            double y,
            double z,
            double rotX,
            double rotY,
            double rotZ,
            double normalX,
            double normalZ,
            double faceSign,
            bool mirrored,
            double moduleLengthMm,
            int moduleIndex,
            int countInWall,
            double wallHeightMm,
            double wallThicknessMm,
            double wallLengthMm,
            double alongMm)
        {
            return new Atk60ElementPaintItem
            {
                IdWall = !string.IsNullOrWhiteSpace(idWall) ? idWall : anchor.IdWall,
                ElementType = "Panel",
                ElementCode = piece.ElementCode,
                Orientation = piece.Orientation,
                ImportPath = piece.ImportPath,
                Color = "frame-yellow",
                X = x,
                Y = y,
                Z = z,
                RotX = rotX,
                RotY = rotY,
                RotZ = rotZ,
                NormalX = normalX,
                NormalZ = normalZ,
                FaceSign = faceSign,
                IsMirrored = mirrored,
                ModuleLengthMm = moduleLengthMm,
                ModuleIndex = moduleIndex,
                ModuleCountInWall = countInWall,
                WallHeightMm = wallHeightMm,
                WallThicknessMm = wallThicknessMm,
                WallLengthMm = wallLengthMm,
                PieceWidthMm = piece.PieceWidthMm,
                PieceHeightMm = piece.PieceHeightMm,
                LocalAlongMm = alongMm,
                LocalUpMm = piece.UpOffsetMm,
                InsertOffsetX = piece.InsertOffsetX,
                InsertOffsetY = piece.InsertOffsetY,
                InsertOffsetZ = piece.InsertOffsetZ,
                BaseRotX = piece.BaseRotX,
                BaseRotY = piece.BaseRotY,
                BaseRotZ = piece.BaseRotZ,
                UseStrictPose = piece.UseStrictPose,
                PieceIndexInModule = pieceIndex + 1,
                PieceCountInModule = layout.Pieces.Count,
                CatalogHeightMm = layout.CatalogHeightMm,
            };
        }
    }
}
