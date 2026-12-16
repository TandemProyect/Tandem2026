# Plano de montaje (vistas por cara)

US «Generar plano de montaje». Hecho (25/11/2026): tablas, icono, cálculo de caras, ventana de vistas y visor de cada cara con cotas, línea de tierra y modo colores. Falta el plano imprimible (planta, perspectiva y vistas laterales acotadas, como el `88078-PLANO-…-ATK60_Núcleo.pdf` de `No_Publicar/Proyecto Vistas/`), que leerá estas tablas.

## Para continuar (agente nuevo)

Comando: «Lee AGENTS.md y Docs/areas/encofrado-atk60/plano-montaje.md y continúa el plano de montaje: <lo que quieres>». Área: encofrado ATK-60 + visor Desing_2; el visor es código común (`Docs/codigo-comun.md`).

| Parte | Archivo |
|-------|---------|
| Endpoints `GenerateAssemblyViews` (POST) y `AssemblyView` (GET) | `Desing/Controllers/Desing_2Controller.cs` |
| Generar vistas, cargar una vista, clasificar piezas (`DesignAssemblyPieceKind`) | `Desing/Repositories/RepositoryDesing2/DesignAssemblyViewRepository.cs` |
| Caras F-n, marco de la cara (`DesignWallFaceFrame`, `Holds`), lado de la pieza | `Desing/Repositories/RepositoryDesing2/DesignWallFaceBuilder.cs` (+ `.Verify.cs`) |
| Icono, lista, montaje de la vista, colores, etiquetas F-n | `Desing/Scripts/Desing2/desing2-assembly-plan.js` (módulo, `?v=` en `Viewer.cshtml`) |
| Planta → cara vista de frente | `Desing/Scripts/Desing2/desing2-assembly-view-frame.js` |
| Cotas y línea de tierra | `Desing/Scripts/Desing2/desing2-assembly-view-dims.js` |
| Visor (mismo del recuento): `loadScene` | `Desing/Scripts/DesignToolsAutocad/plugin-cad-block-preview.js` |
| Botón del icono | `Desing/Views/Desing_2/_Desing2ModeToolBar.cshtml` (junto a «Oferta cliente») |
| Ventana de vistas | `Desing/Views/Desing_2/Viewer.cshtml` (`#desing2AssemblyViewsModal`) |
| Caja del visor, botón colores, `window.Desing2ArticleStlBox` | `Desing/Views/Desing_2/_Desing2StlViewerWorkspace.cshtml` |
| Enganches en el visor principal (`maStlDesing2AssemblySceneGroups`, `maStlDesing2AssemblyShowFaces`) | `Desing/Scripts/MasterArticles/master-article-details-stl-viewer.js` |
| Textos es/en (`StlPreview_AssemblyPlan*`, `StlPreview_AssemblyViews*`) | `Desing/Scripts/ResourceGenerators/_gen_masterarticles_resources.js` → `node` regenera `Resources/MasterArticles.*` |

Al cambiar: `node --check` y subir `?v=` del módulo en `Viewer.cshtml`; MSBuild 17 con 0 errores; las dos pruebas de abajo. Diseños de prueba en local: 30009 (L correcta, 121 piezas), 40021 (L con encofrado antiguo guardado: 531 piezas fuera).

## Qué hace el icono

Icono **Plano de montaje** (`ri-draft-line`) en la barra flotante de modos del visor Desing_2, justo después de «Oferta cliente» (grupo de la IA, `_Desing2ModeToolBar.cshtml`) → `POST Desing_2/GenerateAssemblyViews?designId=N`. Solo en el visor web, no en la paleta de AutoCAD; se oculta si la función `Desing_2.GenerateAssemblyViews` está protegida y el usuario no la tiene.

1. Calcula las caras de los muros guardados, con los mismos **F-n** que Develop › «ID Faces».
2. Pone `NumberFaceId` a las piezas de la última tanda (`QueryLatestActive`) que no tienen una cara válida.
3. Pasa a borrado lógico las vistas anteriores del diseño y crea una vista por cara con sus piezas.

El icono se ve con **Encofrar o Colores** (vistas por cara + capturas) y en **muro 3D** sin encofrar (solo capturas, nunca vistas de encofrado; la perspectiva sale vacía y no entra en Generar PDF). Al terminar de pintar, cada pieza guarda su F-n (`maStlAssemblyFaceId`) y queda una lista en el visor (`desing2AssemblyNoteScene`). El clic lee esa lista y abre las vistas al momento: no guarda el recuento ni llama a `GenerateAssemblyViews`. El POST del servidor sigue existiendo para el plano guardado, pero el visor ya no lo espera.

Si las vistas guardadas son posteriores al último cambio de los muros y de las piezas del diseño (altas, cambios y borrados, ± 0,5 s), no se regeneran: `DesignAssemblyViewRepository.LoadCurrent` las devuelve (`reused = true`, aviso «Sin cambios en el diseño»). Si algo cambió, `Generate` **borra de verdad** (DELETE, solo este diseño; lo pidió Juan) las vistas y sus piezas, recalcula la cara de todas las piezas sin fiarse del `NumberFaceId` guardado (lo reescribe, o lo pone a NULL si la pieza ya no está sobre ningún muro) y crea las vistas nuevas.

