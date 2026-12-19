using Desing.Models;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using System;
using System.Collections.Generic;
using System.Configuration;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading.Tasks;

namespace Desing.Services
{
    /// <summary>
    /// Lee fotos de fachada (Street View / móvil) con visión: ventanas, puertas y salientes
    /// para un sólido boceto de andamio (aproximado).
    /// </summary>
    public class FacadeAnalysisService
    {
        private const string ModeloPorDefecto = "gpt-4o";
        private const int LadoMaximoPx = 1600;
        private const int MaxImages = 6;

        private static readonly HttpClient Http = new HttpClient { Timeout = TimeSpan.FromMinutes(4) };

        private readonly string _apiKey;
        private readonly string _modelo;

        public FacadeAnalysisService()
        {
            _apiKey = Environment.GetEnvironmentVariable("OPENAI_APIKEY");
            if (string.IsNullOrWhiteSpace(_apiKey))
                _apiKey = ConfigurationManager.AppSettings["OPENAI_APIKEY"];

            if (IsPlaceholderOrMissingApiKey(_apiKey))
            {
                throw new InvalidOperationException(
                    "OPENAI_APIKEY no configurada (misma clave que el boceto desde imagen).");
            }

            _modelo = ConfigurationManager.AppSettings["OPENAI_FACADE_MODEL"];
            if (string.IsNullOrWhiteSpace(_modelo))
                _modelo = ConfigurationManager.AppSettings["OPENAI_SKETCH_MODEL"];
            if (string.IsNullOrWhiteSpace(_modelo))
                _modelo = ModeloPorDefecto;
            _modelo = _modelo.Trim();
        }

        public async Task<FacadeSketchDTO> AnalizarAsync(
            IList<byte[]> imagenes,
            double? lengthHintM,
            double? heightHintM,
            double? windowHintM,
            string address,
            double? windowHeightHintM = null,
            string cotasJson = null)
        {
            if (imagenes == null || imagenes.Count == 0)
                throw new ArgumentException("Hace falta al menos una captura de la fachada.");

            var jpegList = new List<Tuple<byte[], int, int>>();
            foreach (var raw in imagenes.Take(MaxImages))
            {
                if (raw == null || raw.Length < 32) continue;
                int w, h;
                var jpeg = NormalizarImagen(raw, out w, out h);
                jpegList.Add(Tuple.Create(jpeg, w, h));
            }
            if (jpegList.Count == 0)
                throw new ArgumentException("Ninguna imagen válida.");

            var prompt = BuildPrompt(
                jpegList, lengthHintM, heightHintM, windowHintM, address, windowHeightHintM, cotasJson);
            var content = await LlamarModeloAsync(jpegList, prompt).ConfigureAwait(false);
            var sketch = ParseSketch(content);
            sketch.Modelo = _modelo;
            if (!string.IsNullOrWhiteSpace(address))
                sketch.Address = address.Trim();

            if (lengthHintM.HasValue && lengthHintM.Value >= 0.5)
                sketch.WidthM = lengthHintM.Value;
            if (heightHintM.HasValue && heightHintM.Value >= 0.5)
                sketch.HeightM = heightHintM.Value;
            if (sketch.ThicknessM < 0.1 || sketch.ThicknessM > 2.0)
                sketch.ThicknessM = 0.30;

            // Escala huecos con alto/ancho de ventana medidos por el usuario.
            if (sketch.Openings != null && sketch.Openings.Count > 0)
            {
                if (windowHintM.HasValue && windowHintM.Value >= 0.3)
                {
                    foreach (var o in sketch.Openings)
                    {
                        if (o == null) continue;
                        if (string.Equals(o.Kind, "window", StringComparison.OrdinalIgnoreCase))
                        {
                            o.WidthM = windowHintM.Value;
                        }
                    }
                }
                if (windowHeightHintM.HasValue && windowHeightHintM.Value >= 0.3)
                {
                    foreach (var o in sketch.Openings)
                    {
                        if (o == null) continue;
                        if (string.Equals(o.Kind, "window", StringComparison.OrdinalIgnoreCase))
                        {
                            o.HeightM = windowHeightHintM.Value;
                        }
                    }
                }
            }

            Sanitize(sketch);
            return sketch;
        }

