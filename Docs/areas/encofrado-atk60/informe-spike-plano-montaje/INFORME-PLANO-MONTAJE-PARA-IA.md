# Informe técnico autocontenido — Plano de montaje de encofrado (ATK-60 / Desing_2)

**Destinatario:** IA / agente que implementa un spike equivalente en **plugin BricsCAD** (con IA local).  
**Autor del contenido:** extracción del producto Tandem Desing_2 (visor web + servidor C#).  
**Fecha del informe:** 2026-12-17.  
**Idioma:** español técnico.  
**Uso:** leer este documento **sin** acceder al repositorio Tandem ni a bases de datos, diseños, catálogos ni credenciales del otro entorno. Está pensado para que una IA lo consuma sola.

**Carpeta portable:** este archivo + `imagenes/` (copiar juntos).

---

## 0. Instrucciones para la IA lectora

1. Objetivo: reproducir la **capacidad de producto** «plano de montaje» (vistas por cara de muro, cotas, composición de hoja, PDF/DWG, sello, recuento), no clonar código fuente ni rutas.
2. No inventes datos de obra, ofertas ni códigos de artículo reales del otro entorno.
3. Si BricsCAD trabaja offline: la geometría y las reglas de caras/piezas pueden vivir en el plugin o en un servicio local; el **contrato de datos** de este informe es la fuente de verdad.
4. Prioriza: (A) numeración de caras F-n, (B) asignación pieza→cara, (C) vista frontal acotada, (D) hoja A0–A4 con sello, (E) export PDF y DWG de líneas.

---

## 1. Qué es el producto

Un **plano de montaje** es el documento de obra que muestra cómo montar el encofrado de un diseño:

- Una **vista por cada cara** de muro (`F-1 Exterior`, `F-2 Interior`, …) con paneles, remates y accesorios, **vistos de frente**, acotados.
- Opcionalmente **capturas 3D** (perspectiva o ortogonal a escala).
- Una **hoja** (A0…A4) donde se colocan esas vistas a escala, leyendas, detalles PDF, tablas de recuento y un **cajetín (sello)**.
- Exportación a **PDF** (raster de la hoja) y **DWG** (líneas + textos, sin bloques).

En el producto de referencia el usuario:

1. Tiene un diseño con muros 3D y (normalmente) encofrado ya calculado.
2. Pulsa «Plano de montaje».
3. Ve una lista de caras F-n; al elegir una, se abre un visor de esa cara.
4. Compone el plano en «Generar PDF» y guarda / exporta.

![Numeración de caras F-n en planta](imagenes/01-caras-Fn-planta.jpg)

![Vista de cara con cotas y línea de tierra](imagenes/02-vista-cara-cotas.jpg)

![Composición de hoja A1 con sello](imagenes/03-hoja-plano-composicion.jpg)

---

## 2. Arquitectura recomendada (adaptación BricsCAD)

### 2.1 Principio del producto de referencia

> Toda la lógica geométrica y de negocio se resuelve en un núcleo (C# servidor). Los clientes (visor WebGL, plugins CAD) **pintan** DTOs ya resueltos.

Para un spike BricsCAD con IA local y **sin cruzar datos** con Tandem:

| Capa | Responsabilidad |
|------|-----------------|
| Núcleo (DLL C# o servicio local) | Caras F-n, asignación de piezas, locales (LocalX/Y/Depth), clasificación panel/remate, layout de hoja, sello, PDF/DWG |
| Plugin BricsCAD | Leer ejes de muro / piezas del dibujo o del modelo; enviar al núcleo; dibujar entidades CAD o insertar el DWG/PDF resultante |
| IA local | Orquestar el flujo, rellenar cajetín, decidir escalas, no reinventar la geometría de caras |

**No dupliques** el algoritmo de caras en JS y en C# sin tests de paridad: en el producto de referencia hay **dos implementaciones obligadas a coincidir** (JS cliente + C# servidor) con prueba línea a línea.

### 2.2 Flujo lógico (Mermaid)

```mermaid
flowchart TD
  A[Muros eje + espesor + altura] --> B[Connected components eps 50 mm]
  B --> C[Orden horario desde abajo]
  C --> D[Caras Exterior luego Interior F-n]
  E[Piezas 3D insert X Y Z] --> F{¿Sobre alguna cara?}
  D --> F
  F -->|Holds| G[LocalX LocalY Depth + NumberFaceId]
  F -->|No| H[outside: no entra en vistas]
  G --> I[Vista por cara]
  I --> J[Matriz cara-frontal]
  J --> K[Cotas + línea de tierra]
  K --> L[Hoja A0-A4]
  L --> M[PDF / DWG]
```

---

## 3. Modelo de dominio

### 3.1 Muro (eje)

Un muro se modela por su **eje en planta** (no por las caras dibujadas):

| Campo | Unidad | Significado |
|-------|--------|-------------|
| `P1X`, `P1Z` | mm | Extremo 1 del eje en planta de escena |
| `P2X`, `P2Z` | mm | Extremo 2 |
| `ThicknessMm` | mm | Espesor del muro (= 2 × offset de cara, o `NumberWidth`) |
| `HeightMm` | mm | Altura del muro |
| `BaseY` | mm | Cota inferior (suelo de trabajo) |
| `WallId` / id | — | Identificador de grupo de muro |

**Solo ejes** (`wallRole = axis`). Muros curvos y pilares: **sin caras** en la versión actual.

### 3.2 Cara (`DesignWallFace` / F-n)

| Campo | Significado |
|-------|-------------|
| `Id` / `IdText` | Entero 1…N y etiqueta `F-3` |
| `IsInterior` | `false` = Exterior, `true` = Interior |
| `P1X/P1Z`, `P2X/P2Z` | Segmento de la cara en planta (misma longitud que el eje, desplazado ± halfT) |
| `NormalX`, `NormalZ` | Normal horizontal hacia el lado desde el que se mira la cara |
| `LengthMm`, altura vía eje | Dimensiones de la vista |
| `NumberWallAngleDeg` | Ángulo del eje en planta CAD, antihorario desde +X, en **[0, 180)** con 3 decimales |
| `NumberFaceNormalDeg` | Dirección de la normal en planta CAD, **[0, 360)** |

Nombre de vista: `"F-{n} {Exterior|Interior}"`.

### 3.3 Pieza de encofrado

| Campo | Significado |
|-------|-------------|
| Código artículo | Identifica panel / remate / grapa / tirante… |
| `InsertX/Y/Z` | Posición en escena (mm) |
| `RotX/Y/Z` | Giros (grados); `RotX ≈ 90` ⇒ panel tumbado |
| `NumberFaceId` | Cara asignada (o NULL) |
| `LocalX` | mm a lo largo desde P1 hacia P2 |
| `LocalY` | mm de altura desde `BaseY` |
| `LocalDepth` | mm delante (+) / detrás (−) del plano de cara |
| `Is_Through` | Pieza en el eje (tirantes): sale en **ambas** caras del muro |

### 3.4 Clasificación de pieza (`DesignAssemblyPieceKind`)

- **Panel:** el maestro trae ancho y alto de panel en metros (rangos típicos: ancho &lt; 5 m, alto &lt; 10 m). Sin maestro, heurística por código (prefijos tipo paneles 12/24/27/3120…).
- **Remate / filler:** código que empieza por `REMATE` (case-insensitive).
- **Tumbado:** `RotationX == 90` (aprox.).
- Resto (grapas, rigidizadores, tirantes, placas…): accesorios; los tirantes sobre el eje son `Through`.

---

## 4. Sistema de coordenadas (crítico)

### 4.1 Escena del visor 3D (referencia)

- **Y** = arriba (altura).
- **X** escena = **X** CAD.
- **Z** escena = **−Y** CAD (importación DWG / planta).

Ojo: algunos plugins CAD históricos guardan +Y CAD como Z; el visor de referencia usa −Y. Al portar a BricsCAD, **elige un convenio y documéntalo**; convierte todo a mm de escena antes de caras.

### 4.2 Vista de cara “de frente”

Tras transformar:

- **X** = a lo largo de la cara, desde **P1** (izquierda) hacia **P2** (derecha).
- **Y** = altura desde `BaseY`.
- **Z** = hacia el observador (fuera si Exterior, dentro si Interior).

Construcción de la matriz (equivalente):

1. Trasladar el origen a `(P1X, BaseY, P1Z)`.
2. Rotar en Y un ángulo `θ = atan2(-NX, NZ)` de modo que la normal quede en **+Z** y el vector derecha `(NZ, −NX)` quede en **+X**.

```text
derecha_planta = (NormalZ, −NormalX)   // en plano XZ de escena
θ = atan2(−NormalX, NormalZ)
```

### 4.3 Marco “Holds” (¿la pieza pertenece a la cara?)

En coordenadas locales de la cara `(localX, depth)`:

| Constante | Valor | Motivo |
|-----------|-------|--------|
| `AlongToleranceMm` | **1100** | Cubre paneles de esquina que arrancan antes del eje |
| `MaxFrontMm` | **4000** | Límite delante de la cara |
| detrás | `ThicknessMm + 60` (mín. espesor 300 si inválido) | Hasta la otra cara del muro |

Condición:

```text
localX ∈ [−1100, LengthMm + 1100]
depth  ∈ [−(Thickness+60), +4000]
```

---

## 5. Algoritmo de caras F-n (obligatorio, byte-a-byte en espíritu)

Entrada: lista de ejes válidos (longitud &gt; 1e-6).  
`epsMm` por defecto = **50**.

### 5.1 Componentes conexos

Dos ejes están conectados si algún extremo de uno está a distancia ≤ `eps` de algún extremo del otro. Un muro en **T** (extremo en el medio de otro) forma **otro grupo** (no se fusiona por el punto medio).

### 5.2 Por cada grupo

1. Calcular **centroide** `(cx, cz)` de los extremos del grupo.
2. Ordenar ejes en sentido **horario** empezando por el de **abajo** (menor Z / “sur” de planta).
3. **Pasada 0 — Exteriores:** para cada eje ordenado, construir la cara del lado **opuesto** al centroide.
4. **Pasada 1 — Interiores:** para cada eje ordenado, construir la cara del lado **hacia** el centroide.

Interior = lado del centroide. Numeración F-n consecutiva global al diseño (no reinicia por grupo).

### 5.3 Construcción de una cara

- Half thickness = `ThicknessMm / 2` (si Thickness ≤ 1 → 300 mm).
- Desplazar el segmento del eje ± halfT según la normal del lado.
- Guardar normal unitaria en planta hacia el observador de esa cara.

### 5.4 Qué no tiene cara

- Muros curvos.
- Pilares.
- Piezas cuyo centro no cumple `Holds` en ninguna cara → contador `outside` (encofrado de muros borrados).

---

## 6. Asignación pieza → cara

Orden de decisión al generar vistas:

1. Si la pieza ya tiene `NumberFaceId` **válido** y aún `Holds` → respetarlo.
2. Si no: cara del muro de la pieza (`LinkDesignWall` → eje; si apunta a línea de cara, subir al eje).
3. Si no: cara **más cercana** (menor `|depth|` o distancia) entre las que `Holds`.
4. Si ninguna: `outside`.

### 6.1 Tirantes / piezas en el eje

Si la distancia firmada al eje es **≤ 1 mm**:

- Asignar la cara **exterior**.
- `Is_Through = true`.
- Incluir la pieza en **las dos** vistas (exterior e interior) del mismo muro.

### 6.2 Regeneración

Si cambió el diseño (muros o piezas, con holgura ±0,5 s):

- Borrar vistas anteriores del diseño (DELETE físico en el producto de referencia; alternativa: soft-delete).
- **Recalcular** `NumberFaceId` de todas las piezas (no fiarse del guardado).
- Crear una vista por cara con sus elementos.

Si no cambió: reutilizar vistas (`reused = true`).

**Huella de diseño (`designSignature`):** hash/firma de **solo muros** (extremos, largo, alto de caras), **sin piezas**, para que capturas 3D valgan igual en “muro 3D” y “con encofrado”.

---

## 7. Montaje de la vista 3D de una cara

1. Plano gris semitransparente de tamaño `LengthMm × HeightMm` en el plano frontal.
2. Colocar cada pieza con su transformada a locales (o clonar desde la escena 3D si hay match exacto código+posición ±1 mm).
3. Fallback: STL del artículo con giro guardado → si no hay STL, cubo rojo de error.
4. Cámara ortogonal **FRONT**, `fitTight` con ~**6 %** de margen.
5. Modos de presentación (mutuamente excluyentes con el otro):
   - **Colores:** bastidor del panel con color de catálogo; fenólico sin cambiar.
   - **Líneas:** aristas; relleno del color de fondo oculta aristas traseras (depth write).

### 7.1 Cotas (`assembly-view-dims`)

- **Arriba:** cadena de anchos de paneles/remates de la fila inferior; encima, **largo total** de la cara.
- **Izquierda:** alturas de panel (y total si hay varias filas).
- Medición: bbox de la pieza colocada; si la medida nominal del maestro encaja ±**30 mm**, usar nominal; si no, redondear a **5 mm**.
- Formato de texto: `0,6m` (coma decimal).
- **Línea de tierra** debajo del paño.

---

## 8. Capturas de conjunto

Dos modos:

| Modo | Cámara | Escala en hoja |
|------|--------|----------------|
| Sin escala | Perspectiva (lo que ve el usuario) | Tamaño libre / % del ancho |
| Con escala | Ortogonal en misma posición/dirección; medir `mmPerPx` en el plano del target | Escala 1:N real |

Flujo UI: dos clics definen ventana de captura; resolución objetivo ~2400 px (tope 6000).  
Las cotas HTML del visor **no** salen en el WebGL: hay que **repintarlas** proyectando centros de etiqueta con la cámara de captura.

Almacenamiento en referencia: IndexedDB por diseño (no portable entre PCs). En BricsCAD conviene guardar en DWG/Xrecord o carpeta del proyecto.

---

## 9. Composición de hoja («Generar PDF»)

### 9.1 Layout físico

- Formatos: A0, A1 (default), A2, A3, A4.
- **Izquierda:** zona de dibujo.
- **Derecha:** columna con leyenda de paneles (arriba) + **sello/cajetín** (abajo).
- Miniaturas arrastrables: caras, capturas, detalles PDF, leyendas, tabla de recuento.
- Escala por defecto 1:50 (rango típico 1:20…1:200); **cada vista colocada** puede tener su escala.
- Estilo por vista pintada: Normal / Colores / Líneas.
- Varias **páginas/planos** por diseño (paginador).
- Lo que se sale del marco se marca inválido y **no** entra en el PDF.
- Vistas sin escala: como mucho ~40 % del ancho de dibujo; redimensionables manteniendo proporción.

### 9.2 Recuento

Tabla generada desde piezas de caras activas (sin duplicar `Through`):

`Código | Nombre | Cantidad | Peso ud | Peso total | M2 | M2 total` + totales.

### 9.3 Detalles y leyendas

- Detalles: PDF adjuntos → rasterizados a imagen.
- Leyendas: texto rico HTML o Word `.docx` → imagen.
- En el producto de referencia son **globales** (no por diseño); en BricsCAD puedes atarlos al DWG.

### 9.4 Sello (cajetín)

Bloques típicos (de arriba abajo en la columna derecha del marco):

| Id | Contenido | Origen típico |
|----|-----------|---------------|
| 5 | Notas | Detalle PDF solapado (no es campo del sello) |
| 4 | Revisiones | Fijo «0 CONSTRUCCIÓN» / «Nº REVISIÓN» |
| 3A | Cliente | Oferta / obra |
| 3B | Obra | Obra |
| 3C | Sector | Editable |
| 3D | Sistema de encofrado | Oferta / sistema empresa |
| 3E | Fecha | Hoy o editable |
| 3F | Escala | De las vistas colocadas o «Varias» |
| 3G | Nº oferta | Oferta |
| 3H | Plano nº | Índice de página |
| 3I | Revisión | Editable (a menudo «0») |
| 2 | Logo | Logo **del sello** (no el logo comercial genérico) + color de fondo |
| 1 | Pie | Dirección HTML rica (≤ 6 líneas) |

Alto del sello ≈ `16,2 × (0,07 × ancho_columna)`, máx. 62 % del alto del marco (A1: ~143 mm de alto de sello).

**Importante:** valores A–E, G, I del apartado 3 son **propios del sello** y se congelan al primer guardado; no deben cambiar solos si cambia el cliente de la oferta.

Dibujo del sello = lista de rectángulos, líneas, textos e imagen en **mm de papel**; la misma función alimenta preview y PDF.

---

## 10. Exportaciones

### 10.1 PDF de hoja

- Página a tamaño real del papel.
- Cada vista: imagen raster a escala (`medida_real / escala` en mm de papel).
- ~0,4 px/mm real al prerenderizar vistas (tope ~4096 px) en el editor; PDF final con definición de layout absoluto.
- Librería típica: pdfmake (imagen, no vectorial).

### 10.2 PDF de una sola vista (legado)

`paperSizeMm = realSizeMm / scale`; 8 px/mm de papel (~200 dpi), bajar si un lado &gt; 8192 px.

### 10.3 DWG (líneas + textos)

- Papel 1:1 en mm, **sin bloques**.
- Proyectar aristas 3D con la misma cámara/encuadre que la imagen (`EdgesGeometry` ángulo ~25°): aristas vivas, bordes y siluetas.
- **Líneas ocultas:** depth buffer WebGL (hasta 4096 px); conservar tramos visibles (margen ~2 mm o 1,5 px).
- Cotas → TEXT con rotación.
- Imágenes (capturas, logo, leyendas) → marco + nombre.
- Capas sugeridas: `MARCO`, `SELLO`, `VISTAS`, `COTAS`, `TEXTOS`, `IMAGENES`.
- DXF R12 intermedio → convertir a DWG (ODA File Converter u otro). Coordenadas Y hacia arriba; no-ASCII como `\U+XXXX`.

---

## 11. Modelo de persistencia (esquema lógico)

Nombres de tablas del producto de referencia (puedes renombrarlos en el spike):

### 11.1 Vista por cara

**AssemblyView**

- `DesignId`, `WallAxisId`, `FaceId`, `FaceName`, `FaceSide`
- `WallAngleDeg`, `FaceNormalDeg`
- `P1X/P1Z/P2X/P2Z`, `BaseY`, `LengthMm`, `HeightMm`, `ElementCount`
- Soft-delete / timestamps / autor

**AssemblyViewElement**

- `ViewId`, `PieceId` (sin FK rígida si hay purgas), `MasterArticleId`, `Code`, `Sequence`
- `InsertX/Y/Z`, `RotX/Y/Z`
- `LocalX`, `LocalY`, `LocalDepth`, `IsThrough`

**Piece += FaceId** (nullable).

### 11.2 Planos guardados

**AssemblyPlan** + **AssemblyPlanView**: PDF de hoja + PDF por vista, `paper`, `scale`, `layoutJson`, `signature`, metadatos.

### 11.3 Adjuntos globales

**AssemblyAttachment**: `kind = detail|legend`, archivo o `TextHtml`.

### 11.4 Sello

- Empresa: logo sello, color fondo, HTML pie.
- Diseño: JSON de valores editables del sello + sector.

---

## 12. API lógica (contratos, independientes de ASP.NET)

| Operación | Entrada | Salida |
|-----------|---------|--------|
| `GenerateAssemblyViews` | `designId` | Lista de caras + conteos; regenera o reutiliza |
| `AssemblyView` | `designId`, `faceId` | Cara + piezas (locales, STL, kind, color, nominal W/H) |
| `SaveAssemblyPlan` | PDF hoja + PDFs vistas + layout + signature | `planId` |
| `ListAssemblyPlans` | `designId` o `offerId` | Metadatos |
| `ExportAssemblyPlanDwg` | DXF | DWG bytes |
| `AssemblyStamp` / `SaveAssemblyStamp` | `designId`, values | values + helpers |

Seguridad: función protegida tipo `Desing_2.GenerateAssemblyViews` (solo usuarios autorizados).

---

## 13. UX mínima a implementar en BricsCAD

1. Comando **PLANO_MONTAJE** (o ribbon).
2. Asegurar encofrado presente (o generar); esperar estabilidad de piezas.
3. Calcular / mostrar lista F-n (tooltip: ángulo, nº piezas).
4. Al elegir cara: viewport o layout con elevación + cotas.
5. Comando **HOJA_MONTAJE**: paperspace o editor; drag & drop de vistas; sello; escalas.
6. **PDF** y **DWG**.
7. Si el modelo cambia (firma de muros distinta): invalidar capturas y hoja.

Robustez:

- Nunca dejar UI en `busy` eterno; log etiquetado `[plano de montaje]`.
- Reintentos al cargar caras / miniaturas WebGL.
- En modo solo muros 3D: permitir capturas; no exigir vistas de encofrado vacías en el PDF.

---

## 14. Pruebas que debe pasar el spike

1. **Rectángulo cerrado:** 4 exteriores + 4 interiores; F-1 exterior “abajo” mira −Z (o el sur de tu convenio).
2. **L:** exteriores en horario; interiores después; centroide dentro de la L.
3. **T:** dos grupos (rama que llega al alma no fusiona por el punto medio).
4. **Oblicuo:** `WallAngleDeg` con 3 decimales coherente.
5. **Tirante en eje:** `Through`, aparece en 2 vistas.
6. **Panel de esquina** fuera del segmento del eje pero dentro de ±1100 mm: entra en la cara.
7. **Paridad** si hay dos implementaciones del builder de caras.
8. Cotas: remate, tumbado, nominal vs medido ±30 mm.
9. Hoja: vista fuera de marco no sale en PDF; deshacer/rehacer de colocación.
10. Firma de muros: cambio de longitud invalida capturas.

Casos de referencia conceptuales del producto (solo como tipología, no como datos a copiar): diseño tipo «L con ~120 piezas» → 4 vistas, tirantes duplicados en elementos; diseño con encofrado desfasado → muchas piezas `outside`.

---

## 15. Mapa de módulos del producto de referencia (orientativo)

No copies archivos; úsalos solo como mapa mental si algún día tuvieras acceso autorizado:

| Concepto | Módulo típico |
|----------|----------------|
| Generar / listar vistas | `desing2-assembly-plan` |
| Matriz cara frontal | `desing2-assembly-view-frame` |
| Cotas | `desing2-assembly-view-dims` |
| PDF vista / frame | `desing2-assembly-view-pdf` |
| Capturas | `desing2-assembly-captures` |
| Layout puro mm | `desing2-assembly-sheet` |
| Editor hoja | `desing2-assembly-sheet-editor` |
| DWG/DXF | `desing2-assembly-dxf` |
| Adjuntos | `desing2-assembly-attachments` |
| Builder caras C# | `DesignWallFaceBuilder` |
| Persistencia vistas | `DesignAssemblyViewRepository` |
| Builder caras JS (paridad) | `desing2-wall-faces` |

---

## 16. Pendientes conocidos del producto (no bloquean el spike)

- Persistir capturas y layout de hoja en BD (hoy browser storage).
- Muros curvos / pilares con caras.
- PDF vectorial completo.
- Marcar planos guardados como “desactualizados” vs firma actual.
- Revisar convenios de signo Y CAD ↔ Z escena entre plugins.

---

## 17. Checklist de entrega del spike BricsCAD

- [ ] Builder F-n con tests de rectángulo, L, T, oblicuo.
- [ ] Asignación Holds + Through.
- [ ] Elevación frontal + cotas + línea de tierra.
- [ ] Modo colores y modo líneas.
- [ ] Captura con/sin escala.
- [ ] Hoja A1 con sello editable y escalas por vista.
- [ ] Recuento sin duplicar Through.
- [ ] Export PDF A1 y DWG de líneas con capas.
- [ ] Invalidación por `designSignature` de muros.
- [ ] Documento de convenio de coordenadas BricsCAD ↔ mm internos.

---

## 18. Resumen en una frase

**Plano de montaje = (caras F-n de grupos de ejes) + (piezas proyectadas a locales de cara) + (elevaciones acotadas) + (hoja a escala con sello) + (PDF/DWG), con regeneración cuando cambia la geometría de muros.**

Fin del informe.
