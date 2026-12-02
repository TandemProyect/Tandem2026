/* =============================================================================
   DESIGN_MATERIAL_COUNT: recuento / lista de materiales del diseño (IA diseño).
   Activa el comando pendiente y añade frases (30/11/2026). Idempotente.
   sqlcmd -S 'NUCBOXG5\SQLEXPRESS' -E -d TdesingDevelop -I -f 65001 -b -i <este fichero>
   ============================================================================= */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

DECLARE @User NVARCHAR(128) =
(
    SELECT Id FROM dbo.AspNetUsers WHERE UserName = N'juan.godoy@vscad.com'
);
IF @User IS NULL
    SET @User = (SELECT TOP (1) u.Id FROM dbo.AspNetUsers u ORDER BY u.Id);

IF @User IS NULL
    PRINT N'Aviso: AspNetUsers vacío — semilla DESIGN_MATERIAL_COUNT omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'DESIGN_MATERIAL_COUNT' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
         TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
         TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
        (N'DESIGN_MATERIAL_COUNT', N'design', N'IA diseño · Materiales',
         N'Recuento de materiales (diseño)', N'Material count (design)',
         N'Abre el panel de recuento / lista de materiales del diseño (requiere encofrado).',
         N'ai:materials|click:#ma-stl-material-count', N'materials',
         NULL, 0, 0, 1, 830,
         N'Recuento de materiales', 0, 1, @User, NULL, GETDATE(), NULL, 0);
    END
    ELSE
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1,
               Is_Active = 1,
               TextHandler = N'ai:materials|click:#ma-stl-material-count',
               TextAiCommandId = N'materials',
               TextGroup = N'IA diseño · Materiales',
               TextDescription = N'Abre el panel de recuento / lista de materiales del diseño (requiere encofrado).',
               LinModifiedBy = @User,
               AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'DESIGN_MATERIAL_COUNT' AND Is_Delete = 0;

    /* Frases de WALLAI: «recuento» también en el muro. */
    IF EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALLAI_MATERIALS' AND Is_Delete = 0)
    BEGIN
        DECLARE @WallMat TABLE
        (
            TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
            TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
        );
        INSERT INTO @WallMat (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
        VALUES
            (N'WALLAI_MATERIALS', N'es', N'recuento', N'recuento', N'keyword', N'materials', 5),
            (N'WALLAI_MATERIALS', N'es', N'recuento de materiales', N'recuento de materiales', N'example', NULL, 6),
            (N'WALLAI_MATERIALS', N'es', N'lista de materiales', N'lista de materiales', N'example', NULL, 7);

        INSERT INTO dbo.TSql_AiCommandPhrase
        (
            LinkAiCommand, TextContext, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberWeight, NumberOrder, LinkEnvironment,
            TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged
        )
        SELECT C.IdObject, C.TextContext, S.TextLanguageCode, S.TextPhrase, S.TextPhraseNorm, S.TextKind, S.TextConcept, NULL, S.NumberOrder, NULL,
               S.TextPhrase, 0, 1, @User, NULL, GETDATE(), NULL, 0
          FROM @WallMat S
          INNER JOIN dbo.TSql_AiCommand C ON C.TextCode = S.TextCode AND C.Is_Delete = 0
         WHERE NOT EXISTS (
                SELECT 1 FROM dbo.TSql_AiCommandPhrase T
                 WHERE T.LinkAiCommand = C.IdObject AND T.TextLanguageCode = S.TextLanguageCode
                   AND T.TextPhraseNorm = S.TextPhraseNorm AND T.Is_Delete = 0);
    END

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'DESIGN_MATERIAL_COUNT', N'es', N'recuento', N'recuento', N'keyword', N'materials', 10),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'materiales', N'materiales', N'keyword', N'materials', 20),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'material', N'material', N'keyword', N'materials', 30),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'despiece', N'despiece', N'keyword', N'materials', 40),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'desglose', N'desglose', N'keyword', N'materials', 50),
        (N'DESIGN_MATERIAL_COUNT', N'en', N'materials', N'materials', N'keyword', N'materials', 60),
        (N'DESIGN_MATERIAL_COUNT', N'en', N'material', N'material', N'keyword', N'materials', 70),
        (N'DESIGN_MATERIAL_COUNT', N'en', N'takeoff', N'takeoff', N'keyword', N'materials', 80),
        (N'DESIGN_MATERIAL_COUNT', N'en', N'bom', N'bom', N'keyword', N'materials', 90),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'recuento de materiales', N'recuento de materiales', N'example', NULL, 100),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'lista de materiales', N'lista de materiales', N'example', NULL, 110),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'listado de materiales', N'listado de materiales', N'example', NULL, 120),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'material de todo el diseño', N'material de todo el diseño', N'example', NULL, 130),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'cuenta el material', N'cuenta el material', N'example', NULL, 140),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'saca el despiece', N'saca el despiece', N'example', NULL, 150),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'muestrame los materiales', N'muestrame los materiales', N'example', NULL, 160),
        (N'DESIGN_MATERIAL_COUNT', N'es', N'cantidad de material', N'cantidad de material', N'example', NULL, 170),
        (N'DESIGN_MATERIAL_COUNT', N'en', N'material count', N'material count', N'example', NULL, 180),
        (N'DESIGN_MATERIAL_COUNT', N'en', N'bill of materials', N'bill of materials', N'example', NULL, 190),
        (N'DESIGN_MATERIAL_COUNT', N'en', N'materials list', N'materials list', N'example', NULL, 200),
        (N'DESIGN_MATERIAL_COUNT', N'en', N'count materials', N'count materials', N'example', NULL, 210);

    INSERT INTO dbo.TSql_AiCommandPhrase
    (
        LinkAiCommand, TextContext, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberWeight, NumberOrder, LinkEnvironment,
        TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged
    )
    SELECT C.IdObject, C.TextContext, S.TextLanguageCode, S.TextPhrase, S.TextPhraseNorm, S.TextKind, S.TextConcept, NULL, S.NumberOrder, NULL,
           S.TextPhrase, 0, 1, @User, NULL, GETDATE(), NULL, 0
      FROM @Phr S
      INNER JOIN dbo.TSql_AiCommand C ON C.TextCode = S.TextCode AND C.Is_Delete = 0
     WHERE NOT EXISTS (
            SELECT 1 FROM dbo.TSql_AiCommandPhrase T
             WHERE T.LinkAiCommand = C.IdObject AND T.TextLanguageCode = S.TextLanguageCode
               AND T.TextPhraseNorm = S.TextPhraseNorm AND T.Is_Delete = 0)
       AND (S.TextKind NOT IN (N'keyword', N'example') OR NOT EXISTS (
               SELECT 1 FROM dbo.TSql_AiCommandPhrase O
                WHERE O.TextContext = C.TextContext AND O.TextLanguageCode = S.TextLanguageCode
                  AND O.TextPhraseNorm = S.TextPhraseNorm AND O.Is_Delete = 0
                  AND O.TextKind IN (N'keyword', N'example')));

    COMMIT TRANSACTION;
    PRINT N'OK: DESIGN_MATERIAL_COUNT listo.';
END
GO
