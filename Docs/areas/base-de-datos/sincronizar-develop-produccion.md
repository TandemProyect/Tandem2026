# Base de datos: registros que van a develop y a producción

Ficha completa para el agente de BD. No hace falta leer más para crear tablas o copiar registros entre develop y producción.

## 1. Bases

| Entorno | Servidor | Base | Acceso |
|---------|----------|------|--------|
| **Develop local** (donde trabaja Juan; la usa la web en localhost) | `NUCBOXG5\SQLEXPRESS` | `TdesingDevelop` | Windows, `-E` |
| Producción remota | `SQL5113.site4now.net` | `db_a197cd_desingproducction` | usuario SQL, en el `Web.config` de Juan (comentado) |
| Export remota (copia completa de develop, 27/11/2026) | `sql8020.site4now.net` | `db_a197cd_tdesingexport` | usuario SQL, cadena comentada en `Desing/Web.config` |
| Atenko staging (copia de producción, 27/11/2026; reservada) | `sql5113.site4now.net` | `db_a197cd_atenkostagingnet` | no la usa ninguna publicación ahora |
| Atenko (sitio site6) | `SQL5113.site4now.net` | `db_a197cd_desingproducction` | perfil `Atenko.net` + `Web.Atenko.net.config` |
| tdesing.net (copia de External, 27/11/2026) | `sql5113.site4now.net` | `db_a197cd_tdesingnet` | perfil `TDESING_2027` + `Web.TDESING_2027.config` |
| Develop remota | `SQL5085.site4now.net` | `db_a197cd_desingdevelop` | la contraseña de `DAL/App.config` ya no vale (16/11/2026) |

- En local solo hay `TdesingDevelop` (17/11/2026: renombrada desde `db_a197cd_desingproducction`; las demás bases locales se borraron).
- «Las dos bases» = `TdesingDevelop` (local) y producción remota. Lo que va a producción se aplica con un script, no con consultas entre bases.
- Los servidores remotos se tocan **solo si Juan lo pide en ese momento**. Nunca escribas contraseñas en documentos, scripts ni commits.
- Desde Git Bash, `-S .\SQLEXPRESS` falla: usa `-S 'NUCBOXG5\SQLEXPRESS'`.

```bash
sqlcmd -S 'NUCBOXG5\SQLEXPRESS' -E -d <base> -I -f 65001 -b -i "<ruta absoluta>.sql"
```

## 2. Qué va a cada base

