using Desing.Repositories.RepositoryAtk60;
using Desing.Repositories.RepositoryCommun;
using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace Desing.Repositories.Repository_Desing_2.Atk60
{
    /// <summary>
    /// US 15/12/2026: todo remate entre paneles lleva rigidizadores horizontales en su cara. Es el conjunto
    /// de la esquina regulable (LCornerFormwork.PlaceAlongFaceStiffeners): 1850162 tumbado a lo largo de la
    /// cara, centrado en el remate, y fijador 1850164 + placa 10443020 a ±200 mm, a las alturas del manual
    /// (2,70 → 900 / 1800; 2,40 → 800 / 1600; 1,20 → 600). Si el remate está en la zona de una esquina, solo
    /// en su cara exterior. Se pone al final, sobre los remates que quedan (las esquinas rehacen tablones).
    /// </summary>
    internal static class RemateStiffener
    {
        private const string StiffPath = "../../Content/DesignTools/Stl/ATK60/1850162.stl";
        private const string StiffCode = "1850162";
        private const string FixerPath = "../../Content/DesignTools/Stl/ATK60/1850164.stl";
        private const string FixerCode = "1850164";
        private const string PlatePath = "../../Content/DesignTools/Stl/ATK60/10443020.stl";
        private const string PlateCode = "10443020";
        private const double FixerOffsetMm = 200d;
        /// <summary>Remate a menos de esto (centro) del extremo unido a otro muro: es de esquina.</summary>
        private const double CornerZoneMm = 1000d;

        internal static void Place(Atk60ThreeJsPaintPayload payload, List<Desing2FormworkWallDto> walls)
        {
            if (payload == null || payload.Elements == null || payload.Walls == null || walls == null)
            {
                return;
            }

            var anchors = new Dictionary<string, Atk60WallPaintAnchor>(StringComparer.Ordinal);
            foreach (var a in payload.Walls)
            {
                if (a != null && !string.IsNullOrEmpty(a.IdWall) && !anchors.ContainsKey(a.IdWall))
                {
                    anchors[a.IdWall] = a;
                }
            }

            var dtos = new Dictionary<string, Desing2FormworkWallDto>(StringComparer.Ordinal);
            foreach (var w in walls)
            {
                var id = WallKey(w);
                if (!string.IsNullOrEmpty(id) && !dtos.ContainsKey(id))
                {
                    dtos[id] = w;
                }
            }

            var remates = new List<Atk60ElementPaintItem>();
            foreach (var e in payload.Elements)
            {
                if (e != null && !e.IsEndTape && e.PieceWidthMm > 1d
                    && string.Equals(e.ElementType, "Remate", StringComparison.OrdinalIgnoreCase)
                    && string.Equals(e.ElementCode, "REMATE_WOOD", StringComparison.OrdinalIgnoreCase))
                {
                    remates.Add(e);
                }
            }

            var added = new List<Atk60ElementPaintItem>();
            var done = new HashSet<string>(StringComparer.Ordinal);
            foreach (var remate in remates)
            {
                Atk60WallPaintAnchor anchor;
                Desing2FormworkWallDto wall;
                if (!anchors.TryGetValue(remate.IdWall ?? string.Empty, out anchor)
                    || !dtos.TryGetValue(remate.IdWall ?? string.Empty, out wall))
                {
                    continue;
                }

                var nLen = Math.Sqrt((anchor.NormalX * anchor.NormalX) + (anchor.NormalZ * anchor.NormalZ));
                if (nLen < 1e-6)
                {
                    continue;
                }

                var anx = anchor.NormalX / nLen;
                var anz = anchor.NormalZ / nLen;
                // Solo remates de cara (no el relleno de escalón de la esquina, que mira de canto).
                var inx = remate.NormalX;
                var inz = remate.NormalZ;
                if (Math.Abs(inx) + Math.Abs(inz) > 0.5d && Math.Abs((inx * anx) + (inz * anz)) < 0.9d)
                {
                    continue;
                }

                var mirrored = remate.IsMirrored;
                var faceNx = mirrored ? -anx : anx;
                var faceNz = mirrored ? -anz : anz;
                var centerAlong = remate.LocalAlongMm + (remate.PieceWidthMm * 0.5d);
                var key = remate.IdWall + "|" + (mirrored ? "o" : "p") + "|" + Math.Round(centerAlong / 20d);
                if (!done.Add(key) || HasAlongFaceStiffener(payload.Elements, remate.IdWall, centerAlong, mirrored))
                {
                    continue;
                }

                if (IsInteriorCornerFace(wall, anchor, anchors, centerAlong, faceNx, faceNz))
                {
                    continue;
                }

                AddSet(added, wall, anchor, remate.IdWall, centerAlong, !mirrored, mirrored);
            }

            payload.Elements.AddRange(added);
        }

        private static void AddSet(
            List<Atk60ElementPaintItem> outElements,
            Desing2FormworkWallDto wall,
            Atk60WallPaintAnchor anchor,
            string idWall,
            double centerAlong,
            bool showPrimary,
            bool showOpposite)
        {
            var attrs = wall.Attributes;
            var yaw = Atk60FaceInsertion.NormalizeYawToRad(anchor.RotY);
            var ux = Math.Cos(yaw);
            var uz = Math.Sin(yaw);
            var heightMm = Atk60FaceInsertion.ResolveWallHeightMm(attrs);
            var thicknessMm = Atk60FaceInsertion.ResolveWallThicknessMm(attrs);
            var lengthMm = Atk60FaceInsertion.ResolveWallLengthMm(attrs);
            var up = 0d;
            foreach (var band in Bands(heightMm))
            {
                foreach (var h in LCornerFormwork.AlongFaceStiffenerHeightsMm(band))
                {
                    var upMm = up + h;
                    Piece(outElements, anchor, idWall, StiffPath, StiffCode, "blue", centerAlong, upMm, yaw, ux, uz,
                        heightMm, thicknessMm, lengthMm, Atk60FaceInsertion.PanelFaceMm, showPrimary, showOpposite);
                    for (var side = -1; side <= 1; side += 2)
                    {
                        var at = centerAlong + (side * FixerOffsetMm);
                        Piece(outElements, anchor, idWall, FixerPath, FixerCode, "blue", at, upMm, yaw, ux, uz,
                            heightMm, thicknessMm, lengthMm, Atk60FaceInsertion.PanelFaceMm, showPrimary, showOpposite);
                        Piece(outElements, anchor, idWall, PlatePath, PlateCode, "zinc", at, upMm, yaw, ux, uz,
                            heightMm, thicknessMm, lengthMm, Atk60FaceInsertion.StiffenerPlateFaceMm, showPrimary, showOpposite);
                    }
                }

                up += band;
            }
        }

        private static void Piece(
            List<Atk60ElementPaintItem> outElements,
            Atk60WallPaintAnchor anchor,
            string idWall,
            string path,
            string code,
            string color,
            double alongMm,
            double upMm,
            double yaw,
            double ux,
            double uz,
            double heightMm,
            double thicknessMm,
            double lengthMm,
            double faceGapMm,
            bool showPrimary,
            bool showOpposite)
        {
            var first = outElements.Count;
            Atk60FaceInsertion.BothFaces(
                outElements, anchor, idWall, path,
                alongMm, upMm, yaw, ux, uz, anchor.FaceSign,
                heightMm, thicknessMm, lengthMm,
                faceGapMm, Math.PI * 0.5d, code, color,
                false, showPrimary, showOpposite);
            for (var k = first; k < outElements.Count; k++)
            {
                outElements[k].Orientation = LCornerFormwork.AlongFaceOrientation;
            }
        }

        /// <summary>Bandas de panel de abajo arriba: 2,70 enteras y el resto en 1,20 / 2,40 / 2,70.</summary>
        private static List<int> Bands(double heightMm)
        {
            var bands = new List<int>();
            var rest = heightMm;
            while (rest > 2700d + 1d)
            {
                bands.Add(2700);
                rest -= 2700d;
            }

            bands.Add(rest <= 1200d + 1d ? 1200 : rest <= 2400d + 1d ? 2400 : 2700);
            return bands;
        }

        private static bool HasAlongFaceStiffener(List<Atk60ElementPaintItem> items, string idWall, double along, bool mirrored)
        {
            foreach (var e in items)
            {
                if (e != null && e.ElementCode == StiffCode && e.IsMirrored == mirrored
                    && string.Equals(e.IdWall, idWall, StringComparison.Ordinal)
                    && string.Equals(e.Orientation, LCornerFormwork.AlongFaceOrientation, StringComparison.Ordinal)
                    && Math.Abs(e.LocalAlongMm - along) < 150d)
                {
                    return true;
                }
            }

            return false;
        }

        /// <summary>
        /// Remate en la zona de un extremo unido a otro muro y en la cara que mira a ese muro: cara interior
        /// de la esquina. Ahí no se pone.
        /// </summary>
        private static bool IsInteriorCornerFace(
            Desing2FormworkWallDto wall,
            Atk60WallPaintAnchor anchor,
            Dictionary<string, Atk60WallPaintAnchor> anchors,
            double centerAlong,
            double faceNx,
            double faceNz)
        {
            if (anchor.Debug == null)
            {
                return false;
            }

            var attrs = wall.Attributes;
            var yaw = Atk60FaceInsertion.NormalizeYawToRad(anchor.RotY);
            var ux = Math.Cos(yaw);
            var uz = Math.Sin(yaw);
            var self = WallKey(wall);
            for (var end = 0; end < 2; end++)
            {
                var conn = Connection(attrs, end == 0 ? "_Idconnection_1" : "_Idconnection_2");
                var otherId = OtherWallId(conn, self);
                Atk60WallPaintAnchor other;
                if (otherId == null || !anchors.TryGetValue(otherId, out other) || other.Debug == null)
                {
                    continue;
                }

                var px = end == 0 ? anchor.Debug.StartX : anchor.Debug.EndX;
                var pz = end == 0 ? anchor.Debug.StartZ : anchor.Debug.EndZ;
                var endAlong = ((px - anchor.X) * ux) + ((pz - anchor.Z) * uz);
                if (Math.Abs(centerAlong - endAlong) > CornerZoneMm)
                {
                    continue;
                }

                var midX = (other.Debug.StartX + other.Debug.EndX) * 0.5d;
                var midZ = (other.Debug.StartZ + other.Debug.EndZ) * 0.5d;
                if (((midX - px) * faceNx) + ((midZ - pz) * faceNz) > 0d)
                {
                    return true;
                }
            }

            return false;
        }

        private static string Connection(AttributesList attrs, string key)
        {
            if (attrs == null)
            {
                return null;
            }

            var value = key == "_Idconnection_1" ? attrs._Idconnection_1 : attrs._Idconnection_2;
            if (string.IsNullOrWhiteSpace(value))
            {
                value = attrs.ExtraValueAsString(key);
            }

            return value;
        }

        /// <summary>«L:7-10» desde el muro 7 → «10».</summary>
        private static string OtherWallId(string connection, string self)
        {
            if (string.IsNullOrWhiteSpace(connection) || connection == "0"
                || string.Equals(connection, "null", StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            foreach (Match m in Regex.Matches(connection, @"\d+"))
            {
                if (!string.Equals(m.Value, self, StringComparison.Ordinal))
                {
                    return m.Value;
                }
            }

            return null;
        }

        private static string WallKey(Desing2FormworkWallDto w)
        {
            if (w == null)
            {
                return null;
            }

            return !string.IsNullOrWhiteSpace(w.WallId) ? w.WallId : (!string.IsNullOrWhiteSpace(w.Id) ? w.Id : w.LineId);
        }
    }
}
