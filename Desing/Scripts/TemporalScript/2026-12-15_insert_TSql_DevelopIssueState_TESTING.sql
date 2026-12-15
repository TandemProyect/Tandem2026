/* =============================================================================
 dbo.TSql_DevelopIssueState — nuevo estado «En testeo» (TESTING) de US y Bugs.
 Sale como una pestaña más en Develop › US y Bugs y en el desplegable de estado.
 Orden 45: entre «En proceso» (40) y «Revertir» (50). Idempotente por TextCode:
 si ya existe no pisa nombre ni color. Develop y producción.
 ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF OBJECT_ID(N'dbo.TSql_DevelopIssueState', N'U') IS NULL
BEGIN
    RAISERROR(N'No existe dbo.TSql_DevelopIssueState: ejecuta antes 2026-12-05_create_TSql_DevelopIssueState.sql.', 16, 1);
    RETURN;
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.TSql_DevelopIssueState WHERE TextCode = N'TESTING')
BEGIN
    DECLARE @madeBy nvarchar(128) = ISNULL(
        (SELECT TOP 1 LinkMadeBy FROM dbo.TSql_DevelopIssueState WHERE TextCode = N'OPEN'),
        ISNULL((SELECT TOP 1 Id FROM dbo.AspNetUsers WHERE UserName = N'juan.godoy@vscad.com'), N'system'));

    INSERT INTO dbo.TSql_DevelopIssueState
        (TextLabel, TextCode, TextLabelEn, TextColor, NumberOrder, Is_Delete, Is_Active,
         LinkMadeBy, AddDateMade, Ntimeschanged)
    VALUES
        (N'En testeo', N'TESTING', N'Testing', N'#0d9488', 45, 0, 1,
         @madeBy, GETDATE(), 0);
END
GO

PRINT N'OK — TSql_DevelopIssueState TESTING (En testeo).';
GO
