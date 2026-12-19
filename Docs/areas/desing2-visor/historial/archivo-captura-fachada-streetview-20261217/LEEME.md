# Archivo — Captura fachada Street View (17/12/2026)

Spike pausado: visión + sólido andamio con huecos. Se vuelve al flujo OSM limpio
(«Capturar BIM») y un botón simple «Captura fachada» que abre Google Maps.
Cuando se retome, será el mismo enfoque pero con UI más clara.

## Qué hay aquí

| Archivo | Contenido |
|---------|-----------|
| `FacadeAnalysisService.cs` | Visión OpenAI → boceto huecos/salientes |
| `FacadeSketchModels.cs` | DTOs del boceto |
| `desing2-map-building-import.js.bak` | JS completo con panel, cotas, análisis e insert |
| `facade-panel.cshtml.fragment` | Markup del panel dentro del modal OSM |
| `AnalizarFachadaStreetView.cs.fragment` | Endpoint del controlador |

## Código vivo que aún puede servir

En el repo siguen (compilando, sin UI activa de captura):

- `Desing/Services/FacadeAnalysisService.cs`
- `Desing/Models/FacadeSketchModels.cs`
- Endpoint `AnalizarFachadaStreetView` en `DesignToolsAutocadController`
- En el visor: `maStlMapBuildingBuildFacadeMeshGroup` / commit de `FacadeSketch`

## Retomado (17/12/2026 noche)

UI nueva en modal propio + `Desing/Scripts/Desing2/desing2-facade-capture.js`:
Google → cotas → pegar → **Capturar** (repite si faltan datos) → **Insertar en el diseño** (pick como BIM).
Este archivo sigue siendo referencia del spike anterior.
