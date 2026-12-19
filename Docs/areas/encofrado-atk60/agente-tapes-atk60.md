# Tapes ATK-60 en el visor Desing_2

Para el siguiente agente. Cierres de octubre de 2026. Las reglas de diciembre (TapeS14, alto del tape, solape sin remate) están en sus apartados.

Los nombres para hablar de un tape (tipo 1 a 7), cuándo se usa cada uno y el PDF de prueba están en `tapes-tipos.md` y `tapes-tipos.pdf`, en esta misma carpeta.

- Apartado 21 del informe quincenal 02: tapes del formulario y el cierre sin solape. Cerrado el 20 oct, 10:03.
- Apartado 24: Tape con solape (TapeS1). Cerrado el 20 oct, 15:54. El usuario lo dio por bueno.
- Apartado 25: TapeS2. Cerrado el 21 oct, 10:37.
- Apartado 26: módulos, rigidizadores, solape repartido y placas del final. Cerrado el 21 oct, 10:37.
- Apartado 27: TapeS7 y TapeS8. Cerrado el 21 oct, 12:43. El usuario lo dio por bueno. Pendiente un testeo total de altura.
- Apartado 28: espesor mayor de 0,60 que no es múltiplo de 0,050. Cerrado el 21 oct, 13:43. El usuario lo dio por bueno.

No reabrir la posición ni la rotación del gancho y la placa del TapeS3 (14/12/2026, como el TapeS14 sin rigidizador). El giro del TapeS1 en el inicio no se toca. En el final las dos placas van a 180° por `RotZ`, no cruzando `RotY`.

## Qué hace

El visor cierra los dos extremos libres de un muro ATK-60, en el sentido real del muro. Un extremo unido a otro muro no se cierra (`EndIsFree`).

El formulario del botón derecho (pestaña Configurar Tapes) guarda el inicio en `_Tape_1` y el final en `_Tape_2`. Los solapes van en el JSON extra (`_ChekSolapeIni`, `_ChekSolapeEnd`).

| Espesor | Sin solape | Con solape |
|---------|------------|------------|
| Menos de 0,30 m | TapeS3 | TapeS1 o TapeS2 |
| 0,30, 0,45, 0,60 y 0,90 m | TapeS4 (solución 1) o TapeS5 (solución 2) | TapeS1 o TapeS2 |
| 0,75 m | No entra en el bloque exacto | — |
| Mayor de 0,30, menor de 0,60, no exacto | TapeS7 o TapeS8: angular, panel que quepa y taco | TapeS1 o TapeS2 |
| Mayor de 0,60, no múltiplo de 0,050 | Solución 1 (TapeS13): el mismo TapeS7. Solución 2 (TapeS12): taco en el medio | TapeS1 o TapeS2 |

`ResolveTape`: si está guardado TapeS1, TapeS2, TapeS5, TapeS7, TapeS8, TapeS12 o TapeS13, manda eso. `Solucion_2` se lee como TapeS8. Si no, con solape es TapeS1 y sin solape es TapeS4.

## Archivos

| Archivo | Rol |
|---------|-----|
| `Repositories/Repository_Desing_2/Atk60/ExactWidthEndTape.cs` | Cierre de los dos extremos. Lo llama `Atk60WallsRepository.BuildPanel270ElementsForThreeJs`. |
| `Repositories/Repository_Desing_2/Atk60/FormTie.cs` | Tirante del canto en el TapeS2 y en el TapeS3 (panel de pie). En el resto no. En espesor menor de 300 mm no pone tirante de panel a menos de 100 mm de un extremo, salvo el suplemento del TapeS2 y el panel de pie del TapeS3. |
| `Scripts/MasterArticles/master-article-details-stl-viewer.js` | Malla del remate de madera, pose de pilar de la placa, el giro en planta del rigidizador horizontal y el tamaño nativo de los paneles de canto de 0,45, 0,60, 0,75 y 0,90. |
| `Scripts/Design/3D/Design_3d_Object.js` | Referencia antigua: `FilerSEMeS01`, `FilerSExS01`, `FilerRigiSExS01`. No editarla para este visor. |
| `Repositories/Atk60/Wall/CommonElement.cs` | `SedUnionRigiHorizontal_0`: un `1850162` centrado en el espesor y placas `10443020`. El fijador `1850164` el filer antiguo no lo dibuja. |
| `Repositories/Atk60/Wall/WallTapeSolape/ModuloTape_0_01.cs` | Alturas antiguas del solape, en cm: 65, 140 y 220 en el panel de 2,70. El visor nuevo usa los taladros, no esas cotas. |

