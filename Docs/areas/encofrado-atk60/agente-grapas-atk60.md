# Juntas ATK-60 (NEVI, guía del usuario)

Para el siguiente agente. **24 de octubre de 2026.**

Fuente: Guía del Usuario NEVI, páginas 38 a 41 (`Desing/Content/DesignTools/DWG/AtkSystem60/Snaps/NEVI_GUIA_USUARIO.pdf`). Apartados 3.1, 3.1.1, 3.1.2 y 3.2.1. Las alturas de la grapa fija coinciden con el Desing antiguo.

No inventar una altura que estas páginas no den. Si falta el puesto de una grapa de más, no se coloca.

## Tres piezas distintas

| Pieza | Código | Dónde va |
|-------|--------|----------|
| Grapa fija | `10004220` | En la junta, en el perfil que une dos paneles. Es la que se usa siempre que se pueda. |
| Grapa regulable | `10000221` | Solo en la compensación de 0 a 5 cm. Lleva la corredera `10000221-2`. |
| Tirante | placa `10443020` y barra Dywidag | En el agujero del panel, a 43,7 mm del canto. No es una grapa. |

Si la grapa fija se pone a la altura del tirante, choca con la placa.

| Panel | Grapa fija, desde el pie | Tirante, desde el pie |
|-------|--------------------------|------------------------|
| 2,70 m | 450, 1 350 y 2 250 mm (tres) | 550 y 2 150 mm |
| 2,40 m | 400 y 2 000 mm (dos) | 550 y 1 850 mm |
| 1,20 m | 200 y 800 mm (dos) | 350 y 1 150 mm (NEVI p. 12: 350 del pie, 50 de la cabeza; no es simétrico) |

El error que no hay que repetir: leer 550 mm en el panel y usarlo para la grapa. 550 mm (y 350 mm en el de 1,20) es el taladro del tirante. La serie 550 + 800 + 800 + 550 deja la grapa encima de la placa.

La grapa se inserta con `Atk60FaceInsertion.BothFaces` en el `along` de la junta. No se desplaza 43,7 mm hacia dentro del panel: ese desplazamiento es solo del tirante.

## Dos paneles juntos

Regla de obra, 25 oct 2026. Cada vez que dos paneles se tocan, esa junta lleva una grapa fija de unión, en las dos caras, a la altura del manual. No vale ponerla solo en el angular: el angular es otra pieza y otra junta.

Alturas, desde el pie de cada panel:

- 2,70 m: 450, 1 350 y 2 250 mm.
- 2,40 m: 400 y 2 000 mm.
- 1,20 m: 200 y 800 mm.

En el muro recto lo hace `PanelClamp.PlaceOnModule`: recorre las piezas del módulo y, si el final de una coincide con el inicio de otra, pone la grapa. No la pone en los 30 mm de los extremos del eje; esa junta la pone la esquina.

En la esquina en L (`LCornerFormwork`):

- Si el módulo de la cara parte en varios paneles (por ejemplo 0,90 + 0,30), cada corte entre ellos lleva la suya. `PlaceLayoutUnions`.
- El canto del angular lleva la suya. No sustituye a las de los paneles.
- El extremo del muro recto, donde acaba el último panel y empieza la cara de la esquina, también. `PlaceClamps`. Vale aunque los espesores no coincidan: el tablón del escalón no quita esta grapa.
- No poner una grapa a 300 mm del angular si ahí no se tocan dos paneles. Ese punto cae en el vano. La foto del 25 oct lo marca en rojo.

La T, el cruce y el pilar embebido se encofran igual: si se coloca un panel al lado de otro, esa junta lleva la grapa. No dejar el módulo pintado solo con `PanelFormwork.Place`.

## Junta vertical normal (3.1.1)

Grapa fija, en las dos caras:

- 2,70 m: tres.
- 2,40 m: dos.
- 1,20 m: dos.

Ya está en `PanelClamp.VerticalHeightsMm`, en `LCornerFormwork.JointHeights` y en `ExactWidthEndTape.ClampHeightsMm`.

En el panel tumbado el lado largo queda en horizontal. La grapa de esa junta usa las mismas estaciones, medidas sobre ese lado (`PanelClamp`, rama `Tumbado`). Un 2,70 tumbado lleva 450, 1 350 y 2 250 mm. No 200, 1 350 y 2 500.

## Compensación de 0 a 5 cm (3.2.1)

Taco de madera cortado en obra. El atado de la junta es el normal, con la grapa regulable. Sobre el tirante va la tuerca placa campana 15, que regula de 0 a 5 cm.

