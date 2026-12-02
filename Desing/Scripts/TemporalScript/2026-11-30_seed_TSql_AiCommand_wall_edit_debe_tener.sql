/* =============================================================================
   WALL_EDIT_DIMS: «El muro X debe (de) tener una longitud/espesor/altura de Y»
   (30/11/2026). Idempotente. Amplía frases del comando ya implementado.
   Requisitos: catálogo 14/11/2026 (+ cotas 15/11).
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
    PRINT N'Aviso: AspNetUsers vacío — semilla WALL_EDIT_DIMS debe-tener omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_EDIT_DIMS' AND Is_Delete = 0)
    PRINT N'Aviso: falta WALL_EDIT_DIMS.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    UPDATE dbo.TSql_AiCommand
       SET Is_AiImplemented = 1,
           TextHandler = N'ai:wall.edit',
           TextAiCommandId = N'wall.edit',
           LinModifiedBy = @User,
           AddLastDateChange = GETDATE(),
           Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
     WHERE TextCode = N'WALL_EDIT_DIMS' AND Is_Delete = 0
       AND (Is_AiImplemented = 0 OR TextAiCommandId IS NULL OR TextAiCommandId <> N'wall.edit'
            OR TextHandler NOT LIKE N'ai:wall.edit%');

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        /* Verbos / fórmulas */
        (N'WALL_EDIT_DIMS', N'es', N'debe', N'debe', N'helper', N'change', 5400),
        (N'WALL_EDIT_DIMS', N'es', N'deber', N'deber', N'helper', N'change', 5410),
        (N'WALL_EDIT_DIMS', N'es', N'debería', N'deberia', N'helper', N'change', 5420),
        (N'WALL_EDIT_DIMS', N'es', N'tener', N'tener', N'helper', N'change', 5430),
        (N'WALL_EDIT_DIMS', N'es', N'debe tener', N'debe tener', N'keyword', N'change', 5460),
        (N'WALL_EDIT_DIMS', N'es', N'debe de tener', N'debe de tener', N'keyword', N'change', 5470),
        (N'WALL_EDIT_DIMS', N'es', N'tiene que tener', N'tiene que tener', N'keyword', N'change', 5480),
        (N'WALL_EDIT_DIMS', N'es', N'tiene que', N'tiene que', N'keyword', N'change', 5490),
        (N'WALL_EDIT_DIMS', N'en', N'must', N'must', N'helper', N'change', 5500),
        (N'WALL_EDIT_DIMS', N'en', N'should', N'should', N'helper', N'change', 5510),
        (N'WALL_EDIT_DIMS', N'en', N'must have', N'must have', N'keyword', N'change', 5520),
        (N'WALL_EDIT_DIMS', N'en', N'should have', N'should have', N'keyword', N'change', 5530),
        /* Frases largas (keyword) */
        (N'WALL_EDIT_DIMS', N'es', N'debe de tener una longitud', N'debe de tener una longitud', N'keyword', N'change', 5540),
        (N'WALL_EDIT_DIMS', N'es', N'debe tener una longitud', N'debe tener una longitud', N'keyword', N'change', 5550),
        (N'WALL_EDIT_DIMS', N'es', N'debe de tener un espesor', N'debe de tener un espesor', N'keyword', N'change', 5560),
        (N'WALL_EDIT_DIMS', N'es', N'debe tener un espesor', N'debe tener un espesor', N'keyword', N'change', 5570),
        (N'WALL_EDIT_DIMS', N'es', N'debe de tener una altura', N'debe de tener una altura', N'keyword', N'change', 5580),
        (N'WALL_EDIT_DIMS', N'es', N'debe tener una altura', N'debe tener una altura', N'keyword', N'change', 5590),
        (N'WALL_EDIT_DIMS', N'es', N'debe de tener un alto', N'debe de tener un alto', N'keyword', N'change', 5600),
        (N'WALL_EDIT_DIMS', N'es', N'debe tener un largo', N'debe tener un largo', N'keyword', N'change', 5610),
        /* Ejemplos */
        (N'WALL_EDIT_DIMS', N'es', N'El muro 7 debe de tener una longitud de 4,5', N'el muro 7 debe de tener una longitud de 4 5', N'example', NULL, 5620),
        (N'WALL_EDIT_DIMS', N'es', N'el muro 3 debe tener un espesor de 0,45', N'el muro 3 debe tener un espesor de 0 45', N'example', NULL, 5630),
        (N'WALL_EDIT_DIMS', N'es', N'el muro 2 debe de tener una altura de 3', N'el muro 2 debe de tener una altura de 3', N'example', NULL, 5640),
        (N'WALL_EDIT_DIMS', N'es', N'el muro 4 debe tener un largo de 6 m', N'el muro 4 debe tener un largo de 6 m', N'example', NULL, 5650),
        (N'WALL_EDIT_DIMS', N'en', N'wall 7 must have a length of 4.5', N'wall 7 must have a length of 4 5', N'example', NULL, 5660),
        (N'WALL_EDIT_DIMS', N'en', N'wall 3 should have a thickness of 0.45', N'wall 3 should have a thickness of 0 45', N'example', NULL, 5670),
        (N'WALL_EDIT_DIMS', N'en', N'wall 2 must have a height of 3', N'wall 2 must have a height of 3', N'example', NULL, 5680);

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
    PRINT N'OK — WALL_EDIT_DIMS «debe (de) tener» longitud/espesor/altura.';
END
GO
