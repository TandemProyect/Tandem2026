using DAL;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;

namespace Desing.Helpers
{
    /// <summary>Códigos de <c>TSql_DevelopIssue</c> (tipo, urgencia, estado); el texto visible sale de <c>Resources.DevelopIssue</c> y, el del estado, de <c>TSql_DevelopIssueState</c>.</summary>
    public static class DevelopIssueCodes
    {
        public static readonly string[] Types = { "US", "BUG" };
        public static readonly string[] Urgencies = { "LOW", "MEDIUM", "URGENT" };
        /// <summary>Códigos de los estados activos, en su orden; los manda <c>TSql_DevelopIssueState</c>.</summary>
        public static string[] States => DevelopIssueStates.Active().Select(s => s.TextCode).ToArray();
        public static readonly string[] Sizes = { "SMALL", "MEDIUM", "LARGE" };
        public static readonly string[] Sources = { "AI", "AGENT" };

        public static string TypeText(string code) => Text("Type_", code);
        public static string UrgencyText(string code) => Text("Urgency_", code);
        public static string StateText(string code)
        {
            var row = DevelopIssueStates.Find(code);
            return row != null ? DevelopIssueStates.Text(row) : Text("State_", code);
        }
        public static string SizeText(string code) => Text("Size_", code);
        public static string SourceText(string code) => Text("Source_", code);

        public static string SizeBadge(string code)
        {
            switch (code)
            {
                case "LARGE": return "bg-label-danger";
                case "MEDIUM": return "bg-label-warning";
                default: return "bg-label-success";
            }
        }

        public static string TypeBadge(string code) => code == "BUG" ? "bg-label-danger" : "bg-label-primary";

        /// <summary>Id de la US o del bug («#N») con el color de su tipo.</summary>
        public static System.Web.IHtmlString IdBadge(string type, long id) =>
            new System.Web.HtmlString("<span class=\"badge rounded-pill fw-bold " + TypeBadge(type) + "\">#" + id + "</span>");

        public static string UrgencyBadge(string code)
        {
            switch (code)
            {
                case "URGENT": return "bg-label-danger";
                case "MEDIUM": return "bg-label-warning";
                default: return "bg-label-secondary";
            }
        }

        private static string Text(string prefix, string code)
        {
            if (string.IsNullOrEmpty(code)) return "";
            return Resources.DevelopIssue.ResourceManager.GetString(prefix + code, Resources.DevelopIssue.Culture) ?? code;
        }
    }

    /// <summary>Fila de <c>TSql_DevelopIssue</c> (US o bug) y modelo de los formularios Create/Edit.</summary>
    public class DevelopIssueRow
    {
        public long IdObject { get; set; }

        [Required(ErrorMessageResourceType = typeof(Resources.DevelopIssue), ErrorMessageResourceName = "Err_NameRequired")]
        [StringLength(500)]
        public string TextLabel { get; set; }

        public string TextType { get; set; }
        public string TextUrgency { get; set; }
        public string TextState { get; set; }
        public DateTime DateIssue { get; set; }
        public int NumberDetails { get; set; }

        public string LinkMadeBy { get; set; }
        public string LinModifiedBy { get; set; }
        public DateTime AddDateMade { get; set; }
        public DateTime? AddLastDateChange { get; set; }
        public long Ntimeschanged { get; set; }
    }

    /// <summary>Fila de <c>TSql_DevelopIssueDetail</c> (observación y/o captura de pantalla).</summary>
    public class DevelopIssueDetailRow
    {
        public long IdObject { get; set; }
        public long LinkDevelopIssue { get; set; }
        public int NumberOrder { get; set; }
        public string TextLabel { get; set; }
        public string TextObservation { get; set; }
        public string TextImagePath { get; set; }
        /// <summary>Adjunto que no es imagen (.tnwall); <c>TextLabel</c> guarda su nombre original.</summary>
        public string TextFilePath { get; set; }
        public string LinkMadeBy { get; set; }
        public string TextMadeBy { get; set; }
        public DateTime AddDateMade { get; set; }
    }

