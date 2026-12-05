/* =============================================================================
   US «Generar plano de montaje» — documentos para la hoja de «Generar PDF».

   dbo.TSql_AssemblyAttachment  PDF de detalles (TextKind = 'detail') y Word de
                                leyendas (TextKind = 'legend') que se arrastran a
                                la hoja como las vistas. Son GLOBALES: salen en
                                todos los diseños (no llevan enlace al diseño).
                                El archivo va en disco (~/Files/AssemblyAttachment/
                                <kind>/<guid>.<ext>); aquí la ruta y el nombre.
   Borrado lógico (Is_Delete); los archivos no se borran.
   Idempotente: develop, producción y demás bases activas.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON; -- índices filtrados (sqlcmd lo trae en OFF)
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.tables t
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = N'dbo' AND t.name = N'TSql_AssemblyAttachment'
)
BEGIN
    CREATE TABLE [dbo].[TSql_AssemblyAttachment]
    (
        /* ----- Clave primaria ----- */
        [IdObject]              BIGINT          IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_TSql_AssemblyAttachment PRIMARY KEY CLUSTERED,

        /* ----- Negocio ----- */
        [TextLabel]             NVARCHAR(500)   NOT NULL,   -- nombre visible (sin extensión)
        [TextKind]              NVARCHAR(20)    NOT NULL,   -- detail | legend
        [TextFileName]          NVARCHAR(260)   NOT NULL,   -- nombre original del archivo
        [TextExtension]         NVARCHAR(10)    NOT NULL,   -- .pdf | .docx
        [TextPath]              NVARCHAR(500)   NOT NULL,   -- ruta virtual (~/Files/AssemblyAttachment/…)
        [NumberFileBytes]       BIGINT          NOT NULL
            CONSTRAINT DF_TSql_AssemblyAttachment_NumberFileBytes DEFAULT (0),

        /* ----- Auditoría obligatoria ----- */
        [Is_Delete]             BIT             NOT NULL
            CONSTRAINT DF_TSql_AssemblyAttachment_Is_Delete         DEFAULT (0),
        [Is_Active]             BIT             NOT NULL
            CONSTRAINT DF_TSql_AssemblyAttachment_Is_Active         DEFAULT (1),
        [LinkMadeBy]            NVARCHAR(128)   NOT NULL,
        [LinModifiedBy]         NVARCHAR(128)   NULL,
        [AddDateMade]           DATETIME        NOT NULL
            CONSTRAINT DF_TSql_AssemblyAttachment_AddDateMade       DEFAULT (GETDATE()),
        [AddLastDateChange]     DATETIME        NULL,
        [Ntimeschanged]         BIGINT          NOT NULL
            CONSTRAINT DF_TSql_AssemblyAttachment_Ntimeschanged     DEFAULT (0)
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_TSql_AssemblyAttachment_Kind'
      AND object_id = OBJECT_ID(N'dbo.TSql_AssemblyAttachment')
)
    CREATE NONCLUSTERED INDEX IX_TSql_AssemblyAttachment_Kind
        ON [dbo].[TSql_AssemblyAttachment] ([TextKind], [TextLabel])
        INCLUDE ([Is_Active])
        WHERE [Is_Delete] = 0;
GO

PRINT N'OK — dbo.TSql_AssemblyAttachment creada (o ya existía).';
GO
