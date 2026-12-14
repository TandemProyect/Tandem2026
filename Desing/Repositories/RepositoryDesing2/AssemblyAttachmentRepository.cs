using DAL;
using System;
using System.Collections.Generic;
using System.Data.SqlClient;
using System.Linq;

namespace Desing.Repositories.RepositoryDesing2
{
    /// <summary>Detalle (PDF) o leyenda (Word) global para la hoja de «Generar PDF».</summary>
    public sealed class AssemblyAttachmentRow
    {
        public long IdObject { get; set; }
        public string TextLabel { get; set; }
        public string TextKind { get; set; }
        public string TextFileName { get; set; }
        public string TextExtension { get; set; }
        public string TextPath { get; set; }
        public long NumberFileBytes { get; set; }
        public DateTime AddDateMade { get; set; }
        /// <summary>Leyenda escrita en la aplicación (HTML limpio). null = documento con archivo.</summary>
        public string TextHtml { get; set; }
    }

    /// <summary>
    /// TSql_AssemblyAttachment: documentos globales (no dependen del diseño) que se arrastran a la hoja del plano de montaje.
    /// SQL directo: la tabla aún no está en Model.edmx.
    /// </summary>
    public sealed class AssemblyAttachmentRepository
    {
        public static readonly string[] Kinds = { "detail", "legend" };

        private readonly ConexionData _db;

        public AssemblyAttachmentRepository(ConexionData db)
        {
            _db = db;
        }

        private static string Cut(string value, int max)
        {
            var s = (value ?? "").Trim();
            return s.Length > max ? s.Substring(0, max) : s;
        }

        public long Insert(string kind, string label, string fileName, string extension, string path, long bytes, string userId)
        {
            return _db.Database.SqlQuery<long>(
                @"INSERT INTO dbo.TSql_AssemblyAttachment (TextLabel, TextKind, TextFileName, TextExtension, TextPath, NumberFileBytes, LinkMadeBy)
                  OUTPUT INSERTED.IdObject
                  VALUES (@label, @kind, @fileName, @ext, @path, @bytes, @user);",
                new SqlParameter("@label", Cut(label, 500)),
                new SqlParameter("@kind", Cut(kind, 20)),
                new SqlParameter("@fileName", Cut(fileName, 260)),
                new SqlParameter("@ext", Cut(extension, 10)),
                new SqlParameter("@path", Cut(path, 500)),
                new SqlParameter("@bytes", bytes),
                new SqlParameter("@user", userId ?? "")).Single();
        }

        /// <summary>Activos de un tipo (o de todos si <paramref name="kind"/> es null), por nombre.</summary>
        public List<AssemblyAttachmentRow> List(string kind)
        {
            return _db.Database.SqlQuery<AssemblyAttachmentRow>(
                @"SELECT IdObject, TextLabel, TextKind, TextFileName, TextExtension, TextPath, NumberFileBytes, AddDateMade, TextHtml
                  FROM dbo.TSql_AssemblyAttachment
                  WHERE Is_Delete = 0 AND Is_Active = 1 AND (@kind IS NULL OR TextKind = @kind)
                  ORDER BY TextKind, TextLabel, IdObject;",
                new SqlParameter("@kind", string.IsNullOrEmpty(kind) ? (object)DBNull.Value : kind)).ToList();
        }

        public AssemblyAttachmentRow Find(long id)
        {
            return _db.Database.SqlQuery<AssemblyAttachmentRow>(
                @"SELECT IdObject, TextLabel, TextKind, TextFileName, TextExtension, TextPath, NumberFileBytes, AddDateMade, TextHtml
                  FROM dbo.TSql_AssemblyAttachment WHERE IdObject = @id AND Is_Delete = 0;",
                new SqlParameter("@id", id)).FirstOrDefault();
        }

        /// <summary>Leyenda de texto (sin archivo): kind = legend, extensión .html. El HTML llega ya limpio.</summary>
        public long InsertText(string label, string html, string userId)
        {
            return _db.Database.SqlQuery<long>(
                @"INSERT INTO dbo.TSql_AssemblyAttachment (TextLabel, TextKind, TextFileName, TextExtension, TextPath, NumberFileBytes, LinkMadeBy, TextHtml)
                  OUTPUT INSERTED.IdObject
                  VALUES (@label, N'legend', N'', N'.html', N'', 0, @user, @html);",
                new SqlParameter("@label", Cut(label, 500)),
                new SqlParameter("@user", userId ?? ""),
                new SqlParameter("@html", html ?? "")).Single();
        }

        /// <summary>Cambia nombre y texto de una leyenda de texto. 0 si no existe o es un documento con archivo.</summary>
        public int UpdateText(long id, string label, string html, string userId)
        {
            return _db.Database.ExecuteSqlCommand(
                @"UPDATE dbo.TSql_AssemblyAttachment
                     SET TextLabel = @label, TextHtml = @html, LinModifiedBy = @user, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
                   WHERE IdObject = @id AND Is_Delete = 0 AND TextHtml IS NOT NULL;",
                new SqlParameter("@id", id), new SqlParameter("@label", Cut(label, 500)),
                new SqlParameter("@html", html ?? ""), new SqlParameter("@user", userId ?? ""));
        }

        /// <summary>Borrado lógico. El archivo se queda en disco.</summary>
        public int SoftDelete(long id, string userId)
        {
            return _db.Database.ExecuteSqlCommand(
                @"UPDATE dbo.TSql_AssemblyAttachment
                     SET Is_Delete = 1, LinModifiedBy = @user, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
                   WHERE IdObject = @id AND Is_Delete = 0;",
                new SqlParameter("@id", id), new SqlParameter("@user", userId ?? ""));
        }
    }
}
