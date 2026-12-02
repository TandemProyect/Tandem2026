/* =============================================================================
   PANEL_SELECT / PANEL_OPTIONS: selección múltiple «abre 5.5 5.6 y 5.7» + opciones de vano.
   (30/11/2026). Idempotente.
   sqlcmd -S '.\SQLEXPRESS' -E -d TdesingDevelop -I -f 65001 -b -i <este fichero>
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
    PRINT N'Aviso: AspNetUsers vacío — semilla multi-panel omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'PANEL_SELECT' AND Is_Delete = 0)
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:panel.select', TextAiCommandId = N'panel.select',
               TextDescription = N'Selecciona uno o varios artículos (5.5 5.6 y 5.7): el resto del encofrado al 20 %.',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'PANEL_SELECT' AND Is_Delete = 0;

    IF EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'PANEL_OPTIONS' AND Is_Delete = 0)
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:panel.options', TextAiCommandId = N'panel.options',
               TextDescription = N'Opciones para uno o varios artículos: partir, remocular el vano o tumbados, con uniones.',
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
        (N'PANEL_SELECT', N'es', N'abre 5.5 5.6 y 5.7', N'abre 5.5 5.6 y 5.7', N'example', NULL, 250),
        (N'PANEL_SELECT', N'es', N'selecciona 5.5 5.6 y 5.7', N'selecciona 5.5 5.6 y 5.7', N'example', NULL, 260),
        (N'PANEL_SELECT', N'es', N'edita 5.5 5.6 5.7', N'edita 5.5 5.6 5.7', N'example', NULL, 270),
        (N'PANEL_SELECT', N'en', N'open 5.5 5.6 and 5.7', N'open 5.5 5.6 and 5.7', N'example', NULL, 280),
        (N'PANEL_OPTIONS', N'es', N'opciones del vano', N'opciones del vano', N'example', NULL, 200),
        (N'PANEL_OPTIONS', N'es', N'paneles tumbados', N'paneles tumbados', N'example', NULL, 210);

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
    PRINT N'OK: multi-panel select/options listo.';
END
GO
