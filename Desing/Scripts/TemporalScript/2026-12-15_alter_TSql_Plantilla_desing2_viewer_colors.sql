/* =============================================================================
   dbo.TSql_Plantilla — colores del Visor Desing_2

   Motivo:
   - La plantilla ahora separa atributos de "General" y "Visor Desing_2".
   - Se necesitan columnas de color para toolbar, fondo, iconos y links del visor.

   Script idempotente para develop y producción (y copias operativas).
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2ButtonColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttDesing2ButtonColor NVARCHAR(20) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2BackgroundColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttDesing2BackgroundColor NVARCHAR(20) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2IconColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttDesing2IconColor NVARCHAR(20) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2LinkColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttDesing2LinkColor NVARCHAR(20) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
BEGIN
    UPDATE dbo.TSql_Plantilla
    SET AttDesing2ButtonColor = N'#186cb7'
    WHERE AttDesing2ButtonColor IS NULL OR LTRIM(RTRIM(AttDesing2ButtonColor)) = N'';

    UPDATE dbo.TSql_Plantilla
    SET AttDesing2BackgroundColor = N'#ffffff'
    WHERE AttDesing2BackgroundColor IS NULL OR LTRIM(RTRIM(AttDesing2BackgroundColor)) = N'';

    UPDATE dbo.TSql_Plantilla
    SET AttDesing2IconColor = N'#ffffff'
    WHERE AttDesing2IconColor IS NULL OR LTRIM(RTRIM(AttDesing2IconColor)) = N'';

    UPDATE dbo.TSql_Plantilla
    SET AttDesing2LinkColor = N'#186cb7'
    WHERE AttDesing2LinkColor IS NULL OR LTRIM(RTRIM(AttDesing2LinkColor)) = N'';
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
BEGIN
    SELECT
        COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2ButtonColor') AS Len_AttDesing2ButtonColor,
        COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2BackgroundColor') AS Len_AttDesing2BackgroundColor,
        COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2IconColor') AS Len_AttDesing2IconColor,
        COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2LinkColor') AS Len_AttDesing2LinkColor;
END
GO

PRINT N'OK — dbo.TSql_Plantilla: AttDesing2ButtonColor, AttDesing2BackgroundColor, AttDesing2IconColor, AttDesing2LinkColor.';
GO
