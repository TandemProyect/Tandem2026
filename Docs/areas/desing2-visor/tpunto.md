# tPunto: señalar un punto entre Juan y los agentes

Un **tPunto** es un marcador del visor Desing_2. Sirve para que Juan y los agentes hablen del mismo sitio exacto: «el círculo del tPunto E1-550 tiene que ir 10 mm más arriba».

## Qué se ve

- Ejes **X** (rojo), **Y** (verde) y **Z** (azul), de ±180 mm, con su `+` y su `-`, en el punto.
- Un **círculo blanco** (Ø48) en el plano **YZ**: su eje es la X local. Puede ir separado del origen sobre X (`InsertOffsetX`), por ejemplo en la cara de una pieza.
- Su **id** (`Id`), encima del círculo, con el mismo tamaño que `+` / `-`.

Se ve en **Muro 3D** con la casilla **tPunto** de cotas → bloque Develop (leyendas para programadores). Cada tPunto se oculta si su círculo lo tapa otra pieza o un muro (no la placa/gancho del mismo agujero); se recalcula al parar la cámara (150 ms).

## Cómo crearlo (servidor)

```csharp
using Desing.Repositories.RepositoryCommun;

outElements.Add(TPunto.Create(
    idWall,            // muro o pilar: se borra con él al volver a encofrarlo
    "E1-550",          // id corto para citarlo
    x, y, z,           // mm de escena, Y arriba
    rotX, rotY, rotZ,  // rad
    ringOffsetMm,      // círculo sobre la X local (0 = en el origen)
    pillarPose: true)); // true: RotX/RotZ en local y después RotY en planta (pose «pillar»)
```

Código: `Desing/Repositories/RepositoryCommun/TPunto.cs` (código de elemento `TPUNTO`). El visor lo pinta en `maStlTPuntoCreate` (`master-article-details-stl-viewer.js`).

## Qué no hace

No es una pieza: no entra en el recuento (`Desing_2Controller.NormalizeMaterialCountCode`, `maStlDesing2FormworkCountRows`), no se guarda como artículo del diseño, no sale en el plano de montaje y no se manda a los plugins CAD (`PluginEncofrarAtk60` lo quita).

## Leer los tPuntos

En la consola del navegador, `desing2TPuntos()` saca una tabla con id, muro, punto y círculo (mm de escena, redondeados a 0,1). Se puede copiar al chat con el agente.

## Dónde se usan hoy

- Pilar (`PillarFormwork.AddCorner`): uno en cada agujero de unión. Id `E{esquina}-{altura en mm}`. En el mismo punto va la placa `10443020`; el gancho `1920811` se coloca como en la esquina regulable (`HookFaceMm` + `HookOriginOnShankMm`, tipo Union). El **X rojo** del tPunto es la normal de la cara en planta (−X = hacia fuera); no se usa el Rz ±90° del gancho antiguo (ese dejaba el X vertical en E2/E4 y «mover en X» subía/bajaba). El círculo va en la cara del frame con los agujeros (41,1 mm desde la cara contra el hormigón, medido en el STL 27104219, más 1 mm del visor y 2 mm de holgura).
