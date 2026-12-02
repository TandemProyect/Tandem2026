/* =============================================================================
   WALL_DRAW: «Inserta un muro en 0,0 de 10 x 0,30 x 4» + «Continua para arriba…»
   (30/11/2026). Idempotente.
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
    PRINT N'Aviso: AspNetUsers vacío — semilla WALL_DRAW continua omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    UPDATE dbo.TSql_AiCommand
       SET Is_AiImplemented = 1,
           TextHandler = N'ai:wall.draw',
           TextAiCommandId = N'wall.draw',
           TextDescription = N'Dibuja o continúa un muro (punto, L×e×h, dirección). Continuar hereda espesor y alto del anterior.',
           TextParamsJson = N'[{"name":"largo","required":true},{"name":"dirección","required":false},{"name":"espesor","required":false},{"name":"alto","required":false},{"name":"inicio","required":false,"help":"«en 0,0», origen, o final del anterior"}]',
           LinModifiedBy = @User,
           AddLastDateChange = GETDATE(),
           Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
     WHERE TextCode = N'WALL_DRAW' AND Is_Delete = 0;

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'WALL_DRAW', N'es', N'continua', N'continua', N'keyword', N'continue', 460),
        (N'WALL_DRAW', N'es', N'continuar', N'continuar', N'keyword', N'continue', 470),
        (N'WALL_DRAW', N'es', N'sigue', N'sigue', N'keyword', N'continue', 480),
        (N'WALL_DRAW', N'en', N'continue', N'continue', N'keyword', N'continue', 490),
        (N'WALL_DRAW', N'es', N'continua para arriba', N'continua para arriba', N'keyword', N'continue', 500),
        (N'WALL_DRAW', N'es', N'continua para abajo', N'continua para abajo', N'keyword', N'continue', 510),
        (N'WALL_DRAW', N'es', N'continua a la derecha', N'continua a la derecha', N'keyword', N'continue', 520),
        (N'WALL_DRAW', N'es', N'continua a la izquierda', N'continua a la izquierda', N'keyword', N'continue', 530),
        (N'WALL_DRAW', N'es', N'Inserta un muro en 0,0 de 10 x 0,30 x 4',
         N'inserta un muro en 0 0 de 10 x 0 30 x 4', N'example', NULL, 540),
        (N'WALL_DRAW', N'es', N'Continua para arriba 10 mts',
         N'continua para arriba 10 mts', N'example', NULL, 550),
        (N'WALL_DRAW', N'es', N'Continua para abajo 10 mts',
         N'continua para abajo 10 mts', N'example', NULL, 560),
        (N'WALL_DRAW', N'en', N'Continue up 10 m',
         N'continue up 10 m', N'example', NULL, 570);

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
    PRINT N'OK: WALL_DRAW continua / inserta en 0,0 listo.';
END
GO
