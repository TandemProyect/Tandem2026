const fs = require("fs");
const path = require("path");

const es = Object.fromEntries(
  Object.entries({
    Common_Home: "Inicio",
    Index_Breadcrumb: "Plantillas",
    Index_CreatePlantilla: "Crear nueva plantilla",

    Col_Name: "Nombre",
    Col_Color: "Color",
    Col_Logo: "Logo",
    Col_BrandText: "Marca",
    Col_Default: "Por defecto",
    Col_CreatedDate: "Creada",

    Dt_Rows_All: "Todas",
    Dt_Rows_N: "filas",
    Dt_MenuAria: "Opciones del listado",
    Dt_Section_Records: "Registros",
    Dt_Section_Export: "Exportar",
    Dt_Section_ColumnsVisible: "Columnas visibles",

    State_Default: "Por defecto",
    State_NotDefault: "—",

    Js_ConfirmDeletePlantilla:
      "¿Eliminar esta plantilla? (borrado lógico). Las empresas que la usen pasarán a la plantilla por defecto.",

    ToastTitle_CreatePlantilla: "Crear plantilla",
    ToastMessage_PlantillaCreated: "Plantilla \"{0}\" creada correctamente.",
    ToastTitle_EditPlantilla: "Editar plantilla",
    ToastMessage_PlantillaUpdated: "Plantilla \"{0}\" actualizada correctamente.",
    ToastTitle_DeletePlantilla: "Eliminar plantilla",
    ToastMessage_PlantillaDeleted: "Plantilla \"{0}\" eliminada correctamente.",
    ToastTitle_DbError: "Base de datos",
    ToastMessage_DbBrandColumnsMissing:
      "La tabla TSql_Plantilla no incluye todas las columnas de estilo de plantilla (AttBrand*, AttLink*, AttLabelColor o AttDesing2*). Ejecuta los scripts pendientes en Desing/Scripts/TemporalScript/ y actualiza el modelo DAL.",

    Val_NameRequired: "El nombre de la plantilla es obligatorio.",
    Val_BrandTextRequired: "El texto de marca es obligatorio.",
    Val_AccentColorRequired: "El color de acento es obligatorio.",
    Val_AccentColorHexFormat:
      "El color de acento debe estar en formato HEX, ej.: #f29100.",
    Val_BrandTextColorHexFormat:
      "Color de texto: vacío (hereda color primario) o HEX, ej.: #4c4c4c.",
    Val_LinkHoverColorHexFormat:
      "El color del hover del enlace debe estar en formato HEX, ej.: #6c757d.",
    Val_ActiveLinkTextColorHexFormat:
      "El color del texto del enlace activo debe ser HEX, ej.: #ffffff.",
    Val_LinkColorHexFormat:
      "El color de enlace debe estar en formato HEX, ej.: #186cb7.",
    Val_Desing2ButtonColorHexFormat:
      "El color de botones del visor debe ser HEX, ej.: #186cb7.",
    Val_Desing2BackgroundColorHexFormat:
      "El color de fondo del visor debe ser HEX, ej.: #ffffff.",
    Val_Desing2IconColorHexFormat:
      "El color de iconos/texto del visor debe ser HEX, ej.: #ffffff.",
    Val_Desing2ButtonTextColorHexFormat:
      "El color del texto de botones del visor debe ser HEX, ej.: #ffffff.",
    Val_Desing2LinkColorHexFormat:
      "El color de links del visor debe ser HEX, ej.: #186cb7.",
    Val_MainColorRequired: "El color principal es obligatorio.",
    Val_MainColorHexFormat:
      "El color principal debe estar en formato HEX, ej.: #349d7d.",
    Val_LabelColorHexFormat:
      "El color de etiquetas debe estar en formato HEX, ej.: #f29100.",
    Val_LogoPathRequired: "La ruta del logo es obligatoria.",
    Val_DuplicateNameCreate: "Ya existe una plantilla con ese nombre.",
    Val_DuplicateNameEdit: "Ya existe otra plantilla con ese nombre.",

    List_LinkEditTooltip: "Editar plantilla",
    List_LinkDeleteTooltip: "Eliminar plantilla",
    List_LinkOpenTooltip: "Ver plantilla",
    List_DefaultLockedTooltip:
      "No se puede eliminar la plantilla marcada como por defecto.",

    Err_PlantillaNotFound: "Plantilla no encontrada.",
    Err_CannotDeleteDefault:
      "No se puede eliminar la plantilla marcada como por defecto.",
    Err_LogoFormatNotAllowed: "Formato de logo no permitido. Usa: {0}.",
    Err_LogoTooLarge: "El logo supera el tamaño máximo permitido (2 MB).",
    Err_LogoSaveFailed: "No se pudo guardar el logo: {0}",
    Err_FaviconFormatNotAllowed:
      "Formato de favicon no permitido. Usa: {0}.",
    Err_FaviconTooLarge: "El favicon supera el tamaño máximo permitido (512 KB).",
    Err_FaviconSaveFailed: "No se pudo guardar el favicon: {0}",
    Msg_PlantillaDeleted: "Plantilla eliminada correctamente.",

    Page_CreateTitle: "Crear plantilla",
    Page_EditTitle: "Editar plantilla",

    Tab_General: "General",
    Tab_Desing2Viewer: "Visor Desing_2",

    Lbl_NameRequired: "Nombre de la plantilla *",
    Lbl_BrandTextRequired: "Nombre mostrado (marca) *",
    Lbl_BrandAccentColor: "Color primera letra (acento) *",
    Lbl_BrandAccentColorTitle: "Color primera letra",
    Lbl_BrandTextColor: "Color texto marca (resto)",
    Lbl_BrandTextColorTitle: "Color resto del texto (opcional)",
    Lbl_MainColor: "Color principal *",
    Lbl_LabelColor: "Color de etiquetas",
    Lbl_LabelColorTitle: "Color de las etiquetas de formularios y fichas",
    Lbl_LinkColor: "Color de Link",
    Lbl_LinkColorTitle: "Color de los enlaces y los iconos",
    Lbl_LinkHoverColor: "Color hover de Link",
    Lbl_LinkHoverColorTitle: "Color al pasar el ratón por los enlaces",
    Lbl_ActiveLinkTextColor: "Color texto enlace activo",
    Lbl_ActiveLinkTextColorTitle: "Color del texto cuando el enlace está activo",
    Lbl_Logo: "Logo",
    Lbl_Favicon: "Favicon",
    Lbl_IsDefault: "Marcar como plantilla por defecto",
    Lbl_Desing2ButtonColor: "Color botones visor",
    Lbl_Desing2ButtonColorTitle: "Color principal del toolbar y botones activos",
    Lbl_Desing2BackgroundColor: "Color fondo visor",
    Lbl_Desing2BackgroundColorTitle: "Color de fondo de paneles y zonas claras",
    Lbl_Desing2IconColor: "Color iconos/texto visor",
    Lbl_Desing2IconColorTitle: "Color de iconos y texto sobre botones",
    Lbl_Desing2ButtonTextColor: "Color texto botones visor",
    Lbl_Desing2ButtonTextColorTitle: "Color del texto dentro de botones del visor",
    Lbl_Desing2LinkColor: "Color links visor",
    Lbl_Desing2LinkColorTitle: "Color de enlaces y botones sin fondo",

    Ph_Name: "Ej.: Plantilla Cliente Acme",
    Ph_BrandText: "Ej.: T Desing.net",
    Ph_BrandTextColor: "Vacío = color primario",
    Ph_LinkHoverColor: "Vacío = gris",
    Ph_ActiveLinkTextColor: "Vacío = blanco",
    Ph_Desing2ButtonColor: "Vacío = #186cb7",
    Ph_Desing2BackgroundColor: "Vacío = #ffffff",
    Ph_Desing2IconColor: "Vacío = #ffffff",
    Ph_Desing2ButtonTextColor: "Vacío = #ffffff",
    Ph_Desing2LinkColor: "Vacío = #186cb7",
    Ph_LogoPath: "/Content/images/tDesing/t-desingc.png",
    Ph_FaviconPath: "/Content/images/tDesing/tDesing.png",

    Help_BrandText:
      "Se muestra en cabecera, login y pie. La primera letra usa el color de acento.",
    Help_BrandTextColor:
      "Vacío: el resto del nombre hereda el color primario del tema.",
    Help_LabelColor:
      "Color de Nombre, Código y el resto de etiquetas. Vacío = color principal.",
    Help_LinkColor:
      "Color de la letra de los enlaces y los iconos. Vacío = color principal.",
    Help_LinkHoverColor:
      "Color de los enlaces cuando el ratón pasa por encima. Vacío = gris por defecto.",
    Help_ActiveLinkTextColor:
      "Texto del enlace activo en menús/selecciones, por ejemplo blanco sobre fondo primario.",
    Help_LogoFormats: "PNG, JPG, GIF, SVG, WEBP o ICO; máx. 2 MB.",
    Help_FaviconSize: "Máx. 512 KB.",
    Help_OnlyOneDefault:
      "Solo puede haber una por defecto; al marcar esta se desmarcará la anterior.",
    Help_Desing2Tab:
      "Colores específicos para el visor Desing_2 (barra superior, botones y paneles).",
    Help_Desing2ButtonColor:
      "Color base de la barra superior y de los botones activos del visor.",
    Help_Desing2BackgroundColor:
      "Fondo de paneles y áreas claras del visor.",
    Help_Desing2IconColor:
      "Color del texto e iconos sobre botones y cabeceras del visor.",
    Help_Desing2ButtonTextColor:
      "Color del texto de botones con fondo del visor.",
    Help_Desing2LinkColor:
      "Color de botones sin fondo y enlaces del visor.",

    Preview_Title: "Vista previa",
    Preview_ColorLabel: "Color:",
    Preview_SimMenuHome: "Inicio",
    Preview_SimMenuClients: "Clientes",
    Preview_SimFormTitle: "Editar cliente",
    Preview_SimFieldName: "Nombre",
    Preview_SimFieldCode: "Código",
    Preview_SimNameValue: "Construcciones Nuevo Horizontes",
    Preview_SimCodeValue: "CLI-014",
    Preview_SimLink: "Ver ficha",
    Preview_SimHover: "Enlace al pasar el ratón",
    Preview_SimSave: "Guardar",
    Preview_SimCancel: "Cancelar",
    Preview_SimListTitle: "Lista de clientes",
    Preview_SimColName: "Nombre",
    Preview_SimColState: "Estado",
    Preview_SimRowActive: "Activo",
    Preview_SimNew: "Nuevo",
    Preview_Desing2Toolbar: "Toolbar Visor",
    Preview_Desing2Link: "Link visor",
    Preview_Desing2Button: "Botón",

    Js_FileTooLargeLogo: "El archivo supera 2 MB.",
    Js_FileTooLargeFavicon: "El favicon supera 512 KB.",

    Btn_Cancel: "Cancelar",
    Btn_Exit: "Salir",
    Btn_SavePlantilla: "Crear plantilla",
    Btn_SaveChanges: "Guardar cambios",
    Btn_Edit: "Editar",
    Btn_Delete: "Eliminar",

    Details_Field_Name: "Nombre",
    Details_Field_BrandText: "Marca",
    Details_Field_MainColor: "Color principal",
    Details_Field_LabelColor: "Color de etiquetas",
    Details_Field_AccentColor: "Color acento",
    Details_Field_BrandTextColor: "Color texto marca",
    Details_Field_Logo: "Logo",
    Details_Field_Favicon: "Favicon",
    Details_Field_IsDefault: "Plantilla por defecto",
    Details_Field_CreatedDate: "Fecha de creación",
    Details_NoValue: "-",
    Details_YesValue: "Sí",
    Details_NoBoolValue: "No",
  })
);