El C# se ve al volver a encofrar. El JavaScript del rigidizador pide Ctrl+F5. No hace falta tocar el plugin CAD.

## TapeS14 (cualquier espesor, sin solape)

14/12/2026. Última solución de cada bloque sin solape del formulario. Es el TapeS3 sin los tablones, cerrado con rigidizadores y gancho de cierre (`ExactWidthEndTape.AddTapeS14`). Se pinta antes que el resto de cierres y ese extremo ya no pasa por ellos (`EndIsFreeForClassic`).

- Fenólico naranja `wood-orange` de 22 mm en el canto, ancho = espesor + 2 × 120 (cubre los dos paneles), `offsetAcross = −120`.
- En cada taladro del panel (`HookHeightsMm`: 550 / 1350 / 2150 en 2,70): un rigidizador horizontal que cruza el canto, pegado por fuera del fenólico (centro a 22 + 30 mm del canto). `1850162` (0,75 m) mientras su extremo, a 375 mm del eje, llega al canto exterior de la placa; si no, `1850163` (1,20 m), con su descentrado (−1,5, −50, 15). La placa va en el eje del gancho (mitad del espesor + 109) y sobresale 58,5 mm. El 0,75 vale hasta 415 mm de espesor. En 0,45 la placa se sale 17,5 mm y el gancho no apoya: entra el 1,20. Cubrir solo el espesor + 240 dejaba el 0,75 hasta 510 mm. El visor gira en planta los dos códigos en junta horizontal.
- Placa `10443020` y gancho `1920811`, como en la esquina con panel regulable (manual NEVI). Corregido el 14/12, tercera versión:
  - **Vástago:** paralelo al muro, alojado en la **hendidura del ala de atrás** del perfil del canto (GLB: 86…127 mm de la cara del hormigón, eje a 109 mm: `TapeS14HookAxisDepthMm`), a ras de la espalda del marco, como en el boceto de Juan. Cruza el rigidizador entre sus dos perfiles.
  - **Placa:** en el mismo eje, en la cara de fuera del rigidizador (22 + 60 mm del canto).
  - **Cabeza (19/12/2026):** el pico mira **hacia fuera del panel** y agarra la pestaña exterior del perfil. El manual NEVI 3.7.1: el gancho de cierre no usa los agujeros laterales. Con la cabeza hacia el hormigón el gancho salía por ese agujero. El giro de 180° en planta es el reflejo de la Y local. La pata queda ~15 mm dentro del canto (origen del gancho 40 mm fuera, `TapeS14HookOutOfEndMm`). El vástago sigue saliendo por fuera del rigidizador. Juan lo dio por bueno.
  - **Reflejo:** si con el giro del extremo el pico quedara hacia el hormigón, el gancho lleva `BaseRotZ = 1` y el visor lo refleja en la Y local. Como el eje del vástago está en Y local −2,5 del STL, el reflejado se corrige 5 mm para que siga centrado con la placa. El gancho de esquina, pilar y TapeS5 no usa este reflejo.

![El gancho sale por fuera y agarra la pestaña, no el agujero](tapes-tipos/gancho-fuera-del-agujero.png)

![Espesor 0,45 m: la placa tiene que apoyar en el rigidizador](tapes-tipos/gancho-espesor-045.png)