        private static string BuildPrompt(
            List<Tuple<byte[], int, int>> jpegList,
            double? lengthHintM,
            double? heightHintM,
            double? windowHintM,
            string address,
            double? windowHeightHintM = null,
            string cotasJson = null)
        {
            var sb = new StringBuilder();
            sb.AppendLine("Eres un LECTOR de fachadas de edificios (fotos Street View / móvil) para un BOCETO de andamio.");
            sb.AppendLine("NO hace falta exactitud milimétrica: un sólido parecido con huecos y salientes basta.");
            sb.AppendLine("Hay " + jpegList.Count + " foto(s) de la MISMA fachada (ángulos o tramos distintos). Fusiónalas en un solo esquema.");
            if (!string.IsNullOrWhiteSpace(address))
                sb.AppendLine("Dirección aproximada: " + address.Trim());
            sb.AppendLine("Medidas conocidas del usuario (metros; null si no las dio):");
            sb.AppendLine("- lengthHintM (largo total fachada) = " + Fmt(lengthHintM));
            sb.AppendLine("- heightHintM (alto total edificio) = " + Fmt(heightHintM));
            sb.AppendLine("- windowHintM (ancho típico de una ventana/puerta medido) = " + Fmt(windowHintM));
            sb.AppendLine("- windowHeightHintM (alto típico de una ventana/puerta medido) = " + Fmt(windowHeightHintM));
            if (!string.IsNullOrWhiteSpace(cotasJson))
                sb.AppendLine("Cotas marcadas por el usuario en la foto (metros; horizontal=true si es ancho): " + cotasJson.Trim());
            sb.AppendLine();
            sb.AppendLine("Devuelve SOLO este JSON (números con punto decimal):");
            sb.AppendLine(@"{
  ""widthM"": 18.4,
  ""heightM"": 12.0,
  ""thicknessM"": 0.30,
  ""openings"": [
    { ""kind"": ""window"", ""leftM"": 0.8, ""bottomM"": 1.1, ""widthM"": 1.2, ""heightM"": 1.4 }
  ],
  ""protrusions"": [
    { ""kind"": ""balcony"", ""leftM"": 2.0, ""bottomM"": 3.0, ""widthM"": 2.5, ""heightM"": 1.1, ""depthM"": 0.9 }
  ],
  ""notes"": [""...""]
}");
            sb.AppendLine();
            sb.AppendLine("Reglas:");
            sb.AppendLine("1. Origen: borde IZQUIERDO de la fachada y SUELO (bottomM=0 en rasante). leftM hacia la derecha, bottomM hacia arriba.");
            sb.AppendLine("2. kind openings: window | door | other. Incluye persianas/balcones acristalados como window si son huecos de fachada.");
            sb.AppendLine("3. kind protrusions: balcony | ac | other. depthM = cuanto sobresale hacia la calle (0.3–1.5 típico).");
            sb.AppendLine("4. Si lengthHintM/heightHintM vienen, USALOS como widthM/heightM (escala). Si no, ESTIMA heightM (alto edificio a cornisa) y widthM (tramo visible) con sentido arquitectónico.");
            sb.AppendLine("5. Si windowHintM/windowHeightHintM vienen, las ventanas típicas deben acercarse a esos tamaños (no uses 0.6 m si el usuario midió 2.5 m).");
            sb.AppendLine("5b. Si hay cotas del usuario, USALAS como escala real de la fachada y de los huecos que correspondan.");
            sb.AppendLine("6. Sin pistas: ventanas de vivienda suelen ~1.0–1.5 m de ancho y ~1.2–1.5 m de alto; puertas ~0.9×2.0–2.2 m. Nunca pongas ventanas de 0.5–0.7 m de alto salvo que se vea claramente.");
            sb.AppendLine("7. heightM debe cubrir todas las plantas visibles (p.ej. 3 plantas ≈ 9–11 m). No dejes heightM vacío ni irreal (<3 m si se ven varias plantas).");
            sb.AppendLine("8. No inventes plantas enteras fuera de lo visible; mejor menos huecos bien colocados que una rejilla ficticia.");
            sb.AppendLine("9. Recorta openings que se salgan del rectángulo 0..widthM × 0..heightM.");
            sb.AppendLine("10. thicknessM = espesor del muro boceto (0.25–0.40 si no se ve).");
            for (var i = 0; i < jpegList.Count; i++)
            {
                sb.AppendLine("Foto " + (i + 1) + " mide " + jpegList[i].Item2 + "x" + jpegList[i].Item3 + " px.");
            }
            return sb.ToString();
        }