Grapas regulables por junta:

- 2,70 m: tres.
- 2,40 m: tres. Aquí no valen las dos de la grapa fija.
- 1,20 m: dos.

## Compensación de más de 5 cm hasta 18 cm

Grapa fija, más rigidizadores:

- 2,70 m: tres grapas y dos rigidizadores.
- 2,40 m: dos grapas y dos rigidizadores.
- 1,20 m: dos grapas y un rigidizador.

Eso es la compensación a lo largo de un muro recto. No es el escalón de una esquina en L con dos espesores.

## Esquina: espesor del otro muro más el panel de 0,30

El muro que llega a una esquina no se encofra con su largo entero. En ese extremo se descuenta el espesor del muro que conecta más el panel de esquina de 0,30 m.

Esa suma se cubre con el panel de catálogo siguiente, de 0,15 en 0,15: 0,30, 0,45, 0,60, 0,75, 0,90, 1,05, 1,20. El panel va en la cara exterior. Lo que sobra hasta ese módulo es el remate de madera de la cara interior, con grapa variable.

Ejemplo: 0,47 + 0,30 = 0,77. El exterior es un panel de 0,90. El interior es un remate de 0,13. Ese muro se redimensiona en ese extremo: el recorte pasa de 0,45 a 0,90, que es la cota del muro. La otra esquina no sube a 0,90, así que no lleva este remate y sigue con el recorte de 0,45. Las grapas fijas de unión de la esquina que ya estaba bien se dejan para después.

Cada extremo del muro es un caso. El otro extremo, si el vecino tiene otro espesor, usa la misma cuenta con ese vecino. No hace falta un JSON para el primero. Cuando los dos extremos escalonen a la vez, un volcado corto de los dos extremos (espesor, vecino, cara) sirve para comprobar que no se han cruzado. No un volcado de todas las piezas.

El angular y la esquina interior no se mueven. La grapa del angular va en su canto. Las de los paneles van en cada junta entre dos paneles, como en el apartado «Dos paneles juntos». El tablón del escalón no las sustituye.

El sobrante de la cara (módulo menos la necesidad) es el tablón. Va en la cara interior, entre la esquina interior y el panel, con grapa variable en los dos cantos. No va en el rincón del angular: ahí está el angular, pegado al panel exterior. En ese hueco interior no se pone grapa fija, porque no une dos paneles.

Ese tablón es el de la esquina, por el espesor. El del eje es el de la longitud. Desde el 28 oct 2026 los dos miden igual: a lo largo, el hueco, nunca más de 0,15 m; de ancho, 0,12 m, el del panel. Grapa variable en los dos cantos. Si el largo es múltiplo de 0,15 el taco se queda, tenga el muro ninguna conexión, una o las dos. La regla del 26 oct que lo quitaba en 0 y 1 conexión ya no vale. El detalle del reparto está en `Docs/areas/encofrado-atk60/ATK60-Logica-Modulos-Wall.md`. La T de tipo 2, en `esquina-T-atk60.md`.

Grapas variables que salían al revés en la cara interior de las esquinas: resuelto el 15/12/2026. En la cara de detrás de los remates de **esquina** la grapa lleva la marca `BaseRotZ = 1` (`uprightOnOppositeFace`). Con la marca, el visor la **refleja** (escala Z local −1, que en mundo es la vertical) para que sea el espejo de la exterior. Comprobado simulando la transformación del visor con el STL: a lo largo, hacia la cara y en altura queda igual que la de la cara exterior. Antes aplicaba un medio giro que la dejaba volcada hacia fuera de la cara, sin agarrar el tablón. Los tablones de `LCornerFormwork` ya llevaban la marca; los remates de esquina de `Atk60WallsRepository` (`cornerRemate`) la llevan desde el 15/12. Además, el cuerpo con brazos (`10000221`) de esa cara se corre 59 mm hacia el tablón. Su saliente (X local 59…96 del STL) quedaba fuera del perfil de 60 mm del panel; ahora queda entre el canto del tablón y 37 mm dentro del perfil. La parte con cuña (`10000221B`) no se mueve. El remate recto, en mitad del muro, sigue sin la marca.

Dos remates seguidos en la misma cara (los dos tablones de la cara interior de una esquina, p. ej. −80…0 y 0…120) son un solo tablón: una grapa variable de punta a punta, cuerpo en un canto y deslizante en el otro. `PanelClamp.MergeContiguousRemateClamps` (llamado tras `FormTie.Tidy`) quita las dos piezas del canto común. Ahí coincidían la deslizante de uno y el cuerpo del otro, y se veía la grapa doble y girada.

