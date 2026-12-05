/* =============================================================================
   US y Bugs: el estado CLOSED pasa a llamarse «Solucionado» (en inglés «Solved»).
   El código CLOSED no cambia: TSql_DevelopIssue.TextState y el histórico siguen igual.
   - TSql_DevelopIssueState: nombre y nombre inglés del estado CLOSED.
   - TSql_UiTranslation (módulo DevelopIssue): State_CLOSED y Tab_Closed, si existen.
   Idempotente: develop (TdesingDevelop), producción y el resto de bases remotas.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

DECLARE @User NVARCHAR(128) =
    COALESCE((SELECT TOP (1) u.Id FROM dbo.AspNetUsers u WHERE u.UserName = N'juan.godoy@vscad.com'), N'system');

IF OBJECT_ID(N'dbo.TSql_DevelopIssueState', N'U') IS NOT NULL
BEGIN
    UPDATE dbo.TSql_DevelopIssueState
       SET TextLabel = N'Solucionado', TextLabelEn = N'Solved',
           LinModifiedBy = @User, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
     WHERE TextCode = N'CLOSED' AND Is_Delete = 0
       AND (TextLabel <> N'Solucionado' OR ISNULL(TextLabelEn, N'') <> N'Solved');
    PRINT N'TSql_DevelopIssueState: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + N' fila(s) cambiada(s).';
END
ELSE
    PRINT N'Sin TSql_DevelopIssueState: el texto sale de Resources.DevelopIssue.';

IF OBJECT_ID(N'dbo.TSql_UiTranslation', N'U') IS NOT NULL
BEGIN
    UPDATE dbo.TSql_UiTranslation
       SET TextValue = CASE TextValue
                           WHEN N'Cerrado'  THEN N'Solucionado'
                           WHEN N'Cerrados' THEN N'Solucionados'
                           WHEN N'Closed'   THEN N'Solved'
                       END,
           LinModifiedBy = @User, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
     WHERE TextModule = N'DevelopIssue' AND Is_Delete = 0
       AND TextResourceKey IN (N'State_CLOSED', N'Tab_Closed')
       AND TextValue IN (N'Cerrado', N'Cerrados', N'Closed');
    PRINT N'TSql_UiTranslation: ' + CAST(@@ROWCOUNT AS NVARCHAR(10)) + N' traducción(es) cambiada(s).';
END
GO

PRINT N'OK — estado CLOSED renombrado a Solucionado (o ya lo estaba).';
GO
