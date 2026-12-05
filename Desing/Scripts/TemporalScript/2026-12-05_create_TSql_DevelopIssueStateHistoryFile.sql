/* =============================================================================
   dbo.TSql_DevelopIssueStateHistoryFile — Adjuntos de cada cambio de estado
   (TSql_DevelopIssueStateHistory): capturas (TextFileKind = IMAGE) y archivos
   de muros .tnwall (TextFileKind = WALL). Ruta virtual en /Files/DevelopIssue/;
   el nombre original va en TextLabel. Los ficheros no se sobrescriben nunca.

   Desviación de sql-tsql-table-conventions (justificada): igual que el
   histórico, es información y NO se puede cambiar. Trigger INSTEAD OF UPDATE,
   DELETE rechaza cualquier modificación o borrado.
   Requiere 2026-12-05_create_TSql_DevelopIssueStateHistory.sql. Idempotente.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.tables t
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = N'dbo' AND t.name = N'TSql_DevelopIssueStateHistoryFile'
)
BEGIN
    CREATE TABLE [dbo].[TSql_DevelopIssueStateHistoryFile]
    (
        /* ----- Clave primaria ----- */
        [IdObject]                        BIGINT          IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_TSql_DevelopIssueStateHistoryFile PRIMARY KEY CLUSTERED,

        /* ----- Negocio ----- */
        [TextLabel]                       NVARCHAR(500)   NOT NULL,
        [LinkDevelopIssueStateHistory]    BIGINT          NOT NULL,
        [NumberOrder]                     INT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistoryFile_NumberOrder    DEFAULT (1),
        [TextFileKind]                    NVARCHAR(10)    NOT NULL,
        [TextFilePath]                    NVARCHAR(1000)  NOT NULL,

        /* ----- Auditoría obligatoria ----- */
        [Is_Delete]                       BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistoryFile_Is_Delete      DEFAULT (0),
        [Is_Active]                       BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistoryFile_Is_Active      DEFAULT (1),
        [LinkMadeBy]                      NVARCHAR(128)   NOT NULL,
        [LinModifiedBy]                   NVARCHAR(128)   NULL,
        [AddDateMade]                     DATETIME        NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistoryFile_AddDateMade    DEFAULT (GETDATE()),
        [AddLastDateChange]               DATETIME        NULL,
        [Ntimeschanged]                   BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueStateHistoryFile_Ntimeschanged  DEFAULT (0)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TSql_DevelopIssueStateHistoryFile_History')
    ALTER TABLE [dbo].[TSql_DevelopIssueStateHistoryFile]
        ADD CONSTRAINT FK_TSql_DevelopIssueStateHistoryFile_History
        FOREIGN KEY ([LinkDevelopIssueStateHistory]) REFERENCES [dbo].[TSql_DevelopIssueStateHistory]([IdObject]);
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_TSql_DevelopIssueStateHistoryFile_Kind')
    ALTER TABLE [dbo].[TSql_DevelopIssueStateHistoryFile] ADD CONSTRAINT CK_TSql_DevelopIssueStateHistoryFile_Kind
        CHECK ([TextFileKind] IN (N'IMAGE', N'WALL'));
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_TSql_DevelopIssueStateHistoryFile_History'
      AND object_id = OBJECT_ID(N'dbo.TSql_DevelopIssueStateHistoryFile')
)
    CREATE NONCLUSTERED INDEX IX_TSql_DevelopIssueStateHistoryFile_History
        ON [dbo].[TSql_DevelopIssueStateHistoryFile] ([LinkDevelopIssueStateHistory], [NumberOrder], [IdObject])
        INCLUDE ([TextFileKind], [TextFilePath], [TextLabel])
        WHERE [Is_Delete] = 0;
GO

IF OBJECT_ID(N'dbo.TR_TSql_DevelopIssueStateHistoryFile_ReadOnly', N'TR') IS NULL
    EXEC (N'
CREATE TRIGGER [dbo].[TR_TSql_DevelopIssueStateHistoryFile_ReadOnly]
ON [dbo].[TSql_DevelopIssueStateHistoryFile]
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 51002, N''TSql_DevelopIssueStateHistoryFile es un histórico: no se puede modificar ni borrar.'', 1;
END');
GO

PRINT N'OK — dbo.TSql_DevelopIssueStateHistoryFile creada (o ya existía).';
GO