## Visor de vistas

Tras generar sale el panel flotante **Vistas del plano de montaje** (`#desing2AssemblyViewsModal` en `Viewer.cshtml`, estilos en un `<style>` junto a él): estrecho (230 px), solo nombre de la vista e icono (muro, grados y piezas en el texto al pasar el ratón), se arrastra por la cabecera dentro del visor, no bloquea el diseño y **no se cierra al elegir una cara** (la elegida queda marcada) para pasar de una a otra; se cierra con su X. Al elegir una:

1. `GET Desing_2/AssemblyView?designId=N&faceId=F` devuelve la cara (P1/P2, base, largo, alto, `UX/UZ`, `NX/NZ`) y sus piezas con posición, giros, `LocalX/LocalY/Depth` y STL (`DesignWallArticleRepository.ResolveStlPair`, igual que el recuento).
2. `Scripts/Desing2/desing2-assembly-plan.js` (módulo) monta la cara: plano gris semitransparente de largo × alto y las piezas, pasadas a la cara vista de frente con `desing2-assembly-view-frame.js` (X a lo largo desde P1, Y altura, Z hacia quien mira).
3. La pinta en **el mismo visor del recuento** (`#desing2-article-stl`, `TandemCadBlockPreview.loadScene`): ampliar, zoom, encuadrar, fondo oscuro, corte X/Y, ejes, cubo de vistas, orto/iso, pantalla completa, mover y redimensionar. Abre en FRONT **ajustada al visor con un 6 % de margen** (`fitTight` en `plugin-cad-block-preview.js`: centra lo que se ve desde la dirección de la cámara; en ortogonal usa `camera.zoom`, en perspectiva acerca la cámara). Lo mismo al cambiar de cara con el cubo y al pulsar Encuadrar, que en estas escenas no vuelve a la isométrica.
4. **Cotas** (`desing2-assembly-view-dims.js`, como el plano de referencia): arriba la cadena de paneles y remates de la fila de abajo y, encima, el largo total de la cara; a la izquierda las alturas de panel (y la total si hay varias filas). Se miden con la caja de cada pieza ya colocada; el texto usa la medida nominal del maestro si encaja (±30 mm), si no la medida a 5 mm. Formato «0,6m». Debajo, la **línea de tierra**.
5. Botón **Pintar en colores** (paleta, `#plugin-blocks-tool-colors`, solo con una vista abierta): el bastidor de cada panel, vertical o tumbado, con el color del maestro (`TextColor1`, igual que «Colores» del visor); el fenólico y el resto no cambian. Se mantiene al cambiar de vista.
6. Botón **Ver en líneas** (`#plugin-blocks-tool-lines`, al lado): las mismas piezas pasan a aristas. Un relleno del color del fondo escribe profundidad, así que las aristas que quedan detrás no se dibujan. El paño gris y las cotas siguen. Colores y líneas no van a la vez: al pulsar uno se apaga el otro. También en la planta de encofrado.

`AssemblyView` clasifica cada pieza en el servidor (`DesignAssemblyPieceKind`): panel si el maestro trae ancho y alto de panel (sin maestro, por el código 27…, E27…, 12…, 24…, 3120…), remate si empieza por REMATE, tumbado si `RotationX` = 90; y devuelve ancho, alto y color nominales.

Origen de cada pieza, por orden: copia exacta del encofrado pintado en la escena (código + posición ±1 mm; cada objeto se usa una vez, con su fenólico) → artículo manual cargado con el diseño (`maStlManualArticleId`) → su STL con el giro guardado → cubo rojo si no hay STL. Si alguna no es exacta, el estado lo dice: «N aproximadas: encofra para verlas exactas».

Las plantas automáticas («Planta» y «Planta muros») se quitaron el 01/12/2026 a petición de Juan: las vistas de conjunto se hacen ahora con **Capturar** (con o sin escala).

**PDF a escala de una vista** (OBSOLETO, quitado del panel el 02/12/2026; el PDF se hace en «Generar PDF». Queda la librería: selector `#desing2AssemblyViewsScale` 1:10…1:200, por defecto 1:50, y botón `#desing2AssemblyViewsPdf`, activo con una vista o planta abierta). `Scripts/Desing2/desing2-assembly-view-pdf.js`:

- `renderViewAtScale(THREE, group, scale)`: clona el grupo de la vista abierta y lo pinta de frente con cámara ortogonal en un WebGL aparte. La escena está en mm, así que en papel mide medida real / escala (`paperSizeMm`). Usa 8 px por mm de papel (≈ 200 ppp), bajando si un lado pasa de 8192 px; el tamaño en papel no cambia. Es la pieza que usará el plano general para colocar vistas a escala.
- `viewPdfDefinition`: página = dibujo + 10 mm de margen, imagen a su tamaño exacto en papel, rótulo «VISTA: … · Escala 1:N» y barra de 1 m. Se descarga como `Plano-montaje-<diseño>-<vista>-1-<N>.pdf`.
- PDF con `pdfmake` 0.1.36 (`Scripts/datatables/pdfmake-0.1.36`, cargado solo al pulsar). Es imagen, no vectorial.

