/* =============================================================================
   DESIGN_SAVE (+ activa DESIGN_SAVE_VIEW): «guarda el diseño», «salvar», «guardar».
   Misma acción que #ma-stl-save-viewer-state (muros + foto + vista), sin confirmación.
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
    PRINT N'Aviso: AspNetUsers vacío — semilla DESIGN_SAVE omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'DESIGN_SAVE' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
         TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
         TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
        (N'DESIGN_SAVE', N'design', N'Visor · Diseño y datos',
         N'Guardar diseño', N'Save design',
         N'Guarda el diseño (muros, foto y vista) como el botón del visor, sin pedir confirmación.',
         N'ai:design.save|click:#ma-stl-save-viewer-state', N'design.save',
         NULL,
         0, 0, 1, 805,
         N'Guardar diseño', 0, 1, @User, NULL, GETDATE(), NULL, 0);
    END
    ELSE
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:design.save|click:#ma-stl-save-viewer-state',
               TextAiCommandId = N'design.save',
               TextNameEs = N'Guardar diseño', TextNameEn = N'Save design',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'DESIGN_SAVE' AND Is_Delete = 0;

    IF EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'DESIGN_SAVE_VIEW' AND Is_Delete = 0)
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:design.save|click:#ma-stl-save-viewer-state',
               TextAiCommandId = N'design.save',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'DESIGN_SAVE_VIEW' AND Is_Delete = 0;

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'DESIGN_SAVE', N'es', N'guarda', N'guarda', N'keyword', N'save', 10),
        (N'DESIGN_SAVE', N'es', N'guardar', N'guardar', N'keyword', N'save', 20),
        (N'DESIGN_SAVE', N'es', N'salva', N'salva', N'keyword', N'save', 30),
        (N'DESIGN_SAVE', N'es', N'salvar', N'salvar', N'keyword', N'save', 40),
        (N'DESIGN_SAVE', N'es', N'guarda el diseno', N'guarda el diseno', N'example', NULL, 100),
        (N'DESIGN_SAVE', N'es', N'salva el diseno', N'salva el diseno', N'example', NULL, 110),
        (N'DESIGN_SAVE', N'es', N'guardar el diseno', N'guardar el diseno', N'example', NULL, 120),
        (N'DESIGN_SAVE', N'es', N'salvar el diseno', N'salvar el diseno', N'example', NULL, 130),
        (N'DESIGN_SAVE', N'en', N'save', N'save', N'keyword', N'save', 50),
        (N'DESIGN_SAVE', N'en', N'save the design', N'save the design', N'example', NULL, 140),
        (N'DESIGN_SAVE', N'en', N'save design', N'save design', N'example', NULL, 150),
        (N'DESIGN_SAVE_VIEW', N'es', N'guarda la vista', N'guarda la vista', N'example', NULL, 160),
        (N'DESIGN_SAVE_VIEW', N'es', N'guardar vista', N'guardar vista', N'example', NULL, 170),
        (N'DESIGN_SAVE_VIEW', N'en', N'save view', N'save view', N'example', NULL, 180);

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
    PRINT N'OK: DESIGN_SAVE listo.';
END
GO