| Tipo | Develop | Producción |
|------|---------|------------|
| **Esquema** (tablas, columnas, índices, FK) | sí | sí, siempre el mismo script |
| **Usuarios del sistema `*@tediseng.net`** (`AspNetUsers` + `TSql_Employee` + `TSql_UserRole`) | sí | sí |
| **Derechos:** `TSql_Functions`, `TSql_Roles_V2`, `TSql_RoleFunction` | sí | sí |
| **Catálogos:** `TSql_UiTranslation`, `TSql_Language`, `TSql_Countrys`, `TSql_OfferState`, `TSql_Extension`, `TSql_DocumentType`, `TSql_Plantilla`, `TSql_AiCommand*`, `TSql_AiEnvironment*`, `TSql_FormworkPanelColor`, `TSql_DevelodAgentDocument` | sí | sí |
| **Empresas** con usuarios del sistema (`TSql_Company`) | sí | sí |
| **Negocio y pruebas:** diseños, ofertas, obras, clientes, artículos de prueba, usuarios de prueba | sí | **no** |
| **Oferta al cliente** (`TSql_ClientOffer`, `TSql_ClientOfferBrand`, `TSql_ClientOfferBrandLogo`, `TSql_ClientOfferBrandText`, `TSql_ClientOfferSection`, `TSql_ClientOfferAiMessage`, `TSql_ClientOfferContact`, `TSql_ClientOfferContactStateType`, `TSql_ClientOfferContactState`, `TSql_ClientOfferCapture`): el esquema irá a producción cuando Juan lo pida; las filas son negocio y no se copian | sí | esquema pendiente |
| **Plano de montaje** (`TSql_DesignAssemblyView`, `TSql_DesignAssemblyViewElement`, columna `TSql_DesignWallArticle.NumberFaceId`; scripts `2026-11-25_*`, aplicados en las dos el 25/11/2026): las filas son negocio y no se copian | sí | sí (esquema) |
| **Planos de montaje guardados** (`TSql_DesignAssemblyPlan`, `TSql_DesignAssemblyPlanView`; script `2026-12-02_create_TSql_DesignAssemblyPlan.sql`). Aplicado el 02/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` (18 + 19 columnas, 3 FK, 2 índices en todas) | sí | sí |
| **Detalles y leyendas del plano de montaje** (`TSql_AssemblyAttachment`, globales; script `2026-12-02_create_TSql_AssemblyAttachment.sql`; + `TextHtml` para leyendas escritas, `2026-12-05d_alter_TSql_AssemblyAttachment_TextHtml.sql`, aplicado el 05/12/2026 en las 5 bases). Aplicado el 02/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Las filas son documentos de negocio: no se copian entre bases | sí | sí (esquema) |
| **Sello del plano de montaje**: `TSql_Company` + `TextStampAddressHtml`, `TextStampLogo`, `TextStampLogoBackColor`; `TSql_Design_V2` + `TextSector`, `TextAssemblyStampJson` (scripts `2026-12-05_alter_Company_Design_assembly_stamp.sql`, `2026-12-05b_alter_TSql_Company_stamp_address.sql`, que quita `TextPhone`, `TextEmail` y `TextWeb`, y `2026-12-05c_alter_TSql_Design_V2_assembly_stamp_json.sql`). Aplicados el 05/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Los valores los rellena cada empresa: no se copian | sí | sí (esquema) |
| **US y Bugs, estado `DEBATE`** (`CK_TSql_DevelopIssue_TextState`; script `2026-12-05_alter_TSql_DevelopIssue_state_debate.sql`). Aplicado el 05/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` | sí | sí (esquema) |
| **US y Bugs, `CLOSED` se llama «Solucionado» / «Solved»** (`TSql_DevelopIssueState`; script `2026-12-05_update_TSql_DevelopIssueState_closed_solucionado.sql`; el código `CLOSED` no cambia). Aplicado el 05/12/2026 en las mismas 5 bases | sí | sí |
| **US y Bugs, histórico de estados y chat** (`TSql_DevelopIssueStateHistory`, `TSql_DevelopIssueStateHistoryFile`, `TSql_DevelopIssueChat`, `TSql_DevelopIssueChatFile`; scripts `2026-12-05_create_TSql_DevelopIssueStateHistory*.sql` y `2026-12-05_create_TSql_DevelopIssueChat.sql`). Solo se añaden filas: triggers `INSTEAD OF UPDATE, DELETE` impiden cambiarlas. El script del chat pasa los detalles de cada US/bug a su primer mensaje; si se vuelve a ejecutar, migra solo los que aún no tienen chat. Aplicado el 05/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Las filas son negocio: no se copian entre bases | sí | sí (esquema) |
| **Estados de US y Bugs** (`TSql_DevelopIssueState`, catálogo; script `2026-12-05_create_TSql_DevelopIssueState.sql`: 6 estados y FK desde `TSql_DevelopIssue.TextState`, que sustituye a `CK_TSql_DevelopIssue_TextState`; menú `Menu.DevelopIssueStates` en `TSql_UiTranslation` con `2026-12-05_seed_TSql_UiTranslation_DevelopIssueStates.sql`). Aplicado el 05/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Clave natural `TextCode`; el script no pisa nombres ni colores ya cambiados. Los estados que se creen desde Configuración en una base no se copian solos a las demás | sí | sí |
| **Paneles de 2,40 por muro** (`TSql_DesignWall.Is_Panel2400`, BIT NOT NULL DEFAULT 1; script `2026-12-08_alter_TSql_DesignWall_Is_Panel2400.sql`). Aplicado el 08/12/2026 en develop local y el 14/12/2026 en producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` (sin la columna, guardar, cargar e importar muros fallaba con «error executing the command definition»). La configuración del usuario usa la columna ya existente `TSql_DefaultDesign.ExitingPanel2400` | sí | sí (esquema) |
| **Artículo 1861122 «Gancho rigidizador»** (`Tsql_Master_Articles`, 0,4 kg, cincado; script `2026-12-14_insert_Tsql_Master_Articles_1861122.sql`, idempotente por `TextCode`). Aplicado el 14/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`. Código Atenko y medidas vacíos: se completan en el maestro de artículos de cada base | sí | sí |
| **Estado «En testeo» de US y Bugs** (`TSql_DevelopIssueState`, `TextCode = TESTING`, color `#0d9488`, orden 45 entre «En proceso» y «Revertir»; script `2026-12-15_insert_TSql_DevelopIssueState_TESTING.sql`, idempotente por `TextCode`). Aplicado el 15/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` | sí | sí |
| **IA de diseño: comandos y frases** (`TSql_AiCommand`, `TSql_AiCommandPhrase`; script `2026-12-15_sync_TSql_AiCommand_design_missing.sql`, idempotente). En producción y las demás bases faltaban `PANEL_SELECT_SIZE` y `WALL_SHOW_ALL` y 23–24 frases (seleccionar paneles por tamaño, mostrar todos los muros, opciones del vano, editar el muro N), y 3 descripciones estaban antiguas. Aplicado el 15/12/2026 en producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet`: comparación completa de comandos y frases con develop, 0 diferencias. Las frases que se aprenden desde la IA en cada servidor no se copian solas: repetir la comparación de vez en cuando | sí | sí |
| **Plantilla: color de texto enlace activo + color hover** (`TSql_Plantilla.AttActiveLinkTextColor`, `TSql_Plantilla.AttLinkHoverColor`; script `2026-12-15_alter_TSql_Plantilla_link_hover_active_text.sql`, idempotente con valores por defecto `#ffffff` y `#6c757d` cuando vienen vacíos). Aplicado el 15/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` | sí | sí |
| **Plantilla: colores del Visor Desing_2** (`TSql_Plantilla.AttDesing2ButtonColor`, `TSql_Plantilla.AttDesing2BackgroundColor`, `TSql_Plantilla.AttDesing2IconColor`, `TSql_Plantilla.AttDesing2LinkColor`; script `2026-12-15_alter_TSql_Plantilla_desing2_viewer_colors.sql`, idempotente con valores por defecto `#186cb7`, `#ffffff`, `#ffffff`, `#186cb7`). Aplicado el 15/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` | sí | sí |
| **Plantilla: color texto en botones del Visor Desing_2** (`TSql_Plantilla.AttDesing2ButtonTextColor`; script `2026-12-15b_alter_TSql_Plantilla_desing2_button_text_color.sql`, idempotente, rellena vacío con `AttDesing2IconColor` o `#ffffff`). Aplicado el 15/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` | sí | sí |
| **Plantilla: color de etiquetas** (`TSql_Plantilla.AttLabelColor`; script `2026-12-18_alter_TSql_Plantilla_label_color.sql`, idempotente, rellena vacío con `AttColor` o `#186cb7`). Aplicado el 18/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` | sí | sí |
| **Derechos Plantilla en menú Develop** (función activa `Plantilla` en `TSql_Functions`, enlace a rol `DEVELOP` en `TSql_RoleFunction`; script `2026-12-15c_seed_TSql_Functions_Plantilla_Develop.sql`, idempotente). Aplicado el 15/12/2026 en develop local, producción, `tdesingexport`, `atenkostagingnet` y `tdesingnet` | sí | sí |

