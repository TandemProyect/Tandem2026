# Documentación Intranet — T Desing.net

Guías mantenidas en el repositorio para **desarrolladores** y **agentes Cursor**. Léelas **antes** de crear o modificar pantallas CRUD de Intranet.

## Índice

| Documento | Contenido |
|-----------|-----------|
| [UI-Formularios-y-Estilo.md](UI-Formularios-y-Estilo.md) | Estructura MVC, tablas DataTables, formularios, plantilla de color, checkboxes, acciones, convenciones de campos |
| [intranet-scroll-layout.md](intranet-scroll-layout.md) | Scroll único en `.tandem-layout-main-scroll`: cadena flex, `:has(...)` para DT / Jobside / Desing_2 |
| [Google-Places-Direcciones.md](Google-Places-Direcciones.md) | Bloque reutilizable de dirección. Lista propia, sin filtro de país. Obra, cliente, empresa y delegación |
| [agente-ui-materio-datatables.md](agente-ui-materio-datatables.md) | Layout Materio, cookies `dt-user`, DataTables, colores de plantilla |
| Visor Desing_2 | Área `desing2-visor`. No se documenta aquí |

## Regla Cursor para agentes

- **Archivo:** `.cursor/rules/intranet-ui-forms.mdc`
- Se aplica al trabajar en formularios y CRUD de Intranet bajo `Desing/`.

## Cómo administrar esta documentación

1. **Ubicación canónica:** `Docs/areas/intranet/`. El mapa del área es `INDEX.md`.
2. **Al cambiar convenciones de UI o Google Places**, actualizar el `.md` correspondiente en el mismo PR que el código.
3. **Al añadir un módulo CRUD de referencia**, mencionarlo en `UI-Formularios-y-Estilo.md` (sección «Referencias»).
4. **Agentes:** leer este README → el doc específico → la regla `.cursor/rules/intranet-ui-forms.mdc` → si la pantalla usa tablas Materio, también `Docs/areas/intranet/agente-ui-materio-datatables.md`.

## Módulos de referencia actuales

- **Clientes V2:** `ClientV2Controller`, `Views/ClientV2/*` — CRUD con el bloque Google Places. La ficha tiene Editar en la tarjeta de datos.
- **Obras (Jobside):** `JobsideController`, `Views/Jobside/*` — doble dirección (Loc/Bill) y Google Places. La ficha y la de oferta tienen Editar junto a los datos. La oferta abre el formulario en un modal.
- **Empresa y delegación:** el mismo bloque de dirección. Editar ya está en la cabecera de la ficha.
- **Plantilla:** `PlantillaController`, `Views/Plantilla/*`, `Scripts/Intranet/plantilla-form.js`. Colores de la intranet y del visor Desing_2. Los scripts de diciembre están en `Docs/areas/base-de-datos/sincronizar-develop-produccion.md`.

## Correo

El envío es SMTP (`Desing/Services/TandemMailClient.cs`). SendGrid ya no se usa. Publicado: `mail.atenko.net`, puerto 25. En local: puerto 587 con TLS. La contraseña va en `SMTP_Password` (`GoogleMaps.local.config` o el fichero de secretos del sitio). No la escribas en un documento ni en un script. Lo usan el alta de empleado, el reinicio de clave y `EmailService`.

## Configuración (intranet)

Menú lateral: sección **CONFIGURACIÓN** en `_SidebarMaterio.cshtml`.

| Módulo | Ruta | Controlador | Tabla SQL |
|--------|------|-------------|-----------|
| Tipos de documento | `/DocumentType/Index` | `DocumentTypeController` | `dbo.TSql_DocumentType` |

Scripts SQL (SSMS, en orden):

1. `Desing/Scripts/TemporalScript/2026-05-16_create_TSql_DocumentType.sql` — tabla + FK auditoría → `AspNetUsers`
2. Si la base tenía la columna antigua `NumberMaxFileSizeBytes` en `TSql_DocumentType`: `2026-05-17_alter_TSql_DocumentType_drop_NumberMaxFileSizeBytes.sql`

Patrón CRUD: igual que ClientV2 (sin Google Places). **Obligatorio:** `TextLabel`. Opcionales: `TextCode`, `TextDescription`. El **tamaño máximo por fichero** se define en el catálogo **Extensiones** (`dbo.TSql_Extension.NumberMaxFileSizeBytes`). Details incluye parcial `_IntranetAuditSection` (enlaces a empleado/usuario Windows).

---

*Revisión: 19/12/2026. Plantilla, colores del visor y correo SMTP. El relato de octubre está en `historial/HANDOVER-SESION-2026-10-23.md`.*
