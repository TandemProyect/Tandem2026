/* =============================================================================
 dbo.TSql_DesignWall.Is_Panel2400 — el muro usa paneles de 2,40 m.
 Desmarcado: el motor ATK-60 pone dos paneles de 1,20 en lugar de cada 2,40
 (como TSql_DefaultDesign.ExitingPanel2400 del Desing antiguo).
 Nace marcado: los muros guardados siguen igual. Idempotente.
 Develop y producción.
 ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF OBJECT_ID(N'dbo.TSql_DesignWall', N'U') IS NULL
BEGIN
    RAISERROR(N'No existe dbo.TSql_DesignWall. Ejecuta antes el script de creación.', 16, 1);
    RETURN;
END
GO

IF COL_LENGTH(N'dbo.TSql_DesignWall', N'Is_Panel2400') IS NULL
BEGIN
    ALTER TABLE [dbo].[TSql_DesignWall]
        ADD [Is_Panel2400] BIT NOT NULL
            CONSTRAINT DF_TSql_DesignWall_Is_Panel2400 DEFAULT (1);
END
GO

PRINT N'OK — dbo.TSql_DesignWall.Is_Panel2400.';
GO