const en = Object.assign({}, es, {
  Common_Home: "Home",
  Index_Breadcrumb: "Templates",
  Index_CreatePlantilla: "New template",

  Col_Name: "Name",
  Col_Color: "Color",
  Col_Logo: "Logo",
  Col_BrandText: "Brand",
  Col_Default: "Default",
  Col_CreatedDate: "Created",

  Dt_Rows_All: "All",
  Dt_Rows_N: "rows",
  Dt_MenuAria: "List options",
  Dt_Section_Records: "Records",
  Dt_Section_Export: "Export",
  Dt_Section_ColumnsVisible: "Visible columns",

  State_Default: "Default",
  State_NotDefault: "—",

  Js_ConfirmDeletePlantilla:
    "Delete this template? (soft delete). Companies using it will fall back to the default template.",

  ToastTitle_CreatePlantilla: "Create template",
  ToastMessage_PlantillaCreated: "Template \"{0}\" created successfully.",
  ToastTitle_EditPlantilla: "Edit template",
  ToastMessage_PlantillaUpdated: "Template \"{0}\" updated successfully.",
  ToastTitle_DeletePlantilla: "Delete template",
  ToastMessage_PlantillaDeleted: "Template \"{0}\" deleted successfully.",
  ToastTitle_DbError: "Database",
  ToastMessage_DbBrandColumnsMissing:
    "TSql_Plantilla is missing one or more template-style columns (AttBrand*, AttLink*, AttLabelColor or AttDesing2*). Run pending scripts in Desing/Scripts/TemporalScript/ and refresh DAL model.",

  Val_NameRequired: "Template name is required.",
  Val_BrandTextRequired: "Brand text is required.",
  Val_AccentColorRequired: "Accent color is required.",
  Val_AccentColorHexFormat: "Accent color must be a HEX value, e.g. #f29100.",
  Val_BrandTextColorHexFormat:
    "Text color: empty (inherits primary color) or HEX, e.g. #4c4c4c.",
  Val_LinkHoverColorHexFormat:
    "Link hover color must be a HEX value, e.g. #6c757d.",
  Val_ActiveLinkTextColorHexFormat:
    "Active link text color must be a HEX value, e.g. #ffffff.",
  Val_LinkColorHexFormat: "Link color must be a HEX value, e.g. #186cb7.",
  Val_Desing2ButtonColorHexFormat: "Viewer button color must be HEX, e.g. #186cb7.",
  Val_Desing2BackgroundColorHexFormat: "Viewer background color must be HEX, e.g. #ffffff.",
  Val_Desing2IconColorHexFormat: "Viewer icon/text color must be HEX, e.g. #ffffff.",
  Val_Desing2ButtonTextColorHexFormat: "Viewer button text color must be HEX, e.g. #ffffff.",
  Val_Desing2LinkColorHexFormat: "Viewer link color must be HEX, e.g. #186cb7.",
  Val_MainColorRequired: "Main color is required.",
  Val_MainColorHexFormat: "Main color must be a HEX value, e.g. #349d7d.",
  Val_LabelColorHexFormat: "Label color must be a HEX value, e.g. #f29100.",
  Val_LogoPathRequired: "Logo path is required.",
  Val_DuplicateNameCreate: "A template with this name already exists.",
  Val_DuplicateNameEdit: "Another template already uses this name.",

  List_LinkEditTooltip: "Edit template",
  List_LinkDeleteTooltip: "Delete template",
  List_LinkOpenTooltip: "Open template",
  List_DefaultLockedTooltip: "The default template cannot be deleted.",

  Err_PlantillaNotFound: "Template not found.",
  Err_CannotDeleteDefault: "The default template cannot be deleted.",
  Err_LogoFormatNotAllowed: "Logo format is not allowed. Use: {0}.",
  Err_LogoTooLarge: "The logo exceeds the maximum size (2 MB).",
  Err_LogoSaveFailed: "Could not save the logo: {0}",
  Err_FaviconFormatNotAllowed: "Favicon format is not allowed. Use: {0}.",
  Err_FaviconTooLarge: "The favicon exceeds the maximum size (512 KB).",
  Err_FaviconSaveFailed: "Could not save the favicon: {0}",
  Msg_PlantillaDeleted: "Template deleted successfully.",

  Page_CreateTitle: "Create template",
  Page_EditTitle: "Edit template",

  Tab_General: "General",
  Tab_Desing2Viewer: "Desing_2 Viewer",

  Lbl_NameRequired: "Template name *",
  Lbl_BrandTextRequired: "Displayed brand *",
  Lbl_BrandAccentColor: "First letter color (accent) *",
  Lbl_BrandAccentColorTitle: "First-letter color",
  Lbl_BrandTextColor: "Brand text color (rest)",
  Lbl_BrandTextColorTitle: "Rest-of-text color (optional)",
  Lbl_MainColor: "Main color *",
  Lbl_LabelColor: "Label color",
  Lbl_LabelColorTitle: "Color of form and details labels",
  Lbl_LinkColor: "Link color",
  Lbl_LinkColorTitle: "Color of links and icons",
  Lbl_LinkHoverColor: "Link hover color",
  Lbl_LinkHoverColorTitle: "Color when hovering links",
  Lbl_ActiveLinkTextColor: "Active link text color",
  Lbl_ActiveLinkTextColorTitle: "Text color when the link is active",
  Lbl_Logo: "Logo",
  Lbl_Favicon: "Favicon",
  Lbl_IsDefault: "Mark as default template",
  Lbl_Desing2ButtonColor: "Viewer button color",
  Lbl_Desing2ButtonColorTitle: "Main color for toolbar and active buttons",
  Lbl_Desing2BackgroundColor: "Viewer background color",
  Lbl_Desing2BackgroundColorTitle: "Background color for panels and light areas",
  Lbl_Desing2IconColor: "Viewer icon/text color",
  Lbl_Desing2IconColorTitle: "Icon and text color over buttons",
  Lbl_Desing2ButtonTextColor: "Viewer button text color",
  Lbl_Desing2ButtonTextColorTitle: "Text color inside viewer buttons",
  Lbl_Desing2LinkColor: "Viewer link color",
  Lbl_Desing2LinkColorTitle: "Color for links and ghost buttons",

  Ph_Name: "E.g.: Acme Client Template",
  Ph_BrandText: "E.g.: T Desing.net",
  Ph_BrandTextColor: "Empty = primary color",
  Ph_LinkHoverColor: "Empty = gray",
  Ph_ActiveLinkTextColor: "Empty = white",
  Ph_Desing2ButtonColor: "Empty = #186cb7",
  Ph_Desing2BackgroundColor: "Empty = #ffffff",
  Ph_Desing2IconColor: "Empty = #ffffff",
  Ph_Desing2ButtonTextColor: "Empty = #ffffff",
  Ph_Desing2LinkColor: "Empty = #186cb7",
  Ph_LogoPath: "/Content/images/tDesing/t-desingc.png",
  Ph_FaviconPath: "/Content/images/tDesing/tDesing.png",

  Help_BrandText:
    "Shown in the navbar, login and footer. The first letter uses the accent color.",
  Help_BrandTextColor:
    "If empty, the rest of the name inherits the theme primary color.",
  Help_LabelColor:
    "Color of Name, Code and the other labels. Empty = main color.",
  Help_LinkColor:
    "Color of link text and icons. Empty = main color.",
  Help_LinkHoverColor:
    "Color of links when hovered. Empty = default gray.",
  Help_ActiveLinkTextColor:
    "Text color for the active menu/link item, for example white on a primary background.",
  Help_LogoFormats: "PNG, JPG, GIF, SVG, WEBP or ICO; max. 2 MB.",
  Help_FaviconSize: "Max. 512 KB.",
  Help_OnlyOneDefault:
    "Only one template can be the default; marking this will unmark the previous one.",
  Help_Desing2Tab:
    "Specific colors for Desing_2 viewer (top bar, buttons and panels).",
  Help_Desing2ButtonColor:
    "Base color for the top bar and active viewer buttons.",
  Help_Desing2BackgroundColor:
    "Background for viewer panels and light areas.",
  Help_Desing2IconColor:
    "Text/icon color used over viewer buttons and headers.",
  Help_Desing2ButtonTextColor:
    "Text color for viewer buttons with filled backgrounds.",
  Help_Desing2LinkColor:
    "Color for viewer links and ghost buttons.",

  Preview_Title: "Preview",
  Preview_ColorLabel: "Color:",
  Preview_SimMenuHome: "Home",
  Preview_SimMenuClients: "Clients",
  Preview_SimFormTitle: "Edit client",
  Preview_SimFieldName: "Name",
  Preview_SimFieldCode: "Code",
  Preview_SimNameValue: "Nuevo Horizontes Construction",
  Preview_SimCodeValue: "CLI-014",
  Preview_SimLink: "Open record",
  Preview_SimHover: "Link on hover",
  Preview_SimSave: "Save",
  Preview_SimCancel: "Cancel",
  Preview_SimListTitle: "Client list",
  Preview_SimColName: "Name",
  Preview_SimColState: "Status",
  Preview_SimRowActive: "Active",
  Preview_SimNew: "New",
  Preview_Desing2Toolbar: "Viewer Toolbar",
  Preview_Desing2Link: "Viewer Link",
  Preview_Desing2Button: "Button",

  Js_FileTooLargeLogo: "File exceeds 2 MB.",
  Js_FileTooLargeFavicon: "Favicon exceeds 512 KB.",

  Btn_Cancel: "Cancel",
  Btn_Exit: "Exit",
  Btn_SavePlantilla: "Create template",
  Btn_SaveChanges: "Save changes",
  Btn_Edit: "Edit",
  Btn_Delete: "Delete",

  Details_Field_Name: "Name",
  Details_Field_BrandText: "Brand",
  Details_Field_MainColor: "Main color",
  Details_Field_LabelColor: "Label color",
  Details_Field_AccentColor: "Accent color",
  Details_Field_BrandTextColor: "Brand text color",
  Details_Field_Logo: "Logo",
  Details_Field_Favicon: "Favicon",
  Details_Field_IsDefault: "Default template",
  Details_Field_CreatedDate: "Created on",
  Details_NoValue: "-",
  Details_YesValue: "Yes",
  Details_NoBoolValue: "No",
});