Si una tabla no está en la lista, pregunta a Juan y añádela aquí.

## 3. Reglas para copiar

1. **No copies Ids de identidad** (`IdObject`, `SysObjectID`): son distintos en cada base. Cruza por **clave natural**:
   - Funciones y roles: `TextCode`.
   - Usuarios: `UserName`.
   - Empresas: `TextLabel`.
   - Traducciones: la clave de texto de cada fila.
2. Las FK se resuelven en la base de destino buscando por la clave natural, por ejemplo `LinkRoles_V2 = (SELECT IdObject FROM dbo.TSql_Roles_V2 WHERE TextCode = N'…' AND Is_Delete = 0)`.
3. **Excepción, `AspNetUsers.Id`:** es un GUID en texto. Cópialo igual, junto con `PasswordHash` y `SecurityStamp`, para que el usuario tenga el mismo Id y la misma contraseña en las dos bases.
4. Todo va en un script idempotente (`IF NOT EXISTS` por clave natural), sin `DELETE`. Para quitar, usa borrado lógico (`Is_Delete = 1`, o `AttIsDeleted` / `BitIsDeleted` en tablas antiguas).
5. Orden: `TdesingDevelop` → (si Juan lo pide) producción remota. Ejecuta el script dos veces: la segunda no debe añadir nada.
6. Cambio de esquema: copia `.bak` (`BACKUP DATABASE … TO DISK … WITH COPY_ONLY`) de las dos bases antes. Tablas nuevas: `.cursor/rules/sql-tsql-table-conventions.mdc`. Después, Juan hace «Update Model from Database» en `DAL/Model.edmx`.
7. No hagas commit ni push. Deja los scripts en `Desing/Scripts/TemporalScript/` sin confirmar.

