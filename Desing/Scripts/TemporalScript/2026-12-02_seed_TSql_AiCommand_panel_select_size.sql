/* =============================================================================
   PANEL_SELECT_SIZE: «selecciona todos los paneles de 0,90 x 2,70» + seguimiento «solo N».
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
    PRINT N'Aviso: AspNetUsers vacío — semilla PANEL_SELECT_SIZE omitida.';
ELSE IF OBJECT_ID(N'dbo.TSql_AiCommand', N'U') IS NULL OR OBJECT_ID(N'dbo.TSql_AiCommandPhrase', N'U') IS NULL
    PRINT N'Aviso: faltan las tablas del catálogo de la IA.';
ELSE
BEGIN
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.TSql_AiCommand WHERE TextCode = N'PANEL_SELECT_SIZE' AND Is_Delete = 0)
    BEGIN
        INSERT INTO dbo.TSql_AiCommand
        (TextCode, TextContext, TextGroup, TextNameEs, TextNameEn, TextDescription,
         TextHandler, TextAiCommandId, TextParamsJson, Is_Destructive, Is_Confirm, Is_AiImplemented, NumberOrder,
         TextLabel, Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
        VALUES
        (N'PANEL_SELECT_SIZE', N'design', N'Visor · Encofrado',
         N'Seleccionar paneles por tamaño', N'Select panels by size',
         N'Selecciona todos los paneles de un tamaño (0,90 x 2,70): el resto al 20 %. Luego «solo N» remoldea priorizando paneles más grandes.',
         N'ai:panel.selectSize', N'panel.selectSize',
         NULL,
         0, 0, 1, 720,
         N'Seleccionar paneles por tamaño', 0, 1, @User, NULL, GETDATE(), NULL, 0);
    END
    ELSE
        UPDATE dbo.TSql_AiCommand
           SET Is_AiImplemented = 1, Is_Active = 1,
               TextHandler = N'ai:panel.selectSize', TextAiCommandId = N'panel.selectSize',
               TextDescription = N'Selecciona todos los paneles de un tamaño (0,90 x 2,70): el resto al 20 %. Luego «solo N» remoldea priorizando paneles más grandes.',
               LinModifiedBy = @User, AddLastDateChange = GETDATE(),
               Ntimeschanged = ISNULL(Ntimeschanged, 0) + 1
         WHERE TextCode = N'PANEL_SELECT_SIZE' AND Is_Delete = 0;

    DECLARE @Phr TABLE
    (
        TextCode NVARCHAR(60) NOT NULL, TextLanguageCode NVARCHAR(10) NOT NULL, TextPhrase NVARCHAR(200) NOT NULL,
        TextPhraseNorm NVARCHAR(200) NOT NULL, TextKind NVARCHAR(20) NOT NULL, TextConcept NVARCHAR(40) NULL, NumberOrder INT NOT NULL
    );
    INSERT INTO @Phr (TextCode, TextLanguageCode, TextPhrase, TextPhraseNorm, TextKind, TextConcept, NumberOrder)
    VALUES
        (N'PANEL_SELECT_SIZE', N'es', N'selecciona todos los paneles', N'selecciona todos los paneles', N'example', NULL, 100),
        (N'PANEL_SELECT_SIZE', N'es', N'selecciona todos los paneles de 0,90 x 2,70', N'selecciona todos los paneles de 0,90 x 2,70', N'example', NULL, 110),
        (N'PANEL_SELECT_SIZE', N'es', N'selecciona todos los paneles de 2,70 x 0,90', N'selecciona todos los paneles de 2,70 x 0,90', N'example', NULL, 115),
        (N'PANEL_SELECT_SIZE', N'es', N'selecciona todos los paneles de 270 x 900', N'selecciona todos los paneles de 270 x 900', N'example', NULL, 116),
        (N'PANEL_SELECT_SIZE', N'es', N'selecciona todos los paneles de 27x90', N'selecciona todos los paneles de 27x90', N'example', NULL, 117),
        (N'PANEL_SELECT_SIZE', N'es', N'seleccionar paneles de 0,90 x 2,70', N'seleccionar paneles de 0,90 x 2,70', N'example', NULL, 120),
        (N'PANEL_SELECT_SIZE', N'es', N'muestra los paneles de 0,90 x 2,70', N'muestra los paneles de 0,90 x 2,70', N'example', NULL, 130),
        (N'PANEL_SELECT_SIZE', N'es', N'todos los paneles de 0,60 x 2,70', N'todos los paneles de 0,60 x 2,70', N'example', NULL, 140),
        (N'PANEL_SELECT_SIZE', N'en', N'select all panels', N'select all panels', N'example', NULL, 150),
        (N'PANEL_SELECT_SIZE', N'en', N'select all 0.90 x 2.70 panels', N'select all 0.90 x 2.70 panels', N'example', NULL, 160),
        (N'PANEL_SELECT_SIZE', N'en', N'select all 2.70 x 0.90 panels', N'select all 2.70 x 0.90 panels', N'example', NULL, 165),
        (N'PANEL_SELECT_SIZE', N'en', N'show 0.90 x 2.70 panels', N'show 0.90 x 2.70 panels', N'example', NULL, 170);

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
    PRINT N'OK: PANEL_SELECT_SIZE listo.';
END
GO
