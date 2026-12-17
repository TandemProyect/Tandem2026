using System;

namespace Desing.Repositories.RepositoryCommun
{
    /// <summary>
    /// tPunto: marcador para señalar un punto entre Juan y los agentes. Ejes X (rojo), Y (verde) y Z (azul)
    /// en el punto, y un círculo blanco en el plano YZ (su eje es X), a <c>InsertOffsetX</c> del origen.
    /// Lleva un <c>Id</c> corto para citarlo: «el tPunto E1-550».
    /// El visor lo pinta en Muro 3D con «develop» marcado y lo oculta si otra pieza lo tapa.
    /// No es una pieza: no entra en el recuento, no se guarda como artículo del diseño ni va a los plugins CAD.
    /// Guía: <c>Docs/areas/desing2-visor/tpunto.md</c>.
    /// </summary>
    public static class TPunto
    {
        public const string Code = "TPUNTO";

        public static bool Is(string elementCode)
        {
            return string.Equals(elementCode, Code, StringComparison.OrdinalIgnoreCase);
        }

        public static bool Is(Atk60ElementPaintItem item)
        {
            return item != null && Is(item.ElementCode);
        }

        /// <summary>
        /// tPunto en mm de escena (Y arriba).
        /// <paramref name="pillarPose"/> true: primero <paramref name="rotX"/> y <paramref name="rotZ"/> en local
        /// y después <paramref name="rotY"/> en planta (la pose «pillar» de las piezas del pilar).
        /// false: giro de Euler XYZ con los tres ángulos.
        /// </summary>
        /// <param name="idWall">Muro o pilar al que pertenece: se borra con él al volver a encofrarlo.</param>
        /// <param name="id">Id corto que se ve junto al punto (mismo tamaño que + / −).</param>
        /// <param name="ringOffsetMm">Posición del círculo sobre el eje X local (0 = en el origen).</param>
        /// <param name="offsetLocalXMm">Desplaza el marcador entero sobre el eje X local (rojo; − hacia el −).</param>
        public static Atk60ElementPaintItem Create(
            string idWall,
            string id,
            double x,
            double y,
            double z,
            double rotX = 0d,
            double rotY = 0d,
            double rotZ = 0d,
            double ringOffsetMm = 0d,
            bool pillarPose = true,
            double offsetLocalXMm = 0d)
        {
            if (offsetLocalXMm != 0d)
            {
                MoveLocalX(ref x, ref y, ref z, offsetLocalXMm, rotX, rotY, rotZ, pillarPose);
            }

            return new Atk60ElementPaintItem
            {
                IdWall = idWall,
                ElementType = "TPunto",
                ElementCode = Code,
                Orientation = pillarPose ? "pillar" : string.Empty,
                ImportPath = string.Empty,
                Id = id,
                X = x,
                Y = y,
                Z = z,
                RotX = rotX,
                RotY = rotY,
                RotZ = rotZ,
                InsertOffsetX = ringOffsetMm,
                UseStrictPose = true,
            };
        }

        /// <summary>
        /// Desplaza un punto en mm de escena sobre el eje X local (rojo del tPunto).
        /// Misma convención que el visor: pose pillar = qYaw(rotY) * EulerXYZ(rotX, 0, rotZ);
        /// si no, Euler XYZ (rotX, rotY, rotZ).
        /// </summary>
        public static void MoveLocalX(
            ref double x,
            ref double y,
            ref double z,
            double localXMm,
            double rotX,
            double rotY,
            double rotZ,
            bool pillarPose = true)
        {
            if (localXMm == 0d)
            {
                return;
            }

            double dx;
            double dy;
            double dz;
            if (pillarPose)
            {
                // +X local tras EulerXYZ(rotX,0,rotZ): (cos rotZ, sin rotZ, 0); luego yaw en Y.
                var cz = Math.Cos(rotZ);
                var sz = Math.Sin(rotZ);
                var cy = Math.Cos(rotY);
                var sy = Math.Sin(rotY);
                dx = localXMm * cz * cy;
                dy = localXMm * sz;
                dz = localXMm * (-cz * sy);
            }
            else
            {
                // Euler XYZ (mismo que el visor): +X local → (cy*cz, cy*sz, -sy).
                var cy = Math.Cos(rotY);
                var sy = Math.Sin(rotY);
                var cz = Math.Cos(rotZ);
                var sz = Math.Sin(rotZ);
                dx = localXMm * cy * cz;
                dy = localXMm * cy * sz;
                dz = localXMm * (-sy);
            }

            x += dx;
            y += dy;
            z += dz;
        }
    }
}