## 4. Nombre y forma del script

`Desing/Scripts/TemporalScript/AAAA-MM-DD_sync_<tema>.sql`, por ejemplo `2026-11-17_sync_usuarios_tediseng.sql`.

```sql
SET NOCOUNT ON; SET XACT_ABORT ON;
DECLARE @By NVARCHAR(128) = (SELECT Id FROM dbo.AspNetUsers WHERE UserName = N'juan.godoy@vscad.com');
-- Un bloque IF NOT EXISTS (… clave natural …) INSERT … por fila o por tabla.
PRINT N'OK — <tema> sincronizado (o ya existía).';
```

## 5. Receta: usuario del sistema `@tediseng.net`

El usuario se da de alta en develop con la web: **Empleados › Nuevo**. Después:

1. **Ver qué falta en producción:** lanza en cada base la lista y compara por `UserName`:
```sql
SELECT UserName FROM dbo.AspNetUsers WHERE UserName LIKE N'%@tediseng.net' ORDER BY UserName;
```
2. **`AspNetUsers`:** todas las columnas, con el mismo `Id`.
3. **`TSql_Employee`:** se enlaza con el usuario por `LinAspNetUsert`. No copies `SysObjectID`.
   - `LinCompany`: el `SysObjectID` de la empresa con el mismo `TextLabel` en destino. Si no existe, crea antes la empresa.
   - `LinCreatedBy` / `LinModifiedBy`: `@By`.
   - `Linlanguage`: el idioma con el mismo código en destino.
   - Resto (`AttName`, `AttSurname`, `LinBusiness`, `AttIsDeleted`, `AttPassAspNetUsert`, …): tal cual.
4. **`TSql_UserRole`:** un rol por fila, por `TextCode`, con `LinkAspNetUsers = Id`.
5. **Comprobar** en las dos bases:
```sql
SELECT u.UserName, e.AttName, c.TextLabel AS Empresa, r.TextCode AS Rol
  FROM dbo.AspNetUsers u
  LEFT JOIN dbo.TSql_Employee e ON e.LinAspNetUsert = u.Id AND e.AttIsDeleted = 0
  LEFT JOIN dbo.TSql_Company c ON c.SysObjectID = e.LinCompany
  LEFT JOIN dbo.TSql_UserRole ur ON ur.LinkAspNetUsers = u.Id AND ur.Is_Delete = 0
  LEFT JOIN dbo.TSql_Roles_V2 r ON r.IdObject = ur.LinkRoles_V2
 WHERE u.UserName LIKE N'%@tediseng.net';
```

Otras tablas que apuntan a `AspNetUsers` (auditoría `LinkMadeBy`, `LinModifiedBy`, …) no se copian: en destino usan `@By`.

## 6. Receta: catálogo o derechos nuevos

1. Comparar por clave natural, lanzando la misma consulta en cada base, por ejemplo:
```sql
SELECT TextCode FROM dbo.TSql_Functions WHERE Is_Delete = 0 ORDER BY TextCode;
```
2. Script de §4 con un `IF NOT EXISTS … INSERT` por fila. Para las tablas de relación (`TSql_RoleFunction`, `TSql_UserRole`), resuelve los dos Ids por `TextCode` / `UserName`. Modelo: `2026-11-16_seed_TSql_Functions_IA.sql`.

## 7. Al terminar

- Cuéntale a Juan qué filas has añadido y en qué base. Sin listas largas.
- Si has decidido una tabla nueva para §2, añádela a la tabla. No hagas crecer esta ficha con el historial: va a `historial/AAAA-MM-DD-<tema>.md`.