En 0,90 m la barra de 1,20 m sigue quedando 17,5 mm corta respecto a la placa. El `1850159` de 1,60 m no se coloca.

- El panel del extremo conserva su tirante del canto (`KeepsPanelEndTie`), en cualquier espesor. No quita el remate de la longitud.
- Regresión (14/12): 113 casos sin TapeS14 (espesores 0,25–0,90, tapes S1–S13, con y sin solape) idénticos byte a byte antes y después.

## El tape llega al encofrado (19/12/2026)

Si el panel pasa de la altura del muro, la madera del tape llega al panel. En ese tramo no hay agujero para unir el tape al panel. Vale para todos los anchos de panel, no solo para el de 1,20. Ejemplo: muro de 0,90 y 0,90 de largo, módulo estrecho, panel de pie de 1,20: el tape mide 1,20 y los ganchos van a 350 y 1150. Si el mismo alto va en un muro de 2,70 de largo, el módulo es un tumbado de 0,90 y el tape se queda en 0,90. El alto se lee del módulo de ese extremo, no del módulo de 2,70.

## Alturas de los tapes con paneles tumbados (14/12/2026)

`HeightBands` reparte el muro en bandas de catálogo (2,70 / 2,40 / 1,20), y un muro de 0,90 cae en la de 1,20. Con paneles tumbados, la cara acaba a 0,90 y el rigidizador de 1150 quedaba en el aire. `ExactWidthEndTape.BandTapeHeightsMm` toma la altura real del encofrado de cara: es el reparto de un módulo de 2,70 del muro, `FaceFormworkTopMm`. Si la banda no está llena, van **siempre dos**, en el centro del primer y del último tercio de lo que sí hay (1/6 y 5/6: 0,90 → 150 y 750). En los tercios exactos (300 y 600) el gancho tropieza con los perfiles transversales del tumbado. En 3,60 = 2,70 + 0,90 → 550 / 1350 / 2150 / 2850 / 3450. Aplica a TapeS1, TapeS14 y las placas del TapeS3. Las bandas llenas no cambian.

## TapeS3 (menos de 0,30 m, sin solape)

Como `FilerSEMeS01`. El origen del remate es el canto del panel: la madera va a ras, sin los 22 mm y 73 mm del Desing antiguo.

- Relleno naranja `0xD35400`: 22 mm a lo largo, ancho = espesor + 240 mm, a toda la altura.
- Dos tablones marrón `0xA78344`: 75 mm a lo largo y 120 mm de ancho, uno por fuera de cada cara de hormigón.
- Placa `10443020` (14/12/2026): aprieta contra la cara exterior del tablón (22 + 75 = 97 mm del canto), a mitad de su ancho (60 mm de la cara del hormigón), en las dos caras con la misma pose. La barra que la atraviesa es el **gancho rigidizador `1861122`** (barra roscada de 210 mm con cabeza en T, STL en metros: cabeza en X 0…12, eje de la barra en Y 37,4 y Z 22), no el gancho de cierre `1920811`. Va como unión genérica: la cabeza 20 mm dentro del perfil del canto y la barra hacia fuera, en el mismo eje que la placa. Se le pasa la normal (−out.z, out.x) para que el visor lleve su X local hacia fuera del extremo (`AddStiffenerHook`). Alta en `Tsql_Master_Articles` en todas las bases el 14/12 (`2026-12-14_insert_Tsql_Master_Articles_1861122.sql`). Sin rigidizador. Alturas: `Under300HeightsMm` (1,20 → 350 / 1150; 2,40 y 2,70 → 550 / 1350 / 2150, agujero lateral del perfil), o 1/6 y 5/6 si los paneles de cara no llenan la banda. Las cotas 250 / 1150, 550 / 1400 / 2250 y 650 / 1400 / 2200 no caían en el agujero.
- Orden en el canto: primero el fenólico naranja (22 mm, contra el panel) y después los dos tablones (75 mm), apoyados en la cara del fenólico (`offsetOut = 22`), no en la del panel.
- El fijador `1850164` no se dibuja en este cierre.
- Solo con paneles de pie. Si el panel del extremo está tumbado, ese canto no tiene agujero: aunque el usuario elija TapeS3, se pinta el TapeS14 y `TapeNotes` avisa al encofrar: los paneles están tumbados y en ese canto no hay agujero para el tape sin rigidizador; se ha cambiado al tape con rigidizadores.

