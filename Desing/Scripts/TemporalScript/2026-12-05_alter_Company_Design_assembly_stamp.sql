/* =============================================================================
   Sello (cajetín) del plano de montaje — US «Generar plano de montaje».
   Apartado 1 (pie con datos de la empresa) y 2 (logo) salen de dbo.TSql_Company:
     TextPhone, TextEmail, TextWeb      → pie del sello (con nombre y dirección ya existentes)
     TextStampLogo                       → logo del sello (vacío = TextLogo de la empresa)
     TextStampLogoBackColor              → fondo del logo, #RRGGBB (vacío = sin fondo)
   Apartado 3C: sector del diseño en dbo.TSql_Design_V2.TextSector.
   Todas NULL: no cambian nada de lo existente. Idempotente: todas las bases.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH(N'dbo.TSql_Company', N'TextPhone') IS NULL
    ALTER TABLE [dbo].[TSql_Company] ADD [TextPhone] NVARCHAR(100) NULL;
IF COL_LENGTH(N'dbo.TSql_Company', N'TextEmail') IS NULL
    ALTER TABLE [dbo].[TSql_Company] ADD [TextEmail] NVARCHAR(250) NULL;
IF COL_LENGTH(N'dbo.TSql_Company', N'TextWeb') IS NULL
    ALTER TABLE [dbo].[TSql_Company] ADD [TextWeb] NVARCHAR(250) NULL;
IF COL_LENGTH(N'dbo.TSql_Company', N'TextStampLogo') IS NULL
    ALTER TABLE [dbo].[TSql_Company] ADD [TextStampLogo] NVARCHAR(500) NULL;
IF COL_LENGTH(N'dbo.TSql_Company', N'TextStampLogoBackColor') IS NULL
    ALTER TABLE [dbo].[TSql_Company] ADD [TextStampLogoBackColor] NVARCHAR(9) NULL;
GO

IF COL_LENGTH(N'dbo.TSql_Design_V2', N'TextSector') IS NULL
    ALTER TABLE [dbo].[TSql_Design_V2] ADD [TextSector] NVARCHAR(250) NULL;
GO

PRINT N'OK — columnas del sello en TSql_Company y TSql_Design_V2 (o ya existían).';
GO
