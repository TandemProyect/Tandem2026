namespace Desing.Models

{

    /// <summary>

    /// Página del visor STL (<see cref="Controllers.Desing_2Controller"/>), pensada para abrirse al editar un diseño ligado a una oferta.

    /// </summary>

    public class Desing2ViewerPageModel

    {

        /// <summary>Hex #rgb / #rrggbb para tinte principal del STL (atributo <c>data-ma-text-color1</c>).</summary>

        public string TextColor1Hex { get; set; }



        /// <summary>Hex para segunda malla opcional <c>*2.stl</c> (<c>data-ma-text-color2</c>).</summary>

        public string TextColor2Hex { get; set; }



        /// <summary>URL ya pasada por <c>Url.Content</c>; solo rutas de aplicación.</summary>

        public string InitialStlUrl { get; set; }



        /// <summary>Texto para estado «Viendo: …» tras cargar.</summary>

        public string InitialStlLabel { get; set; }



        /// <summary>Si es true y hay <see cref="InitialStlUrl"/>, el script dispara la carga inicial (p. ej. <c>autoLoad=1</c> desde la oferta).</summary>

        public bool AutoLoadInitialStl { get; set; }



        /// <summary>Texto inicial del pie del visor (#master-article-details-stl-viewer-status).</summary>

        public string InitialStatusFooter { get; set; }



        public long? OfferId { get; set; }



        public long? DesignId { get; set; }
        public long? ClientOfferId { get; set; }
        public bool CaptureForClientOffer { get; set; }
        /// <summary>Distancia máxima entre puntales del diseño, en mm. Por defecto 2400.</summary>
        public double PropSpacingMm { get; set; }

        /// <summary>Configuración del usuario (TSql_DefaultDesign.ExitingPanel2400): muros nuevos con paneles de 2,40.</summary>
        public bool UsePanel2400 { get; set; } = true;



        /// <summary>Logo de la plantilla activa (misma resolución que el menú lateral).</summary>

        public string BrandLogoUrl { get; set; }

        /// <summary>Estado inicial de cámara/vista en JSON para restaurar el diseño al abrir.</summary>

        public string InitialViewerStateJson { get; set; }



        /// <summary>Línea única: código obra — número oferta — nombre oferta — diseño (# / etiqueta).</summary>

        public string ContextSubtitleLine { get; set; }



        /// <summary>

        /// Unidad en que vienen los vértices del STL (<c>mm</c>, <c>cm</c>, <c>m</c>). El visor escala el modelo a metros.

        /// </summary>

        public string StlSourceUnits { get; set; }

    }

}

