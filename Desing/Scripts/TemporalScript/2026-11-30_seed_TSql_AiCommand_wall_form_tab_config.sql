/* =============================================================================
   WALL_FORM_TAB + WALL_FORM_CONFIG: pestañas y ménsulas/rigidizadores/puntales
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
    PRINT N'Aviso: AspNetUsers vacío — semilla WALL_FORM_TAB/CONFIG omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_FORM_TAB' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
         TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
         TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
        (N'WALL_FORM_TAB', N'design', N'IA diseño · Muros',
         N'Pestaña del formulario', N'Wall form tab',
         N'Abre el formulario si hace falta y cambia a Tapes, Puntales, Muro, Acotar o IA.',
         N'ai:wall.form.tab', N'wall.form.tab',
         N'[{"name":"pestaña","required":true}]',
         0, 0, 1, 27,
         N'Pestaña del formulario', 0, 1, @User, NULL, GETDATE(), NULL, 0);
    END
    ELSE
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, TextHandler = N'ai:wall.form.tab', TextAiCommandId = N'wall.form.tab',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(), Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'WALL_FORM_TAB' AND Is_Delete = 0;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_FORM_CONFIG' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
         TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
         TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
        (N'WALL_FORM_CONFIG', N'design', N'IA diseño · Muros',
         N'Opciones del muro (ménsulas / rigidizadores / puntales)', N'Wall form options',
         N'Activa o quita ménsulas, rigidizadores o puntales; actualiza el formulario y el muro al momento.',
         N'ai:wall.form.config', N'wall.form.config',
         N'[{"name":"opción","required":true}]',
         0, 0, 1, 28,
         N'Opciones del muro', 0, 1, @User, NULL, GETDATE(), NULL, 0);
    END
    ELSE
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, TextHandler = N'ai:wall.form.config', TextAiCommandId = N'wall.form.config',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(), Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'WALL_FORM_CONFIG' AND Is_Delete = 0;

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'WALL_FORM_TAB', N'es', N'tapes', N'tapes', N'keyword', N'formTab', 10),
        (N'WALL_FORM_TAB', N'es', N'tape', N'tape', N'keyword', N'formTab', 20),
        (N'WALL_FORM_TAB', N'es', N'ves a tapes', N'ves a tapes', N'keyword', N'formTab', 30),
        (N'WALL_FORM_TAB', N'es', N'ir a tapes', N'ir a tapes', N'keyword', N'formTab', 40),
        (N'WALL_FORM_TAB', N'es', N'puntales', N'puntales', N'keyword', N'formTab', 50),
        (N'WALL_FORM_TAB', N'en', N'go to tapes', N'go to tapes', N'keyword', N'formTab', 60),
        (N'WALL_FORM_TAB', N'es', N've a puntales', N've a puntales', N'example', NULL, 100),
        (N'WALL_FORM_TAB', N'es', N'pasa a tapes', N'pasa a tapes', N'example', NULL, 110),
        (N'WALL_FORM_CONFIG', N'es', N'rigidizadores', N'rigidizadores', N'keyword', N'stiffener', 10),
        (N'WALL_FORM_CONFIG', N'es', N'ménsulas', N'mensulas', N'keyword', N'bracket', 20),
        (N'WALL_FORM_CONFIG', N'es', N'quita rigidizadores interiores', N'quita rigidizadores interiores', N'example', NULL, 100),
        (N'WALL_FORM_CONFIG', N'es', N'Inserta ménsula en interior', N'inserta mensula en interior', N'example', NULL, 110),
        (N'WALL_FORM_CONFIG', N'es', N'Inserta mensula en Interifor', N'inserta mensula en interifor', N'example', NULL, 120);

    INSERT INTO dbo.TSql_AiCommandPhrase
    (
        LinkAiCommand, TextContext, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberWeight, NumberOrder, LinkEnvironment,
        TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged
    )
    SELECT C.IdObject, C.TextContext, S.TextLanguageCode, S.TextPhrase, S.TextPhraseNorm, S.TextKind, S.TextConcept, NULL, S.NumberOrder, NULL,
           S.TextPhrase, 0, 1, @User, NULL, GETDATE(), NULL, 0
      FROM @Phr S
      JOIN dbo.TSql_AiCommand C ON C.TextCode = S.TextCode AND C.Is_Delete = 0
     WHERE NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommandPhrase T
                        WHERE T.LinkAiCommand = C.IdObject AND T.TextLanguageCode = S.TextLanguageCode
                          AND T.TextPhraseNorm = S.TextPhraseNorm AND T.Is_Delete = 0)
       AND (S.TextKind NOT IN (N'keyword', N'example') OR NOT EXISTS (
               SELECT 1 FROM dbo.TSql_AiCommandPhrase O
                WHERE O.TextContext = C.TextContext AND O.TextLanguageCode = S.TextLanguageCode
                  AND O.TextPhraseNorm = S.TextPhraseNorm AND O.Is_Delete = 0
                  AND O.TextKind IN (N'keyword', N'example')));

    COMMIT TRANSACTION;
    PRINT N'OK: WALL_FORM_TAB + WALL_FORM_CONFIG listos.';
END
GO