## Esquina que no es de 90°, con escuadra G

Grapa fija, más rigidizadores:

- 2,70 m: cinco grapas y dos rigidizadores.
- 2,40 m: cinco grapas y dos rigidizadores.
- 1,20 m: tres grapas y un rigidizador.

La junta de al lado lleva una grapa fija más: cuatro en el de 2,70 y tres en el de 2,40 y en el de 1,20.

## Una grapa fija más en la junta de al lado

También lleva una grapa de más la junta contigua a:

- una esquina exterior de 90°;
- un tape de muro, lleve rigidizador o panel universal.

El manual no da la altura de esa grapa de más. No se inventa. Hoy el visor no la pinta.

## Junta horizontal (3.1.2)

Sale al apilar paneles. Puede cerrarse solo con grapas o con grapas y rigidizadores. Aunque valgan los dos modelos de grapa, se prioriza la fija.

El rigidizador de 0,75 m y el de 1,6 m se atán al panel con dos fijadores y la tuerca placa fija 15, en los agujeros de las costillas. En el modelo de 3 m el atado es de cuatro, no de dos.

El visor usa el corto `1850162` (0,75 m) en la junta y el largo `1850163` (1,20 m) cuando el mismo módulo junta franja de 0,30 y de 0,45. Cada barra lleva dos fijadores `1850164` y dos placas `10443020`. Los fijadores van a 120 mm (como la barra); la placa apoya en la barra, 80 mm más fuera (`Atk60FaceInsertion.StiffenerPlateFaceMm`, visto en visor el 25/11). El atado de cuatro del modelo de 3 m no está pintado.

Los ejemplos del manual apilan así, con el rigidizador en la junta:

- 2,70 sobre 2,70 (5,40 m).
- 2,40 sobre 2,40 (4,80 m).
- 1,20 sobre 2,70 (3,90 m).
- 1,20 sobre 2,40 (3,60 m).
- 0,90 sobre 2,70 (3,60 m). En el curso de 0,90 el rigidizador va en vertical.
- 0,90 sobre 2,40 (3,30 m), con paneles de 0,60 de ancho.
- 1,20 sobre 1,20 (2,40 m).

## Tirantes del panel tumbado junto al extremo del muro (05/12/2026)

En muros de menos de 0,30 de espesor, el tirante a menos de 100 mm del extremo se quita: ahí cierra el tablón del tape (`FormTie.DroppedAtWallEnd`). El 1,20 tumbado lleva sus tirantes a 44 mm de cada canto, así que junto al extremo perdía el suyo: en un muro de 1,20 con madera en los dos tapes se quedaba sin ninguno. Ahora el canto que pierde el tirante lo pasa a su agujero interior, a 350 mm del extremo (el mismo que usa el 1,20 de pie). El canto de la junta con el módulo vecino no cambia. El 2,40 y el 2,70 tumbados ya van a 550 mm y no se ven afectados. Código: rama de tumbados de `FormTie.Place`, la única que pone tirantes a los tumbados (la usan el recto, los tapes y el curvo por `Atk60ModuleAssembly`).

## Tirantes del panel de pie junto a un TapeS3 (08/12/2026)

Cada panel lleva su columna de tirantes (NEVI p. 23: cuatro pletinas de tirante, una por esquina; p. 64: unos 2 tirantes por panel). El de pie no tiene agujero interior, así que junto a un TapeS3 se queda el de 43,7 mm del extremo; la madera del tape va por fuera del canto y no choca. Ejemplo: 1,50 × 1,20 × 0,25 (0,90 + 0,60) → tirantes a 43,7 / 943,7 / 1 456,3, a 350 y 1 150.

El panel de pie de 1,20 lleva los taladros a 350 mm del pie y a 50 mm de la cabeza (1 150), no a 350 / 850 (catálogo NEVI p. 12-14, cota 50 · 800 · 350; corregido el 08/12/2026 en `FormTie.VerticalHeights`). El 2,70 (550 / 2 150) y el 2,40 (550 / 1 850) sí son simétricos (p. 9-11). Ver `agente-tapes-atk60.md`, «Tirante del canto».

## Tumbado de 1,20 y de 2,40: las dos caras miran igual (18/12/2026)

El 2,70 tumbado tiene taladros simétricos: girarlo 180° en la cara opuesta los deja enfrente. El 1,20 y el 2,40 tumbados no. Ese giro manda el taladro del 1,20 de 550 a 650, y el tirante no cruza las dos caras.