**Vistas capturadas** (dos botones al pie del panel: «Sin escala» `#desing2AssemblyViewsCapture` y «Con escala» `#desing2AssemblyViewsCaptureScaled`; `desing2-assembly-captures.js`):

- Al pulsar uno se cierra el visor de la vista, se oculta el panel y las etiquetas F-n, y sale abajo una barra flotante con Capturar y Cancelar. Mientras, el diseño se mueve con normalidad.
- Capturar pide la **ventana por dos puntos**: una capa con cursor en cruz sobre el lienzo; primer clic = esquina, se ve el rectángulo, segundo clic = esquina opuesta (Esc vuelve a navegar). La foto (sin sombras) se hace a la resolución justa para que la ventana salga a unos 2400 px (`captureLongFor`, tope 6000) y se recorta (`windowCropRect`, `cropDataUrl`). La foto normal del visor sigue igual.
- **Sin escala**: `window.maStlDesing2CaptureViewPng(n)`, lo que se ve (perspectiva). Nombre «Vista 3D n», icono de cámara. PDF en A4 apaisado, sin escala (`capturePdfDefinition`).
- **Con escala**: `window.maStlDesing2CaptureViewScaledPng(n)`. El visor de Desing_2 siempre está en perspectiva (FOV 40), así que la foto se hace con una cámara **ortogonal** en la misma posición y dirección, con el alto de imagen que ve la perspectiva en `controls.target`. Devuelve `mmPerCssPx`; la captura guarda `mmPerPx` (mm reales por px de la imagen, `capturedMmPerPx`). Nombre «Vista a escala n», icono de regla; el visor dice su medida real. El PDF usa el selector de escala, como las caras. En el plano general entra a escala. Mejor encuadrar de frente o desde arriba: en una vista oblicua la escala es la del plano que pasa por el punto mirado.
- **Textos en la captura**: cifras de cotas y etiquetas W-n / S-n / F-n son HTML sobre el lienzo y la foto WebGL no las lleva. maStlCaptureDrawDimLabels (visor principal) las pinta en la imagen proyectando labelMid de cada maStlWallDimEntries con la cámara de la captura (también la ortogonal de «Con escala»), con el giro de la cota y el estilo calculado del elemento (letra, color, fondo, borde) escalado a la resolución de la foto. Vale también para la foto normal del visor.
- Las capturas se guardan en **IndexedDB** del navegador (`desing2-assembly` / `captures`, por diseño), salen en la lista antes de las caras (con papelera) y se abren en el visor como una lámina con la imagen. Todavía no están en la base de datos: en otro navegador u ordenador no se ven.

**Generar PDF: plano general A0–A4** (botón «Generar PDF» al pie del panel, `#desing2AssemblyViewsSheet`). Es como el boceto de Juan del 02/12/2026:

