using System;
using System.Collections.Generic;

namespace Desing.Models
{
    /// <summary>
    /// ColorIndex ZWCAD para cada tipo de punto de esquina L
    /// </summary>
    public enum TipoPunto
    {
        PtEInterior = 5,  // Blue
        PtEExteriro = 1,  // Red
        PtEInt300H = 3,  // Green
        PtEInt300V = 2,  // Yellow
        PtEExt300H = 7,  // White
        PtEExt300V = 4,  // Cyan
        PtEExtPanelH = 6,  // Magenta
        PtEExtPanelV = 9   // Gray
    }

    /// <summary>
    /// DTO para recibir información de una línea desde ZWCAD
    /// </summary>
    public class LineaDTO
    {
        public string Tipo { get; set; } // "Line" o "Polyline"
        public double InicioX { get; set; }
        public double InicioY { get; set; }
        public double InicioZ { get; set; }
        public double FinX { get; set; }
        public double FinY { get; set; }
        public double FinZ { get; set; }
        public string Layer { get; set; }
        public string Color { get; set; }
        public double Longitud { get; set; }
        public List<PuntoDTO> Vertices { get; set; } // Para polilíneas
    }

    /// <summary>
    /// DTO para representar un punto 3D
    /// </summary>
    public class PuntoDTO
    {
        public double X { get; set; }
        public double Y { get; set; }
        public double Z { get; set; }

        /// <summary>
        /// Tipo de punto: "Interior" (vértice de esquina) o "Exterior" (vértice opuesto)
        /// </summary>
        public string TipoPunto { get; set; }

        /// <summary>
        /// ColorIndex ZWCAD calculado por el servidor según TipoPunto
        /// </summary>
        public int ColorIndex { get; set; }

        /// <summary>
        /// US-688 T1 — forma geométrica del marcador: "Circulo" (default) o "Cuadrado".
        /// El cliente (ZWCAD, three.js, etc.) elige la primitiva a dibujar.
        /// </summary>
        public string Forma { get; set; } = "Circulo";

        /// <summary>
        /// US-688 T1 — tamaño del marcador en mm (radio para Circulo, semi-lado para Cuadrado).
        /// Si es 0, el cliente usa su default.
        /// </summary>
        public double Tamano { get; set; } = 0;

        /// <summary>
        /// Etiqueta opcional para el punto (ej: "R-1", "R-2" para muros rectos)
        /// </summary>
        public string Etiqueta { get; set; }

        /// <summary>
        /// Indica si el punto debe ser dibujado. Permite ocultar puntos de esquinas T de momento.
        /// </summary>
        public bool Visible { get; set; } = true;
    }

    /// <summary>
    /// DTO para recibir colección de líneas y polilíneas desde ZWCAD
    /// </summary>
    public class SeleccionLineasDTO
    {
        public List<LineaDTO> Lineas { get; set; }
        public int TotalSeleccionados { get; set; }
        public int TotalLineas { get; set; }
        public int TotalPolilineas { get; set; }
        public DateTime FechaSeleccion { get; set; }
        public string Usuario { get; set; }

        /// <summary>
        /// US-697 — Altura del muro en mm para extruir en capa ModelDesing.
        /// Default 2700 (2.70 m). El cliente puede sobrescribirlo desde el formulario.
        /// </summary>
        public double AlturaMuroMm { get; set; } = 2700;
    }

    /// <summary>
    /// DTO para representar una esquina tipo L detectada
    /// </summary>
    public class EsquinaLDTO
    {
        /// <summary>
        /// Punto del vértice donde se forma la esquina L
        /// </summary>
        public PuntoDTO Vertice { get; set; }

        /// <summary>
        /// Índice de la primera línea que forma la esquina
        /// </summary>
        public int IndiceLinea1 { get; set; }

        /// <summary>
        /// Índice de la segunda línea que forma la esquina
        /// </summary>
        public int IndiceLinea2 { get; set; }

        /// <summary>
        /// Ángulo calculado entre las dos líneas (debería ser cercano a 90°)
        /// </summary>
        public double Angulo { get; set; }

        /// <summary>
        /// Orientación de la esquina (0-7, según las 8 orientaciones posibles)
        /// </summary>
        public int Orientacion { get; set; }
    }

    /// <summary>
    /// DTO para representar una esquina tipo T detectada (3 ramas)
    /// </summary>
    public class EsquinaTDTO
    {
        /// <summary>
        /// Punto del vértice central donde se forma la esquina T
        /// </summary>
        public PuntoDTO Vertice { get; set; }

        /// <summary>
        /// Índices de las 3 líneas que forman la esquina T
        /// </summary>
        public int IndiceLinea1 { get; set; }
        public int IndiceLinea2 { get; set; }
        public int IndiceLinea3 { get; set; }

