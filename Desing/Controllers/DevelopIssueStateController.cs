using Desing.Helpers;
using Desing.Resources;
using System.Collections.Generic;
using System.Linq;
using System.Web.Mvc;

namespace Desing.Controllers
{
    /// <summary>
    /// Configuración › Estados de US y Bugs (<c>TSql_DevelopIssueState</c>): lista, alta, edición y activar/desactivar.
    /// Un estado activo es una pestaña y una opción de los desplegables de US y Bugs; al desactivarlo desaparece de los dos,
    /// pero las US y bugs que ya lo tienen lo conservan. No se borran estados. Acceso: función <c>DevelopIssue</c>,
    /// la misma que US y Bugs.
    /// </summary>
    [Authorize]
    [RequireFunction("DevelopIssue")]
    public class DevelopIssueStateController : BaseController
    {
        private const string DefaultColor = "#64748b";

        public ActionResult Index()
        {
            var exists = DevelopIssueStates.TableExists(db);
            ViewBag.TableMissing = !exists;
            return View(exists ? DevelopIssueStates.Load(db) : new List<DevelopIssueStateRow>());
        }

        public ActionResult Create()
        {
            if (!DevelopIssueStates.TableExists(db)) return RedirectToAction("Index");
            return View(new DevelopIssueStateRow
            {
                TextColor = DefaultColor,
                NumberOrder = DevelopIssueStates.NextOrder(db),
                Is_Active = true
            });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult Create([Bind(Include = "TextLabel,TextLabelEn,TextColor,NumberOrder,Is_Active")] DevelopIssueStateRow model)
        {
            if (!DevelopIssueStates.TableExists(db)) return RedirectToAction("Index");

            Normalize(model);
            Validate(model, 0);
            if (!ModelState.IsValid) return View(model);

            model.TextCode = DevelopIssueStates.NewCode(db, model.TextLabel);
            DevelopIssueStates.Insert(db, model, IntranetAuditHelper.ResolveCurrentUserId(User));
            DevelopIssueStates.Invalidate();
            Toast(DevelopIssue.StateCfg_CreateTitle, string.Format(DevelopIssue.Toast_StateCreated, model.TextLabel));
            return RedirectToAction("Index");
        }

        public ActionResult Edit(long? id)
        {
            var row = id.HasValue && DevelopIssueStates.TableExists(db) ? DevelopIssueStates.Get(db, id.Value) : null;
            if (row == null) return HttpNotFound();
            SetAudit(row);
            return View(row);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult Edit([Bind(Include = "IdObject,TextLabel,TextLabelEn,TextColor,NumberOrder,Is_Active")] DevelopIssueStateRow model)
        {
            var persisted = model != null && DevelopIssueStates.TableExists(db) ? DevelopIssueStates.Get(db, model.IdObject) : null;
            if (persisted == null) return HttpNotFound();

            Normalize(model);
            Validate(model, model.IdObject);
            if (!model.Is_Active && persisted.Is_Active && DevelopIssueStates.ActiveCount(db, model.IdObject) == 0)
                ModelState.AddModelError("Is_Active", DevelopIssue.Err_LastActiveState);

            if (!ModelState.IsValid)
            {
                model.TextCode = persisted.TextCode;
                model.NumberIssues = persisted.NumberIssues;
                SetAudit(persisted);
                return View(model);
            }

            DevelopIssueStates.Update(db, model, IntranetAuditHelper.ResolveCurrentUserId(User));
            DevelopIssueStates.Invalidate();
            Toast(DevelopIssue.StateCfg_EditTitle, string.Format(DevelopIssue.Toast_StateSaved, model.TextLabel));
            return RedirectToAction("Index");
        }

        /// <summary>Activar o desactivar desde la lista. Siempre queda al menos un estado activo.</summary>
        [HttpPost]
        [ValidateAntiForgeryToken]
        public JsonResult SetActive(long id, bool active)
        {
            var row = DevelopIssueStates.TableExists(db) ? DevelopIssueStates.Get(db, id) : null;
            if (row == null) return Json(new { ok = false, message = DevelopIssue.Err_StateNotFound });
            if (!active && row.Is_Active && DevelopIssueStates.ActiveCount(db, id) == 0)
                return Json(new { ok = false, message = DevelopIssue.Err_LastActiveState });

            DevelopIssueStates.SetActive(db, id, active, IntranetAuditHelper.ResolveCurrentUserId(User));
            DevelopIssueStates.Invalidate();
            var format = active ? DevelopIssue.Toast_StateActivated : DevelopIssue.Toast_StateDeactivated;
            return Json(new { ok = true, active, message = string.Format(format, row.TextLabel) });
        }

        private static void Normalize(DevelopIssueStateRow model)
        {
            model.TextLabel = (model.TextLabel ?? "").Trim();
            model.TextLabelEn = (model.TextLabelEn ?? "").Trim();
            model.TextColor = (model.TextColor ?? "").Trim().ToLowerInvariant();
        }

        private void Validate(DevelopIssueStateRow model, long excludeId)
        {
            if (model.TextLabel.Length == 0 || model.TextLabel.Length > 500)
                ModelState.AddModelError("TextLabel", DevelopIssue.Err_NameRequired);
            else if (DevelopIssueStates.NameExists(db, model.TextLabel, excludeId))
                ModelState.AddModelError("TextLabel", DevelopIssue.Err_StateDuplicate);
            if (model.TextLabelEn.Length > 500)
                ModelState.AddModelError("TextLabelEn", DevelopIssue.Err_InvalidValue);
            if (!DevelopIssueStates.IsColor(model.TextColor))
                ModelState.AddModelError("TextColor", DevelopIssue.Err_StateColor);
        }

        private void SetAudit(DevelopIssueStateRow row)
        {
            ViewBag.Audit = IntranetAuditHelper.BuildDisplay(
                db, row.LinkMadeBy, row.LinModifiedBy, row.AddDateMade, row.AddLastDateChange, row.Ntimeschanged);
        }

        private void Toast(string title, string message)
        {
            TempData["ToastType"] = "Act";
            TempData["ToastTitle"] = title;
            TempData["ToastMessage"] = message;
        }
    }
}
