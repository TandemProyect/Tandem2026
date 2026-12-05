/* =============================================================================
   dbo.TSql_DevelopIssueChat + dbo.TSql_DevelopIssueChatFile — Chat de una US o
   un bug (TSql_DevelopIssue): mensajes y sus adjuntos (capturas IMAGE y archivos
   de muros .tnwall WALL, ruta virtual en /Files/DevelopIssue/).
   Los cambios de estado no van aquí: van a TSql_DevelopIssueStateHistory y la
   ficha los muestra mezclados con los mensajes, por fecha.

   Desviación de sql-tsql-table-conventions (justificada): el chat es
   información y NO se puede cambiar. Llevan las 9 columnas de auditoría, pero un
   trigger INSTEAD OF UPDATE, DELETE rechaza cualquier modificación o borrado.

   Migración: cada US/bug con detalles (TSql_DevelopIssueDetail) y sin chat
   recibe UN primer mensaje con todas sus observaciones y todos sus adjuntos
   (autor y fecha del primer detalle). TSql_DevelopIssueDetail no se toca.
   Requiere 2026-11-23_create_TSql_DevelopIssueDetail.sql y
   2026-11-26_alter_TSql_DevelopIssueDetail_TextFilePath.sql. Idempotente.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON; -- índices filtrados (sqlcmd lo trae en OFF)
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.tables t
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = N'dbo' AND t.name = N'TSql_DevelopIssueChat'
)
BEGIN
    CREATE TABLE [dbo].[TSql_DevelopIssueChat]
    (
        /* ----- Clave primaria ----- */
        [IdObject]            BIGINT          IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_TSql_DevelopIssueChat PRIMARY KEY CLUSTERED,

        /* ----- Negocio ----- */
        [TextLabel]           NVARCHAR(500)   NOT NULL,
        [LinkDevelopIssue]    BIGINT          NOT NULL,
        [TextMessage]         NVARCHAR(MAX)   NULL,

        /* ----- Auditoría obligatoria ----- */
        [Is_Delete]           BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChat_Is_Delete      DEFAULT (0),
        [Is_Active]           BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChat_Is_Active      DEFAULT (1),
        [LinkMadeBy]          NVARCHAR(128)   NOT NULL,
        [LinModifiedBy]       NVARCHAR(128)   NULL,
        [AddDateMade]         DATETIME        NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChat_AddDateMade    DEFAULT (GETDATE()),
        [AddLastDateChange]   DATETIME        NULL,
        [Ntimeschanged]       BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChat_Ntimeschanged  DEFAULT (0)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TSql_DevelopIssueChat_DevelopIssue')
    ALTER TABLE [dbo].[TSql_DevelopIssueChat]
        ADD CONSTRAINT FK_TSql_DevelopIssueChat_DevelopIssue
        FOREIGN KEY ([LinkDevelopIssue]) REFERENCES [dbo].[TSql_DevelopIssue]([IdObject]);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_TSql_DevelopIssueChat_Issue'
      AND object_id = OBJECT_ID(N'dbo.TSql_DevelopIssueChat')
)
    CREATE NONCLUSTERED INDEX IX_TSql_DevelopIssueChat_Issue
        ON [dbo].[TSql_DevelopIssueChat] ([LinkDevelopIssue], [IdObject])
        INCLUDE ([AddDateMade], [LinkMadeBy])
        WHERE [Is_Delete] = 0;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.tables t
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = N'dbo' AND t.name = N'TSql_DevelopIssueChatFile'
)
BEGIN
    CREATE TABLE [dbo].[TSql_DevelopIssueChatFile]
    (
        /* ----- Clave primaria ----- */
        [IdObject]                BIGINT          IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_TSql_DevelopIssueChatFile PRIMARY KEY CLUSTERED,

        /* ----- Negocio ----- */
        [TextLabel]               NVARCHAR(500)   NOT NULL,
        [LinkDevelopIssueChat]    BIGINT          NOT NULL,
        [NumberOrder]             INT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChatFile_NumberOrder    DEFAULT (1),
        [TextFileKind]            NVARCHAR(10)    NOT NULL,
        [TextFilePath]            NVARCHAR(1000)  NOT NULL,

        /* ----- Auditoría obligatoria ----- */
        [Is_Delete]               BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChatFile_Is_Delete      DEFAULT (0),
        [Is_Active]               BIT             NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChatFile_Is_Active      DEFAULT (1),
        [LinkMadeBy]              NVARCHAR(128)   NOT NULL,
        [LinModifiedBy]           NVARCHAR(128)   NULL,
        [AddDateMade]             DATETIME        NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChatFile_AddDateMade    DEFAULT (GETDATE()),
        [AddLastDateChange]       DATETIME        NULL,
        [Ntimeschanged]           BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DevelopIssueChatFile_Ntimeschanged  DEFAULT (0)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TSql_DevelopIssueChatFile_Chat')
    ALTER TABLE [dbo].[TSql_DevelopIssueChatFile]
        ADD CONSTRAINT FK_TSql_DevelopIssueChatFile_Chat
        FOREIGN KEY ([LinkDevelopIssueChat]) REFERENCES [dbo].[TSql_DevelopIssueChat]([IdObject]);
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_TSql_DevelopIssueChatFile_Kind')
    ALTER TABLE [dbo].[TSql_DevelopIssueChatFile] ADD CONSTRAINT CK_TSql_DevelopIssueChatFile_Kind
        CHECK ([TextFileKind] IN (N'IMAGE', N'WALL'));
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_TSql_DevelopIssueChatFile_Chat'
      AND object_id = OBJECT_ID(N'dbo.TSql_DevelopIssueChatFile')
)
    CREATE NONCLUSTERED INDEX IX_TSql_DevelopIssueChatFile_Chat
        ON [dbo].[TSql_DevelopIssueChatFile] ([LinkDevelopIssueChat], [NumberOrder], [IdObject])
        INCLUDE ([TextFileKind], [TextFilePath], [TextLabel])
        WHERE [Is_Delete] = 0;
