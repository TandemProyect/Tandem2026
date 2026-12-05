/* =============================================================================
   Sello del plano de montaje (3): valores propios del sello por diseño.
   TSql_Design_V2.TextAssemblyStampJson = { client, jobside, sector, system, date, offerNumber, revision }.
   Se rellena la primera vez con las ayudas (cliente, obra y nº de la oferta, sector, sistema) y desde ahí
   es permanente: si cambia el cliente, el sello no cambia. El usuario lo edita en «Generar PDF».
   Idempotente: todas las bases.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH(N'dbo.TSql_Design_V2', N'TextAssemblyStampJson') IS NULL
    ALTER TABLE [dbo].[TSql_Design_V2] ADD [TextAssemblyStampJson] NVARCHAR(4000) NULL;
GO

PRINT N'OK — TSql_Design_V2.TextAssemblyStampJson añadida (o ya existía).';
GO