La unión del tape cae en el agujero lateral del perfil, no en la chapa. En 2,70 esos agujeros están a 550, 1 350 y 2 150 mm.

![Manual NEVI: el cierre va en los agujeros laterales del perfil](tapes-tipos/manual-nevi-agujeros-laterales.png)

![Las uniones del canto tienen que caer en esos agujeros](tapes-tipos/tape-canto-uniones.png)

![Paneles tumbados: en este canto no hay agujero para el TapeS3](tapes-tipos/tapes3-paneles-tumbados.png)

## TapeS4 y TapeS5

Solo 0,30, 0,45, 0,60 y 0,90 m. Sin solape.

- Solución 1 (TapeS4): panel del espesor, angular en las dos esquinas y grapa fija `10004220`.
- Solución 2 (TapeS5): panel regulable de 0,75 m. En 0,60 y 0,90 va junto a un panel de 0,30. Gancho `1920811` y tuerca `10443020`. En 0,30 el gancho va en las dos caras. De 0,45 en adelante el angular queda en una cara y el gancho en la del sobrante.

El panel de cierre (`AddStopPanel`, también en TapeS7 y en el mayor de 0,60) lleva el bastidor hacia fuera. El fenólico del STL está en Y ≈ 0 y el bastidor en −Y. El yaw del panel es el contrario del extremo (`-Atan2(outZ, outX)`): con el signo positivo el bastidor mira al hormigón en cualquier muro que no vaya sobre el eje X, y en pantalla se ve la cara lisa. El origen en el espesor no se mueve con ese signo. No tocar con esto el giro de las placas del TapeS3 ni el del inicio del TapeS1.

## TapeS1 (con solape)

Aceptado el 20 oct, 15:54. Sustituye al tablón claro del canto. Puede ir solo al inicio, solo al final, o en los dos. El final es el simétrico del inicio: `outSign` es −1 al inicio y +1 al final.

En el muro suelto (19/12/2026) no hay suplemento fijo de 300 mm. La regla primera es no usar remate: el solape cierra el largo solo con paneles. Los tapes son individuales: el del inicio no reparte su salida con el del final. Cada tape con solape sale entre 100 y 150 mm del hormigón cuando el paso de 0,15 lo permite. Se elige el largo de paneles más corto que cumpla eso, y ese sobrante lo dan los paneles de cara, no un módulo amarillo aparte.

![Boceto: cada tape sale entre 0,10 y 0,15, y no hay remate](tapes-tipos/solape-regla-010-015.png)

| Muro | Tapes | Paneles | Salida |
|------|-------|---------|--------|
| 1,00 m | los dos | 0,90 + 0,30 | 0,10 m en cada extremo |
| 1,05 m | los dos | 0,90 + 0,45 | 0,15 m en cada extremo |
| 1,10 m | los dos | 0,90 + 0,45 | 0,125 m en cada extremo |
| 1,10 m | solo el inicio | 1,20 | 0,10 m al inicio; el final queda a ras |

En el boceto el muro de 1,00 m salía antes con 0,90 + 0,60 y 0,25 m en cada tape. El 0,90 + 0,45 no vale en ese largo: cada tape saldría 0,175 m. Si el paso de 0,15 no cae entre 100 y 150, no se pone remate: se deja la salida más corta que llegue al menos a 100 mm. Un solo tape en 1,00 m deja 0,20 m. Los dos tapes en 1,48 m dejan 0,16 m en cada extremo. Sin solape, el muro de 1,00 m sigue con remate de 0,10 m.

