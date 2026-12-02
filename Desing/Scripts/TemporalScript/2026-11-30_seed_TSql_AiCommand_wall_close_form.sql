/* =============================================================================
   WALL_CLOSE_FORM / WALL_OPEN_FORM: «Cierra el formulario» (+ falta formualrio).
   (30/11/2026). Idempotente. Handler ai:wall.form (misma orden que abrir).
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
    PRINT N'Aviso: AspNetUsers vacío — semilla WALL_CLOSE_FORM omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_CLOSE_FORM' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (
            TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
            TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
            TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged
        )
        VALUES
        (
            N'WALL_CLOSE_FORM', N'design', N'IA diseño · Muros',
            N'Cerrar formulario del muro', N'Close wall form',
            N'Cierra el popup Modificar muro si está abierto.',
            N'ai:wall.form', N'wall.form',
            N'[]',
            0, 0, 1, 26,
            N'Cerrar formulario del muro', 0, 1, @User, NULL, GETDATE(), NULL, 0
        );
    END
    ELSE
    BEGIN
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1,
               TextHandler = N'ai:wall.form',
               TextAiCommandId = N'wall.form',
               LinModifiedBy = @User,
               AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'WALL_CLOSE_FORM' AND Is_Delete = 0;
    END

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'WALL_CLOSE_FORM', N'es', N'cierra', N'cierra', N'keyword', N'closeForm', 10),
        (N'WALL_CLOSE_FORM', N'es', N'cerrar', N'cerrar', N'keyword', N'closeForm', 20),
        (N'WALL_CLOSE_FORM', N'es', N'cierra el formulario', N'cierra el formulario', N'keyword', N'closeForm', 30),
        (N'WALL_CLOSE_FORM', N'es', N'cerrar el formulario', N'cerrar el formulario', N'keyword', N'closeForm', 40),
        (N'WALL_CLOSE_FORM', N'es', N'cierra el formualrio', N'cierra el formualrio', N'keyword', N'closeForm', 50),
        (N'WALL_CLOSE_FORM', N'en', N'close', N'close', N'keyword', N'closeForm', 60),
        (N'WALL_CLOSE_FORM', N'en', N'close the form', N'close the form', N'keyword', N'closeForm', 70),
        (N'WALL_CLOSE_FORM', N'es', N'cierra el popup del muro', N'cierra el popup del muro', N'example', NULL, 100),
        (N'WALL_CLOSE_FORM', N'en', N'close wall form', N'close wall form', N'example', NULL, 110),
        (N'WALL_OPEN_FORM', N'es', N'formualrio', N'formualrio', N'keyword', N'editForm', 75);

    SELECT S.TextCode, S.TextLanguageCode, S.TextPhraseNorm, OC.TextCode AS YaEnComando
      FROM @Phr S
      JOIN dbo.TSql_AiCommand C ON C.TextCode = S.TextCode AND C.Is_Delete = 0
      JOIN dbo.TSql_AiCommandPhrase O ON O.TextContext = C.TextContext AND O.TextLanguageCode = S.TextLanguageCode
                                     AND O.TextPhraseNorm = S.TextPhraseNorm AND O.Is_Delete = 0
                                     AND O.TextKind IN (N'keyword', N'example') AND O.LinkAiCommand <> C.IdObject
      JOIN dbo.TSql_AiCommand OC ON OC.IdObject = O.LinkAiCommand
     WHERE S.TextKind IN (N'keyword', N'example');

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
    PRINT N'OK: WALL_CLOSE_FORM listo.';
END
GO
