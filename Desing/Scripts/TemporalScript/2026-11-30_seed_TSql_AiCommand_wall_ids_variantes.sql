/* =============================================================================
   WALL_IDS: variantes «identifica los muro(s)» (30/11/2026). Idempotente.
   El comando ya existe (15/11/2026). Solo añade frases de activación.
   Requisitos: catálogo cotas 2026-11-15.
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
    PRINT N'Aviso: AspNetUsers vacío — semilla WALL_IDS variantes omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'WALL_IDS' AND Is_Delete = 0)
    PRINT N'Aviso: falta WALL_IDS — ejecute antes 2026-11-15_seed_TSql_AiCommand_cotas.sql.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    /* Asegura implementado (por si alguna copia quedó a 0). */
    UPDATE dbo.TSql_AiCommand
       SET Is_AiImplemented = 1,
           TextHandler = N'ai:wall.ids',
           TextAiCommandId = N'wall.ids',
           LinModifiedBy = @User,
           AddLastDateChange = GETDATE(),
           Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
     WHERE TextCode = N'WALL_IDS' AND Is_Delete = 0
       AND (Is_AiImplemented = 0 OR TextAiCommandId IS NULL OR TextAiCommandId <> N'wall.ids'
            OR TextHandler NOT LIKE N'ai:wall.ids%');

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        /* Singular / dictado / faltas frecuentes */
        (N'WALL_IDS', N'es', N'identifica los muro', N'identifica los muro', N'keyword', N'ids', 211),
        (N'WALL_IDS', N'es', N'identifica el muro', N'identifica el muro', N'keyword', N'ids', 212),
        (N'WALL_IDS', N'es', N'identifica muros', N'identifica muros', N'keyword', N'ids', 213),
        (N'WALL_IDS', N'es', N'identifícame los muros', N'identificame los muros', N'keyword', N'ids', 214),
        (N'WALL_IDS', N'es', N'identifícame los muro', N'identificame los muro', N'keyword', N'ids', 215),
        (N'WALL_IDS', N'es', N'identifica las paredes', N'identifica las paredes', N'keyword', N'ids', 216),
        (N'WALL_IDS', N'es', N'identifícame las paredes', N'identificame las paredes', N'keyword', N'ids', 217),
        (N'WALL_IDS', N'es', N'pon los id de los muros', N'pon los id de los muros', N'keyword', N'ids', 218),
        (N'WALL_IDS', N'es', N'pon las cotas de id', N'pon las cotas de id', N'keyword', N'ids', 219),
        (N'WALL_IDS', N'es', N'muestra los id de muro', N'muestra los id de muro', N'keyword', N'ids', 221),
        (N'WALL_IDS', N'en', N'identify the walls', N'identify the walls', N'keyword', N'ids', 291),
        (N'WALL_IDS', N'en', N'identify walls', N'identify walls', N'keyword', N'ids', 292);

    /* Conflicto: misma frase keyword/example en otro comando del mismo contexto+idioma. */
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
    PRINT N'OK — WALL_IDS variantes «identifica los muro(s)» en catálogo IA.';
END
GO