- **Ventana emergente** (`desing2-assembly-sheet-editor.js`): se mueve por la barra de arriba, se redimensiona desde la esquina de abajo a la derecha y se cierra con la X o Esc; recuerda posición y tamaño (`store.win`). Al redimensionarla la hoja se vuelve a encuadrar (`ResizeObserver`). A la **izquierda**, la hoja con el selector **Formato** debajo (A0, A1, A2, A3, A4; por defecto A1). A la **derecha**, una columna con desplazamiento con las **miniaturas de todas las vistas** (perspectiva, capturas y caras con piezas) y el selector **Escala por defecto** debajo (1/20…1/200, por defecto 1/50).
- **Escala por vista**: cada vista colocada lleva debajo su selector de escala (placed[id].scale); cambiarla no mueve su esquina de arriba a la izquierda. Una vista nueva entra con la escala por defecto; si se vuelve a arrastrar, conserva la suya. El rótulo del PDF lleva la escala de cada vista y el cajetín pone la escala común o «Varias» (sheetScaleText).
- **Estilo por vista**: junto a la escala, cada vista pintada (caras y perspectiva) tiene **Normal / Colores / Líneas** (placed[id].style, por defecto Normal). Colores = bastidor con el color del maestro; Líneas = aristas sin las de detrás (pplyAssemblyColors / pplyAssemblyLines vía opts.style(holders, modo)). Cada estilo se pinta una vez al elegirlo y se guarda en memoria; las capturas no tienen estilo (son la imagen tal cual).
- **Zoom y desplazamiento** por la hoja: rueda = zoom centrado en el cursor (0,3× a 25×); arrastrar el papel (fuera de las vistas) o botón central = mover; «Encuadrar» (junto a Formato) vuelve a la hoja entera. Se hace con 	ransform sobre el escenario, así que arrastrar y soltar dividen por k × zoom. Cambiar de formato vuelve a encuadrar.
- **Cargador**: al pulsar «Generar PDF» sale el cargador del visor mientras se piden las vistas; dentro, un cargador (setLoading) tapa hoja y miniaturas mientras se pintan («Preparando vistas n/N»), al cambiar el estilo de una vista («Pintando la vista…») y al generar el PDF («Generando el PDF…», se quita con el callback de download). setLoading espera a un fotograma para que se vea antes del trabajo pesado.
- **Quitar y deshacer**: una vista se quita con la × (arriba a la izquierda, se ve al pasar el ratón o con la vista seleccionada), con Supr/Retroceso sobre la seleccionada o con «Quitar de la hoja» en su miniatura de la derecha (sirve aunque la vista se salga de la hoja por la escala). Botones **Deshacer / Rehacer** (y Ctrl+Z, Ctrl+Y o Ctrl+Mayús+Z) sobre colocar, mover, escala, estilo y quitar; historial de 100 pasos en memoria (emember antes de cada cambio de store.placed).
- **Tamaño, nombre y hoja limpia**: las vistas sin escala se dimensionan con el tirador azul de abajo a la derecha (mantiene la proporción; placed[id].w en mm de papel). El nombre («VISTA: …») se cambia con doble clic sobre él (Intro guarda, Esc cancela; placed[id].title, vacío = nombre original) y sale así en el PDF. El botón del ojo de la barra oculta selectores, × y tiradores para ver la hoja limpia (store.hideControls). Todo entra en deshacer/rehacer.
- **Si el diseño cambia, se empieza de cero** (syncDesign en desing2-assembly-plan.js, al pulsar el icono Plano de montaje y otra vez al pulsar «Generar PDF»): las vistas se vuelven a sacar de la escena y se calcula la huella del diseño (designSignature: **solo los muros**: caras con extremos, largo y alto, sin piezas, para que una captura valga igual en muro 3D y con encofrado; en localStorage desing2-assembly-signature:<diseño>). Cada captura guarda la huella con la que se hizo (signature); las de otra huella o sin huella (antiguas) se borran. La hoja del PDF también guarda su huella (store.signature) y, si no coincide, empieza vacía. Si cambió, se vacía la caché de vistas y se cierra la vista abierta. Aviso: «El diseño ha cambiado: vistas regeneradas, N capturas y la hoja del PDF borradas».
- La hoja empieza vacía. Las miniaturas se **arrastran a la hoja** (arrastrar y soltar del navegador). La vista queda centrada donde se suelta (`dropPosition`) y en la hoja mide medida real / escala. Las vistas sin escala (perspectiva, capturas sin escala) ocupan como mucho el 40 % del ancho del dibujo. En la hoja se mueven con el ratón y se quitan con la × (al pasar el ratón). Las miniaturas ya colocadas salen atenuadas. Lo que se sale del dibujo se marca en rojo y no entra en el PDF.
- `desing2-assembly-sheet.js` (funciones puras): `sheetLayout` (marco, zona de dibujo a la izquierda y columna a la derecha con la leyenda arriba y el cajetín abajo), `itemPaperSize`, `placedInside`, `dropPosition`, `panelLegend` y `sheetPdfDefinition` (hoja a tamaño real con posiciones absolutas). `autoLayout` y `fitScale` ya no los usa la pantalla, pero se mantienen.
- Cada vista que no es captura se pinta una vez (`renderView`, 0,4 px por mm real, como mucho 4096 px).
- Formato, escala y posiciones se guardan en `localStorage` (`desing2-assembly-sheet:<diseño>`, `placed`). Todavía no van a la base de datos.- Cajetín: logo de la plantilla, «PLANO DE MONTAJE», `ContextSubtitleLine` (obra — oferta — diseño), diseño, fecha, escala y papel.

Enganches: `window.maStlDesing2AssemblySceneGroups` (visor principal) y `window.Desing2ArticleStlBox` (script del recuento en `_Desing2StlViewerWorkspace.cshtml`).

**Caras en la escena** (`window.maStlDesing2AssemblyShowFaces(on, faceId)`, visor principal): al generar se ve una etiqueta F-n de cada cara, del color de la cara, a tamaño fijo en pantalla (como las cotas: se recalcula en cada fotograma, orto y perspectiva) y separada del muro 600 mm + 34 px con una línea guía; al abrir una vista su cara se resalta en naranja con la etiqueta más grande. Se apaga al cerrar la lista sin elegir, al cerrar el visor o al abrir un artículo del recuento. Usa la misma numeración que el servidor (`buildDesignWallFaces`), así que la escena debe tener los muros guardados.

## Pestañas de la hoja: Vistas, Detalles, Leyendas, Recuentos

- En la columna derecha de «Generar PDF» hay cuatro pestañas (`desing2-assembly-sheet-editor.js`, `setTab`): **Vistas** (caras, perspectiva y capturas, como antes), **Detalles** (PDF), **Leyendas** (Word `.docx`) y **Recuentos** (tabla generada con **Código, Nombre, Cantidad, Peso uds, Peso total, M2 y M2 total**, con totales abajo).
  El recuento se calcula desde las piezas de las caras activas (sin duplicar pasantes) y se pinta con el ancho del sello para poder arrastrarlo a la hoja. Todo se arrastra a la hoja igual que las vistas, como vista sin escala (tirador para el tamaño). Cada página de un PDF es una imagen («Nombre · p. n», hasta 20 páginas).
