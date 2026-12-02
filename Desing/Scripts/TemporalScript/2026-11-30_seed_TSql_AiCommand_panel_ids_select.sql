/* =============================================================================
   PANEL_IDS (frases) + PANEL_SELECT: ID de artículos / seleccionar artículo.
   (30/11/2026). Idempotente.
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
    PRINT N'Aviso: AspNetUsers vacío — semilla PANEL_IDS/SELECT omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'PANEL_IDS' AND Is_Delete = 0)
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:panel.ids', TextAiCommandId = N'panel.ids',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'PANEL_IDS' AND Is_Delete = 0;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'PANEL_SELECT' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
         TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
         TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
        (N'PANEL_SELECT', N'design', N'IA diseño · Cotas',
         N'Seleccionar artículo (opacidad)', N'Select article (opacity)',
         N'Selecciona un artículo por ID (1.1): el resto del encofrado queda al 20 % de opacidad.',
         N'ai:panel.select', N'panel.select',
         N'[{"name":"artículo","required":true}]',
         0, 0, 1, 76,
         N'Seleccionar artículo', 0, 1, @User, NULL, GETDATE(), NULL, 0);
    END
    ELSE
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:panel.select', TextAiCommandId = N'panel.select',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'PANEL_SELECT' AND Is_Delete = 0;

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'PANEL_IDS', N'es', N'elementos', N'elementos', N'keyword', N'article', 10),
        (N'PANEL_IDS', N'es', N'elemento', N'elemento', N'keyword', N'article', 20),
        (N'PANEL_IDS', N'es', N'IdArticulo', N'idarticulo', N'keyword', N'article', 30),
        (N'PANEL_IDS', N'es', N'id articulo', N'id articulo', N'keyword', N'article', 40),
        (N'PANEL_IDS', N'es', N'muestra id de articulos', N'muestra id de articulos', N'example', NULL, 100),
        (N'PANEL_IDS', N'es', N'muestrame los elementos', N'muestrame los elementos', N'example', NULL, 110),
        (N'PANEL_IDS', N'es', N'muestra los elementos', N'muestra los elementos', N'example', NULL, 120),
        (N'PANEL_IDS', N'en', N'elements', N'elements', N'keyword', N'article', 50),
        (N'PANEL_IDS', N'en', N'show the elements', N'show the elements', N'example', NULL, 130),
        (N'PANEL_SELECT', N'es', N'selecciona articulo', N'selecciona articulo', N'keyword', N'article', 10),
        (N'PANEL_SELECT', N'es', N'seleccione articulo', N'seleccione articulo', N'keyword', N'article', 20),
        (N'PANEL_SELECT', N'es', N'selecciona el articulo', N'selecciona el articulo', N'example', NULL, 100),
        (N'PANEL_SELECT', N'es', N'seleccione articulo 1.1', N'seleccione articulo 1.1', N'example', NULL, 110),
        (N'PANEL_SELECT', N'es', N'elige el panel', N'elige el panel', N'example', NULL, 120),
        (N'PANEL_SELECT', N'es', N'quita la seleccion de articulo', N'quita la seleccion de articulo', N'example', NULL, 130),
        (N'PANEL_SELECT', N'en', N'select article', N'select article', N'keyword', N'article', 30),
        (N'PANEL_SELECT', N'en', N'select panel', N'select panel', N'keyword', N'article', 40),
        (N'PANEL_SELECT', N'en', N'select article 1.1', N'select article 1.1', N'example', NULL, 140);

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
    PRINT N'OK: PANEL_IDS + PANEL_SELECT listos.';
END
GO