`ExactWidthEndTape.TryOverlapPlan` y `Atk60WallsRepository` empaquetan ese largo y dejan el remate a 0. En esquina se sigue el suplemento de antes: 300 mm de panel amarillo (`Atk60ModuleAssembly.Build`). El inicio ocupa [−300, 0] y el final [L, L+300]. Las barras de ese módulo que caen fuera de [30, L−30] no se pintan.

### Fenólico y tablones

El origen nuevo es el canto. No repetir el desplazamiento de +22 mm del Desing antiguo.

- Naranja `wood-orange` `0xD35400`: ancho = espesor, 22 mm hacia fuera, `offsetOut = 0`. La cara interior va pegada al canto.
- Dos marrones `wood-side` `0xA78344`: 75 mm de ancho, en los dos bordes del fenólico (`offsetAcross` 0 y espesor−75). Empiezan en la cara exterior del fenólico (`offsetOut = 22`) y llegan al final de la salida de ese tape. En el muro suelto esa salida es la del solape, entre 100 y 150 mm cuando el paso lo permite: el tablón mide esa salida menos los 22 mm. En esquina siguen los 300 mm de antes (fondo 278 mm). El ancho de 75 mm no cambia.

La malla `REMATE_WOOD` crece en +X a lo ancho, +Y hacia arriba y +Z a lo largo. El fondo usa `WallThicknessMm`, así que 22 mm se conserva.

### Rigidizador `1850162`

Uno solo, no uno por cara. STL en metros; el visor escala ×1000. Caja aproximada 105 × 60 × 750 mm. El largo (750) es el eje Z del STL. Tras el giro, el largo cruza el espesor, los 105 mm quedan en vertical y los 60 mm a lo largo del muro.

- `rotZ = π/2` para que el visor lo trate como junta horizontal. El vertical del panel no se toca.
- En `master-article-details-stl-viewer.js`, solo si el código es `1850162` y la orientación es horizontal, se antepone un giro de 90° en planta (`Ry(+π/2)`). No aplicarlo a los rigidizadores verticales del panel.
- El centro geométrico del STL cae en el eje del muro (mitad del espesor). El descentrado del STL es unos (−1,6, −50,3, 19,8) mm; `AddTapeS1Stiffener` lo compensa.
- A lo largo: centro en el final del suplemento más 30 mm (mitad de los 60 mm), pegado por fuera del panel.
- En altura, el centro cae en el taladro del panel (`HookHeightsMm`, no las cotas 650 / 1400 / 2200 del Desing antiguo):
  - hasta 1,20 m: 350 y 1150
  - hasta 2,40 m: 400 y 2000
  - panel de 2,70 m: 550, 1350 y 2150

### Placa `10443020`

La misma pieza y la misma pose de pilar que el TapeS3. Va en las dos caras, a la altura del rigidizador, en la cara exterior del rigidizador (30 mm más hacia fuera que el centro de la barra).

Argumentos que solo usa el TapeS1. El TapeS3 no los pasa y no debe heredarlos:

- `lockMateYaw`: el giro de la cara de detrás es el de la cara principal más π. No aplica el volteo extra del extremo final del TapeS3.
- Cara principal: `extraHalfTurn`. Cara de detrás: sin ese medio giro. Igual en el inicio y en el final.
- En el inicio las dos llevan `extraRotZ = π`, así que `RotZ = 3π/2`.
- En el final las dos llevan `extraRotZ = 0`, así que `RotZ = π/2`. Esos 180° respecto al inicio. El ángulo tiene que caber en una vuelta: si pasa de `2π`, el visor lo lee como grados y en pantalla se quedan 90°.

No volver a cruzar solo las banderas de `RotY`: una cara gira 180° y la otra solo unos grados. El medio giro común va en `RotZ`. El inicio no se vuelve a girar.

### Gancho de cierre `1920811`

Uno por placa, en las dos caras. Es el tornillo con el pico, de unos 270 mm en catálogo. El pico entra en el perfil del panel y el tornillo pasa por el centro de la estrella de la placa.