- **Pestaña de cada miniatura** (corregido el 15/12/2026): `item.group` es solo la pestaña (`details` / `legends`); sin texto, va a «Vistas». El grupo 3D de la vista (para las líneas del DWG) está en `item.scene`. Cuando compartían `group`, las caras y la perspectiva no salían en ninguna pestaña y «Vistas» quedaba vacía. La cadena de miniaturas tiene un `catch` final: un fallo inesperado quita el cargador y avisa.
- **Detalles y leyendas son globales**: salen en todos los diseños. Botón «Adjuntar PDF» / «Adjuntar Word» arriba de la pestaña (varios a la vez) y papelera en cada miniatura: borra el documento de todos los diseños (borrado lógico) y lo quita de la hoja.
- Tabla `TSql_AssemblyAttachment` (`TextKind` = `detail` | `legend`, sin enlace al diseño), script `2026-12-02_create_TSql_AssemblyAttachment.sql`, aplicado el 02/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Archivos en `~/Files/AssemblyAttachment/<kind>/<guid>.<ext>`.
- Servidor: `Controllers/Desing_2Controller.AssemblyAttachments.cs` (`UploadAssemblyAttachment` comprueba extensión y cabecera `%PDF` / `PK`, `ListAssemblyAttachments?kind=`, `AssemblyAttachmentFile?id=`, `DeleteAssemblyAttachment`) y `Repositories/RepositoryDesing2/AssemblyAttachmentRepository.cs` (SQL directo).
- Navegador: `Scripts/Desing2/desing2-assembly-attachments.js` pasa cada documento a imagen. PDF con pdf.js 3.11; Word con mammoth (a HTML, ancho A4) + html2canvas. Librerías en `Scripts/vendor/assembly-sheet/` (con sus licencias), cargadas solo al abrir la hoja. Solo `.docx`; el `.doc` antiguo no se puede leer.
- Al guardar el plano, cada detalle o leyenda colocada se guarda también como vista (`TextKind` = `detail` | `legend`).
- **Leyendas escritas en la aplicación (05/12/2026)**: en «Leyendas» ya no se adjunta Word. «Nuevo texto» abre un editor (negrita, cursiva, subrayado, tamaño, izquierda / centro / derecha / justificado, listas) y el lápiz de la miniatura lo edita (cambia en todos los diseños). Se guarda en `TSql_AssemblyAttachment.TextHtml` (`TextKind` = `legend`, extensión `.html`, sin archivo) con `SaveAssemblyLegendText` (`id` opcional, `name`, `html`), limpio con `StampHtml.SanitizeRich`. En el navegador se pasa a imagen con html2canvas (`renderHtmlText`, 600 px de ancho, fondo transparente). Script `2026-12-05d_alter_TSql_AssemblyAttachment_TextHtml.sql` (las 5 bases). Las leyendas Word antiguas siguen saliendo.

## Generar siempre (robustez)

- El icono del plano está visible en todos los modos. En líneas o muro 3D pulsa «Encofrar» (`ensureFormwork`; puede preguntar fases) y espera a que el nº de piezas de la escena deje de cambiar (hasta 120 s) antes de sacar las vistas. Con Encofrar / Colores también espera a que el encofrado esté entero (`waitStableFormwork`, hasta 10 s): antes, si se pulsaba mientras se pintaba, salían 0 vistas o algunas.
- `busy` siempre se libera y los errores se avisan y salen en consola (`[plano de montaje]`).
- «Generar PDF»: cada cara se pide con un reintento (`viewByIdRetry`); las que fallan se avisan por nombre y no tumban las demás.
- Editor: cada miniatura se intenta 3 veces y entre intentos se tira el WebGL (contexto perdido). Las que no salen se avisan por nombre. En muro 3D sin caras, la lista lo explica.

## Varios planos por diseño (páginas)

- Cada diseño puede tener varios planos en «Generar PDF»: botón **Nuevo plano** (arriba a la derecha de la hoja) y paginador `< Página n/N >` con papelera (abajo a la derecha). Cada plano tiene su formato y sus vistas colocadas.
- `localStorage` `desing2-assembly-sheet:<diseño>`: `pages: [{ paper, placed }]` y `page` (actual); `placed` / `paper` sueltos = los del plano abierto (las hojas anteriores pasan a ser el plano 1, `normalizePages`). Funciones puras en `desing2-assembly-sheet.js`: `normalizePages`, `addPage`, `removePage`, `pagesWithItem`.
- Deshacer / rehacer es del plano abierto (se vacía al cambiar de plano). La miniatura dice «En plano n» si la vista ya está en otro plano.
- **Guardar** y **PDF** son del plano abierto; su número sale en el sello como «Plano nº» (H) y en el nombre del archivo. Si cambia el diseño (huella), queda un solo plano vacío.

## Sello (cajetín) de la hoja

Abajo en la columna derecha, como el plano de referencia de Atenko.

