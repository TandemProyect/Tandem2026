namespace Desing.Repositories.Repository_Desing_2.Atk60
{
    internal static class Atk60FaceInsertion
    {
        internal static double ResolveWallHeightMm(Desing.Repositories.RepositoryCommun.AttributesList attrs)
        {
            return ToSceneMm(attrs != null ? attrs._DataHeight : null, 2700d);
        }

        internal static bool FlagOn(bool? flag) { return !flag.HasValue || flag.Value; }

        internal static double ResolveWallLengthMm(Desing.Repositories.RepositoryCommun.AttributesList attrs)
        {
            return ToSceneMm(attrs != null ? attrs._Datalong : null, 0d);
        }

        internal static double NormalizeYawToRad(double yaw)
        {
            return System.Math.Abs(yaw) > (System.Math.PI * 2d + 1e-6) ? (yaw * System.Math.PI / 180d) : yaw;
        }

        internal static double ResolveWallThicknessMm(Desing.Repositories.RepositoryCommun.AttributesList attrs)
        {
            return ToSceneMm(attrs != null ? attrs._DataWith : null, 300d);
        }

        private static double ToSceneMm(double? value, double fallback)
        {
            if (!value.HasValue) return fallback;
            var abs = System.Math.Abs(value.Value);
            return abs <= 50d ? value.Value * 1000d : value.Value;
        }
    }
}
