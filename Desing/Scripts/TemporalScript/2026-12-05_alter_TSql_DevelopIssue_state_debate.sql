/* =============================================================================
   dbo.TSql_DevelopIssue — nuevo estado DEBATE («En debate»).
   TextState: OPEN | DEBATE | IN_PROGRESS | CLOSED
   Idempotente: develop (TdesingDevelop), producción y el resto de bases remotas.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.TSql_DevelopIssue', N'U') IS NULL
BEGIN
    PRINT N'Sin tabla TSql_DevelopIssue: ejecuta antes 2026-11-23_create_TSql_DevelopIssue.sql.';
    RETURN;
END

/* Superado por 2026-12-05_create_TSql_DevelopIssueState.sql: los estados los manda esa tabla (FK).
   Volver a poner el CHECK de 4 estados bloquearía WAITING, REVERT y los que se añadan. */
IF OBJECT_ID(N'dbo.TSql_DevelopIssueState', N'U') IS NOT NULL
BEGIN
    PRINT N'Nada que hacer: los estados ya están en TSql_DevelopIssueState.';
    RETURN;
END

IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_TSql_DevelopIssue_TextState'
      AND parent_object_id = OBJECT_ID(N'dbo.TSql_DevelopIssue')
      AND definition NOT LIKE N'%DEBATE%'
)
    ALTER TABLE [dbo].[TSql_DevelopIssue] DROP CONSTRAINT CK_TSql_DevelopIssue_TextState;

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_TSql_DevelopIssue_TextState'
      AND parent_object_id = OBJECT_ID(N'dbo.TSql_DevelopIssue')
)
    ALTER TABLE [dbo].[TSql_DevelopIssue] ADD CONSTRAINT CK_TSql_DevelopIssue_TextState
        CHECK ([TextState] IN (N'OPEN', N'DEBATE', N'IN_PROGRESS', N'CLOSED'));

PRINT N'OK — estado DEBATE admitido en TSql_DevelopIssue (o ya lo estaba).';
GO
