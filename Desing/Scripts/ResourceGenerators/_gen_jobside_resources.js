const fs = require("fs");
const path = require("path");

/*
 * Generador de recursos i18n del modulo Jobside (TSql_Jobside / "Obras").
 *
 * Convencion de claves (alineada con Company / ClientV2 / MasterArticles):
 *   Common_*, Index_*, Page_*       -> breadcrumbs / titulos
 *   Col_*                           -> cabeceras DataTables
 *   Lbl_*, Ph_*, Help_*             -> formularios
 *   Dt_*, State_*                   -> menu tabla + badges
 *   Val_*                           -> ModelState (validacion servidor)
 *   ToastTitle_*, ToastMessage_*    -> TempData (Index)
 *   Err_*, Msg_*                    -> JSON / AJAX
 *   Js_*                            -> confirmaciones JS
 *   List_*                          -> tooltips de fila (servidor)
 *   Details_*                       -> ficha
 *   Btn_*                           -> botones especificos del modulo
 *
 * Las claves verdaderamente genericas (Btn_Save, Btn_Cancel, Btn_Edit,
 * Btn_Delete, Aria_*, Google_*, Dt_Btn_*, etc.) viven en Common.* y se
 * usan via Common.Key desde las vistas/controlador.
 */

const es = Object.fromEntries(
  Object.entries({
    Common_Home: "Inicio",
    Common_Intranet: "Intranet",
    Index_Breadcrumb: "Obras",
    Index_CreateJobside: "Nueva obra",

    Col_AddNJobside: "Código obra",
    Col_AddNJobsideClient: "Código cliente",
    Col_Name: "Nombre",
    Col_Client: "Cliente",
    Col_LocAddress: "Dirección local",
    Col_State: "Estado",

    Dt_Rows_All: "Todas",
    Dt_Rows_N: "filas",
    Dt_MenuAria: "Opciones del listado",
    Dt_Section_Records: "Registros",
    Dt_Section_Export: "Exportar",
    Dt_Section_ColumnsVisible: "Columnas visibles",

    State_Active: "Activo",
    State_Inactive: "Inactivo",

    Js_ConfirmDeleteJobside:
      "¿Eliminar esta obra? (borrado lógico).",

    ToastTitle_CreateJobside: "Crear obra",
    ToastMessage_JobsideCreated: "Obra \"{0}\" creada correctamente.",
    ToastTitle_EditJobside: "Editar obra",
    ToastMessage_JobsideUpdated: "Obra \"{0}\" actualizada correctamente.",
    ToastTitle_DeleteJobside: "Eliminar obra",
    ToastMessage_JobsideDeleted: "Obra \"{0}\" eliminada correctamente.",

    Val_NameRequired: "El nombre de la obra es obligatorio.",
    Val_DuplicateNameCreate:
      "Ya existe una obra con ese nombre para el cliente seleccionado.",
    Val_DuplicateNameEdit:
      "Ya existe otra obra con ese nombre para el cliente seleccionado.",
    Val_ClientInvalid: "El cliente seleccionado no es válido.",
    Val_BranchRequired: "Seleccione una delegación / sucursal.",
    Val_BranchInvalid: "La delegación seleccionada no es válida.",

    List_LinkOpenTooltip: "Ver obra",
    List_LinkEditTooltip: "Editar obra",
    List_LinkDeleteTooltip: "Eliminar obra",
    List_LinkDeleteLockedDocumentsTooltip:
      "No se puede eliminar: la obra tiene documentos asociados.",
    List_LinkDeleteLockedOffersTooltip:
      "No se puede eliminar: la obra tiene ofertas asociadas.",

    Err_JobsideNotFound: "Obra no encontrada.",
    Err_CannotDeleteHasDocuments:
      "No se puede eliminar: la obra tiene documentos asociados.",
    Err_CannotDeleteHasOffers:
      "No se puede eliminar: la obra tiene ofertas asociadas.",

    Page_CreateTitle: "Crear obra",
    Page_EditTitle: "Editar obra",
    Page_DetailsTitle: "Detalles de la obra",

    Lbl_NameRequired: "Nombre obra *",
    Lbl_ContractRef: "Ref. contrato / expediente",
    Help_ContractRefOptional: "(opcional)",
    Lbl_JobsideNotes: "Notas de obra",
    Lbl_AddNJobside: "Código interno de obra",
    Ph_ContractRef: "Ej.: EXP-2026-001",
    Ph_JobsideNotes: "Observaciones (opcional)",
    Help_AddNJobsidePending: "Se generará automáticamente al guardar.",
    Lbl_Client: "Cliente",
    Lbl_ClientEmpty: "-- Sin cliente --",
    Lbl_Branch: "Delegación / sucursal",
    Lbl_BranchEmpty: "-- Seleccione delegación --",
    Lbl_Active: "Activo",
    Lbl_ActiveCheckbox: "Obra activa",
    Lbl_BillSameAsLoc: "Facturación = misma dirección que local",
    Lbl_LocAddress: "Dirección local",
    Lbl_BillAddress: "Dirección facturación",
    Lbl_BillSameAsLocShort: "(igual que local)",

    Ph_Name: "Ej.: Obra Calle Mayor 23",

    Google_NotConfiguredStrong: "Google Maps no configurado.",
    Google_NotConfiguredBody:
      " Añada GoogleMaps:ApiKey en Web.config para autocompletado y mapa. Puede rellenar la dirección manualmente.",

    Btn_New: "Nueva obra",

    Details_Field_Name: "Nombre",
    Details_Field_Client: "Cliente",
    Details_Field_Branch: "Delegación / sucursal",
    Details_Field_ContractRef: "Ref. contrato / expediente",
    Details_Field_JobsideNotes: "Notas",
    Details_Field_AddNJobside: "Código obra",
    Details_Field_Active: "Activo",
    Details_Field_LocAddress: "Dirección local",
    Details_Field_BillAddress: "Dirección facturación",
    Details_NoValue: "—",
    Details_YesValue: "Sí",
    Details_NoBoolValue: "No",

    Workspace_LeftTitle: "Datos de la obra",
    Tab_Offers: "Ofertas",
    Tab_Documents: "Documentos",
    Tab_Chat: "Chat",
    Tab_ComingSoon: "Contenido próximamente.",
    Details_Section_LocationDetail: "Detalle dirección local",
    Details_Section_BillingDetail: "Detalle dirección facturación",
    Details_Field_BillSameAsLocLabel: "Facturación igual que local",

    Docs_Col_Name: "Nombre",
    Docs_Col_Type: "Tipo",
    Docs_Col_OfferNumber: "Nº oferta",
    Docs_Col_Extension: "Extensión",
    Docs_Col_Date: "Alta",
    Docs_Col_Actions: "Acciones",
    Docs_DownloadTooltip: "Descargar archivo",
    Docs_NoFile: "Sin archivo",
    Docs_NoDocuments: "No hay documentos para esta obra.",
    Docs_DtTitle: "Documentos de la obra",
    Docs_Btn_AttachDocument: "Adjuntar documento",
    Docs_UploadModalTitle: "Adjuntar documento a la obra",
    Docs_Upload_Type: "Tipo de documento",
    Docs_Upload_File: "Archivo",
    Docs_Upload_Description: "Descripción (opcional)",
    Docs_Upload_Submit: "Subir",
    Docs_Upload_Success: "Documento guardado correctamente.",
    Docs_Upload_Failed: "No se pudo subir el documento.",
    Docs_Val_NoFile: "Seleccione un archivo.",
    Docs_Val_DocTypeInvalid: "El tipo de documento no es válido.",
    Docs_Val_ExtensionMissing: "El archivo debe tener extensión.",
    Docs_Val_ExtensionNotAllowed:
      "La extensión del archivo no está permitida para el tipo seleccionado.",
    Docs_Val_SaveFailed: "Error al guardar el archivo.",
    Docs_Val_FileTooLarge: "El archivo supera el tamaño máximo permitido ({0}).",
    Docs_Upload_NoDocTypes:
      "No hay tipos de documento activos. Cree uno en Configuración antes de adjuntar archivos.",

    Docs_Offer_DtTitle: "Documentos de la oferta",
    Docs_Offer_NoDocuments: "No hay documentos para esta oferta.",
    Docs_Offer_UploadModalTitle: "Adjuntar documento a la oferta",
    Docs_Offer_DeleteTooltip: "Eliminar documento (borrado lógico)",
    Docs_Offer_DeleteSuccess: "Documento eliminado correctamente.",
    Docs_Offer_DeleteFailed: "No se pudo eliminar el documento.",
    Js_ConfirmDeleteOfferDesign:
      "¿Eliminar este diseño? (borrado lógico).",
    Js_ConfirmDeleteOfferDocument:
      "¿Eliminar este documento de la oferta? (borrado lógico).",
    Err_OfferDocumentTypeMissing:
      'No se encontró el tipo de documento «Oferta» en el catálogo (código o nombre). Revise Tipos de documento, active el tipo si está inactivo, o defina appSettings OfferDocumentTypeId / OfferDocumentTypeTextCode en Web.config.',

    Offers_DtTitle: "Ofertas de la obra",
    Offers_NoOffers: "No hay ofertas para esta obra.",
    Offers_Btn_New: "Nueva oferta",
    Offers_Dash_PickJobside: "Selecciona la obra",
    Offers_Col_Number: "Número de oferta",
    Offers_Col_Name: "Nombre",
    Offers_Col_Client: "Cliente",
    Offers_Col_State: "Estado",
    Offers_Col_Date: "Alta",
    Offers_Col_Active: "Activa",
    Offers_Col_Actions: "Acciones",
    Offers_Btn_EditRow: "Editar",
    Offers_Btn_DetailsRow: "Detalles",
    Offers_DetailsTooltip: "Espacio de trabajo de la oferta",
    Offers_EditTooltip: "Editar oferta",
    Offers_CreateModalTitle: "Nueva oferta",
    Offers_EditModalTitle: "Editar oferta",
    Offers_Lbl_Number: "Número de oferta",
    Offers_Help_NumberOnCreate:
      "Se asignará automáticamente al guardar (empresa–delegación–código obra–orden).",
    Offers_Help_NumberReadOnly:
      "Generado por el sistema; no se puede cambiar.",
    Offers_Lbl_Name: "Nombre",
    Offers_Lbl_Description: "Descripción",
    Offers_Lbl_State: "Estado",
    Offers_Lbl_ActiveCheckbox: "Oferta activa",
    Offers_SaveSuccess: "Oferta guardada correctamente.",
    Offers_SaveFailed: "No se pudo guardar la oferta.",
    Offers_Val_NameRequired: "El nombre de la oferta es obligatorio.",
    Offers_Val_StateInvalid: "El estado seleccionado no es válido.",
    Offers_Val_NotFound: "Oferta no encontrada.",
    Offers_Val_WrongJobside: "La oferta no pertenece a esta obra.",
    Offers_Val_JobsideNeedsClient:
      "La obra debe tener un cliente asignado para crear ofertas.",
    Offers_Val_JobsideCodePending:
      "La obra aún no tiene código interno; guarde la obra y vuelva a intentarlo.",
    Offers_Val_BranchOrCompanyMissing:
      "No se encontró la delegación o empresa vinculada a la obra; no se puede asignar el número de oferta.",
    Offers_NoOfferStates:
      "No hay estados de oferta activos en el catálogo.",

    OfferWorkspace_PageTitleFmt: "{0} — {1}",
    OfferWorkspace_LeftTitle: "Datos de la obra y oferta",
    OfferWorkspace_SubheaderJobsite: "Obra",
    OfferWorkspace_SubheaderOffer: "Oferta",
    OfferWorkspace_Field_Company: "Empresa",
    OfferWorkspace_TabDesigns: "Diseños",
    OfferWorkspace_TabAssemblyPlans: "Planos de montaje",
    OfferWorkspace_AssemblyPlans_Note: "Planos de montaje guardados de los diseños de esta oferta (Generar PDF › Guardar en el visor) y el PDF de cada vista.",
    OfferWorkspace_AssemblyPlans_Reload: "Recargar",
    OfferWorkspace_AssemblyPlans_Empty: "No hay planos de montaje guardados",
    OfferWorkspace_AssemblyPlans_Loading: "Cargando…",
    OfferWorkspace_AssemblyPlans_Error: "No se pudieron cargar los planos de montaje",
    OfferWorkspace_AssemblyPlans_ConfirmDelete: "¿Borrar el plano «{0}» y sus vistas?",
    OfferWorkspace_AssemblyPlans_Open: "Ver PDF",
    OfferWorkspace_AssemblyPlans_Delete: "Borrar",
    OfferWorkspace_AssemblyPlans_Views: "vistas",
    OfferWorkspace_AssemblyPlans_NoScale: "sin escala",
    OfferWorkspace_AssemblyPlans_KindFace: "Cara",
    OfferWorkspace_AssemblyPlans_KindPerspective: "Perspectiva",
    OfferWorkspace_AssemblyPlans_KindCapture: "Captura",
    OfferWorkspace_AssemblyPlans_KindCaptureScaled: "Captura a escala",
    OfferWorkspace_AssemblyPlans_KindDetail: "Detalle",
    OfferWorkspace_AssemblyPlans_KindLegend: "Leyenda",
    OfferWorkspace_AssemblyPlans_StyleNormal: "Normal",
    OfferWorkspace_AssemblyPlans_StyleColors: "Colores",
    OfferWorkspace_AssemblyPlans_StyleLines: "Líneas",
    OfferWorkspace_AssemblyPlans_Col_Name: "Plano / vista",
    OfferWorkspace_AssemblyPlans_Col_Design: "Diseño",
    OfferWorkspace_AssemblyPlans_Col_Paper: "Formato",
    OfferWorkspace_AssemblyPlans_Col_Scale: "Escala",
    OfferWorkspace_AssemblyPlans_Col_User: "Usuario",
    OfferWorkspace_AssemblyPlans_Col_Date: "Fecha",
    OfferWorkspace_DesignsComingSoon:
      "Aquí aparecerán los diseños vinculados a la oferta (Desing_V2).",
    OfferWorkspace_Designs_None: "No hay diseños vinculados a esta oferta.",
    OfferWorkspace_Designs_OpenViewer: "Abrir visor STL",
    OfferWorkspace_Designs_NoStlLinked: "Sin STL enlazado",
    OfferWorkspace_Designs_OpenViewerDemo: "Abrir visor (demo)",
    OfferWorkspace_Designs_DedicatedPageNote: "Se abre en página dedicada.",
    OfferWorkspace_Designs_ViewerCanvasEmpty:
      "Espacio 3D vacío. Desde la oferta, use «Abrir visor STL» en un diseño con archivo .stl para cargar el modelo aquí.",
    OfferWorkspace_Designs_ViewerAutoLoadPending: "Cargando modelo…",

    OfferWorkspace_Designs_Btn_New: "Nuevo diseño",
    OfferWorkspace_Designs_Btn_NewTooltip: "Crear diseño para esta oferta",
    OfferWorkspace_Designs_Col_Name: "Nombre del diseño",
    OfferWorkspace_Designs_Col_User: "Usuario",
    OfferWorkspace_Designs_Col_Date: "Fecha",
    OfferWorkspace_Designs_DeleteTooltip: "Eliminar diseño",
    OfferWorkspace_Designs_DeleteSuccess: "Diseño eliminado correctamente.",
    OfferWorkspace_Designs_DeleteFailed: "No se pudo eliminar el diseño.",
    OfferWorkspace_Designs_ModalTitle: "Nuevo diseño",
    OfferWorkspace_Designs_ModalTitleOfferFmt: "Crear nuevo diseño en la oferta \"{0}\"",
    DashDesigns_Col_Count: "Nº de diseños",
    DashDesigns_Col_Created: "Fecha de creación",
    DashDesigns_Col_DesignName: "Nombre del diseño",
    DashDesigns_Col_Open: "Abrir",
    DashDesigns_Tip_NewClientFmt: "Crear diseño en el cliente \"{0}\"",
    DashDesigns_Tip_NewOfferFmt: "Crear diseño en la oferta \"{0}\"",
    DashDesigns_Tip_OpenDesign: "Abrir Diseño",
    DashDesigns_Col_JobNumber: "Nº de obra",
    DashDesigns_Col_JobDescription: "Descripción de la obra",
    DashDesigns_Col_OfferDescription: "Descripción de la oferta",
    DashDesigns_Tree_Expand: "Desplegar",
    DashDesigns_Tree_Collapse: "Plegar",
    DashDesigns_Expand: "Ampliar el panel",
    DashDesigns_Restore: "Volver a su sitio",
    DashDesigns_TabOffers: "Ofertas",
    DashDesigns_TabClients: "Clientes",
    DashDesigns_TabCharts: "Gráficos",
    DashDesigns_TabDesign: "Diseños",
    DashDesigns_ViewData: "Datos",
    DashDesigns_ViewPhotos: "Imágenes",
    DashDesigns_ModalTitleNew: "Crear nuevo diseño",
    DashDesigns_ModalTitleClientFmt: "Crear nuevo diseño en el cliente \"{0}\"",
    DashDesigns_ModalTitleAttach: "Adjuntar diseño al cliente",
    DashDesigns_Btn_Attach: "Adjuntar",
    DashDesigns_Card_CreatedBy: "Creado por",
    DashDesigns_Card_EditName: "Editar nombre",
    DashDesigns_Card_Modified: "Último cambio",
    DashDesigns_Card_RenameFailed: "No se pudo cambiar el nombre.",
    DashDesigns_Card_RenameSuccess: "Nombre actualizado.",
    DashDesigns_PickDesign: "Selecciona el diseño",
    DashDesigns_NoDesigns: "No hay diseños pendientes de adjuntar a este cliente.",
    DashDesigns_Val_DesignRequired: "Selecciona el diseño.",
    DashDesigns_Val_DesignNotFound: "No se ha encontrado el diseño.",
    DashDesigns_Val_AlreadyAttached: "Este diseño ya está adjuntado a este cliente.",
    DashDesigns_PickOffer: "Selecciona la oferta",
    DashDesigns_PickClient: "Selecciona el cliente",
    DashDesigns_RowTooltipClient: "Adjuntar un diseño a este cliente",
    DashDesigns_SaveSuccessFmt: "Diseño creado y adjuntado al cliente.",
    DashDesigns_Val_OfferRequired: "Selecciona la oferta.",
    DashDesigns_Val_ClientRequired: "Selecciona el cliente.",
    DashDesigns_Val_ClientNotFound: "No se ha encontrado el cliente.",
    DashDesigns_Val_NoOffer: "Este cliente no tiene oferta. El diseño tiene que crearse dentro de una oferta.",
    OfferWorkspace_Designs_Lbl_AttLabel: "Nombre del diseño *",
    OfferWorkspace_Designs_Lbl_AttDescription: "Descripción",
    OfferWorkspace_Designs_Lbl_AttThumbnail: "Ruta STL en la aplicación (opcional)",
    OfferWorkspace_Designs_Ph_AttThumbnail:
      "Ej.: ~/Content/DesignTools/Stl/ATK60/12904215_F.stl",
    OfferWorkspace_Designs_Save_Submit: "Crear diseño",
    OfferWorkspace_Designs_SaveSuccess: "Diseño creado correctamente.",
    OfferWorkspace_Designs_SaveFailed: "No se pudo crear el diseño.",
    OfferWorkspace_Designs_Val_LabelRequired: "Indique un nombre de diseño.",
    OfferWorkspace_Designs_Val_InvalidStlPath:
      "La ruta STL debe ser ~/Files/… o ~/Content/DesignTools/… y terminar en .stl (sin rutas externas).",
    OfferWorkspace_Designs_Tooltip_Open3DViewer: "Abrir visor 3D",

    Workspace_MapTitle: "Mapa (dirección local)",
    Workspace_Tooltip_ExpandPanel: "Expandir panel",
    Workspace_Tooltip_RestorePanel: "Restaurar",

    List_LinkWorkspaceTooltip: "Espacio de trabajo de la obra"
  })
);