        private static string Fmt(double? v)
        {
            return v.HasValue && v.Value > 0
                ? v.Value.ToString("0.###", CultureInfo.InvariantCulture)
                : "null";
        }

        private async Task<string> LlamarModeloAsync(List<Tuple<byte[], int, int>> jpegList, string prompt)
        {
            var contentArr = new JArray { new JObject { ["type"] = "text", ["text"] = prompt } };
            foreach (var item in jpegList)
            {
                contentArr.Add(new JObject
                {
                    ["type"] = "image_url",
                    ["image_url"] = new JObject
                    {
                        ["url"] = "data:image/jpeg;base64," + Convert.ToBase64String(item.Item1),
                        ["detail"] = "high"
                    }
                });
            }

            var body = new JObject
            {
                ["model"] = _modelo,
                ["response_format"] = new JObject { ["type"] = "json_object" },
                ["messages"] = new JArray
                {
                    new JObject { ["role"] = "user", ["content"] = contentArr }
                }
            };
            if (_modelo.StartsWith("gpt-4", StringComparison.OrdinalIgnoreCase))
            {
                body["max_tokens"] = 4000;
                body["temperature"] = 0;
            }
            else
            {
                body["max_completion_tokens"] = 8000;
            }

            var request = new HttpRequestMessage(HttpMethod.Post, "https://api.openai.com/v1/chat/completions")
            {
                Content = new StringContent(body.ToString(Formatting.None), Encoding.UTF8, "application/json")
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);

            HttpResponseMessage response;
            try
            {
                response = await Http.SendAsync(request).ConfigureAwait(false);
            }
            catch (TaskCanceledException)
            {
                throw new TimeoutException("La IA de fachada no respondió a tiempo. Reintenta.");
            }

            var responseBody = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
            if (!response.IsSuccessStatusCode)
                throw new InvalidOperationException("OpenAI fachada " + (int)response.StatusCode + ": " + Trunc(responseBody, 240));

            var content = JObject.Parse(responseBody)["choices"]?[0]?["message"]?["content"]?.ToString();
            if (string.IsNullOrWhiteSpace(content))
                throw new InvalidOperationException("La IA no devolvió contenido de fachada.");
            return content;
        }

        private static FacadeSketchDTO ParseSketch(string json)
        {
            var root = JObject.Parse(json ?? "{}");
            var sketch = new FacadeSketchDTO
            {
                WidthM = ReadDouble(root["widthM"]),
                HeightM = ReadDouble(root["heightM"]),
                ThicknessM = ReadDouble(root["thicknessM"]),
                Openings = new List<FacadeOpeningDTO>(),
                Protrusions = new List<FacadeProtrusionDTO>(),
                Notes = new List<string>()
            };

            var openings = root["openings"] as JArray;
            if (openings != null)
            {
                foreach (var o in openings.OfType<JObject>())
                {
                    sketch.Openings.Add(new FacadeOpeningDTO
                    {
                        Kind = NormKind((string)o["kind"], "window"),
                        LeftM = ReadDouble(o["leftM"]),
                        BottomM = ReadDouble(o["bottomM"]),
                        WidthM = ReadDouble(o["widthM"]),
                        HeightM = ReadDouble(o["heightM"])
                    });
                }
            }

            var protrusions = root["protrusions"] as JArray;
            if (protrusions != null)
            {
                foreach (var p in protrusions.OfType<JObject>())
                {
                    sketch.Protrusions.Add(new FacadeProtrusionDTO
                    {
                        Kind = NormKind((string)p["kind"], "balcony"),
                        LeftM = ReadDouble(p["leftM"]),
                        BottomM = ReadDouble(p["bottomM"]),
                        WidthM = ReadDouble(p["widthM"]),
                        HeightM = ReadDouble(p["heightM"]),
                        DepthM = ReadDouble(p["depthM"])
                    });
                }
            }

            var notes = root["notes"] as JArray;
            if (notes != null)
            {
                foreach (var n in notes)
                {
                    var t = (n == null ? null : n.ToString());
                    if (!string.IsNullOrWhiteSpace(t)) sketch.Notes.Add(t.Trim());
                }
            }

            return sketch;
        }

