using DAL;
using System;
using System.Collections.Generic;
using System.Data.SqlClient;
using System.Linq;

namespace Desing.Repositories.RepositoryDesing2
{
    /// <summary>Vista guardada de un plano de montaje (PDF suelto).</summary>
    public sealed class DesignAssemblyPlanViewRow
    {
        public long IdObject { get; set; }
        public long LinkDesignAssemblyPlan { get; set; }
        public string TextLabel { get; set; }
        public string TextKind { get; set; }
        public int? NumberScale { get; set; }
        public string TextStyle { get; set; }
        public int NumberSequence { get; set; }
        public long NumberFileBytes { get; set; }
    }

    /// <summary>Plano de montaje guardado (hoja A0–A4) con sus vistas.</summary>
    public sealed class DesignAssemblyPlanRow
    {
        public long IdObject { get; set; }
        public long LinkDesign_V2 { get; set; }
        public string DesignLabel { get; set; }
        public string TextLabel { get; set; }
        public string TextPaper { get; set; }
        public string TextScale { get; set; }
        public int NumberViewCount { get; set; }
        public long NumberFileBytes { get; set; }
        public string TextDesignSignature { get; set; }
        public DateTime AddDateMade { get; set; }
        public string MadeByName { get; set; }
        public List<DesignAssemblyPlanViewRow> Views { get; set; }
    }

    /// <summary>Archivo de un plano o de una vista, para descargarlo.</summary>
    public sealed class DesignAssemblyPlanFile
    {
        public long LinkDesign_V2 { get; set; }
        public string TextFileName { get; set; }
        public string TextPath { get; set; }
    }

    /// <summary>Datos de una vista al guardar el plano.</summary>
    public sealed class DesignAssemblyPlanViewInput
    {
        public string Label { get; set; }
        public string Kind { get; set; }
        public string SourceId { get; set; }
        public int? Scale { get; set; }
        public string Style { get; set; }
        public string FileName { get; set; }
        public string Path { get; set; }
        public long Bytes { get; set; }
    }

    /// <summary>
    /// US «Generar plano de montaje»: planos guardados (TSql_DesignAssemblyPlan) y sus vistas en PDF
    /// (TSql_DesignAssemblyPlanView). SQL directo: las tablas aún no están en Model.edmx.
    /// </summary>
    public sealed class DesignAssemblyPlanRepository
    {
        private readonly ConexionData _db;

        public DesignAssemblyPlanRepository(ConexionData db)
        {
            _db = db;
        }

        private static string Cut(string value, int max)
        {
            var s = (value ?? "").Trim();
            return s.Length > max ? s.Substring(0, max) : s;
        }

        /// <summary>Inserta el plano y sus vistas. Devuelve el IdObject del plano.</summary>
        public long Insert(long designId, string label, string paper, string scale, string fileName, string path, long bytes,
            string layoutJson, string signature, IList<DesignAssemblyPlanViewInput> views, string userId)
        {
            var planId = _db.Database.SqlQuery<long>(
                @"INSERT INTO dbo.TSql_DesignAssemblyPlan
                    (TextLabel, LinkDesign_V2, TextPaper, TextScale, TextFileName, TextPath, NumberFileBytes,
                     NumberViewCount, TextLayoutJson, TextDesignSignature, LinkMadeBy)
                  OUTPUT INSERTED.IdObject
                  VALUES (@label, @design, @paper, @scale, @fileName, @path, @bytes, @viewCount, @layout, @signature, @user);",
                new SqlParameter("@label", Cut(label, 500)),
                new SqlParameter("@design", designId),
                new SqlParameter("@paper", Cut(paper, 10)),
                new SqlParameter("@scale", (object)Cut(scale, 50) ?? DBNull.Value),
                new SqlParameter("@fileName", Cut(fileName, 260)),
                new SqlParameter("@path", Cut(path, 500)),
                new SqlParameter("@bytes", bytes),
                new SqlParameter("@viewCount", views == null ? 0 : views.Count),
                new SqlParameter("@layout", (object)layoutJson ?? DBNull.Value),
                new SqlParameter("@signature", (object)Cut(signature, 100) ?? DBNull.Value),
                new SqlParameter("@user", userId ?? "")).Single();

            for (var i = 0; views != null && i < views.Count; i++)
            {
                var v = views[i];
                _db.Database.ExecuteSqlCommand(
                    @"INSERT INTO dbo.TSql_DesignAssemblyPlanView
                        (TextLabel, LinkDesignAssemblyPlan, LinkDesign_V2, TextKind, TextSourceId, NumberScale, TextStyle,
                         NumberSequence, TextFileName, TextPath, NumberFileBytes, LinkMadeBy)
                      VALUES (@label, @plan, @design, @kind, @source, @scale, @style, @seq, @fileName, @path, @bytes, @user);",
                    new SqlParameter("@label", Cut(v.Label, 500)),
                    new SqlParameter("@plan", planId),
                    new SqlParameter("@design", designId),
                    new SqlParameter("@kind", Cut(v.Kind, 30)),
                    new SqlParameter("@source", (object)Cut(v.SourceId, 50) ?? DBNull.Value),
                    new SqlParameter("@scale", v.Scale.HasValue ? (object)v.Scale.Value : DBNull.Value),
                    new SqlParameter("@style", (object)Cut(v.Style, 20) ?? DBNull.Value),
                    new SqlParameter("@seq", i),
                    new SqlParameter("@fileName", Cut(v.FileName, 260)),
                    new SqlParameter("@path", Cut(v.Path, 500)),
                    new SqlParameter("@bytes", v.Bytes),
                    new SqlParameter("@user", userId ?? ""));
            }
            return planId;
        }