    /// <summary>Fila de <c>TSql_DevelopIssueAssessment</c> (valoración de la IA de la intranet o del agente).</summary>
    public class DevelopIssueAssessmentRow
    {
        public long IdObject { get; set; }
        public long LinkDevelopIssue { get; set; }
        public string TextSource { get; set; }
        public string TextSize { get; set; }
        public decimal? NumberHours { get; set; }
        public string TextArea { get; set; }
        public string TextAnalysis { get; set; }
        public string TextModel { get; set; }
        public DateTime AddDateMade { get; set; }
    }

    /// <summary>Fila de <c>TSql_DevelopIssueStateHistory</c>: cambio de estado, solo lectura.</summary>
    public class DevelopIssueStateHistoryRow
    {
        public long IdObject { get; set; }
        public long LinkDevelopIssue { get; set; }
        public string TextStateFrom { get; set; }
        public string TextStateTo { get; set; }
        public string TextObservation { get; set; }
        public string LinkMadeBy { get; set; }
        public string TextMadeBy { get; set; }
        public DateTime AddDateMade { get; set; }
        public List<DevelopIssueStateHistoryFileRow> Files { get; set; } = new List<DevelopIssueStateHistoryFileRow>();
    }

    /// <summary>Fila de <c>TSql_DevelopIssueStateHistoryFile</c>: captura (IMAGE) o .tnwall (WALL) de un cambio de estado.</summary>
    public class DevelopIssueStateHistoryFileRow
    {
        public long IdObject { get; set; }
        public long LinkDevelopIssueStateHistory { get; set; }
        public int NumberOrder { get; set; }
        public string TextLabel { get; set; }
        public string TextFileKind { get; set; }
        public string TextFilePath { get; set; }
    }

    /// <summary>Adjunto ya guardado en disco que se enlaza a un cambio de estado.</summary>
    public class DevelopIssueSavedFile
    {
        public string Kind { get; set; }
        public string Label { get; set; }
        public string Path { get; set; }
    }

    /// <summary>Mensaje de <c>TSql_DevelopIssueChat</c> con sus adjuntos; solo lectura.</summary>
    public class DevelopIssueChatRow
    {
        public long IdObject { get; set; }
        public long LinkDevelopIssue { get; set; }
        public string TextMessage { get; set; }
        public string LinkMadeBy { get; set; }
        public string TextMadeBy { get; set; }
        public DateTime AddDateMade { get; set; }
        public List<DevelopIssueChatFileRow> Files { get; set; } = new List<DevelopIssueChatFileRow>();
    }

    /// <summary>Adjunto de <c>TSql_DevelopIssueChatFile</c>: captura (IMAGE) o .tnwall (WALL).</summary>
    public class DevelopIssueChatFileRow
    {
        public long IdObject { get; set; }
        public long LinkDevelopIssueChat { get; set; }
        public int NumberOrder { get; set; }
        public string TextLabel { get; set; }
        public string TextFileKind { get; set; }
        public string TextFilePath { get; set; }
    }

    /// <summary>Adjunto del chat de la ficha. <c>DownloadId</c>: id del adjunto del chat, o negativo si es del histórico.</summary>
    public class DevelopIssueTimelineFile
    {
        public long DownloadId { get; set; }
        public string Kind { get; set; }
        public string Label { get; set; }
        public string Path { get; set; }
        public bool IsImage => Kind == "IMAGE";
    }

    /// <summary>Entrada del chat de la ficha: un mensaje o un cambio de estado del histórico.</summary>
    public class DevelopIssueTimelineItem
    {
        public bool IsStateChange { get; set; }
        /// <summary>Estado con el que nació (o con el que estaba al activar el histórico).</summary>
        public bool IsInitial { get; set; }
        public string FromState { get; set; }
        public string ToState { get; set; }
        public string Message { get; set; }
        public string MadeBy { get; set; }
        public string MadeByName { get; set; }
        public DateTime Date { get; set; }
        public List<DevelopIssueTimelineFile> Files { get; set; } = new List<DevelopIssueTimelineFile>();
    }