const en = Object.assign({}, es, {
  Common_Home: "Home",
  Common_Intranet: "Intranet",
  Index_Breadcrumb: "Jobsites",
  Index_CreateJobside: "New jobsite",

  Col_AddNJobside: "Jobsite code",
  Col_AddNJobsideClient: "Client code",
  Col_Name: "Name",
  Col_Client: "Client",
  Col_LocAddress: "Site address",
  Col_State: "State",

  Dt_Rows_All: "All",
  Dt_Rows_N: "rows",
  Dt_MenuAria: "List options",
  Dt_Section_Records: "Records",
  Dt_Section_Export: "Export",
  Dt_Section_ColumnsVisible: "Visible columns",

  State_Active: "Active",
  State_Inactive: "Inactive",

  Js_ConfirmDeleteJobside: "Delete this jobsite? (soft delete).",

  ToastTitle_CreateJobside: "Create jobsite",
  ToastMessage_JobsideCreated: "Jobsite \"{0}\" created successfully.",
  ToastTitle_EditJobside: "Edit jobsite",
  ToastMessage_JobsideUpdated: "Jobsite \"{0}\" updated successfully.",
  ToastTitle_DeleteJobside: "Delete jobsite",
  ToastMessage_JobsideDeleted: "Jobsite \"{0}\" deleted successfully.",

  Val_NameRequired: "Jobsite name is required.",
  Val_DuplicateNameCreate:
    "A jobsite with this name already exists for the selected client.",
  Val_DuplicateNameEdit:
    "Another jobsite already uses this name for the selected client.",
  Val_ClientInvalid: "The selected client is not valid.",
  Val_BranchRequired: "Select a branch.",
  Val_BranchInvalid: "The selected branch is not valid.",

  List_LinkOpenTooltip: "Open jobsite",
  List_LinkEditTooltip: "Edit jobsite",
  List_LinkDeleteTooltip: "Delete jobsite",
  List_LinkDeleteLockedDocumentsTooltip:
    "Cannot delete: the jobsite has linked documents.",
  List_LinkDeleteLockedOffersTooltip:
    "Cannot delete: the jobsite has linked offers.",

  Err_JobsideNotFound: "Jobsite not found.",
  Err_CannotDeleteHasDocuments:
    "Cannot delete: the jobsite has linked documents.",
  Err_CannotDeleteHasOffers:
    "Cannot delete: the jobsite has linked offers.",

  Page_CreateTitle: "Create jobsite",
  Page_EditTitle: "Edit jobsite",
  Page_DetailsTitle: "Jobsite details",

  Lbl_NameRequired: "Jobsite name *",
  Lbl_ContractRef: "Contract / file reference",
  Help_ContractRefOptional: "(optional)",
  Lbl_JobsideNotes: "Jobsite notes",
  Lbl_AddNJobside: "Internal jobsite code",
  Ph_ContractRef: "e.g. EXP-2026-001",
  Ph_JobsideNotes: "Notes (optional)",
  Help_AddNJobsidePending: "Assigned automatically when you save.",
  Lbl_Client: "Client",
  Lbl_ClientEmpty: "-- No client --",
  Lbl_Branch: "Branch",
  Lbl_BranchEmpty: "-- Select branch --",
  Lbl_Active: "Active",
  Lbl_ActiveCheckbox: "Active jobsite",
  Lbl_BillSameAsLoc: "Billing = same address as site",
  Lbl_LocAddress: "Site address",
  Lbl_BillAddress: "Billing address",
  Lbl_BillSameAsLocShort: "(same as site)",

  Ph_Name: "E.g.: 23 Main Street site",

  Google_NotConfiguredStrong: "Google Maps is not configured.",
  Google_NotConfiguredBody:
    " Add GoogleMaps:ApiKey in Web.config to enable autocomplete and the map. You can also fill the address manually.",

  Btn_New: "New jobsite",

  Details_Field_Name: "Name",
  Details_Field_Client: "Client",
  Details_Field_Branch: "Branch",
  Details_Field_ContractRef: "Contract / file reference",
  Details_Field_JobsideNotes: "Notes",
  Details_Field_AddNJobside: "Jobsite code",
  Details_Field_Active: "Active",
  Details_Field_LocAddress: "Site address",
  Details_Field_BillAddress: "Billing address",
  Details_NoValue: "—",
  Details_YesValue: "Yes",
  Details_NoBoolValue: "No",

  Workspace_LeftTitle: "Jobsite data",
  Tab_Offers: "Offers",
  Tab_Documents: "Documents",
  Tab_Chat: "Chat",
  Tab_ComingSoon: "Coming soon.",
  Details_Section_LocationDetail: "Site address detail",
  Details_Section_BillingDetail: "Billing address detail",
  Details_Field_BillSameAsLocLabel: "Billing same as site",

  Docs_Col_Name: "Name",
  Docs_Col_Type: "Type",
  Docs_Col_OfferNumber: "Offer no.",
  Docs_Col_Extension: "Extension",
  Docs_Col_Date: "Uploaded",
  Docs_Col_Actions: "Actions",
  Docs_DownloadTooltip: "Download file",
  Docs_NoFile: "No file",
  Docs_NoDocuments: "No documents for this jobsite.",
  Docs_DtTitle: "Jobsite documents",
  Docs_Btn_AttachDocument: "Attach document",
  Docs_UploadModalTitle: "Attach document to jobsite",
  Docs_Upload_Type: "Document type",
  Docs_Upload_File: "File",
  Docs_Upload_Description: "Description (optional)",
  Docs_Upload_Submit: "Upload",
  Docs_Upload_Success: "Document saved successfully.",
  Docs_Upload_Failed: "Could not upload the document.",
  Docs_Val_NoFile: "Select a file.",
  Docs_Val_DocTypeInvalid: "The document type is not valid.",
  Docs_Val_ExtensionMissing: "The file must have an extension.",
  Docs_Val_ExtensionNotAllowed:
    "The file extension is not allowed for the selected type.",
  Docs_Val_SaveFailed: "Error while saving the file.",
  Docs_Val_FileTooLarge: "The file exceeds the maximum allowed size ({0}).",
  Docs_Upload_NoDocTypes:
    "There are no active document types. Create one under Settings before attaching files.",

  Docs_Offer_DtTitle: "Offer documents",
  Docs_Offer_NoDocuments: "There are no documents for this offer.",
  Docs_Offer_UploadModalTitle: "Attach document to offer",
  Docs_Offer_DeleteTooltip: "Remove document (soft delete)",
  Docs_Offer_DeleteSuccess: "Document removed successfully.",
  Docs_Offer_DeleteFailed: "Could not remove the document.",
  Js_ConfirmDeleteOfferDesign: "Delete this design? (soft delete).",
  Js_ConfirmDeleteOfferDocument:
    "Remove this document from the offer? (soft delete).",
  Err_OfferDocumentTypeMissing:
    "No «Oferta» document type was found in the catalog (code or name). Check Document types, activate the row if it is inactive, or set appSettings OfferDocumentTypeId / OfferDocumentTypeTextCode in Web.config.",

  Offers_DtTitle: "Jobsite offers",
  Offers_NoOffers: "There are no offers for this jobsite.",
  Offers_Btn_New: "New offer",
  Offers_Dash_PickJobside: "Select the jobsite",
  Offers_Col_Number: "Offer number",
  Offers_Col_Name: "Name",
  Offers_Col_Client: "Client",
  Offers_Col_State: "Status",
  Offers_Col_Date: "Created",
  Offers_Col_Active: "Active",
  Offers_Col_Actions: "Actions",
  Offers_Btn_EditRow: "Edit",
  Offers_Btn_DetailsRow: "Details",
  Offers_DetailsTooltip: "Offer workspace",
  Offers_EditTooltip: "Edit offer",
  Offers_CreateModalTitle: "New offer",
  Offers_EditModalTitle: "Edit offer",
  Offers_Lbl_Number: "Offer number",
  Offers_Help_NumberOnCreate:
    "Assigned automatically on save (company–branch–jobsite code–sequence).",
  Offers_Help_NumberReadOnly: "System-generated; cannot be changed.",
  Offers_Lbl_Name: "Name",
  Offers_Lbl_Description: "Description",
  Offers_Lbl_State: "Status",
  Offers_Lbl_ActiveCheckbox: "Offer active",
  Offers_SaveSuccess: "Offer saved successfully.",
  Offers_SaveFailed: "Could not save the offer.",
  Offers_Val_NameRequired: "Offer name is required.",
  Offers_Val_StateInvalid: "The selected status is not valid.",
  Offers_Val_NotFound: "Offer not found.",
  Offers_Val_WrongJobside: "The offer does not belong to this jobsite.",
  Offers_Val_JobsideNeedsClient:
    "The jobsite must have a client assigned before creating offers.",
  Offers_Val_JobsideCodePending:
    "The jobsite does not have an internal code yet; save the jobsite and try again.",
  Offers_Val_BranchOrCompanyMissing:
    "The jobsite's branch or company could not be found; the offer number cannot be assigned.",
  Offers_NoOfferStates: "There are no active offer statuses in the catalog.",

  OfferWorkspace_PageTitleFmt: "{0} — {1}",
  OfferWorkspace_LeftTitle: "Jobsite and offer details",
  OfferWorkspace_SubheaderJobsite: "Jobsite",
  OfferWorkspace_SubheaderOffer: "Offer",
  OfferWorkspace_Field_Company: "Company",
  OfferWorkspace_TabDesigns: "Designs",
  OfferWorkspace_TabAssemblyPlans: "Assembly drawings",
  OfferWorkspace_AssemblyPlans_Note: "Saved assembly drawings of this offer's designs (Generate PDF › Save in the viewer) and the PDF of each view.",
  OfferWorkspace_AssemblyPlans_Reload: "Reload",
  OfferWorkspace_AssemblyPlans_Empty: "No saved assembly drawings",
  OfferWorkspace_AssemblyPlans_Loading: "Loading…",
  OfferWorkspace_AssemblyPlans_Error: "The assembly drawings could not be loaded",
  OfferWorkspace_AssemblyPlans_ConfirmDelete: "Delete the drawing “{0}” and its views?",
  OfferWorkspace_AssemblyPlans_Open: "View PDF",
  OfferWorkspace_AssemblyPlans_Delete: "Delete",
  OfferWorkspace_AssemblyPlans_Views: "views",
  OfferWorkspace_AssemblyPlans_NoScale: "no scale",
  OfferWorkspace_AssemblyPlans_KindFace: "Face",
  OfferWorkspace_AssemblyPlans_KindPerspective: "Perspective",
  OfferWorkspace_AssemblyPlans_KindCapture: "Capture",
  OfferWorkspace_AssemblyPlans_KindCaptureScaled: "Scaled capture",
  OfferWorkspace_AssemblyPlans_KindDetail: "Detail",
  OfferWorkspace_AssemblyPlans_KindLegend: "Legend",
  OfferWorkspace_AssemblyPlans_StyleNormal: "Normal",
  OfferWorkspace_AssemblyPlans_StyleColors: "Colours",
  OfferWorkspace_AssemblyPlans_StyleLines: "Lines",
  OfferWorkspace_AssemblyPlans_Col_Name: "Drawing / view",
  OfferWorkspace_AssemblyPlans_Col_Design: "Design",
  OfferWorkspace_AssemblyPlans_Col_Paper: "Format",
  OfferWorkspace_AssemblyPlans_Col_Scale: "Scale",
  OfferWorkspace_AssemblyPlans_Col_User: "User",
  OfferWorkspace_AssemblyPlans_Col_Date: "Date",
  OfferWorkspace_DesignsComingSoon:
    "Designs linked to this offer (Desing_V2) will appear here.",
  OfferWorkspace_Designs_None: "There are no designs linked to this offer.",
  OfferWorkspace_Designs_OpenViewer: "Open STL viewer",
  OfferWorkspace_Designs_NoStlLinked: "No STL linked",
  OfferWorkspace_Designs_OpenViewerDemo: "Open viewer (demo)",
  OfferWorkspace_Designs_DedicatedPageNote: "Opens in a dedicated page.",
  OfferWorkspace_Designs_ViewerCanvasEmpty:
    "Empty 3D workspace. From the offer, use «Open STL viewer» on a design that has a .stl file to load the model here.",
  OfferWorkspace_Designs_ViewerAutoLoadPending: "Loading model…",

  OfferWorkspace_Designs_Btn_New: "New design",
  OfferWorkspace_Designs_Btn_NewTooltip: "Create design for this offer",
  OfferWorkspace_Designs_Col_Name: "Design name",
  OfferWorkspace_Designs_Col_User: "User",
  OfferWorkspace_Designs_Col_Date: "Date",
  OfferWorkspace_Designs_DeleteTooltip: "Delete design",
  OfferWorkspace_Designs_DeleteSuccess: "Design deleted successfully.",
  OfferWorkspace_Designs_DeleteFailed: "Could not delete the design.",
  OfferWorkspace_Designs_ModalTitle: "New design",
  OfferWorkspace_Designs_ModalTitleOfferFmt: "Create a new design in offer \"{0}\"",
  DashDesigns_Col_Count: "Designs",
  DashDesigns_Col_Created: "Created on",
  DashDesigns_Col_DesignName: "Design name",
  DashDesigns_Col_Open: "Open",
  DashDesigns_Tip_NewClientFmt: "Create a design for client \"{0}\"",
  DashDesigns_Tip_NewOfferFmt: "Create a design in offer \"{0}\"",
  DashDesigns_Tip_OpenDesign: "Open design",
  DashDesigns_Col_JobNumber: "Job no.",
  DashDesigns_Col_JobDescription: "Job description",
  DashDesigns_Col_OfferDescription: "Offer description",
  DashDesigns_Tree_Expand: "Expand",
  DashDesigns_Tree_Collapse: "Collapse",
  DashDesigns_Expand: "Expand the panel",
  DashDesigns_Restore: "Return to its place",
  DashDesigns_TabOffers: "Offers",
  DashDesigns_TabClients: "Clients",
  DashDesigns_TabCharts: "Charts",
  DashDesigns_TabDesign: "Designs",
  DashDesigns_ViewData: "Data",
  DashDesigns_ViewPhotos: "Images",
  DashDesigns_ModalTitleNew: "Create a new design",
  DashDesigns_ModalTitleClientFmt: "Create a new design for client \"{0}\"",
  DashDesigns_ModalTitleAttach: "Attach a design to the client",
  DashDesigns_Btn_Attach: "Attach",
  DashDesigns_Card_CreatedBy: "Created by",
  DashDesigns_Card_EditName: "Edit name",
  DashDesigns_Card_Modified: "Last change",
  DashDesigns_Card_RenameFailed: "Could not rename the design.",
  DashDesigns_Card_RenameSuccess: "Name updated.",
  DashDesigns_PickDesign: "Select the design",
  DashDesigns_NoDesigns: "There are no designs left to attach to this client.",
  DashDesigns_Val_DesignRequired: "Select the design.",
  DashDesigns_Val_DesignNotFound: "The design was not found.",
  DashDesigns_Val_AlreadyAttached: "This design is already attached to this client.",
  DashDesigns_PickOffer: "Select the offer",
  DashDesigns_PickClient: "Select the client",
  DashDesigns_RowTooltipClient: "Attach a design to this client",
  DashDesigns_SaveSuccessFmt: "Design created and attached to the client.",
  DashDesigns_Val_OfferRequired: "Select the offer.",
  DashDesigns_Val_ClientRequired: "Select the client.",
  DashDesigns_Val_ClientNotFound: "The client was not found.",
  DashDesigns_Val_NoOffer: "This client has no offer. The design has to be created inside an offer.",
  OfferWorkspace_Designs_Lbl_AttLabel: "Design name *",
  OfferWorkspace_Designs_Lbl_AttDescription: "Description",
  OfferWorkspace_Designs_Lbl_AttThumbnail: "Application STL path (optional)",
  OfferWorkspace_Designs_Ph_AttThumbnail:
    "e.g.: ~/Content/DesignTools/Stl/ATK60/12904215_F.stl",
  OfferWorkspace_Designs_Save_Submit: "Create design",
  OfferWorkspace_Designs_SaveSuccess: "Design created successfully.",
  OfferWorkspace_Designs_SaveFailed: "Could not create the design.",
  OfferWorkspace_Designs_Val_LabelRequired: "Enter a design name.",
  OfferWorkspace_Designs_Val_InvalidStlPath:
    "The STL path must be ~/Files/… or ~/Content/DesignTools/… and end in .stl (no external URLs).",
  OfferWorkspace_Designs_Tooltip_Open3DViewer: "Open 3D viewer",

  Workspace_MapTitle: "Map (site address)",
  Workspace_Tooltip_ExpandPanel: "Expand panel",
  Workspace_Tooltip_RestorePanel: "Restore",

  List_LinkWorkspaceTooltip: "Jobsite workspace"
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
// Auto-generated by _gen_jobside_resources.js — Jobside UI strings (${keys.length}
// entries).
//------------------------------------------------------------------------------
namespace Desing.Resources
{
    using System;
    using global::System.Globalization;
    using global::System.Resources;

    /// <summary>TSql_Jobside module: localized strings (.resx); UICulture desde LanguageUiHelper.</summary>
    public class Jobside
    {
        private static ResourceManager resourceMan;
        private static CultureInfo resourceCulture;

        public static ResourceManager ResourceManager =>
            resourceMan ??
            (resourceMan = new global::Desing.Helpers.DbBackedResourceManager(
                "Desing.Resources.Jobside", typeof(Jobside).Assembly, "Jobside"));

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
fs.writeFileSync(path.join(dir, "Jobside.resx"), buildResx(es), "utf8");
fs.writeFileSync(path.join(dir, "Jobside.en.resx"), buildResx(en), "utf8");
fs.writeFileSync(path.join(dir, "Jobside.Designer.cs"), designer, "utf8");
console.log("OK", keys.length, "keys -> Resources/Jobside.*");
