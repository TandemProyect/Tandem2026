/* =============================================================================
   dbo.TSql_DevelopIssueState — estados de Develop › US y Bugs.
   El nombre (TextLabel, TextLabelEn), el color y el orden se cambian en
   /DevelopIssue/States. TextCode no cambia: es lo que guarda TSql_DevelopIssue.TextState.
   Estados: OPEN | DEBATE | WAITING | IN_PROGRESS | REVERT | CLOSED.
   Sustituye la restricción CK_TSql_DevelopIssue_TextState por una FK a esta tabla:
   un estado nuevo es una fila más, sin tocar el esquema.
   Idempotente: develop (TdesingDevelop), producción y el resto de bases remotas.
   No pisa nombres, colores ni orden ya cambiados.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.TSql_DevelopIssue', N'U') IS NULL
BEGIN
    RAISERROR(N'Sin tabla TSql_DevelopIssue: ejecuta antes 2026-11-23_create_TSql_DevelopIssue.sql.', 16, 1);
    RETURN;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.tables t
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = N'dbo' AND t.name = N'TSql_DevelopIssueState'
)
BEGIN
    CREATE TABLE [dbo].[TSql_DevelopIssueState]
    (
        [IdObject]            BIGINT          IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_TSql_DevelopIssueState PRIMARY KEY CLUSTERED,

        /* ----- Negocio ----- */
        [TextLabel]           NVARCHAR(500)   NOT NULL,
        [TextCode]            NVARCHAR(20)    NOT NULL
            CONSTRAINT UQ_TSql_DevelopIssueState_TextCode UNIQUE,
        [TextLabelEn]         NVARCHAR(500)   NULL,
        [TextColor]           NVARCHAR(7)     NOT NULL,
        [NumberOrder]         INT             NOT NULL,

        /* ----- Auditoría obligatoria ----- */
        [Is_Delete]           BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueState_Is_Delete         DEFAULT (0),
        [Is_Active]           BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueState_Is_Active         DEFAULT (1),
        [LinkMadeBy]          NVARCHAR(128)   NOT NULL,
        [LinModifiedBy]       NVARCHAR(128)   NULL,
        [AddDateMade]         DATETIME        NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueState_AddDateMade       DEFAULT (GETDATE()),
        [AddLastDateChange]   DATETIME        NULL,
        [Ntimeschanged]       BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueState_Ntimeschanged     DEFAULT (0),

        CONSTRAINT CK_TSql_DevelopIssueState_TextCode
            CHECK ([TextCode] <> N'' AND [TextCode] NOT LIKE N'%[^A-Z0-9_]%'),
        CONSTRAINT CK_TSql_DevelopIssueState_TextColor
            CHECK ([TextColor] LIKE N'#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]')
    );
END
GO

DECLARE @By NVARCHAR(128) = ISNULL(
    (SELECT TOP 1 Id FROM dbo.AspNetUsers WHERE UserName = N'juan.godoy@vscad.com'), N'system');

DECLARE @Seed TABLE (TextCode NVARCHAR(20), TextLabel NVARCHAR(500), TextLabelEn NVARCHAR(500), TextColor NVARCHAR(7), NumberOrder INT);
INSERT INTO @Seed VALUES
    (N'OPEN',        N'Abierto',                 N'Open',                 N'#0ea5e9', 10),
    (N'DEBATE',      N'En debate',               N'Under discussion',     N'#9333ea', 20),
    (N'WAITING',     N'Esperando una respuesta', N'Waiting for a reply',  N'#64748b', 30),
    (N'IN_PROGRESS', N'En proceso',              N'In progress',          N'#f59e0b', 40),
    (N'REVERT',      N'Revertir',                N'Revert',               N'#db2777', 50),
    (N'CLOSED',      N'Cerrado',                 N'Closed',               N'#16a34a', 60);

INSERT INTO dbo.TSql_DevelopIssueState
    (TextLabel, TextCode, TextLabelEn, TextColor, NumberOrder,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
SELECT s.TextLabel, s.TextCode, s.TextLabelEn, s.TextColor, s.NumberOrder,
       0, 1, @By, NULL, GETDATE(), NULL, 0
  FROM @Seed s
 WHERE NOT EXISTS (SELECT 1 FROM dbo.TSql_DevelopIssueState x WHERE x.TextCode = s.TextCode);
GO

/* La lista de estados ya no está en el esquema: la manda la tabla. */
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_TSql_DevelopIssue_TextState'
      AND parent_object_id = OBJECT_ID(N'dbo.TSql_DevelopIssue')
)
    ALTER TABLE [dbo].[TSql_DevelopIssue] DROP CONSTRAINT CK_TSql_DevelopIssue_TextState;

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_TSql_DevelopIssue_TSql_DevelopIssueState'
      AND parent_object_id = OBJECT_ID(N'dbo.TSql_DevelopIssue')
)
    ALTER TABLE [dbo].[TSql_DevelopIssue] WITH CHECK ADD CONSTRAINT FK_TSql_DevelopIssue_TSql_DevelopIssueState
        FOREIGN KEY ([TextState]) REFERENCES [dbo].[TSql_DevelopIssueState] ([TextCode]);
GO

PRINT N'OK — dbo.TSql_DevelopIssueState creada (o ya existía) con OPEN, DEBATE, WAITING, IN_PROGRESS, REVERT y CLOSED.';
GO
