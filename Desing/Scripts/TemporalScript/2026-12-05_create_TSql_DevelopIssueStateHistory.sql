/* =============================================================================
   dbo.TSql_DevelopIssueStateHistory — Histórico de estados de una US o un bug
   (TSql_DevelopIssue): de qué estado a qué estado, observación, quién y cuándo.
   Los adjuntos de cada cambio van en TSql_DevelopIssueStateHistoryFile.

   Desviación de sql-tsql-table-conventions (justificada): el histórico es
   información y NO se puede cambiar. Lleva las 9 columnas de auditoría, pero un
   trigger INSTEAD OF UPDATE, DELETE rechaza cualquier modificación o borrado
   (también el lógico). LinModifiedBy / AddLastDateChange quedan siempre NULL.

   Semilla: cada US/bug sin histórico recibe una fila con su estado actual
   (TextStateFrom NULL = estado inicial al activar el histórico).
   Requiere 2026-11-23_create_TSql_DevelopIssue.sql. Idempotente: develop y producción.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON; -- índices filtrados (sqlcmd lo trae en OFF)
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.tables t
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = N'dbo' AND t.name = N'TSql_DevelopIssueStateHistory'
)
BEGIN
    CREATE TABLE [dbo].[TSql_DevelopIssueStateHistory]
    (
        /* ----- Clave primaria ----- */
        [IdObject]            BIGINT          IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_TSql_DevelopIssueStateHistory PRIMARY KEY CLUSTERED,

        /* ----- Negocio ----- */
        [TextLabel]           NVARCHAR(500)   NOT NULL,
        [LinkDevelopIssue]    BIGINT          NOT NULL,
        [TextStateFrom]       NVARCHAR(20)    NULL,
        [TextStateTo]         NVARCHAR(20)    NOT NULL,
        [TextObservation]     NVARCHAR(MAX)   NULL,

        /* ----- Auditoría obligatoria ----- */
        [Is_Delete]           BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistory_Is_Delete      DEFAULT (0),
        [Is_Active]           BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistory_Is_Active      DEFAULT (1),
        [LinkMadeBy]          NVARCHAR(128)   NOT NULL,
        [LinModifiedBy]       NVARCHAR(128)   NULL,
        [AddDateMade]         DATETIME        NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistory_AddDateMade    DEFAULT (GETDATE()),
        [AddLastDateChange]   DATETIME        NULL,
        [Ntimeschanged]       BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistory_Ntimeschanged  DEFAULT (0)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TSql_DevelopIssueStateHistory_DevelopIssue')
    ALTER TABLE [dbo].[TSql_DevelopIssueStateHistory]
        ADD CONSTRAINT FK_TSql_DevelopIssueStateHistory_DevelopIssue
        FOREIGN KEY ([LinkDevelopIssue]) REFERENCES [dbo].[TSql_DevelopIssue]([IdObject]);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_TSql_DevelopIssueStateHistory_Issue'
      AND object_id = OBJECT_ID(N'dbo.TSql_DevelopIssueStateHistory')
)
    CREATE NONCLUSTERED INDEX IX_TSql_DevelopIssueStateHistory_Issue
        ON [dbo].[TSql_DevelopIssueStateHistory] ([LinkDevelopIssue], [IdObject])
        INCLUDE ([TextStateFrom], [TextStateTo], [AddDateMade])
        WHERE [Is_Delete] = 0;
GO

IF OBJECT_ID(N'dbo.TR_TSql_DevelopIssueStateHistory_ReadOnly', N'TR') IS NULL
    EXEC (N'
CREATE TRIGGER [dbo].[TR_TSql_DevelopIssueStateHistory_ReadOnly]
ON [dbo].[TSql_DevelopIssueStateHistory]
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 51001, N''TSql_DevelopIssueStateHistory es un histórico: no se puede modificar ni borrar.'', 1;
END');
GO

INSERT INTO dbo.TSql_DevelopIssueStateHistory
    (TextLabel, LinkDevelopIssue, TextStateFrom, TextStateTo, TextObservation,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
SELECT i.TextLabel, i.IdObject, NULL, i.TextState, NULL,
       0, 1, N'system', NULL, GETDATE(), NULL, 0
  FROM dbo.TSql_DevelopIssue i
 WHERE i.Is_Delete = 0
   AND NOT EXISTS (SELECT 1 FROM dbo.TSql_DevelopIssueStateHistory h WHERE h.LinkDevelopIssue = i.IdObject);
PRINT N'Semilla: ' + CAST(@@ROWCOUNT AS NVARCHAR(20)) + N' US/bugs con su estado inicial.';
GO

PRINT N'OK — dbo.TSql_DevelopIssueStateHistory creada (o ya existía).';
GO
