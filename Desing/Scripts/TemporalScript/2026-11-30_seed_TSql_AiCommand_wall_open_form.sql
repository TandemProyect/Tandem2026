/* =============================================================================
   WALL_OPEN_FORM: «edítame el muro X» → formulario Modificar muro (30/11/2026).
   Idempotente. Crea el comando si falta y añade frases.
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
    PRINT N'Aviso: AspNetUsers vacío — semilla WALL_OPEN_FORM omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_OPEN_FORM' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (
            TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
            TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
            TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged
        )
        VALUES
        (
            N'WALL_OPEN_FORM', N'design', N'IA diseño · Muros',
            N'Abrir formulario del muro', N'Open wall form',
            N'Abre el popup Modificar muro con todas las pestañas (Muro, Tapes, Puntales, Acotar, IA).',
            N'ai:wall.form', N'wall.form',
            N'[{"name":"muro","required":true,"help":"«el muro 7», el seleccionado o el último de la IA"}]',
            0, 0, 1, 25,
            N'Abrir formulario del muro', 0, 1, @User, NULL, GETDATE(), NULL, 0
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
         WHERE TextCode = N'WALL_OPEN_FORM' AND Is_Delete = 0
           AND (Is_AiImplemented = 0 OR TextAiCommandId IS NULL OR TextAiCommandId <> N'wall.form'
                OR TextHandler NOT LIKE N'ai:wall.form%');
    END

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'WALL_OPEN_FORM', N'es', N'edítame', N'editame', N'keyword', N'editForm', 10),
        (N'WALL_OPEN_FORM', N'es', N'edita', N'edita', N'keyword', N'editForm', 30),
        (N'WALL_OPEN_FORM', N'es', N'editar', N'editar', N'keyword', N'editForm', 40),
        (N'WALL_OPEN_FORM', N'es', N'edición', N'edicion', N'keyword', N'editForm', 50),
        (N'WALL_OPEN_FORM', N'es', N'formulario', N'formulario', N'keyword', N'editForm', 60),
        (N'WALL_OPEN_FORM', N'es', N'abre el formulario', N'abre el formulario', N'keyword', N'editForm', 70),
        (N'WALL_OPEN_FORM', N'es', N'abrir el formulario', N'abrir el formulario', N'keyword', N'editForm', 80),
        (N'WALL_OPEN_FORM', N'es', N'formulario del muro', N'formulario del muro', N'keyword', N'editForm', 90),
        (N'WALL_OPEN_FORM', N'es', N'edítame el muro', N'editame el muro', N'keyword', N'editForm', 100),
        (N'WALL_OPEN_FORM', N'es', N'edita el muro', N'edita el muro', N'keyword', N'editForm', 120),
        (N'WALL_OPEN_FORM', N'es', N'abre el formulario del muro', N'abre el formulario del muro', N'keyword', N'editForm', 130),
        (N'WALL_OPEN_FORM', N'es', N'abre el muro', N'abre el muro', N'keyword', N'editForm', 140),
        (N'WALL_OPEN_FORM', N'es', N'abrir el muro', N'abrir el muro', N'keyword', N'editForm', 150),
        (N'WALL_OPEN_FORM', N'es', N'ábreme el muro', N'abreme el muro', N'keyword', N'editForm', 160),
        (N'WALL_OPEN_FORM', N'en', N'edit', N'edit', N'keyword', N'editForm', 200),
        (N'WALL_OPEN_FORM', N'en', N'editing', N'editing', N'keyword', N'editForm', 210),
        (N'WALL_OPEN_FORM', N'en', N'open the form', N'open the form', N'keyword', N'editForm', 230),
        (N'WALL_OPEN_FORM', N'en', N'wall form', N'wall form', N'keyword', N'editForm', 240),
        (N'WALL_OPEN_FORM', N'en', N'edit wall', N'edit wall', N'keyword', N'editForm', 250),
        (N'WALL_OPEN_FORM', N'en', N'open wall', N'open wall', N'keyword', N'editForm', 260),
        (N'WALL_OPEN_FORM', N'es', N'edítame el muro 7', N'editame el muro 7', N'example', NULL, 300),
        (N'WALL_OPEN_FORM', N'es', N'edita el muro 4', N'edita el muro 4', N'example', NULL, 320),
        (N'WALL_OPEN_FORM', N'es', N'abre el formulario del muro 3', N'abre el formulario del muro 3', N'example', NULL, 330),
        (N'WALL_OPEN_FORM', N'es', N'Abre el muro 7', N'abre el muro 7', N'example', NULL, 360),
        (N'WALL_OPEN_FORM', N'en', N'edit wall 7', N'edit wall 7', N'example', NULL, 340),
        (N'WALL_OPEN_FORM', N'en', N'open the wall 3 form', N'open the wall 3 form', N'example', NULL, 350),
        (N'WALL_OPEN_FORM', N'en', N'open wall 7', N'open wall 7', N'example', NULL, 370);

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
                  AND O.TextPhraseNorm = S.TextPhraseNorm AND O.Is_Delete = 0 AND O.TextKind IN (N'keyword', N'example')));

    COMMIT TRANSACTION;
    PRINT N'OK — WALL_OPEN_FORM «edítame el muro» en catálogo IA.';
END
GO