        /// <summary>Planos activos de un diseño o de todos los diseños de una oferta, del más nuevo al más viejo.</summary>
        public List<DesignAssemblyPlanRow> List(long? designId, long? offerId)
        {
            if (!designId.HasValue && !offerId.HasValue) return new List<DesignAssemblyPlanRow>();
            var plans = _db.Database.SqlQuery<DesignAssemblyPlanRow>(
                @"SELECT p.IdObject, p.LinkDesign_V2, ISNULL(d.AttLabel, N'') AS DesignLabel, p.TextLabel, p.TextPaper, p.TextScale,
                         p.NumberViewCount, p.NumberFileBytes, p.TextDesignSignature, p.AddDateMade,
                         ISNULL(u.UserName, N'') AS MadeByName
                  FROM dbo.TSql_DesignAssemblyPlan p
                  JOIN dbo.TSql_Design_V2 d ON d.SysObjectID = p.LinkDesign_V2 AND d.AttIsDeleted = 0
                  LEFT JOIN dbo.AspNetUsers u ON u.Id = p.LinkMadeBy
                  WHERE p.Is_Delete = 0
                    AND (@design IS NULL OR p.LinkDesign_V2 = @design)
                    AND (@offer IS NULL OR d.LinkOffers = @offer)
                  ORDER BY p.AddDateMade DESC, p.IdObject DESC;",
                new SqlParameter("@design", designId.HasValue ? (object)designId.Value : DBNull.Value),
                new SqlParameter("@offer", offerId.HasValue ? (object)offerId.Value : DBNull.Value)).ToList();
            if (plans.Count == 0) return plans;

            var ids = string.Join(",", plans.Select(p => p.IdObject.ToString(System.Globalization.CultureInfo.InvariantCulture)));
            var views = _db.Database.SqlQuery<DesignAssemblyPlanViewRow>(
                @"SELECT IdObject, LinkDesignAssemblyPlan, TextLabel, TextKind, NumberScale, TextStyle, NumberSequence, NumberFileBytes
                  FROM dbo.TSql_DesignAssemblyPlanView
                  WHERE Is_Delete = 0 AND LinkDesignAssemblyPlan IN (" + ids + @")
                  ORDER BY LinkDesignAssemblyPlan, NumberSequence;").ToList();
            var byPlan = views.ToLookup(v => v.LinkDesignAssemblyPlan);
            foreach (var p in plans) p.Views = byPlan[p.IdObject].ToList();
            return plans;
        }

        /// <summary>Archivo del plano (<paramref name="isView"/> = false) o de una vista suya.</summary>
        public DesignAssemblyPlanFile FindFile(long id, bool isView)
        {
            var table = isView ? "TSql_DesignAssemblyPlanView" : "TSql_DesignAssemblyPlan";
            return _db.Database.SqlQuery<DesignAssemblyPlanFile>(
                "SELECT LinkDesign_V2, TextFileName, TextPath FROM dbo." + table + " WHERE IdObject = @id AND Is_Delete = 0;",
                new SqlParameter("@id", id)).FirstOrDefault();
        }

        /// <summary>Diseño del plano (si existe y no está borrado).</summary>
        public long? DesignOfPlan(long planId)
        {
            return _db.Database.SqlQuery<long?>(
                "SELECT LinkDesign_V2 FROM dbo.TSql_DesignAssemblyPlan WHERE IdObject = @id AND Is_Delete = 0;",
                new SqlParameter("@id", planId)).FirstOrDefault();
        }

        /// <summary>Borrado lógico del plano y de sus vistas. Los archivos se quedan en disco.</summary>
        public int SoftDelete(long planId, string userId)
        {
            var n = _db.Database.ExecuteSqlCommand(
                @"UPDATE dbo.TSql_DesignAssemblyPlanView
                     SET Is_Delete = 1, LinModifiedBy = @user, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
                   WHERE LinkDesignAssemblyPlan = @id AND Is_Delete = 0;",
                new SqlParameter("@id", planId), new SqlParameter("@user", userId ?? ""));
            n += _db.Database.ExecuteSqlCommand(
                @"UPDATE dbo.TSql_DesignAssemblyPlan
                     SET Is_Delete = 1, LinModifiedBy = @user, AddLastDateChange = GETDATE(), Ntimeschanged = Ntimeschanged + 1
                   WHERE IdObject = @id AND Is_Delete = 0;",
                new SqlParameter("@id", planId), new SqlParameter("@user", userId ?? ""));
            return n;
        }
    }
}
