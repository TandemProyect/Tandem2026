/* =============================================================================
   Leyendas del plano de montaje escritas en la aplicación (sin adjuntar Word).
   dbo.TSql_AssemblyAttachment.TextHtml: texto con formato (negrita, cursiva, subrayado,
   alineación y justificado, listas, tamaño) ya limpio en el servidor. Filas de texto:
   TextKind = 'legend', TextExtension = '.html', TextPath / TextFileName vacíos.
   Las leyendas Word antiguas (con archivo) siguen funcionando.
   Idempotente: todas las bases.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH(N'dbo.TSql_AssemblyAttachment', N'TextHtml') IS NULL
    ALTER TABLE [dbo].[TSql_AssemblyAttachment] ADD [TextHtml] NVARCHAR(MAX) NULL;
GO

PRINT N'OK — dbo.TSql_AssemblyAttachment.TextHtml añadida (o ya existía).';
GO