`PanelFormwork` conserva el sentido del largo en las dos caras cuando el tumbado no mide 2,70. La cara cuyo espesor no sale hacia fuera se voltea sobre ese eje y queda cabeza abajo. El tirante del 1,20 tumbado va a 350 mm del pie y a 50 mm de la cabeza, arriba y abajo (`FormTie`). No volver a girar la cara opuesta «para que quede simétrica».

El plugin no recalcula esa pose. AutoCAD y ZWCAD (`FormworkCommand`) insertan el tumbado volteado (`RotX` ≈ π) por la cabeza y le dan medio giro sobre el eje del muro. Si se cambia la pose en C#, hay que revisar los dos plugins.

## Fenólico del GLB (17/12/2026)

Los paneles se alinean al 0,90 (`27904209`): cara de hormigón en Z = 0, fenólico de 0 a 15 mm y marco desde 15 mm. Script: `Desing/Scripts/TemporalScript/atk60_align_phenolic.py`. Si un GLB cambia de canto, hay que actualizar `FormTie.PanelBackMm`: la placa del tirante apoya en ese canto, no en 120 mm fijos.

## Paneles de 2,40 o dos de 1,20 (08/12/2026)

Como en el Desing antiguo (`TSql_DefaultDesign.ExitingPanel2400`, `Modulo900.cs`): si no se usan paneles de 2,40, cada 2,40 de pie se pone como dos de 1,20 apilados, y cada tumbado de 2,40 de largo como dos tumbados de 1,20 seguidos. Tirantes (350 / 1 150 en cada 1,20), grapas y rigidizador de la junta horizontal salen solos.

- Por muro: `_CHeckPanel2400` (sin valor = sí), en `TSql_DesignWall.Is_Panel2400`. Checkbox en Modificar muro y columna en la lista muro a muro.
- Configuración del usuario: checkbox «Paneles de 2,40» en Configuración del visor, guardado en `TSql_DefaultDesign.ExitingPanel2400` (`Desing_2/SaveConfigPanel2400`). Al cambiarlo se aplica a todos los muros del diseño (mismo camino que la lista muro a muro, con deshacer) y se vuelve a encofrar si ya hay paneles; también es el valor de los muros nuevos. Después, cada muro se cambia en su formulario.
- Motor: `Modulo270HeightPanelCatalog.WithoutPanel2400` en `Atk60ModuleAssembly` (recto, curvo, suplementos de tape) y en los tapes exactos; `ExactWidthEndTape.HeightBands` parte la banda de 2,40 de los paneles de cierre.
- Pendiente: esquina L/T (escuadra interior y angular de 2,40) y pilares siguen con piezas de 2,40.

## Remate ≥ 0,15 → subir módulo (17/12/2026)

No hay remate mayor que 0,1499999 m. El taco de exactamente 0,15 se absorbe subiendo el módulo final un paso (p. ej. 0,75 → 0,90) en `PackAtk60LengthMm`.

## Esquina: 0,75 + remate → 0,90 en una cara (17/12/2026)

Si en la L el módulo de fuera es 0,75 y hay remate (p. ej. 0,13), en **una sola cara** (la interior del hueco) el 0,75 del tramo pasa a 0,90, se quita el taco y se ponen rigidizadores horizontales (`TryAbsorbRemate750To900OnFace` / `PlaceInteriorGap`): no se puede unir con el tirante del final. La otra cara no cambia.

## Rigidizadores horizontales en los remates (US 15/12/2026)

`RemateStiffener.Place`, llamado en `Atk60WallsRepository.SolveFromIdsJson` tras `FormTie.Tidy`, sobre los remates que quedan al final (las esquinas rehacen tablones). Solo muros rectos.

- **Qué pone:** todo remate de cara (`REMATE_WOOD`, no los del tape) lleva el conjunto de la esquina regulable en su cara:
  - `1850162` tumbado a lo largo de la cara, centrado en el remate (`HorizontalFace`);
  - fijador `1850164` y placa `10443020` a ±200 mm.
- **Alturas:** las del manual, 2,70 → 900 / 1800, 2,40 → 800 / 1600 y 1,20 → 600, por cada banda de panel.
- **Esquinas:** si el centro del remate está a menos de 1 m del extremo unido a otro muro (`_Idconnection_1/2`), solo en la cara **exterior**, la que no mira al otro muro.
- **No se pone:** en el relleno de escalón de la esquina (mira de canto), ni si ya hay un rigidizador tumbado en ese punto.

## Tirantes en un remate y duplicados (15/12/2026)

