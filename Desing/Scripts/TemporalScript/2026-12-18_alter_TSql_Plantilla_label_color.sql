/* =============================================================================
   dbo.TSql_Plantilla — color de etiquetas de formularios y fichas

   Motivo:
   - Las etiquetas (form-label, dt de Details) usaban el color principal.
   - AttLabelColor permite cambiarlas sin mover botones ni menú.

   Script idempotente para develop y producción (y copias operativas).
   Si AttLabelColor viene vacío, se rellena con AttColor.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttLabelColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttLabelColor NVARCHAR(20) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttLabelColor') IS NOT NULL
BEGIN
    UPDATE dbo.TSql_Plantilla
    SET AttLabelColor = CASE
                            WHEN AttColor IS NULL OR LTRIM(RTRIM(AttColor)) = N'' THEN N'#186cb7'
                            ELSE LTRIM(RTRIM(AttColor))
                        END
    WHERE AttLabelColor IS NULL OR LTRIM(RTRIM(AttLabelColor)) = N'';
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
BEGIN
    SELECT COL_LENGTH(N'dbo.TSql_Plantilla', N'AttLabelColor') AS Len_AttLabelColor;
END
GO

PRINT N'OK — dbo.TSql_Plantilla: AttLabelColor.';
GO
