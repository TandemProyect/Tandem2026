/* =============================================================================
   WALL_SHOW_ALL: «mostrar todos los muros» (quita el enfoque de «edítame el muro N»).
   WALL_OPEN_FORM: descripción del enfoque (ocultar el resto).
   (02/12/2026). Idempotente.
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
    PRINT N'Aviso: AspNetUsers vacío — semilla WALL_SHOW_ALL omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_SHOW_ALL' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
         TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
         TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
        (N'WALL_SHOW_ALL', N'design', N'Visor · Muros',
         N'Mostrar todos los muros', N'Show all walls',
         N'Quita el enfoque de un solo muro («edítame el muro N») y vuelve a mostrar todo el diseño.',
         N'ai:wall.showAll', N'wall.showAll',
         NULL,
         0, 0, 1, 215,
         N'Mostrar todos los muros', 0, 1, @User, NULL, GETDATE(), NULL, 0);
    END
    ELSE
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:wall.showAll', TextAiCommandId = N'wall.showAll',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'WALL_SHOW_ALL' AND Is_Delete = 0;

    IF EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_OPEN_FORM' AND Is_Delete = 0)
        UPDATE dbo.TSql_AiCommand
           SET TextDescription = N'Abre el formulario del muro y oculta el resto: los comandos de paneles solo cuentan ese muro. «Mostrar todos los muros» restaura la vista.',
               Is_AiImplemented = 1, Is_Active = 1,
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'WALL_OPEN_FORM' AND Is_Delete = 0;

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'WALL_SHOW_ALL', N'es', N'mostrar todos los muros', N'mostrar todos los muros', N'example', NULL, 100),
        (N'WALL_SHOW_ALL', N'es', N'muestrame todos los muros', N'muestrame todos los muros', N'example', NULL, 110),
        (N'WALL_SHOW_ALL', N'es', N'ensenarme todos los muros', N'ensenarme todos los muros', N'example', NULL, 120),
        (N'WALL_SHOW_ALL', N'es', N'ver todos los muros', N'ver todos los muros', N'example', NULL, 130),
        (N'WALL_SHOW_ALL', N'es', N'muestra todo', N'muestra todo', N'example', NULL, 140),
        (N'WALL_SHOW_ALL', N'en', N'show all walls', N'show all walls', N'example', NULL, 150),
        (N'WALL_SHOW_ALL', N'en', N'display all walls', N'display all walls', N'example', NULL, 160),
        (N'WALL_OPEN_FORM', N'es', N'editame el muro 3', N'editame el muro 3', N'example', NULL, 200),
        (N'WALL_OPEN_FORM', N'es', N'edita el muro 3', N'edita el muro 3', N'example', NULL, 210);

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
    PRINT N'OK: WALL_SHOW_ALL / enfoque de muro listo.';
END
GO