        /// <summary>
        /// Índice de la línea principal (la rama más larga o de referencia)
        /// </summary>
        public int IndiceLineaPrincipal { get; set; }

        /// <summary>
        /// Puntos calculados para las 3 ramas (interior, exterior, verde)
        /// </summary>
        public List<PuntoDTO> PuntosRama1 { get; set; }
        public List<PuntoDTO> PuntosRama2 { get; set; }
        public List<PuntoDTO> PuntosRama3 { get; set; }
    }

    /// <summary>
    /// Polilínea a dibujar en ZWCAD (ObjetoDB2d)
    /// </summary>
    public class PolilineaDTO
    {
        public List<PuntoDTO> Vertices { get; set; }
        public bool Cerrada { get; set; }
        public string Capa { get; set; }
        public int ColorIndex { get; set; }
        public double AlturaExtrusion { get; set; }  // 0 = sin extrusión
    }

    /// <summary>
    /// Respuesta del servidor con esquinas L detectadas
    /// </summary>
    public class DeteccionEsquinasLDTO
    {
        /// <summary>
        /// Lista de esquinas L detectadas
        /// </summary>
        public List<EsquinaLDTO> Esquinas { get; set; }

        /// <summary>
        /// Total de esquinas detectadas
        /// </summary>
        public int TotalEsquinasDetectadas { get; set; }

        /// <summary>
        /// US-697 — Total de muros rectos detectados (B/C entre esquinas, A/D con extremo libre, E/F aislados).
        /// </summary>
        public int TotalMurosRectos { get; set; }

        /// <summary>
        /// Lista de esquinas tipo T detectadas
        /// </summary>
        public List<EsquinaTDTO> EsquinasT { get; set; }

        /// <summary>
        /// Total de esquinas tipo T detectadas
        /// </summary>
        public int TotalEsquinasTDetectadas { get; set; }

        /// <summary>
        /// Puntos a dibujar en ZWCAD para visualización
        /// </summary>
        public List<PuntoDTO> PuntosADibujar { get; set; }

        /// <summary>
        /// Polilíneas a dibujar en capa ObjetoDB2d
        /// </summary>
        public List<PolilineaDTO> PolilineasADibujar { get; set; }

        /// <summary>
        /// Líneas eje de muro extraídas de imagen (mm, plano CAD X/Y) — inserción en cliente Desing_2.
        /// </summary>
        public List<LineaDTO> LineasEje { get; set; }

        /// <summary>
        /// Solo «importar boceto desde imagen»: muros resueltos y lo leído en la foto. Los plugins CAD lo ignoran.
        /// </summary>
        public BocetoImagenDTO Boceto { get; set; }

        /// <summary>
        /// Altura del edificio (m) al importar desde mapa OSM/Catastro. Null → el visor usa 2,70 m.
        /// </summary>
        public double? HeightM { get; set; }

        /// <summary>Plantas (building:levels / Catastro) si se conocen.</summary>
        public int? Levels { get; set; }

        /// <summary>Referencia catastral de la parcela/edificio, si está disponible.</summary>
        public string CadastralRef { get; set; }

        /// <summary>Dirección catastral (calle, número, municipio), si está disponible.</summary>
        public string CadastralAddress { get; set; }

        /// <summary>
        /// Mensaje descriptivo del resultado
        /// </summary>
        public string Mensaje { get; set; }
    }

    /// <summary>
    /// Boceto desde imagen (Desing_2): muros calculados con las cotas y, en píxeles de la imagen, lo que se leyó
    /// (contorno y cotas) para señalar sobre la foto las cotas que no cuadran.
    /// </summary>
    public class BocetoImagenDTO
    {
        public double EspesorMm { get; set; }

        /// <summary>Altura leída (h). Null: el visor usa la altura por defecto.</summary>
        public double? AlturaMm { get; set; }

        /// <summary>Ejes de muro en mm (planta X/Y, Y hacia arriba); cada muro lleva el espesor E.</summary>
        public List<BocetoMuroDTO> Muros { get; set; }

        public List<string> Avisos { get; set; }

        /// <summary>Cotas que no cuadran (vacío si todo cuadra).</summary>
        public List<string> Conflictos { get; set; }

        /// <summary>El boceto no trae E válido: el visor lo pide y llama a ResolverBocetoImagen (sin IA).</summary>
        public bool FaltaEspesor { get; set; }

        /// <summary>El boceto no trae h válida: el visor la pide antes de insertar.</summary>
        public bool FaltaAltura { get; set; }

        /// <summary>Qué falta y por qué, para enseñárselo al usuario.</summary>
        public List<string> DatosQueFaltan { get; set; }

        /// <summary>Marco de píxeles de <see cref="ContornoPx"/> y de las cotas (imagen girada según EXIF).</summary>
        public int ImagenAncho { get; set; }

        public int ImagenAlto { get; set; }