function xmlEsc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildResx(table) {
  const header =
    `<?xml version="1.0" encoding="utf-8"?>\n` +
    `<root>\n` +
    `  <resheader name="resmimetype"><value>text/microsoft-resx</value></resheader>\n` +
    `  <resheader name="version"><value>2.0</value></resheader>\n` +
    `  <resheader name="reader"><value>System.Resources.ResXResourceReader, System.Windows.Forms, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b77a5c561934e089</value></resheader>\n` +
    `  <resheader name="writer"><value>System.Resources.ResXResourceWriter, System.Windows.Forms, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b77a5c561934e089</value></resheader>\n`;
  const rows = Object.keys(es)
    .sort()
    .map(
      (k) =>
        `  <data name="${k}" xml:space="preserve">\n    <value>${xmlEsc(
          table[k]
        )}</value>\n  </data>\n`
    )
    .join("");
  return header + rows + `</root>\n`;
}

const keys = Object.keys(es).sort();
const propsBody = keys
  .map(
    (k) =>
      `        public static string ${k} => ResourceManager.GetString(nameof(${k}), resourceCulture);\n`
  )
  .join("");

const designer = `//------------------------------------------------------------------------------
// Auto-generated by _gen_plantilla_resources.js — Plantilla UI strings (${keys.length}
// entries).
//------------------------------------------------------------------------------
namespace Desing.Resources
{
    using System;
    using global::System.Globalization;
    using global::System.Resources;

    /// <summary>TSql_Plantilla module: localized strings (.resx); UICulture desde LanguageUiHelper.</summary>
    public class Plantilla
    {
        private static ResourceManager resourceMan;
        private static CultureInfo resourceCulture;

        public static ResourceManager ResourceManager =>
            resourceMan ??
            (resourceMan = new global::Desing.Helpers.DbBackedResourceManager(
                "Desing.Resources.Plantilla", typeof(Plantilla).Assembly, "Plantilla"));

        public static CultureInfo Culture
        {
            get => resourceCulture;
            set => resourceCulture = value;
        }
${propsBody}    }
}
`;

const dir = path.join(__dirname, "..", "..", "Resources");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "Plantilla.resx"), buildResx(es), "utf8");
fs.writeFileSync(path.join(dir, "Plantilla.en.resx"), buildResx(en), "utf8");
fs.writeFileSync(path.join(dir, "Plantilla.Designer.cs"), designer, "utf8");
console.log("OK", keys.length, "keys -> Resources/Plantilla.*");
