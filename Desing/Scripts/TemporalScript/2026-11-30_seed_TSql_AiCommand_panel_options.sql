/* =============================================================================
   PANEL_OPTIONS: «dame opciones» para cambiar el artículo seleccionado
   (0,90 → 0,45+0,45 / 0,60+0,30) con _PanelReplace (uniones incluidas).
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
    PRINT N'Aviso: AspNetUsers vacío — semilla PANEL_OPTIONS omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'PANEL_OPTIONS' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
         TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
         TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
        (N'PANEL_OPTIONS', N'design', N'IA diseño · Cotas',
         N'Opciones de cambio de panel', N'Panel swap options',
         N'Con un artículo seleccionado (p. ej. 7.7 de 0,90): muestra combos 0,45+0,45 / 0,60+0,30 y aplica con uniones.',
         N'ai:panel.options', N'panel.options',
         N'[{"name":"artículo","required":false}]',
         0, 0, 1, 77,
         N'Opciones de panel', 0, 1, @User, NULL, GETDATE(), NULL, 0);
    END
    ELSE
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:panel.options', TextAiCommandId = N'panel.options',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'PANEL_OPTIONS' AND Is_Delete = 0;

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'PANEL_OPTIONS', N'es', N'dame opciones', N'dame opciones', N'example', NULL, 100),
        (N'PANEL_OPTIONS', N'es', N'dame opciones para el articulo', N'dame opciones para el articulo', N'example', NULL, 110),
        (N'PANEL_OPTIONS', N'es', N'opciones', N'opciones', N'keyword', N'options', 10),
        (N'PANEL_OPTIONS', N'es', N'opcion', N'opcion', N'keyword', N'options', 20),
        (N'PANEL_OPTIONS', N'es', N'alternativas', N'alternativas', N'keyword', N'options', 30),
        (N'PANEL_OPTIONS', N'es', N'cambiar el articulo', N'cambiar el articulo', N'example', NULL, 120),
        (N'PANEL_OPTIONS', N'en', N'give me options', N'give me options', N'example', NULL, 130),
        (N'PANEL_OPTIONS', N'en', N'options', N'options', N'keyword', N'options', 40),
        (N'PANEL_OPTIONS', N'en', N'option', N'option', N'keyword', N'options', 50),
        (N'PANEL_OPTIONS', N'en', N'replace the article', N'replace the article', N'example', NULL, 140);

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
    PRINT N'OK: PANEL_OPTIONS listo.';
END
GO