- Pose de pilar ya usada en esquinas y en el TapeS5: `RotX = 3π/2`, `RotZ = π`, `RotY` hacia fuera del muro.
- El eje del tornillo no está en el origen del STL. Con esa pose queda a 0,6 mm en altura y 83,6 mm en el plano. `AddTapeS1Hook` resta ese descentrado para que el eje caiga en el centro de la placa.
- Desde ese punto se corre 50 mm hacia el muro, a lo largo del muro (`TapeS1HookIntoProfileMm`). En un muro a rotación 0 ese eje es X. La placa no se mueve: el tornillo sigue pasando por su centro.

El fijador `1850164` no se pinta. `FilerRigiSExS01` sale enseguida cuando el código es ese.

## TapeS2

Aceptado el 21 oct, 10:37. Mismo largo de solape y mismo fenólico de canto que el TapeS1. En el muro suelto ese largo es la salida de 100 a 150 mm, sin remate. En esquina sigue el suplemento de 300 mm. Donde el TapeS1 lleva tablón de 75 mm, aquí hay fenólico naranja de 22 mm. No lleva el rigidizador `1850162` ni el gancho `1920811`.

Los tirantes son los del panel suplementario (`tiesBeyondWall`). El del panel anterior, a unos 44 mm por dentro del canto, no se pinta: ventana de 100 mm hacia dentro del canto y 20 mm hacia fuera. Igual si el TapeS2 está al inicio.

La grapa fija `10004220` va en la junta con el panel de 0,30 m, en las dos caras, también en el TapeS1. Esa junta queda fuera del muro y el módulo solo no la pintaba.

## Tirante del canto

Va en el TapeS2 y en el TapeS3. En TapeS1, TapeS4 y TapeS5 el extremo lo cierran el angular, la unión o las grapas, y no se pinta el tirante del final del panel ni el del arranque del primer panel. `SkipsPanelEndTie`. En el suplemento del TapeS1 tampoco va el tirante del canto exterior, el que quedaba junto al rigidizador.

TapeS3 (08/12/2026): la madera va por fuera del canto, así que el panel de pie del extremo conserva su tirante a 43,7 mm, a las alturas de siempre (350 / 1 150 en 1,20). Manual NEVI p. 23 (cuatro pletinas de tirante por panel, una en cada esquina) y p. 52. Antes un 0,90 de pie junto al tape se quedaba sin tirantes: muro 1,50 × 1,20 × 0,25 → 3 columnas (43,7 / 943,7 / 1 456,3), no 1. `ExactWidthEndTape.KeepsPanelEndTie` → `FormTie.Place(keepStartTie, keepEndTie)`, solo en el muro recto. El tumbado sigue con su agujero interior (350 mm). El curvo no cambia.

## Solape en los dos extremos

Si el TapeS1 o el TapeS2 está en los dos cantos de un muro suelto, los dos tapes miden lo mismo: la mitad del sobrante, entre 100 y 150 mm. No se suma un módulo de 0,60 m. La madera de cada tape mide esa salida. En esquina se mantiene el módulo de 0,60 m y el reparto de antes.

## Módulos y rigidizadores del muro

Aceptado el 21 oct, 10:37.

- Módulo de 1,20, 2,40 o 2,70: dos rigidizadores, a 300 mm de cada extremo.
- Panel solo (0,30, 0,45, 0,60, 0,75 o 0,90): uno, al centro.
- Paneles de testa apilados de los tapes (TapeS4, TapeS5, TapeS7, TapeS11; p. ej. 2,70 + 1,20 en 3,00): un `1850162` vertical en la junta, en la cara de fuera y al centro de cada panel, con fijadores `1850164` a ±200 mm y placas `10443020` en la barra (25/11). Es aparte del «sin rigidizador» de cada tape, que se refiere al del TapeS1.
- Modulación de mayor a menor: 2,70, si no 2,40, si no 1,20, y después 0,90, 0,75, 0,60, 0,45 y 0,30. No se parte un 2,70 en paneles pequeños.
- El remate de madera, si queda y no hay solape, mide menos de 0,15 m. Con solape en un muro suelto no queda remate.

