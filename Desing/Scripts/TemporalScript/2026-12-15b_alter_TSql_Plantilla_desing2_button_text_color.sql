/* =============================================================================
   dbo.TSql_Plantilla — color de texto para botones del Visor Desing_2

   Motivo:
   - Separar el color del texto de botones del color de iconos del visor.
   - Permite configurar legibilidad sin alterar iconografía/cabeceras.

   Script idempotente para develop y producción (y copias operativas).
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2ButtonTextColor') IS NULL
BEGIN
    ALTER TABLE dbo.TSql_Plantilla ADD AttDesing2ButtonTextColor NVARCHAR(20) NULL;
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
BEGIN
    UPDATE dbo.TSql_Plantilla
    SET AttDesing2ButtonTextColor = CASE
                                        WHEN AttDesing2IconColor IS NULL OR LTRIM(RTRIM(AttDesing2IconColor)) = N'' THEN N'#ffffff'
                                        ELSE LTRIM(RTRIM(AttDesing2IconColor))
                                    END
    WHERE AttDesing2ButtonTextColor IS NULL OR LTRIM(RTRIM(AttDesing2ButtonTextColor)) = N'';
END
GO

IF OBJECT_ID(N'dbo.TSql_Plantilla', N'U') IS NOT NULL
BEGIN
    SELECT COL_LENGTH(N'dbo.TSql_Plantilla', N'AttDesing2ButtonTextColor') AS Len_AttDesing2ButtonTextColor;
END
GO

PRINT N'OK — dbo.TSql_Plantilla: AttDesing2ButtonTextColor.';
GO
