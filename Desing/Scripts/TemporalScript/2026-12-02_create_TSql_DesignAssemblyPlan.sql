/* =============================================================================
   US «Generar plano de montaje» — PDF guardados.

   dbo.TSql_DesignAssemblyPlan      Un plano de montaje guardado (la hoja A0–A4 de
                                    «Generar PDF»). Un diseño puede tener muchos.
                                    El PDF va en disco (~/Files/AssemblyPlan/<año>/);
                                    aquí la ruta, el formato y la composición (JSON).
   dbo.TSql_DesignAssemblyPlanView  Cada vista de ese plano guardada también como PDF
                                    suelto (cara, perspectiva o captura), con su
                                    escala y estilo.

   Se ven en la pestaña «Planos de montaje» del detalle de la oferta (todos los
   diseños de la oferta, por TSql_Design_V2.LinkOffers).
   TextDesignSignature = huella de los muros al guardar (desing2-assembly-sheet.js
   designSignature): si los muros cambian, el plano queda «desactualizado».
   Borrado lógico (Is_Delete); los archivos no se borran.

   Aplicar primero en develop (TdesingDevelop). Tras probarlo, el mismo script en
   producción (db_a197cd_desingproducction): es idempotente.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON; -- índices filtrados (sqlcmd lo trae en OFF)
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.tables t
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = N'dbo' AND t.name = N'TSql_DesignAssemblyPlan'
)
BEGIN
    CREATE TABLE [dbo].[TSql_DesignAssemblyPlan]
    (
        /* ----- Clave primaria ----- */
        [IdObject]              BIGINT          IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_TSql_DesignAssemblyPlan PRIMARY KEY CLUSTERED,

        /* ----- Negocio ----- */
        [TextLabel]             NVARCHAR(500)   NOT NULL,   -- nombre del plano
        [LinkDesign_V2]         BIGINT          NOT NULL,
        [TextPaper]             NVARCHAR(10)    NOT NULL,   -- A0 | A1 | A2 | A3 | A4
        [TextScale]             NVARCHAR(50)    NULL,       -- «1/50», «Varias» o «-»
        [TextFileName]          NVARCHAR(260)   NOT NULL,   -- nombre con el que se descarga
        [TextPath]              NVARCHAR(500)   NOT NULL,   -- ruta virtual del PDF (~/Files/AssemblyPlan/…)
        [NumberFileBytes]       BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlan_NumberFileBytes DEFAULT (0),
        [NumberViewCount]       INT             NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlan_NumberViewCount DEFAULT (0),
        [TextLayoutJson]        NVARCHAR(MAX)   NULL,       -- vistas colocadas: posición, escala, estilo, nombre
        [TextDesignSignature]   NVARCHAR(100)   NULL,       -- huella de los muros al guardar

        /* ----- Auditoría obligatoria ----- */
        [Is_Delete]             BIT             NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlan_Is_Delete         DEFAULT (0),
        [Is_Active]             BIT             NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlan_Is_Active         DEFAULT (1),
        [LinkMadeBy]            NVARCHAR(128)   NOT NULL,
        [LinModifiedBy]         NVARCHAR(128)   NULL,
        [AddDateMade]           DATETIME        NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlan_AddDateMade       DEFAULT (GETDATE()),
        [AddLastDateChange]     DATETIME        NULL,
        [Ntimeschanged]         BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlan_Ntimeschanged     DEFAULT (0)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TSql_DesignAssemblyPlan_TSql_Design_V2')
    ALTER TABLE [dbo].[TSql_DesignAssemblyPlan]
        ADD CONSTRAINT FK_TSql_DesignAssemblyPlan_TSql_Design_V2
        FOREIGN KEY ([LinkDesign_V2]) REFERENCES [dbo].[TSql_Design_V2]([SysObjectID]);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_TSql_DesignAssemblyPlan_Design'
      AND object_id = OBJECT_ID(N'dbo.TSql_DesignAssemblyPlan')
)
    CREATE NONCLUSTERED INDEX IX_TSql_DesignAssemblyPlan_Design
        ON [dbo].[TSql_DesignAssemblyPlan] ([LinkDesign_V2], [AddDateMade])
        INCLUDE ([TextLabel], [TextPaper])
        WHERE [Is_Delete] = 0;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.tables t
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = N'dbo' AND t.name = N'TSql_DesignAssemblyPlanView'
)
BEGIN
    CREATE TABLE [dbo].[TSql_DesignAssemblyPlanView]
    (
        /* ----- Clave primaria ----- */
        [IdObject]                  BIGINT          IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_TSql_DesignAssemblyPlanView PRIMARY KEY CLUSTERED,

        /* ----- Negocio ----- */
        [TextLabel]                 NVARCHAR(500)   NOT NULL,   -- nombre de la vista («F-3 Exterior», «Vista 3D 1»)
        [LinkDesignAssemblyPlan]    BIGINT          NOT NULL,
        [LinkDesign_V2]             BIGINT          NOT NULL,
        [TextKind]                  NVARCHAR(30)    NOT NULL,   -- face | perspective | capture | capture-scaled
        [TextSourceId]              NVARCHAR(50)    NULL,       -- id en el editor (f3, persp, c12)
        [NumberScale]               INT             NULL,       -- 50 = 1/50; NULL = sin escala
        [TextStyle]                 NVARCHAR(20)    NULL,       -- normal | colors | lines
        [NumberSequence]            INT             NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlanView_NumberSequence DEFAULT (0),
        [TextFileName]              NVARCHAR(260)   NOT NULL,
        [TextPath]                  NVARCHAR(500)   NOT NULL,   -- ruta virtual del PDF de la vista
        [NumberFileBytes]           BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlanView_NumberFileBytes DEFAULT (0),

        /* ----- Auditoría obligatoria ----- */
        [Is_Delete]                 BIT             NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlanView_Is_Delete       DEFAULT (0),
        [Is_Active]                 BIT             NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlanView_Is_Active       DEFAULT (1),
        [LinkMadeBy]                NVARCHAR(128)   NOT NULL,
        [LinModifiedBy]             NVARCHAR(128)   NULL,
        [AddDateMade]               DATETIME        NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlanView_AddDateMade     DEFAULT (GETDATE()),
        [AddLastDateChange]         DATETIME        NULL,
        [Ntimeschanged]             BIGINT          NOT NULL
            CONSTRAINT DF_TSql_DesignAssemblyPlanView_Ntimeschanged   DEFAULT (0)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TSql_DesignAssemblyPlanView_Plan')
    ALTER TABLE [dbo].[TSql_DesignAssemblyPlanView]
        ADD CONSTRAINT FK_TSql_DesignAssemblyPlanView_Plan
        FOREIGN KEY ([LinkDesignAssemblyPlan]) REFERENCES [dbo].[TSql_DesignAssemblyPlan]([IdObject]);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TSql_DesignAssemblyPlanView_TSql_Design_V2')
    ALTER TABLE [dbo].[TSql_DesignAssemblyPlanView]
        ADD CONSTRAINT FK_TSql_DesignAssemblyPlanView_TSql_Design_V2
        FOREIGN KEY ([LinkDesign_V2]) REFERENCES [dbo].[TSql_Design_V2]([SysObjectID]);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_TSql_DesignAssemblyPlanView_Plan'
      AND object_id = OBJECT_ID(N'dbo.TSql_DesignAssemblyPlanView')
)
    CREATE NONCLUSTERED INDEX IX_TSql_DesignAssemblyPlanView_Plan
        ON [dbo].[TSql_DesignAssemblyPlanView] ([LinkDesignAssemblyPlan], [NumberSequence])
        WHERE [Is_Delete] = 0;
GO

PRINT N'OK — dbo.TSql_DesignAssemblyPlan y dbo.TSql_DesignAssemblyPlanView creadas (o ya existían).';
GO
