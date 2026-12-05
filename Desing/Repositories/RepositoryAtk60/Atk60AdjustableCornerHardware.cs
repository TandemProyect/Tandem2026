using System;

namespace Desing.Repositories.RepositoryAtk60
{
    /// <summary>
    /// Herraje de esquina regulable (gancho 1920811 + placa 10443020).
    /// La unión va en el agujero del 0,75 más cercano a la mitad del marco
    /// del otro panel: cruce de caras exteriores + 60 mm hacia la punta.
    /// Agujeros cada 50 mm desde la punta (1º a 50). Con esquina 0,30:
    /// muro 0,30 → 2º, 0,25 → 3º, 0,20 → 4º. Rotación no se toca. No pilares.
    /// </summary>
    public static class Atk60AdjustableCornerHardware
    {
        /// <summary>Cara de trabajo del marco (120 mm desde el fenólico).</summary>
        public const double FrameFaceMm = 120d;
        /// <summary>
        /// Gancho respecto a la placa. Subir la cota lo saca del muro (170 lo sacó;
        /// 02/12: 45 iba bien de sentido, −5 al revés). 45 + 25 = 70.
        /// </summary>
        public const double HookFaceMm = FrameFaceMm - 50d;
        /// <summary>Mitad del marco 0,12 del otro panel, desde el cruce de caras.</summary>
        public const double FrameHalfMm = 60d;
        /// <summary>Paso de agujeros del perfil; el 1º está a un paso de la punta.</summary>
        public const double HolePitchMm = 50d;
        /// <summary>
        /// Eje del vástago roscado en Y local del STL 1920811 (medido: Y local +10..−15).
        /// El gancho se coloca para que ese eje pase por el agujero de la placa.
        /// </summary>
        public const double HookShankLocalYMm = -2.5d;
        /// <summary>Ancho del panel regulable de la esquina.</summary>
        public const int RegulatedPanelMm = 750;
        /// <summary>Con relleno, la punta del 0,75 pasa 150 mm el cruce de caras: unión en el 2º agujero.</summary>
        public const int TipPastCrossingMm = 150;
        /// <summary>Panel más estrecho del catálogo.</summary>
        public const int MinFillerPanelMm = 300;

        /// <summary>
        /// Panel de la cara exterior entre el recto y el 0,75 (dibujo de Juan, 25/11).
        /// <paramref name="coverModuleMm"/>: cara de fuera del recto al cruce
        /// (espesor del otro muro + 0,30, al módulo). Otro muro de más de 0,45:
        /// relleno = módulo − 600 (0,30 con 0,60; 0,45 con 0,75) y el 0,75 pasa el cruce 150.
        /// Si no, 0: el 0,75 arranca en el recto, como antes.
        /// </summary>
        public static int FillerBeforeRegulatedMm(int coverModuleMm)
        {
            var filler = coverModuleMm + TipPastCrossingMm - RegulatedPanelMm;
            return filler >= MinFillerPanelMm ? filler : 0;
        }

        /// <summary>
        /// Módulo de la cara del muro regulado. Si el 0,75 no llega 150 mm más allá
        /// del cruce y el hueco no admite panel (0,45 → módulo 0,75, faltarían 0,15),
        /// el recto se acorta al módulo 0,90: relleno 0,30 + 0,75 (dibujo de Juan).
        /// </summary>
        public static int RegulatedCoverModuleMm(int coverModuleMm)
        {
            var filler = coverModuleMm + TipPastCrossingMm - RegulatedPanelMm;
            if (filler > 0 && filler < MinFillerPanelMm)
            {
                return RegulatedPanelMm - TipPastCrossingMm + MinFillerPanelMm;
            }

            return coverModuleMm;
        }

        /// <summary>
        /// Distancia desde la punta del 0,75 al agujero de la unión.
        /// <paramref name="tipToCrossingMm"/>: de la punta al cruce de caras exteriores.
        /// </summary>
        public static double HoleFromTipMm(double tipToCrossingMm)
        {
            var n = Math.Round((tipToCrossingMm - FrameHalfMm) / HolePitchMm, MidpointRounding.AwayFromZero);
            if (n < 1d)
            {
                n = 1d;
            }

            return n * HolePitchMm;
        }

        /// <summary>Número de agujero (1 = el de la punta).</summary>
        public static int HoleNumber(double tipToCrossingMm)
        {
            return (int)Math.Round(HoleFromTipMm(tipToCrossingMm) / HolePitchMm);
        }

        /// <summary>
        /// Normal de la cara exterior de la L (hacia el trabajador).
        /// Si la primaria mira al hueco, la exterior es la opuesta.
        /// </summary>
        public static void ExteriorNormal(bool inside, double nx, double nz, out double ox, out double oz)
        {
            if (inside)
            {
                ox = -nx;
                oz = -nz;
                return;
            }

            ox = nx;
            oz = nz;
        }

        public static void WorldMm(
            double cornerX,
            double cornerZ,
            double faceOutX,
            double faceOutZ,
            double alongX,
            double alongZ,
            double faceGapMm,
            double alongDeltaMm,
            out double x,
            out double z)
        {
            x = cornerX
                + (faceOutX * faceGapMm)
                + (alongX * alongDeltaMm);
            z = cornerZ
                + (faceOutZ * faceGapMm)
                + (alongZ * alongDeltaMm);
        }

        /// <summary>
        /// Origen del gancho para que el vástago pase por el agujero de la placa.
        /// Visor: Ry(yaw)·Rx(270) lleva Y local a (−sin yaw, 0, −cos yaw).
        /// </summary>
        public static void HookOriginOnShankMm(
            double holeX,
            double holeZ,
            double faceOutX,
            double faceOutZ,
            out double x,
            out double z)
        {
            var yaw = HookYawRad(faceOutX, faceOutZ);
            x = holeX + (HookShankLocalYMm * Math.Sin(yaw));
            z = holeZ + (HookShankLocalYMm * Math.Cos(yaw));
        }

        /// <summary>
        /// Yaw mundo (eje Y vertical de la cara) tras Rx(270) mundo.
        /// +90° de la cara y +180° en planta. +Z → π/2.
        /// </summary>
        public static double HookYawRad(double axisX, double axisZ)
        {
            double yaw;
            if ((axisX * axisX) + (axisZ * axisZ) < 1e-12)
            {
                yaw = Math.PI;
            }
            else
            {
                yaw = Math.Atan2(-axisX, -axisZ);
            }

            yaw += Math.PI * 1.5d;
            if (yaw < 0d)
            {
                yaw += Math.PI * 2d;
            }
            else if (yaw >= Math.PI * 2d)
            {
                yaw -= Math.PI * 2d;
            }

            return yaw;
        }
    }
}