**Valores del apartado 3 (A–E, G, I): propios del sello y editables.** Se guardan por diseño en `TSql_Design_V2.TextAssemblyStampJson` (`client`, `jobside`, `sector`, `system`, `date`, `offerNumber`, `revision`). La primera vez que se abre la hoja, el servidor los rellena con las **ayudas** de la tabla de abajo y los guarda: desde ahí son permanentes, aunque cambie el cliente o la oferta. Se editan con el botón **Sello** de la barra o con doble clic en el sello. «Rellenar con los datos del diseño» vuelve a copiar las ayudas actuales (no guarda hasta pulsar Guardar). Fecha vacía = la de hoy. Escala (F) y Plano nº (H) siguen siendo automáticos. `AssemblyStamp?designId=` devuelve `values` y `helpers`; `SaveAssemblyStamp` (`designId`, `values` JSON) guarda solo las claves conocidas, recortadas, y copia el sector a `TextSector`.

De arriba abajo (columna «De dónde sale» = ayuda):

| Apartado | Contenido | De dónde sale |
|----------|-----------|---------------|
| 5 | Notas | Un **detalle** (PDF) arrastrado encima del sello. No es parte del sello |
| 4 | Revisiones: «0 CONSTRUCCIÓN» y «Nº REVISIÓN» | Fijo |
| 3 A | Cliente | Oferta del diseño (`TSql_Design_V2.LinkOffers` → `TSql_Offers.LinkClient_V2`; si no, el cliente de la obra) |
| 3 B | Obra | `TSql_Offers.LinkJobside` → `TSql_Jobside.TextLabel` |
| 3 C | Sector | `TSql_Design_V2.TextSector` (se actualiza al guardar el sello) |
| 3 D | Sistema | Última oferta de cliente del diseño (`TSql_ClientOffer.LinkSystem`); si no hay, el primer sistema activo de la empresa |
| 3 E | Fecha | La de hoy |
| 3 F | Escala | La de las vistas con escala colocadas (o «Varias» / «-») |
| 3 G | Nº oferta | `TSql_Offers.AddOfferNumber` |
| 3 H | Plano nº | Número de la página (plano) en «Generar PDF» |
| 3 I | Revisión | Por ahora fija «0». Pendiente de definir con Juan |
| 2 | Logo propio del sello sobre su color | `TSql_Company.TextStampLogo` (se sube en Empresa; vacío = sin logo, nunca el de la empresa) y `TextStampLogoBackColor` |
| 1 | Pie propio del sello (dirección), varias líneas con negrita, cursiva, subrayado y alineación | `TSql_Company.TextStampAddressHtml`: HTML limpio (`StampHtml.Sanitize` al guardar y al leer). Independiente de la dirección de la empresa. Como mucho 6 líneas |

- Empresa = la del empleado del usuario (`TSql_Employee.LinCompany`). Logo, fondo y pie se editan en Empresa → Crear/Editar, bloque «Sello del plano de montaje» (`Views/TSql_Company/_CompanyStampFields.cshtml`): subida del logo a `~/Files/Intranet/CompanyStamp/` (`IntranetFileHelper.TrySaveCompanyStampLogo`) y editor del pie como los textos de la plantilla de oferta (`contenteditable` + `execCommand`).
- Scripts `2026-12-05_alter_Company_Design_assembly_stamp.sql` y `2026-12-05b_alter_TSql_Company_stamp_address.sql` (añade `TextStampAddressHtml`; quita `TextPhone`, `TextEmail`, `TextWeb`, que solo vivieron ese día, si están vacías), aplicados el 05/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Columnas fuera de `Model.edmx`: `Repositories/RepositoryDesing2/AssemblyStampRepository.cs` (SQL directo).
- Servidor: `Controllers/Desing_2Controller.AssemblyStamp.cs` (`AssemblyStamp?designId=` JSON, `SaveAssemblyStamp`). Script de la columna de valores: `2026-12-05c_alter_TSql_Design_V2_assembly_stamp_json.sql` (las 5 bases, 05/12/2026).
- Pie: `stampHtmlLines(html)` (sin DOM) lo pasa a líneas con tramos `{ text, bold, italic, underline }`; vista previa con `<span>` y PDF con texto pdfmake por tramos.
- Dibujo: `stampDrawing(block, data, texts)` en `desing2-assembly-sheet.js` devuelve rectángulos, líneas, textos e imagen en mm. La usan la vista previa del editor y el PDF, así que salen iguales. Alto del sello = 16,2 filas de `0,07 × ancho de columna` (A1: 143 mm), como mucho el 62 % del alto del marco.

## Planos guardados (PDF en el servidor)

