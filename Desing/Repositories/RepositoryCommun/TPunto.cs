using System;

namespace Desing.Repositories.RepositoryCommun
{
    /// <summary>
    /// tPunto: marcador para señalar un punto entre Juan y los agentes. Ejes X (rojo), Y (verde) y Z (azul)
    /// en el punto, y un círculo blanco en el plano YZ (su eje es X), a <c>InsertOffsetX</c> del origen.
    /// Lleva un nombre (<c>Label</c>) para citarlo: «el tPunto E1-550».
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
        /// <param name="label">Nombre corto que se ve junto al punto.</param>
        /// <param name="ringOffsetMm">Posición del círculo sobre el eje X local (0 = en el origen).</param>
        public static Atk60ElementPaintItem Create(
            string idWall,
            string label,
            double x,
            double y,
            double z,
            double rotX = 0d,
            double rotY = 0d,
            double rotZ = 0d,
            double ringOffsetMm = 0d,
            bool pillarPose = true)
        {
            return new Atk60ElementPaintItem
            {
                IdWall = idWall,
                ElementType = "TPunto",
                ElementCode = Code,
                Orientation = pillarPose ? "pillar" : string.Empty,
                ImportPath = string.Empty,
                Label = label,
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
    }
}
