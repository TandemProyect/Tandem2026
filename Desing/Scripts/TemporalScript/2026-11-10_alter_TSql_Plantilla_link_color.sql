/* =============================================================================
   dbo.TSql_Plantilla — AttLinkColor / AttActiveLinkTextColor

   Tabla legada (auditoría AttX y SysObjectID, no el patrón TSql_ nuevo): solo se
   añaden columnas de negocio; no se agregan las 9 columnas estándar.

   Tras ejecutar: EL EDMX debe incluir ambos campos para que EF los mapee.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttLinkColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttLinkColor NVARCHAR(20) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttActiveLinkTextColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttActiveLinkTextColor NVARCHAR(20) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
BEGIN
    SELECT COL_LENGTH(N'dbo.TSql_Plantilla', N'AttLinkColor') AS Len_AttLinkColor,
           COL_LENGTH(N'dbo.TSql_Plantilla', N'AttActiveLinkTextColor') AS Len_AttActiveLinkTextColor;
END
GO

PRINT N'OK — dbo.TSql_Plantilla: AttLinkColor y AttActiveLinkTextColor.';
GO