GO

IF OBJECT_ID(N'dbo.TR_TSql_DevelopIssueChat_ReadOnly', N'TR') IS NULL
    EXEC (N'
CREATE TRIGGER [dbo].[TR_TSql_DevelopIssueChat_ReadOnly]
ON [dbo].[TSql_DevelopIssueChat]
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 51003, N''TSql_DevelopIssueChat es un histórico: no se puede modificar ni borrar.'', 1;
END');
GO

IF OBJECT_ID(N'dbo.TR_TSql_DevelopIssueChatFile_ReadOnly', N'TR') IS NULL
    EXEC (N'
CREATE TRIGGER [dbo].[TR_TSql_DevelopIssueChatFile_ReadOnly]
ON [dbo].[TSql_DevelopIssueChatFile]
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 51004, N''TSql_DevelopIssueChatFile es un histórico: no se puede modificar ni borrar.'', 1;
END');
GO

/* ----- Migración: lo que había en «Detalles» pasa a ser el primer mensaje ----- */
BEGIN TRANSACTION;

DECLARE @map TABLE (IssueId BIGINT NOT NULL, ChatId BIGINT NOT NULL);

INSERT INTO dbo.TSql_DevelopIssueChat
    (TextLabel, LinkDevelopIssue, TextMessage,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
OUTPUT INSERTED.LinkDevelopIssue, INSERTED.IdObject INTO @map (IssueId, ChatId)
SELECT i.TextLabel, i.IdObject,
       NULLIF(STUFF((
           SELECT NCHAR(13) + NCHAR(10) + NCHAR(13) + NCHAR(10) + LTRIM(RTRIM(d.TextObservation))
             FROM dbo.TSql_DevelopIssueDetail d
            WHERE d.LinkDevelopIssue = i.IdObject AND d.Is_Delete = 0
              AND NULLIF(LTRIM(RTRIM(d.TextObservation)), N'') IS NOT NULL
            ORDER BY d.NumberOrder, d.IdObject
              FOR XML PATH(''), TYPE).value(N'.', N'NVARCHAR(MAX)'), 1, 4, N''), N''),
       0, 1,
       (SELECT TOP 1 d.LinkMadeBy FROM dbo.TSql_DevelopIssueDetail d
         WHERE d.LinkDevelopIssue = i.IdObject AND d.Is_Delete = 0 ORDER BY d.NumberOrder, d.IdObject),
       NULL,
       (SELECT MIN(d.AddDateMade) FROM dbo.TSql_DevelopIssueDetail d
         WHERE d.LinkDevelopIssue = i.IdObject AND d.Is_Delete = 0),
       NULL, 0
  FROM dbo.TSql_DevelopIssue i
 WHERE i.Is_Delete = 0
   AND EXISTS (SELECT 1 FROM dbo.TSql_DevelopIssueDetail d WHERE d.LinkDevelopIssue = i.IdObject AND d.Is_Delete = 0)
   AND NOT EXISTS (SELECT 1 FROM dbo.TSql_DevelopIssueChat c WHERE c.LinkDevelopIssue = i.IdObject);

INSERT INTO dbo.TSql_DevelopIssueChatFile
    (TextLabel, LinkDevelopIssueChat, NumberOrder, TextFileKind, TextFilePath,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
SELECT d.TextLabel, m.ChatId,
       ROW_NUMBER() OVER (PARTITION BY m.ChatId ORDER BY d.NumberOrder, d.IdObject),
       CASE WHEN NULLIF(d.TextImagePath, N'') IS NOT NULL THEN N'IMAGE' ELSE N'WALL' END,
       COALESCE(NULLIF(d.TextImagePath, N''), d.TextFilePath),
       0, 1, d.LinkMadeBy, NULL, d.AddDateMade, NULL, 0
  FROM @map m
  JOIN dbo.TSql_DevelopIssueDetail d ON d.LinkDevelopIssue = m.IssueId AND d.Is_Delete = 0
 WHERE COALESCE(NULLIF(d.TextImagePath, N''), NULLIF(d.TextFilePath, N'')) IS NOT NULL;

DECLARE @files INT = @@ROWCOUNT;
DECLARE @issues INT = (SELECT COUNT(*) FROM @map);
PRINT N'Migración: ' + CAST(@issues AS NVARCHAR(20)) + N' US/bugs con su primer mensaje, '
    + CAST(@files AS NVARCHAR(20)) + N' adjuntos.';

COMMIT TRANSACTION;
GO

PRINT N'OK — dbo.TSql_DevelopIssueChat y dbo.TSql_DevelopIssueChatFile creadas (o ya existían).';
GO
