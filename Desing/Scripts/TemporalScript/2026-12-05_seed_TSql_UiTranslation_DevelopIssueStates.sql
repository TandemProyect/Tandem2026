/* =============================================================================
   Texto de menú «Configuración › Estados de US y Bugs» (Menu.DevelopIssueStates;
   TextModule = Common, idioma por defecto), editable en Traducciones UI.
   Sin función nueva: la pantalla usa la función DevelopIssue (2026-11-23_seed_TSql_Functions_DevelopIssue.sql).
   Solo inserta si falta. Idempotente: develop (TdesingDevelop), producción y el resto de bases remotas.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

DECLARE @User NVARCHAR(128) =
    COALESCE((SELECT TOP (1) u.Id FROM dbo.AspNetUsers u WHERE u.UserName = N'juan.godoy@vscad.com'),
             (SELECT TOP (1) u.Id FROM dbo.AspNetUsers u ORDER BY u.Id), N'system');

DECLARE @Lang BIGINT =
(
    SELECT TOP (1) l.IdObject FROM dbo.TSql_Language l
     WHERE l.Is_Default = 1 AND l.Is_Delete = 0 AND l.Is_Active = 1
     ORDER BY l.IdObject
);

IF @Lang IS NOT NULL AND OBJECT_ID(N'dbo.TSql_UiTranslation', N'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_UiTranslation T
                    WHERE T.TextResourceKey = N'Menu.DevelopIssueStates' AND T.LinkLanguage = @Lang AND T.Is_Delete = 0)
        INSERT INTO dbo.TSql_UiTranslation
            (TextResourceKey, TextModule, LinkLanguage, TextValue,
             Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
            (N'Menu.DevelopIssueStates', N'Common', @Lang, N'Estados de US y Bugs',
             0, 1, @User, NULL, GETDATE(), NULL, 0);
END
GO

PRINT N'OK — menú Estados de US y Bugs sembrado (o ya existía).';
GO