        /// <summary>Cara exterior del muro leída en la imagen: [[x, y], …] en px.</summary>
        public List<double[]> ContornoPx { get; set; }

        public List<BocetoCotaDTO> Cotas { get; set; }
    }

    public class BocetoMuroDTO
    {
        public double X1 { get; set; }
        public double Y1 { get; set; }
        public double X2 { get; set; }
        public double Y2 { get; set; }
    }

    public class BocetoCotaDTO
    {
        public double Valor { get; set; }

        /// <summary>"H" (distancia horizontal) o "V".</summary>
        public string Eje { get; set; }

        /// <summary>Extremos de la línea de cota en px (null si no se leyeron).</summary>
        public double[] P1 { get; set; }

        public double[] P2 { get; set; }

        /// <summary>Vértice de <see cref="BocetoImagenDTO.ContornoPx"/> al que llega cada referencia (o null).</summary>
        public int? V1 { get; set; }

        public int? V2 { get; set; }

        /// <summary>"ok", "incoherente", "relacionada" (forma la suma que no cuadra) o "ignorada".</summary>
        public string Estado { get; set; }
    }

    /// <summary>
    /// Segundo paso del boceto, sin IA: lo ya leído (de <see cref="BocetoImagenDTO"/>) más el espesor y la altura
    /// que escribe el usuario cuando el boceto no los trae.
    /// </summary>
    public class BocetoResolverRequestDTO
    {
        public List<double[]> ContornoPx { get; set; }

        public List<BocetoCotaDTO> Cotas { get; set; }

        public double? EspesorM { get; set; }

        public double? AlturaM { get; set; }

        public int ImagenAncho { get; set; }

        public int ImagenAlto { get; set; }
    }

    /// <summary>
    /// Respuesta genérica de la API
    /// </summary>
    /// <typeparam name="T">Tipo de datos en la respuesta</typeparam>
    public class ApiResponse<T>
    {
        public bool Exito { get; set; }
        public string Mensaje { get; set; }
        public T Datos { get; set; }
    }

    /// <summary>
    /// Solicitud de autorización del plugin por equipo.
    /// </summary>
    public class PluginAuthRequestDTO
    {
        public string DeviceId { get; set; }
        public string MachineName { get; set; }
        public string UsuarioWindows { get; set; }
        public string AspNetUserId { get; set; }
        public string PluginVersion { get; set; }
    }

    /// <summary>
    /// Resultado de autorización del plugin.
    /// </summary>
    public class PluginAuthResultDTO
    {
        public bool Permitido { get; set; }
        public string Estado { get; set; }
        public string Motivo { get; set; }
        public string DeviceId { get; set; }
    }

    /// <summary>
    /// Solicitud para calcular adiciones del siguiente tramo de muro 2D desde una cadena de puntos.
    /// Todas las magnitudes van en unidades del dibujo CAD (no forzadas a mm).
    /// </summary>
    public class PluginWall2dStepRequestDTO
    {
        public List<PuntoDTO> Points { get; set; }
        public double Thickness { get; set; }
        public bool ReserveEndForNextStep { get; set; } = false;
        public List<PluginWall2dAxisSegmentDTO> ExistingAxisSegments { get; set; }
    }

    /// <summary>
    /// Segmento de eje existente en dibujo para resolver encuentros T/+ en servidor.
    /// </summary>
    public class PluginWall2dAxisSegmentDTO
    {
        public PuntoDTO Start { get; set; }
        public PuntoDTO End { get; set; }
    }

    /// <summary>
    /// Línea resultante para el plugin CAD (eje o cara).
    /// </summary>
    public class PluginWall2dStepLineDTO
    {
        public string Role { get; set; } // "axis" | "face"
        public PuntoDTO Start { get; set; }
        public PuntoDTO End { get; set; }
    }

    /// <summary>
    /// Respuesta de cálculo incremental del siguiente tramo de muro 2D.
    /// </summary>
    public class PluginWall2dStepResponseDTO
    {
        public List<PluginWall2dStepLineDTO> Lines { get; set; }
        public string Message { get; set; }
    }

    /// <summary>
    /// Registro de foto recibida desde Telegram para un diseno.
    /// </summary>
    public class TelegramDesignPhotoDTO
    {
        public long Id { get; set; }
        public long DesignId { get; set; }
        public string TelegramMessageId { get; set; }
        public string TelegramChatId { get; set; }
        public string TelegramUserId { get; set; }
        public string TelegramUserName { get; set; }
        public string Caption { get; set; }
        public string FileId { get; set; }
        public string FileUniqueId { get; set; }
        public int WidthPx { get; set; }
        public int HeightPx { get; set; }
        public string Estado { get; set; }
        public DateTime FechaMensajeUtc { get; set; }
        public DateTime FechaRegistroUtc { get; set; }
    }
}
