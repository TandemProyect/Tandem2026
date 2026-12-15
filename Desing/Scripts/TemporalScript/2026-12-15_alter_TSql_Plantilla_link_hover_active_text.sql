/* =============================================================================
   dbo.TSql_Plantilla — AttLinkHoverColor / AttActiveLinkTextColor

   Motivo:
   - El código de intranet usa AttLinkHoverColor y AttActiveLinkTextColor.
   - En varias bases estas columnas no existían todavía.

   Script idempotente para develop y producción (y copias operativas).
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttActiveLinkTextColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttActiveLinkTextColor NVARCHAR(40) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttLinkHoverColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttLinkHoverColor NVARCHAR(40) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
BEGIN
    UPDATE dbo.TSql_Plantilla
    SET AttActiveLinkTextColor = N'#ffffff'
    WHERE AttActiveLinkTextColor IS NULL OR LTRIM(RTRIM(AttActiveLinkTextColor)) = N'';

    UPDATE dbo.TSql_Plantilla
    SET AttLinkHoverColor = N'#6c757d'
    WHERE AttLinkHoverColor IS NULL OR LTRIM(RTRIM(AttLinkHoverColor)) = N'';
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
BEGIN
    SELECT
        COL_LENGTH(N'dbo.TSql_Plantilla', N'AttLinkColor') AS Len_AttLinkColor,
        COL_LENGTH(N'dbo.TSql_Plantilla', N'AttActiveLinkTextColor') AS Len_AttActiveLinkTextColor,
        COL_LENGTH(N'dbo.TSql_Plantilla', N'AttLinkHoverColor') AS Len_AttLinkHoverColor;
END
GO

PRINT N'OK — dbo.TSql_Plantilla: AttActiveLinkTextColor y AttLinkHoverColor.';
GO
