/* =============================================================================
 dbo.Tsql_Master_Articles — alta del 1861122 «Gancho rigidizador» (ATK-60).
 Barra roscada de 210 mm con cabeza en T, cincada, 0,4 kg. La usa el TapeS3
 (muro de menos de 0,30): atraviesa fenólico, tablón y placa 10443020.
 Lo que no viene en el catálogo (código Atenko, medidas) queda vacío o a 0:
 se completa en el maestro de artículos. Idempotente. Develop y producción.
 ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF OBJECT_ID(N'dbo.Tsql_Master_Articles', N'U') IS NULL
BEGIN
    RAISERROR(N'No existe dbo.Tsql_Master_Articles.', 16, 1);
    RETURN;
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Tsql_Master_Articles WHERE TextCode = N'1861122')
BEGIN
    DECLARE @madeBy nvarchar(256) =
        ISNULL((SELECT TOP 1 LinkMadeBy FROM dbo.Tsql_Master_Articles WHERE TextCode = N'1850164'),
               N'8e1eed1b-fff5-4428-8a86-97d3cadb827c');
    DECLARE @system bigint =
        ISNULL((SELECT TOP 1 LinkSystem FROM dbo.Tsql_Master_Articles WHERE TextCode = N'1850164'), 1);

    INSERT INTO dbo.Tsql_Master_Articles
        (AddAtenkoCode, TextCode, TextLabel, NumberHigh, NumberWidth, NumberLong, NumberWeight,
         TextBlockNumber, TextStlNumber, TextColor1, TextColor2, NumberMts2, NumberMts3,
         LinkMadeBy, AddDateMade, AddChangeBy, AddLastDateChange, Ntimeschanged, AddIsActive,
         LinkSystem, IInsertinMaterArticles)
    VALUES
        (NULL, N'1861122', N'Gancho rigidizador', 0, 0, 0, 0.4,
         N'1861122', N'0', N'#B8BCC4', N'0', 0, 0,
         @madeBy, GETDATE(), @madeBy, GETDATE(), 1, 1,
         @system, 0);
END
GO

PRINT N'OK — Tsql_Master_Articles 1861122.';
GO
