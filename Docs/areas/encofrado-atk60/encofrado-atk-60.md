# Encofrado ATK-60 (resumen de consulta)

Escrito el 12 nov 2026. Resume el manual NEVI de ULMA y los documentos de la carpeta. Si una ficha detallada y este resumen no coinciden, manda la ficha. **[HUECO]** marca lo que no dice ninguna fuente: no se inventa.

## Antes de cambiar el motor

La geometría se calcula en C# (`Atk60WallsRepository.SolveFromIdsJson`). El visor y los plugins CAD solo piden y pintan. Un cambio del motor sale también en AutoCAD, ZWCAD y el resto de plugins.

Un sistema de encofrado nuevo no copia estas reglas. Lleva área propia y ficha propia (`Docs/COMO-TRABAJAR.md`).

Reglas de diciembre de 2026 que no se reabren sin pedirlo:

- Sin solape, el remate mide menos de 0,15 m. El de 0,15 se absorbe subiendo el módulo.
- Con solape en un muro suelto no hay remate. Cada tape sale entre 0,10 y 0,15 m cuando el paso de 0,15 lo permite. Los dos tapes se miden por separado. Detalle: `agente-tapes-atk60.md`.
- El gancho de cierre agarra la pestaña exterior del panel. No entra por el agujero lateral.
- Si el panel pasa de la altura del muro, el tape llega al panel. Vale para todos los anchos.
- El panel tumbado de 1,20 y el de 2,40 no son simétricos. En la cara opuesta conservan el sentido del largo, para que el tirante cruce. Detalle: `agente-grapas-atk60.md`.
- El fenólico del GLB va en la cara del hormigón. Si se cambia un GLB, se actualiza `FormTie.PanelBackMm`.
- Una cota queda bien solo cuando Juan Andrés la ve en el visor.

Fuentes:

- Manual: Guía del Usuario NEVI (ULMA, 89 págs.), en `Desing/Content/DesignTools/DWG/AtkSystem60/Snaps/NEVI_GUIA_USUARIO.pdf`. Páginas entre paréntesis.
- Fichas: `ENCOFRADO-AT60-BASE.md`, `ENCOFRADO-AT60-IMPLEMENTACION.md`, `esquina-L-atk60.md`, `esquina-T-atk60.md`, `agente-tapes-atk60.md`, `tapes-tipos.md`, `agente-grapas-atk60.md`, `HANDOVER-MUROS-T-CRUCE.md`, y `Docs/areas/encofrado-atk60/ATK60-Logica-Modulos-Wall.md`.

ATK-60 es el nombre del sistema en Desing. El manual es el del NEVI, que es el mismo sistema. Los códigos del manual (192xxxx) no son los del catálogo Desing (1000xxxx, E27…). Los dos se dan cuando se conocen.

## Partes (un tema por archivo)

| Secciones | Archivo | Qué hay |
|-----------|---------|---------|
| §1–§3 | [`encofrado-atk-60-manual.md`](encofrado-atk-60-manual.md) | Piezas, reglas del manual NEVI y reparto del muro recto |
| §4–§7 | [`encofrado-atk-60-codigo-historial.md`](encofrado-atk-60-codigo-historial.md) | Dónde está en el código, historial L/T/+, puntos abiertos y regresiones conocidas |
| §8–§9 | [`encofrado-atk-60-curvos-un-muro.md`](encofrado-atk-60-curvos-un-muro.md) | Muros curvos, encofrado de un solo muro, paneles que no hay (`_PanelStock`) y cambio guiado (`_PanelReplace`) |