- **Guardar** (botón verde en la ventana Generar PDF): pide el nombre y sube por `FormData` a `POST Desing_2/SaveAssemblyPlan` el PDF de la hoja (`plan`) y el PDF de cada vista colocada dentro de la hoja (`view0…`; las de escala con `viewPdfDefinition` a su escala, las sin escala con `capturePdfDefinition` en A4), más `paper`, `scale` (común o «Varias»), `layoutJson` (`placed`), `signature` (huella de muros) y `views` (nombre, tipo, escala, estilo). Un diseño puede tener muchos planos.
- **Servidor** (`Controllers/Desing_2Controller.AssemblyPlans.cs`, `Repositories/RepositoryDesing2/DesignAssemblyPlanRepository.cs`, SQL directo): comprueba que cada archivo empieza por `%PDF`, los guarda en `~/Files/AssemblyPlan/<año>/<diseño>/<guid>.pdf` y escribe `TSql_DesignAssemblyPlan` + `TSql_DesignAssemblyPlanView` en una transacción (si falla, borra los archivos subidos). `ListAssemblyPlans?designId=|offerId=` (JSON), `AssemblyPlanFile?id=&view=` (PDF en línea, otra pestaña), `DeleteAssemblyPlan` (borrado lógico de plano y vistas, con antiforgery; los archivos se quedan).
- **Oferta** (`Views/Jobside/_OfferAssemblyPlansPane.cshtml`, pestaña «Planos de montaje» de `OfferDetails`): todos los planos de los diseños de la oferta (`TSql_Design_V2.LinkOffers`), con diseño, formato, escala, usuario y fecha; debajo de cada plano, sus vistas (tipo, estilo, escala). Cada uno se abre en PDF; el plano se puede borrar. Textos en `_gen_jobside_resources.js` (`OfferWorkspace_AssemblyPlans_*`).
- Tablas: script `Desing/Scripts/TemporalScript/2026-12-02_create_TSql_DesignAssemblyPlan.sql`, aplicado el 02/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Aún no están en `Model.edmx`.
- Pendiente: la pestaña en el detalle del diseño (no hay página de detalle de diseño todavía); marcar planos «desactualizados» comparando `TextDesignSignature` con la huella actual.

## Plano en DWG (solo líneas y textos)

- Botón **DWG** (junto a PDF en «Generar PDF»): descarga el plano abierto en `.dwg` (ACAD2018), en mm de papel 1:1, **sin bloques**. Textos, cotas e imágenes van como **TEXT**; lo demás, como **LINE** o **POLYLINE**.
- `Scripts/Desing2/desing2-assembly-dxf.js`: `viewVectors` proyecta las aristas (`EdgesGeometry` 25°) y las líneas de cota de cada vista con escena 3D (caras y perspectiva) con la misma cámara y encuadre que la imagen (`viewFrame` de `desing2-assembly-view-pdf.js`). Aristas = vivas (> 25°), bordes y **siluetas** (curvas: puntales, tubos). **Líneas ocultas**: se pinta un mapa de profundidad con la misma cámara (WebGL, hasta 4096 px) y de cada arista solo quedan los tramos visibles (margen 2 mm o 1,5 px); sale lo mismo que la imagen del PDF. Sin WebGL salen todas. Las etiquetas de cota (`userData.assemblyDimLabel`) pasan como texto con su giro.
- `sheetDrawing` monta la hoja como el PDF: marco y columna, vistas y su rótulo «VISTA: …», leyenda de paneles y sello (`stampDrawing`). Las capturas, los detalles, las leyendas y el logo, que son imágenes, salen como marco con su nombre. Lo que se sale de la hoja no entra. `toDxf` escribe un DXF R12 (Y hacia arriba, texto no ASCII como `\U+XXXX`, estilo STANDARD con arial.ttf).
- Capas: MARCO, SELLO, VISTAS, COTAS (rojo), TEXTOS, IMAGENES.
- Servidor: `POST Desing_2/ExportAssemblyPlanDwg` (`designId`, `name`, archivo `dxf`) pasa el DXF a DWG con ODA (`Desing2DwgConverter.TryConvertDxfToDwg`, `ODAFileConverter "in" "out" ACAD2018 DWG 0 1 "*.DXF"`) en una carpeta temporal y lo devuelve; no se guarda. Sin ODA → JSON `oda_missing`.

## Caras (F-n)

- Servidor: `Repositories/RepositoryDesing2/DesignWallFaceBuilder.cs`, copia exacta de `Scripts/Desing2/desing2-wall-faces.js` (`buildDesignWallFaces`). **Si cambias uno, cambia el otro** y repite la prueba de paridad.
- Solo ejes `TextWallRole = 'axis'`, en el orden de carga (`NumberLineId`). Grosor = 2 × `NumberOffsetMm` de su primera cara; si no tiene, `NumberWidth`.
- Por grupo conectado (extremos a menos de 50 mm): primero las exteriores en sentido horario desde la de abajo, luego las interiores. Interior = lado del centroide del grupo. Un muro que acaba en el centro de otro (T) forma otro grupo, igual que en el JS.
- Muros curvos y pilares no tienen caras: sus piezas cuentan como «sin cara».

## Pieza → cara

`DesignAssemblyViewRepository.Generate`: cada pieza va a una cara solo si está encima (`DesignWallFaceFrame.Holds`: a lo largo dentro de la cara ± 1100 mm, en profundidad entre la otra cara del muro y 4 m por delante). El margen cubre el panel de esquina, que arranca antes del eje. Orden: su `NumberFaceId` guardado → la cara de su muro (`LinkDesignWall`; si apunta a una línea de cara, su eje) → la cara más cercana de cualquier muro. Si no está sobre ninguna, es encofrado de muros que ya no existen: no entra en las vistas y el aviso lo cuenta (`outside`). Cada vez que se genera, las vistas anteriores pasan a borrado lógico.