## TapeS7 y TapeS8

Aceptado el 21 oct, 12:43. Espesor mayor de 0,30 y menor de 0,60 que no es 0,30, 0,45 ni 0,60. En 0,44 m el formulario guarda TapeS8. El TapeS7 del formulario es la solución 2 de 0,35, 0,40, 0,50 y 0,55. Los dos pintan `AddTapeS7`.

- El panel es el mayor de 0,30, 0,45, 0,60, 0,75 o 0,90 que quepa. En 0,44: panel de 0,30 y taco de 0,14.
- Angular en las dos caras. Sin gancho `1920811`, sin placa `10443020` y sin rigidizador `1850162`.
- Grapa fija `10004220` en las dos caras del muro, en el canto, y otra en el panel a 40 mm del tablón. Unen el angular con el panel.
- Grapa variable `10000221` en el taco, 200 mm más arriba que las fijas, para no coincidir.
- En 0,44 el formulario solo ofrece la solución 1. Al cambiar el espesor, las soluciones del inicio y del final se recalculan en el acto.
- Si un extremo es TapeS7 o TapeS8, el otro extremo libre pinta el mismo cierre.
- No lleva tirante en el canto del panel.
- Pendiente: un testeo total de altura.

## Mayor de 0,60 m, no múltiplo de 0,050

Aceptado el 21 oct, 13:43. Ejemplo 0,67 m. En el formulario es el bloque «mayor de 0,60, no exacto y no es múltiplo de 0,05».

- Solución 1 guarda `TapeS13` y pinta `AddTapeS7`. El panel es el mayor que quepa. En 0,67: panel de 0,60 y taco de 0,07 en el extremo. Mismas grapas, angulares y sin gancho, placa ni rigidizador que el TapeS7.
- Solución 2 guarda `TapeS12` y pinta `AddTapeS11`. El taco va en el medio, entre paneles, unido con la grapa variable. En 0,67: angular, panel de 0,30, taco de 0,07, panel de 0,30 y angular. Si el espesor pide más pieza, entran paneles de 0,45, 0,60, 0,75 o 0,90 y el taco, de 10 a 300 mm, queda entre los dos lados.
- En el formulario la solución 1 muestra el dibujo del taco en el extremo (`TapeS12.png`) y la solución 2 el del taco en el medio (`TapeS13.png`). El id guardado no coincide con el número del fichero: la 1 es TapeS13 y la 2 es TapeS12.
- La grapa fija `10004220` une cada angular con su panel, en las dos caras y en el canto. La variable `10000221` cierra el taco, 200 mm más arriba.
- No lleva tirante en el canto del panel.
- El panel de 0,60 (y el de 0,45, 0,75 y 0,90) en pose de pilar no se escala por altura. El STL está en metros y el canto mide 120 mm en Y. Si se divide la altura del muro entre esa Y, el panel se estira. Esos códigos van en la lista que conserva el tamaño del fichero, igual que el panel de 0,30. Hace falta Ctrl+F5.

## Remate

Si un extremo libre, o los dos, es TapeS1 o TapeS2, no se pinta el remate de madera. Esos tapes lo sustituyen. En el muro suelto el largo se cierra solo con paneles: no queda remate. Esa es la regla primera del solape. El fenólico naranja sigue en el canto del hormigón. El cierre de panel y taco no lo quita, ni el de taco en el medio: en ese muro el remate sigue.

## Fuera de este cierre

No implementarlos salvo que se pida: el panel de 0,30 en un muro de 0,65 m, el panel que no entra por encima de 0,75 m y centrar las costillas. Sin solape el remate mide menos de 0,15 m. Con solape en un muro suelto no queda remate: cada tape sale entre 0,10 y 0,15 m cuando el paso lo permite.
