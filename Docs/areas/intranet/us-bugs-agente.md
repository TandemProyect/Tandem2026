# US y Bugs: valoración y arreglo por un agente

Vale para cualquier agente de programación (Devin, Cursor, VS Code/Copilot…). Se activa cuando el usuario dice «valora la id N» o «arregla el bug o la US id N».

Registro: `TSql_DevelopIssue` (US o bug), `TSql_DevelopIssueChat` + `TSql_DevelopIssueChatFile` (conversación: mensajes con capturas y `.tnwall`), `TSql_DevelopIssueStateHistory` + `TSql_DevelopIssueStateHistoryFile` (cambios de estado con su observación y adjuntos) y `TSql_DevelopIssueAssessment` (valoraciones). Chat e histórico no se pueden modificar ni borrar (triggers). `TSql_DevelopIssueDetail` es lo de antes del 05/12/2026: ya no se escribe; su contenido pasó al primer mensaje del chat. La ficha muestra chat e histórico juntos, por fecha. Pantalla: `/DevelopIssue`. Código: `DevelopIssueController`, `DevelopIssueRepository`, `DevelopIssueAssessmentService`.

## Dos valoraciones

| Origen (`TextSource`) | Quién | Qué ve |
|---|---|---|
| `AI` | Botón «Valorar con IA» de la ficha (OpenAI `gpt-4o`, clave `OPENAI_APIKEY`) | Título, observaciones y hasta 6 capturas. No ve el código: es orientativa. |
| `AGENT` | Cualquier agente de programación, cuando se le pide | Lo mismo más el código del repositorio. |

Tamaño (`TextSize`): `SMALL` hasta 2 h, `MEDIUM` de 2 a 8 h, `LARGE` más de 8 h o con decisiones de diseño.

Estado (`TextState`): lo manda la tabla `TSql_DevelopIssueState` (código, nombre, nombre en inglés, color y orden), con FK `FK_TSql_DevelopIssue_TSql_DevelopIssueState` desde `TextState` a `TextCode`. Códigos: `OPEN` (Abierto), `DEBATE` (En debate: hay que decidir con Juan antes de programar), `WAITING` (Esperando una respuesta), `IN_PROGRESS` (En proceso), `REVERT` (Revertir), `CLOSED` (Cerrado). El nombre, el color, el orden y si está activo se cambian en **Configuración › Estados de US y Bugs** (`DevelopIssueStateController`, misma función `DevelopIssue`); ahí también se crean estados, con el código generado a partir del nombre. Un estado activo es una pestaña y una opción de los desplegables; al desactivarlo desaparece de los dos, pero las US y bugs que ya lo tienen lo conservan (y lo siguen mostrando con su nombre y color). No se borran estados. El código no cambia. Un estado nuevo es una fila más en la tabla: no hace falta tocar el esquema. Script `2026-12-05_create_TSql_DevelopIssueState.sql` (sustituye la restricción `CK_TSql_DevelopIssue_TextState`) y menú `2026-12-05_seed_TSql_UiTranslation_DevelopIssueStates.sql`, aplicados el 05/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Para leer los códigos válidos: `SELECT TextCode, TextLabel FROM dbo.TSql_DevelopIssueState WHERE Is_Delete = 0 AND Is_Active = 1 ORDER BY NumberOrder;`.

## Acceso a las fichas: dos vías

Usa la que tengas disponible. Las fichas reales están en producción (`db_a197cd_desingproducction`), que es también la base del entorno develop.

### Vía A — SQL directo (agente en el equipo del desarrollador: Cursor, VS Code)

Conexión: la cadena `IdentityConnection` de `Desing/Web.config` (no mostrar ni copiar la contraseña). Con `sqlcmd` usar `-I` (los índices filtrados exigen `QUOTED_IDENTIFIER ON`).

