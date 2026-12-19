using System.Collections.Generic;

namespace Desing.Models
{
    /// <summary>
    /// Boceto de fachada para andamio: huecos y salientes en metros desde el borde izquierdo / suelo.
    /// Aproximado a propósito (Street View + visión).
    /// </summary>
    public class FacadeSketchDTO
    {
        public double WidthM { get; set; }
        public double HeightM { get; set; }
        public double ThicknessM { get; set; }
        public List<FacadeOpeningDTO> Openings { get; set; }
        public List<FacadeProtrusionDTO> Protrusions { get; set; }
        public List<string> Notes { get; set; }
        public string Address { get; set; }
        public string Modelo { get; set; }
    }

    public class FacadeOpeningDTO
    {
        /// <summary>window | door | other</summary>
        public string Kind { get; set; }
        public double LeftM { get; set; }
        public double BottomM { get; set; }
        public double WidthM { get; set; }
        public double HeightM { get; set; }
    }

    public class FacadeProtrusionDTO
    {
        /// <summary>balcony | ac | other</summary>
        public string Kind { get; set; }
        public double LeftM { get; set; }
        public double BottomM { get; set; }
        public double WidthM { get; set; }
        public double HeightM { get; set; }
        public double DepthM { get; set; }
    }
}