El lado (exterior / interior) lo decide `DesignWallFaceAssigner` por la distancia con signo al eje.

- Sobre el eje (≤ 1 mm, tirantes): se le asigna la exterior, `Is_Through = 1` y sale en las dos vistas.
- Si la pieza ya tiene un `NumberFaceId` válido, se respeta.

## Tablas (develop y producción)

Scripts: `Desing/Scripts/TemporalScript/2026-11-25_create_TSql_DesignAssemblyView.sql`, `2026-11-25_alter_TSql_DesignWallArticle_NumberFaceId.sql`. Aplicados en `TdesingDevelop` y en producción el 25/11/2026 (esquema idéntico). Aún no están en `Model.edmx`: el repositorio escribe con SQL.

| Tabla | Clave | Campos de negocio |
|-------|-------|-------------------|
| `TSql_DesignAssemblyView` | una fila por cara | `LinkDesign_V2`, `LinkDesignWall` (eje), `NumberFaceId`, `TextFaceName` («F-3 Exterior»), `TextFaceSide`, `NumberWallAngleDeg`, `NumberFaceNormalDeg`, `NumberP1X/P1Z/P2X/P2Z`, `NumberBaseY`, `NumberLengthMm`, `NumberHeightMm`, `NumberElementCount` |
| `TSql_DesignAssemblyViewElement` | una fila por pieza y vista | `LinkDesignAssemblyView`, `LinkDesignWallArticle` (sin FK: la purga de tandas borra piezas), `LinkMasterArticle`, `TextCode`, `NumberSequence`, `NumberInsertX/Y/Z`, `NumberX/Y/ZRotation`, `NumberLocalX`, `NumberLocalY`, `NumberLocalDepth`, `Is_Through` |
| `TSql_DesignWallArticle` | + `NumberFaceId` | F-n de la pieza (NULL = sin asignar) |

## Convenios de la vista

- Escena del visor: Y arriba, X de escena = X de CAD, Z de escena = −Y de CAD (como la importación DWG, `maStlDesing2ImportDwgGeometry`). Ojo: `WallCadXData.ToDesingMm` del plugin de AutoCAD usa +Y.
- `NumberWallAngleDeg`: eje del muro en la planta de CAD, antihorario desde +X, en [0, 180) con 3 decimales (0, 90, 33,69…). Sirve para elegir la vista.
- `NumberFaceNormalDeg`: hacia dónde mira la cara en la planta de CAD, en [0, 360).
- Mirando la cara de frente (desde fuera si es exterior, desde dentro si es interior), P1 queda a la izquierda: derecha = (nz, −nx) en escena. `NumberLocalX` = mm desde P1 hacia P2; `NumberLocalY` = altura desde `NumberBaseY`; `NumberLocalDepth` > 0 = delante de la cara.

## Pruebas

- `DesignWallFaceBuilder.Verify.cs` (fuera del `.csproj`): `csc /main:Desing.Repositories.RepositoryDesing2.DesignWallFaceBuilderVerify DesignWallFaceBuilder.cs DesignWallFaceBuilder.Verify.cs`. Con el argumento `print` saca las caras con el mismo formato que `buildDesignWallFaces` para compararlas línea a línea con el JS (rectángulo, L, T, muro suelto, oblicuo y dos grupos).
- `node Scripts/Desing2/desing2-assembly-plan.test.mjs` (desde `Desing/`): matriz de la cara, montaje de la vista (exactas, repetidas, manual, sin STL, vista vacía), cotas (cadena del plano de referencia, remate, tumbado, nominal frente a medida), línea de tierra y modo colores.
- Diseño 30009 (L, 121 piezas): 4 vistas, 129 elementos (8 tirantes en las dos caras). Regenerar no vuelve a estampar y deja una sola tanda activa.

## Pendiente

- **Plano general** (siguiente): guardar capturas 3D y composición en la base de datos (hoy IndexedDB y `localStorage`), nº de plano y revisión del sello (H, I), varias hojas y PDF vectorial.
- Plano imprimible (PDF/DWG) con planta, perspectiva y vistas laterales acotadas, leyendo estas tablas y eligiendo la vista por `NumberWallAngleDeg`. Rótulo «VISTA: …» como en el plano de referencia.
- Opcional: borrar del recuento las piezas de muros eliminados al encofrar/guardar (hoy solo se excluyen de las vistas).
- Muros curvos y pilares: sin caras todavía.
- «Update Model from Database» en `DAL/Model.edmx` para tener las entidades en EF (hoy SQL directo).
- Revisar aparte: `WallCadXData.ToDesingMm` (plugin AutoCAD) guarda +Y de CAD como Z; el visor usa −Y.
- Sin probar en navegador por el agente (la web pide sesión): validar con Juan en 30009 y 40021.
