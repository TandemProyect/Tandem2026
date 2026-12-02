/* =============================================================================
   WALL_DELETE: «borra el muro 7» + «borra todos los muros» (30/11/2026).
   Idempotente. Asegura Is_Confirm / Is_Destructive y añade frases de «todos».
   Requisitos: catálogo 14/11/2026.
   Ejecutar en develop y producción (catálogo TSql_Ai*).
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
    PRINT N'Aviso: AspNetUsers vacío — semilla WALL_DELETE omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_DELETE' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (
            TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
            TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
            TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged
        )
        VALUES
        (
            N'WALL_DELETE', N'design', N'IA diseño · Muros',
            N'Borrar muro', N'Delete wall',
            N'Borra un muro o todos los muros (siempre pide confirmación Sí/No).',
            N'ai:wall.delete', N'wall.delete',
            N'[{"name":"muro","required":false,"help":"«el muro 7», el seleccionado, el último de la IA, o «todos»"}]',
            1, 1, 1, 50,
            N'Borrar muro', 0, 1, @User, NULL, GETDATE(), NULL, 0
        );
    END
    ELSE
    BEGIN
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1,
               Is_Destructive = 1,
               Is_Confirm = 1,
               TextHandler = N'ai:wall.delete',
               TextAiCommandId = N'wall.delete',
               TextParamsJson = N'[{"name":"muro","required":false,"help":"«el muro 7», el seleccionado, el último de la IA, o «todos»"}]',
               TextDescription = N'Borra un muro o todos los muros (siempre pide confirmación Sí/No).',
               LinModifiedBy = @User,
               AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'WALL_DELETE' AND Is_Delete = 0;
    END

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'WALL_DELETE', N'es', N'borra todos', N'borra todos', N'keyword', N'del', 250),
        (N'WALL_DELETE', N'es', N'borra todos los muros', N'borra todos los muros', N'keyword', N'del', 260),
        (N'WALL_DELETE', N'es', N'borrar todos los muros', N'borrar todos los muros', N'keyword', N'del', 270),
        (N'WALL_DELETE', N'es', N'elimina todos los muros', N'elimina todos los muros', N'keyword', N'del', 280),
        (N'WALL_DELETE', N'es', N'quita todos los muros', N'quita todos los muros', N'keyword', N'del', 290),
        (N'WALL_DELETE', N'es', N'suprime todos los muros', N'suprime todos los muros', N'keyword', N'del', 300),
        (N'WALL_DELETE', N'en', N'delete all', N'delete all', N'keyword', N'del', 310),
        (N'WALL_DELETE', N'en', N'delete all walls', N'delete all walls', N'keyword', N'del', 320),
        (N'WALL_DELETE', N'en', N'remove all walls', N'remove all walls', N'keyword', N'del', 330),
        (N'WALL_DELETE', N'es', N'elimina todas las paredes', N'elimina todas las paredes', N'example', NULL, 400),
        (N'WALL_DELETE', N'en', N'erase every wall', N'erase every wall', N'example', NULL, 410);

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
    PRINT N'OK: WALL_DELETE (uno + todos) listo.';
END
GO