    /// <summary>
    /// SQL de <c>TSql_DevelopIssue</c> y <c>TSql_DevelopIssueDetail</c> (aún no están en <c>Model.edmx</c>).
    /// Borrado siempre lógico; auditoría estándar de 9 columnas.
    /// </summary>
    public static class DevelopIssueRepository
    {
        public static bool TablesExist(ConexionData db)
        {
            return db.Database.SqlQuery<int>(@"
SELECT CASE WHEN OBJECT_ID(N'dbo.TSql_DevelopIssue', N'U') IS NULL
              OR OBJECT_ID(N'dbo.TSql_DevelopIssueDetail', N'U') IS NULL THEN 0 ELSE 1 END").First() == 1;
        }

        public static List<DevelopIssueRow> ListIssues(ConexionData db)
        {
            if (!TablesExist(db)) return new List<DevelopIssueRow>();

            return db.Database.SqlQuery<DevelopIssueRow>(@"
SELECT i.IdObject, i.TextLabel, i.TextType, i.TextUrgency, i.TextState, i.DateIssue,
       " + MessageCountSql(db) + @" AS NumberDetails,
       i.LinkMadeBy, i.LinModifiedBy, i.AddDateMade, i.AddLastDateChange, i.Ntimeschanged
  FROM dbo.TSql_DevelopIssue i
 WHERE i.Is_Delete = 0
 ORDER BY i.DateIssue DESC, i.IdObject DESC").ToList();
        }

        public static DevelopIssueRow GetIssue(ConexionData db, long id)
        {
            return db.Database.SqlQuery<DevelopIssueRow>(@"
SELECT i.IdObject, i.TextLabel, i.TextType, i.TextUrgency, i.TextState, i.DateIssue,
       " + MessageCountSql(db) + @" AS NumberDetails,
       i.LinkMadeBy, i.LinModifiedBy, i.AddDateMade, i.AddLastDateChange, i.Ntimeschanged
  FROM dbo.TSql_DevelopIssue i
 WHERE i.IdObject = @p0 AND i.Is_Delete = 0", id).FirstOrDefault();
        }

        /// <summary>Mensajes del chat de cada US o bug; sin las tablas del chat, sus detalles de antes.</summary>
        private static string MessageCountSql(ConexionData db)
        {
            return ChatTablesExist(db)
                ? "(SELECT COUNT(*) FROM dbo.TSql_DevelopIssueChat c WHERE c.LinkDevelopIssue = i.IdObject AND c.Is_Delete = 0)"
                : "(SELECT COUNT(*) FROM dbo.TSql_DevelopIssueDetail d WHERE d.LinkDevelopIssue = i.IdObject AND d.Is_Delete = 0)";
        }

        public static long InsertIssue(ConexionData db, DevelopIssueRow m, string userId)
        {
            return db.Database.SqlQuery<long>(@"
INSERT INTO dbo.TSql_DevelopIssue
    (TextLabel, TextType, TextUrgency, TextState, DateIssue,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
OUTPUT INSERTED.IdObject
VALUES (@p0, @p1, @p2, @p3, @p4, 0, 1, @p5, NULL, GETDATE(), NULL, 0)",
                Cut(m.TextLabel, 500), m.TextType, m.TextUrgency, m.TextState, m.DateIssue,
                userId ?? "system").Single();
        }

        public static int UpdateIssue(ConexionData db, DevelopIssueRow m, string userId)
        {
            return db.Database.ExecuteSqlCommand(@"
UPDATE dbo.TSql_DevelopIssue
   SET TextLabel = @p1, TextType = @p2, TextUrgency = @p3, TextState = @p4, DateIssue = @p5,
       LinModifiedBy = @p6, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
 WHERE IdObject = @p0 AND Is_Delete = 0",
                m.IdObject, Cut(m.TextLabel, 500), m.TextType, m.TextUrgency, m.TextState, m.DateIssue,
                userId ?? "system");
        }

        public static int SoftDeleteIssue(ConexionData db, long id, string userId)
        {
            return db.Database.ExecuteSqlCommand(@"
UPDATE dbo.TSql_DevelopIssue
   SET Is_Delete = 1, LinModifiedBy = @p1, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
 WHERE IdObject = @p0 AND Is_Delete = 0", id, userId ?? "system");
        }

        public static List<DevelopIssueDetailRow> ListDetails(ConexionData db, long issueId)
        {
            return db.Database.SqlQuery<DevelopIssueDetailRow>(@"
SELECT d.IdObject, d.LinkDevelopIssue, d.NumberOrder, d.TextLabel, d.TextObservation, d.TextImagePath, d.TextFilePath,
       d.LinkMadeBy, COALESCE(u.UserName, d.LinkMadeBy) AS TextMadeBy, d.AddDateMade
  FROM dbo.TSql_DevelopIssueDetail d
  LEFT JOIN dbo.AspNetUsers u ON u.Id = d.LinkMadeBy
 WHERE d.LinkDevelopIssue = @p0 AND d.Is_Delete = 0
 ORDER BY d.NumberOrder, d.IdObject", issueId).ToList();
        }

        public static long InsertDetail(ConexionData db, long issueId, string label, string observation, string imagePath, string filePath, string userId)
        {
            return db.Database.SqlQuery<long>(@"
DECLARE @nextOrder INT = (
    SELECT ISNULL(MAX(NumberOrder), 0) + 1
      FROM dbo.TSql_DevelopIssueDetail
     WHERE LinkDevelopIssue = @p0 AND Is_Delete = 0
);
INSERT INTO dbo.TSql_DevelopIssueDetail
    (TextLabel, LinkDevelopIssue, NumberOrder, TextObservation, TextImagePath, TextFilePath,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
OUTPUT INSERTED.IdObject
VALUES (@p1, @p0, @nextOrder, @p2, @p3, @p5, 0, 1, @p4, NULL, GETDATE(), NULL, 0)",
                issueId,
                Cut(label ?? "", 500),
                (object)Null(observation) ?? DBNull.Value,
                (object)Null(Cut(imagePath, 1000)) ?? DBNull.Value,
                userId ?? "system",
                (object)Null(Cut(filePath, 1000)) ?? DBNull.Value).Single();
        }

        public static int UpdateDetailImage(ConexionData db, long issueId, long detailId, string imagePath, string userId)
        {
            return db.Database.ExecuteSqlCommand(@"
UPDATE dbo.TSql_DevelopIssueDetail
   SET TextImagePath = @p3, LinModifiedBy = @p2, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
 WHERE IdObject = @p0 AND LinkDevelopIssue = @p1 AND Is_Delete = 0", detailId, issueId, userId ?? "system", imagePath);
        }

        public static int SoftDeleteDetail(ConexionData db, long issueId, long detailId, string userId)
        {
            return db.Database.ExecuteSqlCommand(@"
UPDATE dbo.TSql_DevelopIssueDetail
   SET Is_Delete = 1, LinModifiedBy = @p2, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
 WHERE IdObject = @p0 AND LinkDevelopIssue = @p1 AND Is_Delete = 0", detailId, issueId, userId ?? "system");
        }

        public static bool AssessmentTableExists(ConexionData db)
        {
            return db.Database.SqlQuery<int>(
                "SELECT CASE WHEN OBJECT_ID(N'dbo.TSql_DevelopIssueAssessment', N'U') IS NULL THEN 0 ELSE 1 END").First() == 1;
        }

        /// <summary>Valoraciones de la US o bug, la más reciente primero.</summary>
        public static List<DevelopIssueAssessmentRow> ListAssessments(ConexionData db, long issueId)
        {
            if (!AssessmentTableExists(db)) return new List<DevelopIssueAssessmentRow>();

            return db.Database.SqlQuery<DevelopIssueAssessmentRow>(@"
SELECT a.IdObject, a.LinkDevelopIssue, a.TextSource, a.[TextSize], a.NumberHours, a.TextArea, a.TextAnalysis, a.TextModel, a.AddDateMade
  FROM dbo.TSql_DevelopIssueAssessment a
 WHERE a.LinkDevelopIssue = @p0 AND a.Is_Delete = 0
 ORDER BY a.IdObject DESC", issueId).ToList();
        }

        public static long InsertAssessment(ConexionData db, DevelopIssueAssessmentRow a, string label, string userId)
        {
            return db.Database.SqlQuery<long>(@"
INSERT INTO dbo.TSql_DevelopIssueAssessment
    (TextLabel, LinkDevelopIssue, TextSource, [TextSize], NumberHours, TextArea, TextAnalysis, TextModel,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
OUTPUT INSERTED.IdObject
VALUES (@p0, @p1, @p2, @p3, @p4, @p5, @p6, @p7, 0, 1, @p8, NULL, GETDATE(), NULL, 0)",
                Cut(label ?? "", 500), a.LinkDevelopIssue, a.TextSource, a.TextSize,
                (object)a.NumberHours ?? DBNull.Value,
                (object)Null(Cut(a.TextArea, 500)) ?? DBNull.Value,
                (object)Null(a.TextAnalysis) ?? DBNull.Value,
                (object)Null(Cut(a.TextModel, 100)) ?? DBNull.Value,
                userId ?? "system").Single();
        }

        public static int UpdateState(ConexionData db, long id, string state, string userId)
        {
            return db.Database.ExecuteSqlCommand(@"
UPDATE dbo.TSql_DevelopIssue
   SET TextState = @p1, LinModifiedBy = @p2, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
 WHERE IdObject = @p0 AND Is_Delete = 0", id, state, userId ?? "system");
        }

        public static bool StateHistoryTablesExist(ConexionData db)
        {
            return db.Database.SqlQuery<int>(@"
SELECT CASE WHEN OBJECT_ID(N'dbo.TSql_DevelopIssueStateHistory', N'U') IS NULL
              OR OBJECT_ID(N'dbo.TSql_DevelopIssueStateHistoryFile', N'U') IS NULL THEN 0 ELSE 1 END").First() == 1;
        }

        /// <summary>
        /// Cambia el estado (si <paramref name="updateIssue"/>) y anota el cambio con su observación y adjuntos,
        /// todo en una transacción. El histórico no se modifica después: lo impiden los triggers de la base.
        /// </summary>
        public static void RecordStateChange(
            ConexionData db, long issueId, string label, string fromState, string toState,
            string observation, IList<DevelopIssueSavedFile> files, string userId, bool updateIssue)
        {
            var hasHistory = StateHistoryTablesExist(db);
            using (var tx = db.Database.BeginTransaction())
            {
                if (updateIssue) UpdateState(db, issueId, toState, userId);
                if (hasHistory)
                {
                    var historyId = db.Database.SqlQuery<long>(@"
INSERT INTO dbo.TSql_DevelopIssueStateHistory
    (TextLabel, LinkDevelopIssue, TextStateFrom, TextStateTo, TextObservation,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
OUTPUT INSERTED.IdObject
VALUES (@p0, @p1, @p2, @p3, @p4, 0, 1, @p5, NULL, GETDATE(), NULL, 0)",
                        Cut(label ?? "", 500), issueId,
                        (object)Null(fromState) ?? DBNull.Value, toState,
                        (object)Null(observation) ?? DBNull.Value,
                        userId ?? "system").Single();

                    var order = 0;
                    foreach (var f in files ?? new List<DevelopIssueSavedFile>())
                    {
                        db.Database.ExecuteSqlCommand(@"
INSERT INTO dbo.TSql_DevelopIssueStateHistoryFile
    (TextLabel, LinkDevelopIssueStateHistory, NumberOrder, TextFileKind, TextFilePath,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
VALUES (@p0, @p1, @p2, @p3, @p4, 0, 1, @p5, NULL, GETDATE(), NULL, 0)",
                            Cut(f.Label ?? "", 500), historyId, ++order, f.Kind, Cut(f.Path, 1000), userId ?? "system");
                    }
                }
                tx.Commit();
            }
        }

        /// <summary>Cambios de estado con sus adjuntos, el más reciente primero.</summary>
        public static List<DevelopIssueStateHistoryRow> ListStateHistory(ConexionData db, long issueId)
        {
            if (!StateHistoryTablesExist(db)) return new List<DevelopIssueStateHistoryRow>();

            var rows = db.Database.SqlQuery<DevelopIssueStateHistoryRow>(@"
SELECT h.IdObject, h.LinkDevelopIssue, h.TextStateFrom, h.TextStateTo, h.TextObservation,
       h.LinkMadeBy, COALESCE(u.UserName, h.LinkMadeBy) AS TextMadeBy, h.AddDateMade
  FROM dbo.TSql_DevelopIssueStateHistory h
  LEFT JOIN dbo.AspNetUsers u ON u.Id = h.LinkMadeBy
 WHERE h.LinkDevelopIssue = @p0 AND h.Is_Delete = 0
 ORDER BY h.IdObject DESC", issueId).ToList();

            var files = db.Database.SqlQuery<DevelopIssueStateHistoryFileRow>(@"
SELECT f.IdObject, f.LinkDevelopIssueStateHistory, f.NumberOrder, f.TextLabel, f.TextFileKind, f.TextFilePath
  FROM dbo.TSql_DevelopIssueStateHistoryFile f
  JOIN dbo.TSql_DevelopIssueStateHistory h ON h.IdObject = f.LinkDevelopIssueStateHistory
 WHERE h.LinkDevelopIssue = @p0 AND f.Is_Delete = 0
 ORDER BY f.LinkDevelopIssueStateHistory, f.NumberOrder, f.IdObject", issueId).ToList();

            var byHistory = files.ToLookup(f => f.LinkDevelopIssueStateHistory);
            foreach (var r in rows) r.Files = byHistory[r.IdObject].ToList();
            return rows;
        }

        public static DevelopIssueStateHistoryFileRow GetStateHistoryFile(ConexionData db, long issueId, long fileId)
        {
            if (!StateHistoryTablesExist(db)) return null;
            return db.Database.SqlQuery<DevelopIssueStateHistoryFileRow>(@"
SELECT f.IdObject, f.LinkDevelopIssueStateHistory, f.NumberOrder, f.TextLabel, f.TextFileKind, f.TextFilePath
  FROM dbo.TSql_DevelopIssueStateHistoryFile f
  JOIN dbo.TSql_DevelopIssueStateHistory h ON h.IdObject = f.LinkDevelopIssueStateHistory
 WHERE f.IdObject = @p1 AND h.LinkDevelopIssue = @p0 AND f.Is_Delete = 0", issueId, fileId).FirstOrDefault();
        }

        // ----- Chat (TSql_DevelopIssueChat + TSql_DevelopIssueChatFile): solo se añade, los triggers impiden cambiar -----

        public static bool ChatTablesExist(ConexionData db)
        {
            return db.Database.SqlQuery<int>(@"
SELECT CASE WHEN OBJECT_ID(N'dbo.TSql_DevelopIssueChat', N'U') IS NULL
              OR OBJECT_ID(N'dbo.TSql_DevelopIssueChatFile', N'U') IS NULL THEN 0 ELSE 1 END").First() == 1;
        }

        /// <summary>Mensaje nuevo con sus adjuntos, en una transacción. Devuelve su id.</summary>
        public static long InsertChatMessage(ConexionData db, long issueId, string label, string message, IList<DevelopIssueSavedFile> files, string userId)
        {
            using (var tx = db.Database.BeginTransaction())
            {
                var chatId = db.Database.SqlQuery<long>(@"
INSERT INTO dbo.TSql_DevelopIssueChat
    (TextLabel, LinkDevelopIssue, TextMessage,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
OUTPUT INSERTED.IdObject
VALUES (@p0, @p1, @p2, 0, 1, @p3, NULL, GETDATE(), NULL, 0)",
                    Cut(label ?? "", 500), issueId, (object)Null(message) ?? DBNull.Value, userId ?? "system").Single();
                InsertChatFiles(db, chatId, files, userId);
                tx.Commit();
                return chatId;
            }
        }

        /// <summary>
        /// Adjuntos que siguen subiendo tras crear el mensaje (el pop-up sube una captura por petición).
        /// Solo en el último mensaje de la US o bug, del mismo usuario y de hace menos de 30 minutos.
        /// </summary>
        public static bool AppendChatFiles(ConexionData db, long issueId, long chatId, IList<DevelopIssueSavedFile> files, string userId)
        {
            var allowed = db.Database.SqlQuery<int>(@"
SELECT COUNT(*) FROM dbo.TSql_DevelopIssueChat c
 WHERE c.IdObject = @p1 AND c.LinkDevelopIssue = @p0 AND c.Is_Delete = 0 AND c.LinkMadeBy = @p2
   AND c.AddDateMade > DATEADD(MINUTE, -30, GETDATE())
   AND c.IdObject = (SELECT MAX(x.IdObject) FROM dbo.TSql_DevelopIssueChat x WHERE x.LinkDevelopIssue = @p0 AND x.Is_Delete = 0)",
                issueId, chatId, userId ?? "system").First() == 1;
            if (!allowed) return false;
            InsertChatFiles(db, chatId, files, userId);
            return true;
        }

        private static void InsertChatFiles(ConexionData db, long chatId, IList<DevelopIssueSavedFile> files, string userId)
        {
            foreach (var f in files ?? new List<DevelopIssueSavedFile>())
            {
                db.Database.ExecuteSqlCommand(@"
INSERT INTO dbo.TSql_DevelopIssueChatFile
    (TextLabel, LinkDevelopIssueChat, NumberOrder, TextFileKind, TextFilePath,
     Is_Delete, Is_Active, LinkMadeBy, LinModifiedBy, AddDateMade, AddLastDateChange, Ntimeschanged)
SELECT @p0, @p1, ISNULL(MAX(NumberOrder), 0) + 1, @p2, @p3, 0, 1, @p4, NULL, GETDATE(), NULL, 0
  FROM dbo.TSql_DevelopIssueChatFile WHERE LinkDevelopIssueChat = @p1",
                    Cut(f.Label ?? "", 500), chatId, f.Kind, Cut(f.Path, 1000), userId ?? "system");
            }
        }

        public static List<DevelopIssueChatRow> ListChat(ConexionData db, long issueId)
        {
            if (!ChatTablesExist(db)) return new List<DevelopIssueChatRow>();

            var rows = db.Database.SqlQuery<DevelopIssueChatRow>(@"
SELECT c.IdObject, c.LinkDevelopIssue, c.TextMessage,
       c.LinkMadeBy, COALESCE(u.UserName, c.LinkMadeBy) AS TextMadeBy, c.AddDateMade
  FROM dbo.TSql_DevelopIssueChat c
  LEFT JOIN dbo.AspNetUsers u ON u.Id = c.LinkMadeBy
 WHERE c.LinkDevelopIssue = @p0 AND c.Is_Delete = 0
 ORDER BY c.IdObject", issueId).ToList();

            var files = db.Database.SqlQuery<DevelopIssueChatFileRow>(@"
SELECT f.IdObject, f.LinkDevelopIssueChat, f.NumberOrder, f.TextLabel, f.TextFileKind, f.TextFilePath
  FROM dbo.TSql_DevelopIssueChatFile f
  JOIN dbo.TSql_DevelopIssueChat c ON c.IdObject = f.LinkDevelopIssueChat
 WHERE c.LinkDevelopIssue = @p0 AND f.Is_Delete = 0
 ORDER BY f.LinkDevelopIssueChat, f.NumberOrder, f.IdObject", issueId).ToList();

            var byChat = files.ToLookup(f => f.LinkDevelopIssueChat);
            foreach (var r in rows) r.Files = byChat[r.IdObject].ToList();
            return rows;
        }

        /// <summary>
        /// Chat de la ficha: mensajes y cambios de estado del histórico por fecha. El estado inicial va primero
        /// (al activar el histórico se sembró con la fecha de ese día).
        /// </summary>
        public static List<DevelopIssueTimelineItem> BuildTimeline(List<DevelopIssueChatRow> chat, List<DevelopIssueStateHistoryRow> history)
        {
            var items = new List<DevelopIssueTimelineItem>();
            foreach (var c in chat ?? new List<DevelopIssueChatRow>())
            {
                items.Add(new DevelopIssueTimelineItem
                {
                    Message = c.TextMessage, MadeBy = c.LinkMadeBy, MadeByName = c.TextMadeBy, Date = c.AddDateMade,
                    Files = c.Files.Select(f => new DevelopIssueTimelineFile { DownloadId = f.IdObject, Kind = f.TextFileKind, Label = f.TextLabel, Path = f.TextFilePath }).ToList()
                });
            }
            foreach (var h in history ?? new List<DevelopIssueStateHistoryRow>())
            {
                items.Add(new DevelopIssueTimelineItem
                {
                    IsStateChange = true, IsInitial = string.IsNullOrEmpty(h.TextStateFrom),
                    FromState = h.TextStateFrom, ToState = h.TextStateTo,
                    Message = h.TextObservation, MadeBy = h.LinkMadeBy, MadeByName = h.TextMadeBy, Date = h.AddDateMade,
                    Files = h.Files.Select(f => new DevelopIssueTimelineFile { DownloadId = -f.IdObject, Kind = f.TextFileKind, Label = f.TextLabel, Path = f.TextFilePath }).ToList()
                });
            }
            return items
                .OrderBy(i => i.IsInitial ? 0 : 1)
                .ThenBy(i => i.Date)
                .ToList();
        }

        /// <summary>
        /// El chat como lista de detalles (valoración con IA, acceso del agente, descarga de .tnwall): una fila por
        /// adjunto, con el texto en la primera. Id = id del adjunto del chat, o negativo si es del histórico.
        /// Sin las tablas del chat, los detalles de antes.
        /// </summary>
        public static List<DevelopIssueDetailRow> ListConversation(ConexionData db, long issueId)
        {
            if (!ChatTablesExist(db)) return ListDetails(db, issueId);

            var rows = new List<DevelopIssueDetailRow>();
            var order = 0;
            foreach (var item in BuildTimeline(ListChat(db, issueId), ListStateHistory(db, issueId)))
            {
                var text = item.Message;
                if (item.IsStateChange && !item.IsInitial)
                {
                    var change = "[" + DevelopIssueCodes.StateText(item.FromState) + " → " + DevelopIssueCodes.StateText(item.ToState) + "]";
                    text = string.IsNullOrWhiteSpace(text) ? change : change + " " + text;
                }
                if (string.IsNullOrWhiteSpace(text) && item.Files.Count == 0) continue;

                if (item.Files.Count == 0)
                {
                    rows.Add(ConversationRow(issueId, ++order, 0, "", text, null, item));
                    continue;
                }
                for (var i = 0; i < item.Files.Count; i++)
                {
                    var f = item.Files[i];
                    rows.Add(ConversationRow(issueId, ++order, f.DownloadId, f.Label, i == 0 ? text : null, f, item));
                }
            }
            return rows;
        }

        private static DevelopIssueDetailRow ConversationRow(long issueId, int order, long id, string label, string text, DevelopIssueTimelineFile f, DevelopIssueTimelineItem item)
        {
            return new DevelopIssueDetailRow
            {
                IdObject = id, LinkDevelopIssue = issueId, NumberOrder = order, TextLabel = label ?? "",
                TextObservation = text,
                TextImagePath = f != null && f.IsImage ? f.Path : null,
                TextFilePath = f != null && !f.IsImage ? f.Path : null,
                LinkMadeBy = item.MadeBy, TextMadeBy = item.MadeByName, AddDateMade = item.Date
            };
        }

        private static string Null(string value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

        private static string Cut(string value, int max)
        {
            if (value == null) return null;
            value = value.Trim();
            return value.Length <= max ? value : value.Substring(0, max);
        }
    }
}
