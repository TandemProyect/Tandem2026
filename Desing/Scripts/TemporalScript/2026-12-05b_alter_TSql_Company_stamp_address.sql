/* =============================================================================
   Sello del plano de montaje (2): pie con formato e independiente de la empresa.
   - TSql_Company.TextStampAddressHtml: pie del sello (apartado 1) en HTML limpio
     (b / i / u, saltos de línea, alineación), editado como los textos de la oferta.
   - Se quitan TextPhone, TextEmail y TextWeb (creadas el 05/12/2026 en
     2026-12-05_alter_Company_Design_assembly_stamp.sql, vacías): el pie las sustituye.
   Se mantienen TextStampLogo, TextStampLogoBackColor y TSql_Design_V2.TextSector.
   Idempotente: todas las bases.
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH(N'dbo.TSql_Company', N'TextStampAddressHtml') IS NULL
    ALTER TABLE [dbo].[TSql_Company] ADD [TextStampAddressHtml] NVARCHAR(4000) NULL;
GO

-- Solo se borran si están vacías (nunca se pierden datos). SQL dinámico: la columna puede no existir ya.
DECLARE @col sysname, @sql nvarchar(max), @used int;
DECLARE cols CURSOR LOCAL FAST_FORWARD FOR SELECT v FROM (VALUES (N'TextPhone'), (N'TextEmail'), (N'TextWeb')) x(v);
OPEN cols;
FETCH NEXT FROM cols INTO @col;
WHILE @@FETCH_STATUS = 0
BEGIN
    IF COL_LENGTH(N'dbo.TSql_Company', @col) IS NOT NULL
    BEGIN
        SET @used = 0;
        SET @sql = N'SELECT @u = COUNT(*) FROM dbo.TSql_Company WHERE NULLIF(LTRIM(RTRIM(' + QUOTENAME(@col) + N')), N'''') IS NOT NULL;';
        EXEC sp_executesql @sql, N'@u int OUTPUT', @u = @used OUTPUT;
        IF @used = 0
        BEGIN
            SET @sql = N'ALTER TABLE dbo.TSql_Company DROP COLUMN ' + QUOTENAME(@col) + N';';
            EXEC sp_executesql @sql;
        END
        ELSE
            PRINT N'Se mantiene ' + @col + N': tiene datos.';
    END
    FETCH NEXT FROM cols INTO @col;
END
CLOSE cols;
DEALLOCATE cols;
GO

PRINT N'OK — TSql_Company.TextStampAddressHtml (teléfono/email/web quitados si estaban vacíos).';
GO