        private static void Sanitize(FacadeSketchDTO sketch)
        {
            if (sketch.WidthM < 0.5) sketch.WidthM = 8.0;
            if (sketch.HeightM < 0.5) sketch.HeightM = 6.0;
            if (sketch.Openings == null) sketch.Openings = new List<FacadeOpeningDTO>();
            if (sketch.Protrusions == null) sketch.Protrusions = new List<FacadeProtrusionDTO>();

            sketch.Openings = sketch.Openings
                .Where(o => o != null && o.WidthM >= 0.3 && o.HeightM >= 0.5)
                .Select(o =>
                {
                    o.LeftM = Clamp(o.LeftM, 0, sketch.WidthM - 0.2);
                    o.BottomM = Clamp(o.BottomM, 0, sketch.HeightM - 0.2);
                    o.WidthM = Math.Min(o.WidthM, sketch.WidthM - o.LeftM);
                    o.HeightM = Math.Min(o.HeightM, sketch.HeightM - o.BottomM);
                    return o;
                })
                .Where(o => o.WidthM >= 0.3 && o.HeightM >= 0.5)
                .Take(80)
                .ToList();

            sketch.Protrusions = sketch.Protrusions
                .Where(p => p != null && p.WidthM >= 0.3 && p.HeightM >= 0.3)
                .Select(p =>
                {
                    if (p.DepthM < 0.15) p.DepthM = 0.6;
                    if (p.DepthM > 3.0) p.DepthM = 1.2;
                    p.LeftM = Clamp(p.LeftM, 0, sketch.WidthM);
                    p.BottomM = Clamp(p.BottomM, 0, sketch.HeightM);
                    return p;
                })
                .Take(40)
                .ToList();
        }

        private static string NormKind(string kind, string fallback)
        {
            var k = (kind ?? string.Empty).Trim().ToLowerInvariant();
            if (k == "window" || k == "door" || k == "balcony" || k == "ac" || k == "other")
                return k;
            if (k.Contains("vent") || k.Contains("window")) return "window";
            if (k.Contains("puerta") || k.Contains("door")) return "door";
            if (k.Contains("balcon") || k.Contains("balcony")) return "balcony";
            if (k.Contains("ac") || k.Contains("aire")) return "ac";
            return fallback;
        }

        private static double ReadDouble(JToken token)
        {
            if (token == null || token.Type == JTokenType.Null) return 0;
            double v;
            if (token.Type == JTokenType.Float || token.Type == JTokenType.Integer)
                return token.Value<double>();
            var s = token.ToString().Trim().Replace(',', '.');
            return double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out v) ? v : 0;
        }

        private static double Clamp(double v, double min, double max)
        {
            if (v < min) return min;
            if (v > max) return max;
            return v;
        }

        private static string Trunc(string s, int n)
        {
            if (string.IsNullOrEmpty(s)) return string.Empty;
            return s.Length <= n ? s : s.Substring(0, n);
        }

        private static bool IsPlaceholderOrMissingApiKey(string key)
        {
            if (string.IsNullOrWhiteSpace(key)) return true;
            var k = key.Trim();
            if (string.Equals(k, "INSERTAR_API_KEY_AQUI", StringComparison.OrdinalIgnoreCase)) return true;
            if (k.StartsWith("REPLACE_", StringComparison.OrdinalIgnoreCase)) return true;
            if (k.IndexOf("LOCAL_SECRET", StringComparison.OrdinalIgnoreCase) >= 0) return true;
            return false;
        }

        private static byte[] NormalizarImagen(byte[] bytes, out int ancho, out int alto)
        {
            using (var entrada = new MemoryStream(bytes))
            using (var original = Image.FromStream(entrada, true, true))
            {
                double escala = Math.Min(1.0, (double)LadoMaximoPx / Math.Max(original.Width, original.Height));
                ancho = Math.Max(1, (int)Math.Round(original.Width * escala));
                alto = Math.Max(1, (int)Math.Round(original.Height * escala));
                using (var lienzo = new Bitmap(ancho, alto, PixelFormat.Format24bppRgb))
                {
                    using (var g = Graphics.FromImage(lienzo))
                    {
                        g.Clear(Color.White);
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.DrawImage(original, new Rectangle(0, 0, ancho, alto));
                    }
                    var codec = ImageCodecInfo.GetImageEncoders().First(c => c.FormatID == ImageFormat.Jpeg.Guid);
                    using (var parametros = new EncoderParameters(1))
                    using (var salida = new MemoryStream())
                    {
                        parametros.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 85L);
                        lienzo.Save(salida, codec, parametros);
                        return salida.ToArray();
                    }
                }
            }
        }
    }
}