`FormTie.Tidy`, llamado en `Atk60WallsRepository.SolveFromIdsJson` antes de añadir los muros curvos. Por muro y altura:

- **Un solo tirante por punto.** Delante de un remate salía el del inicio del panel dos veces (placa a 120 y a la espalda del marco). Se deja uno, y por cara la placa más exterior.
- **Nunca dos tirantes a menos de 150 mm** (15/12/2026, `MinTieSpacingMm`). Si los paneles están unidos o el remate es estrecho (30 o 50 mm), sobra uno. Se eligen por la regla siguiente y se descarta cualquiera a menos de 150 mm de otro ya elegido. Un remate de 100 o 120 mm deja los tirantes a 188–208 mm y conserva los dos.
- **En un remate.** Si los remates de las dos caras están desfasados (esquina L), cada cara ponía los suyos y salían 3 o 4 tirantes seguidos. Criterios:
  - **Nunca por el cuerpo de un panel.** El tirante entra por el **agujero de un panel** (43,7 mm del canto) y en la otra cara sale por otro agujero o por la **madera del remate**. Madera en las dos caras no vale: no hay agujero que lo sujete (Juan, 15/12).
  - **Preferencia:** primero los que caen en agujero en las dos caras; después los de agujero y madera.
  - **Placas:** si a un tirante le falta la placa de la cara donde sale por la madera, se pone la simétrica.
  - **Sin ninguno válido:** se dejan los dos de fuera.
  - **Ejemplo (diseño en U, 15/12):** remate exterior 0…120 e interior −80…120. Quedan −44 (agujero del panel exterior, sale por la madera interior) y 164 (agujero en las dos caras).
- **No se tocan:** una junta normal (un tirante) ni un panel de 0,30 (tirantes a 212 mm).

## Esquina con muros de distinta altura (15/12/2026)

Las piezas de esquina (angular y paneles de esquina) suben a la altura del muro más alto. Las grapas fijas que las unen suben también: 450 / 1350 / 2250 en 2,70.

Antes, dos topes las cortaban en la altura del muro más bajo:
- el `clampTopMm` de `PlaceCorner`;
- `StripClampsAboveShorterWall`, que quitaba todas las grapas en 2,2 m alrededor del vértice.

Arriba no quedaba unión y la esquina se abría.

Ahora:
- `PlaceCorner` recibe la altura de la esquina.
- La junta del panel recto con el de esquina (`PlaceEndClamps`) llega hasta la altura de cada muro.
- `StripClampsAboveCorner` solo quita grapas del muro más bajo, y nunca las de la junta del angular (`cornerSeamClamps`).

Con muros de la misma altura la salida es idéntica byte a byte.

## Placa del tirante en la cara del panel (14/12/2026)

La placa `10443020` (y la de ala `1920894` y la tuerca `7238001`) apoya en la espalda del marco de **su** panel, no a 120 mm fijos. Los GLB de `Content/DesignTools/Atk-60NewGeneration/GLB` no miden todos 120 mm de canto (0,30 → 127, 0,90 → 135, 2,40 de 0,30 → 128…) y el visor pinta el panel con el origen del GLB en la cara del hormigón. Con 120 fijos la placa quedaba metida en el marco. `FormTie.PanelBackMm(código)` da el canto medido (Z máx del GLB). Sin dato, 120. La columna de junta (`PlaceJointColumn`) sigue a 120. Si se cambia un GLB, hay que actualizar la tabla.

## Dónde está en el código

| Archivo | Qué |
|---------|-----|
| `Repositories/Repository_Desing_2/Atk60/PanelClamp.cs` | Grapa fija de la junta vertical. `VerticalHeightsMm`. |
| `Repositories/Repository_Desing_2/Atk60/LCornerFormwork.cs` | Grapa fija de la esquina en L. `PlaceUnionAlong` en cada junta de paneles y en el angular. `PlaceLayoutUnions` si el módulo se parte. El escalón lleva tablón y grapa variable, y además la grapa fija de cada junta de paneles. |
| `Repositories/Repository_Desing_2/Atk60/ExactWidthEndTape.cs` | Grapa del tape. `ClampHeightsMm`. La regulable de este archivo es la del taco del tape, no la compensación de 0 a 5 cm. |
| `Repositories/Repository_Desing_2/Atk60/PanelStiffener.cs` | Rigidizador de la junta horizontal, con dos fijadores y dos placas. |
| `Repositories/Repository_Desing_2/Atk60/FormTie.cs` | Tirante. No cambiar estas alturas para alinear la grapa. |