```sql
-- Leer la ficha N
SELECT IdObject, TextLabel, TextType, TextUrgency, TextState, DateIssue
FROM dbo.TSql_DevelopIssue WHERE IdObject = @N AND Is_Delete = 0;
-- Chat: mensajes y sus adjuntos (TextFileKind IMAGE o WALL)
SELECT c.IdObject, c.TextMessage, c.LinkMadeBy, c.AddDateMade, f.TextFileKind, f.TextLabel AS TextFileName, f.TextFilePath
FROM dbo.TSql_DevelopIssueChat c LEFT JOIN dbo.TSql_DevelopIssueChatFile f ON f.LinkDevelopIssueChat = c.IdObject AND f.Is_Delete = 0
WHERE c.LinkDevelopIssue = @N AND c.Is_Delete = 0 ORDER BY c.IdObject, f.NumberOrder;
-- Cambios de estado (con su observación; adjuntos en TSql_DevelopIssueStateHistoryFile)
SELECT IdObject, TextStateFrom, TextStateTo, TextObservation, LinkMadeBy, AddDateMade
FROM dbo.TSql_DevelopIssueStateHistory WHERE LinkDevelopIssue = @N AND Is_Delete = 0 ORDER BY IdObject;
SELECT TextSource, [TextSize], NumberHours, TextArea, TextAnalysis, AddDateMade
FROM dbo.TSql_DevelopIssueAssessment WHERE LinkDevelopIssue = @N AND Is_Delete = 0 ORDER BY IdObject DESC;

-- Anotar valoración (TextModel = nombre del agente: devin, cursor, copilot…)
INSERT INTO dbo.TSql_DevelopIssueAssessment
  (TextLabel, LinkDevelopIssue, TextSource, [TextSize], NumberHours, TextArea, TextAnalysis, TextModel, LinkMadeBy)
VALUES (N'AGENT SMALL', @N, N'AGENT', N'SMALL', 1.5, N'zona afectada', N'análisis', N'cursor', N'agent');

-- Anotar mensaje en el chat
INSERT INTO dbo.TSql_DevelopIssueChat (TextLabel, LinkDevelopIssue, TextMessage, LinkMadeBy)
VALUES (N'Nota del agente', @N, N'qué se cambió y cómo probarlo', N'agent');

-- Cambiar estado (auditoría obligatoria) y anotarlo en el histórico, con la observación
UPDATE dbo.TSql_DevelopIssue
SET TextState = N'IN_PROGRESS', LinModifiedBy = N'agent', AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
WHERE IdObject = @N AND Is_Delete = 0;
INSERT INTO dbo.TSql_DevelopIssueStateHistory (TextLabel, LinkDevelopIssue, TextStateFrom, TextStateTo, TextObservation, LinkMadeBy)
VALUES (N'Agente', @N, N'OPEN', N'IN_PROGRESS', N'por qué cambia', N'agent');
```

Capturas: `TextImagePath` es una ruta relativa al sitio (`/Files/DevelopIssue/aaaa-mm/…`). Descargar de `https://www.tdesing.net` + ruta; las creadas en local están en `Desing/Files/DevelopIssue/`. Nunca `DELETE`.

Muros (`.tnwall`): `TextFilePath` es la ruta del archivo de muros exportado desde el visor Desing_2 y `TextLabel` su nombre original. En la web se descarga con `/DevelopIssue/DownloadFile?id=N&detailId=D` (con sesión; IIS no sirve esa extensión como estático). Para leerlo: `node Desing/IA/tools/decrypt-wall-export.mjs archivo.tnwall` (ver `Docs/areas/desing2-muros-3d/muro-json-cifrado.md`).

### Vía B — HTTP con token (agente remoto sin acceso a la base: Devin)

Cabecera `X-Develop-Agent-Token` con el valor de `DEVELOP_AGENT_TOKEN` (variable de entorno o `appSettings` del servidor, mínimo 32 caracteres). Sin token configurado, las acciones responden 404. El token nunca va al repositorio.

| Acción | Uso |
|---|---|
| `GET /DevelopIssue/AgentList` | US y bugs sin cerrar, con su última valoración. |
| `GET /DevelopIssue/AgentIssue?id=N` | Ficha: datos, observaciones, `imageUrl` de cada captura, `fileUrl` y `fileName` de cada `.tnwall` y valoraciones. |
| `GET /DevelopIssue/AgentFile?id=N&detailId=D` | Descarga un `.tnwall` adjunto (es el `fileUrl`). |
| `POST /DevelopIssue/AgentReport` | Campos opcionales: `size`+`hours`+`area`+`analysis` (valoración), `observation` (nota en el detalle), `state`. |

```bash
BASE=https://www.tdesing.net
curl -s -H "X-Develop-Agent-Token: $DEVELOP_AGENT_TOKEN" "$BASE/DevelopIssue/AgentIssue?id=34"
curl -s -H "X-Develop-Agent-Token: $DEVELOP_AGENT_TOKEN" -X POST "$BASE/DevelopIssue/AgentReport" \
  --data-urlencode id=34 --data-urlencode size=SMALL --data-urlencode hours=1.5 \
  --data-urlencode "area=Views/DevelopIssue/Index.cshtml" --data-urlencode "analysis=…"
```

## Procedimiento: «valora la id N» / «arregla el bug o la US id N»

1. Leer la ficha (vía A o B), abrir todas las capturas y descifrar los `.tnwall` adjuntos.
2. Localizar en el repositorio los archivos afectados (por áreas, según `AGENTS.md`).
3. Valorar y anotar la valoración en la ficha (tamaño, horas, zona, análisis).
4. Si solo se pidió valorar, parar aquí y resumir al usuario.
5. Si se pidió arreglar:
   - `LARGE`: no arreglar. Explicar la valoración y preguntar.
   - `SMALL` o `MEDIUM`: pasar a `IN_PROGRESS`, hacer el cambio en la rama `develo` siguiendo las reglas del área, compilar y probar.
   - Anotar como observación qué se cambió y cómo probarlo.
6. No pasar a `CLOSED`: lo cierra el usuario después de probarlo. No hacer commit, push ni publicar sin que lo pida.
7. Si la ficha no basta para entender el problema, anotar la duda como observación y preguntar al usuario.
