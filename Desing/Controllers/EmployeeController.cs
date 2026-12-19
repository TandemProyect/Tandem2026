using DAL;
using DataTables.Mvc;
using Desing.Helpers;
using Desing.Models;
using Desing.Resources;
using Desing.Services;
using Microsoft.AspNet.Identity;
using System;
using System.Collections.Generic;
using System.Data.SqlClient;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Linq.Dynamic.Core;
using System.Web;
using System.Web.Mvc;
using static SendMail.Models;

namespace Desing.Controllers
{
    public class EmployeeController : BaseController
    {
        /* ============================================================
           Index + DataTables JSON (patrón Materio + applyListDefaults)
           ============================================================ */

        public ActionResult Index()
        {
            return View();
        }

        [OutputCache(Duration = 1)]
        public JsonResult ListEmployee([ModelBinder(typeof(DataTablesBinder))] IDataTablesRequest requestModel)
        {
            try
            {
                IQueryable<EmployeeViewModel> query = from user in db.AspNetUsers
                                                      join employee in db.TSql_Employee on user.Id equals employee.LinAspNetUsert
                                                      join company in db.TSql_Company on employee.LinCompany equals company.SysObjectID
                                                      join design in (from d in db.TSql_Design
                                                                      group d by d.LinCreatedBy into g
                                                                      select new { LinCreatedBy = g.Key, NDesing = g.Count() }) on user.Id equals design.LinCreatedBy into designGroup
                                                      from totalDesign in designGroup.DefaultIfEmpty()
                                                      where employee.AttIsDeleted == false
                                                      select new EmployeeViewModel
                                                      {
                                                          SysObjectID = employee.SysObjectID,
                                                          userId = user.Id,
                                                          TotalDesing = totalDesign != null ? totalDesign.NDesing : 0,
                                                          AttName = employee.AttName,
                                                          AttSurname = employee.AttSurname,
                                                          AttPhotoMenu = employee.AttPhotoMenu,
                                                          AttCreated = employee.AttCreated,
                                                          AddLeter = company.AddLeter,
                                                          AddCompany = company.TextLabel,
                                                          EmailConfirmed = user.EmailConfirmed,
                                                          UserName = user.UserName
                                                      };

                var totalCount = query.Count();

                if (!string.IsNullOrEmpty(requestModel.Search.Value))
                {
                    var value = requestModel.Search.Value.Trim();
                    query = query.Where(p =>
                        (p.AttName ?? "").Contains(value) ||
                        (p.AttSurname ?? "").Contains(value) ||
                        (p.UserName ?? "").Contains(value) ||
                        (p.AddCompany ?? "").Contains(value) ||
                        (p.AddLeter ?? "").Contains(value));
                }

                var filteredCount = query.Count();

                var sortedColumns = requestModel.Columns.GetSortedColumns();
                var orderByString = string.Empty;
                foreach (var column in sortedColumns)
                {
                    string orderColumn;
                    switch (column.Data)
                    {
                        case "UserName": orderColumn = "UserName"; break;
                        case "AttName": orderColumn = "AttName"; break;
                        case "AttSurname": orderColumn = "AttSurname"; break;
                        case "AddLeter": orderColumn = "AddLeter"; break;
                        case "AddCompany": orderColumn = "AddCompany"; break;
                        case "AttCreated": orderColumn = "AttCreated"; break;
                        case "EmailConfirmed": orderColumn = "EmailConfirmed"; break;
                        case "TotalDesing": orderColumn = "TotalDesing"; break;
                        default: orderColumn = "AttName"; break;
                    }
                    orderByString += orderByString != string.Empty ? "," : "";
                    orderByString += orderColumn + (column.SortDirection == Column.OrderDirection.Ascendant ? " asc" : " desc");
                }
                query = query.OrderBy(string.IsNullOrEmpty(orderByString) ? "AttName asc" : orderByString);
                query = query.ApplyDataTablesPaging(requestModel.Start, requestModel.Length);

                var avatarRoot = Url.Content("~/");
                var avatarDefault = Url.Content("~/Files/RRHH/User/AttPhotoMenu/User.png");
                var ttEdit = HttpUtility.HtmlAttributeEncode(Employee.List_LinkEditTooltip);
                var ttDelete = HttpUtility.HtmlAttributeEncode(Employee.List_LinkDeleteTooltip);
                var ttToggle = HttpUtility.HtmlAttributeEncode(Employee.List_LinkToggleTooltip);
                var ttSendMail = HttpUtility.HtmlAttributeEncode(Employee.List_LinkSendMailTooltip);
                var stateActive = Employee.State_AccountConfirmed;
                var stateInactive = Employee.State_AccountUnconfirmed;

                var canAssignRoles = FunctionAccessService.TablesExist(db)
                    && FunctionAccessService.Can(User.Identity.GetUserId(), "Role");
                var ttRoles = HttpUtility.HtmlAttributeEncode(Security.Employee_AssignRoles_Tooltip);

                var data = query.ToList().Select(p =>
                {
                    var fullName = ((p.AttName ?? "") + " " + (p.AttSurname ?? "")).Trim();
                    var fullNamePlain = fullName.Length == 0 ? (p.UserName ?? "") : fullName;
                    var fullNameEnc = HttpUtility.HtmlEncode(fullNamePlain);
                    var nameCell = "<a href=\"" + Url.Action("Edit_Employee", "Employee", new { Id = p.SysObjectID }) +
                                   "\" title=\"" + HttpUtility.HtmlAttributeEncode(Employee.List_LinkEditTooltip) + "\">" +
                                   fullNameEnc + "</a>";

                    var avatarPath = (p.AttPhotoMenu ?? string.Empty).Trim();
                    avatarPath = System.Text.RegularExpressions.Regex.Replace(avatarPath, "^~/", "");
                    avatarPath = System.Text.RegularExpressions.Regex.Replace(avatarPath, "^(\\.\\./)+", "");
                    var avatarUrl = string.IsNullOrEmpty(avatarPath) ? avatarDefault : avatarRoot + avatarPath;
                    var avatarHtml = "<img style=\"height:35px;width:35px;object-fit:cover;border-radius:50%;\" src=\"" +
                                     HttpUtility.HtmlAttributeEncode(avatarUrl) + "\" alt=\"\" " +
                                     "onerror=\"this.onerror=null;this.src='" +
                                     HttpUtility.HtmlAttributeEncode(avatarDefault) + "';\" />";

                    var editBtn =
                        "<a title=\"" + ttEdit + "\" href=\"" +
                        Url.Action("Edit_Employee", "Employee", new { Id = p.SysObjectID }) +
                        "\" class=\"btn btn-warning btn-xs\"><span class=\"fas fa-edit\" aria-hidden=\"true\"></span></a>";
                    var toggleBtn =
                        "<a title=\"" + ttToggle + "\" href=\"#\" onclick=\"ToggleEmployee('" + p.SysObjectID +
                        "'); return false;\" class=\"btn btn-info btn-xs\"><span class=\"fas fa-sync\" aria-hidden=\"true\"></span></a>";
                    var ttPluginMail = HttpUtility.HtmlAttributeEncode(Employee.List_LinkSendPluginMailTooltip);
                    var sendBtn =
                        "<a title=\"" + ttSendMail + "\" href=\"#\" onclick=\"SendmailToEmployee('" + p.SysObjectID +
                        "'); return false;\" class=\"btn btn-success btn-xs\"><span class=\"fa fa-envelope-open\" aria-hidden=\"true\"></span></a>";
                    var pluginBtn =
                        "<a title=\"" + ttPluginMail + "\" href=\"#\" onclick=\"SendPluginMailToEmployee('" + p.SysObjectID +
                        "'); return false;\" class=\"btn btn-primary btn-xs\"><span class=\"fa fa-cube\" aria-hidden=\"true\"></span></a>";
                    var deleteBtn = (p.TotalDesing == 0)
                        ? "<a title=\"" + ttDelete + "\" href=\"#\" onclick=\"DeleteEmployee('" + p.SysObjectID +
                          "'); return false;\" class=\"btn btn-danger btn-xs\"><span class=\"fas fa-trash-alt\" aria-hidden=\"true\"></span></a>"
                        : "";

                    var rolesBtn = canAssignRoles && !string.IsNullOrEmpty(p.userId)
                        ? "<a title=\"" + ttRoles + "\" href=\"" +
                          HttpUtility.HtmlAttributeEncode(Url.Action("AssignRoles", "Employee", new { id = p.userId })) +
                          "\" data-function=\"Role\" class=\"btn btn-secondary btn-xs\"><span class=\"fas fa-user-shield\" aria-hidden=\"true\"></span></a>"
                        : "";

                    var rowActions =
                        "<div class=\"d-inline-flex align-items-center gap-2\" role=\"group\">" +
                        toggleBtn + sendBtn + pluginBtn + rolesBtn + editBtn +
                        (string.IsNullOrEmpty(deleteBtn) ? "" : deleteBtn) +
                        "</div>";

                    return new
                    {
                        SysObjectID = p.SysObjectID,
                        Avatar = avatarHtml,
                        UserName = p.UserName ?? "",
                        TextLabelPlain = fullNamePlain,
                        TextLabel = nameCell,
                        AttName = p.AttName ?? "",
                        AttSurname = p.AttSurname ?? "",
                        AddLeter = p.AddLeter ?? "",
                        AddCompany = p.AddCompany ?? "",
                        AttCreated = p.AttCreated.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                        TotalDesing = p.TotalDesing,
                        EmailConfirmed = p.EmailConfirmed,
                        StatusText = p.EmailConfirmed ? stateActive : stateInactive,
                        rowActions
                    };
                }).ToList();

                return Json(DataTablesMvcJson.Create(requestModel.Draw, data, filteredCount, totalCount), JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(ex.Message);
            }
        }

        /* ============================================================
           Delete (logical) + Toggle account (EmailConfirmed)
           ============================================================ */

        [HttpPost]
        public JsonResult DeleteEmployee(long id)
        {
            var employee = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == id);
            if (employee == null)
                return Json(new { IsOk = false, Message = Employee.Err_EmployeeNotFound });

            var hasDesigns = db.TSql_Design.Any(d => d.LinCreatedBy == employee.LinAspNetUsert);
            if (hasDesigns)
                return Json(new { IsOk = false, Message = Employee.Err_CannotDeleteRelated });

            var defaults = db.TSql_DefaultDesign.Where(x => x.LinkAspNetUsers == employee.LinAspNetUsert).ToList();
            foreach (var d in defaults) db.TSql_DefaultDesign.Remove(d);

            employee.AttIsDeleted = true;
            employee.LinModifiedBy = User.Identity.GetUserId();
            employee.AttLastModification = DateTime.UtcNow;
            employee.SysUpdateNumber = employee.SysUpdateNumber + 1;
            db.SaveChanges();

            return Json(new { IsOk = true, Message = Employee.Msg_EmployeeDeleted });
        }

        [HttpPost]
        public JsonResult ToggleEmployee(long id)
        {
            var employee = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == id);
            if (employee == null)
                return Json(new { IsOk = false, Message = Employee.Err_EmployeeNotFound });

            var user = db.AspNetUsers.FirstOrDefault(x => x.Id == employee.LinAspNetUsert);
            if (user == null)
                return Json(new { IsOk = false, Message = Employee.Err_UserNotFound });

            user.EmailConfirmed = !user.EmailConfirmed;
            employee.LinModifiedBy = User.Identity.GetUserId();
            employee.AttLastModification = DateTime.UtcNow;
            employee.SysUpdateNumber = employee.SysUpdateNumber + 1;
            db.SaveChanges();

            return Json(new
            {
                IsOk = true,
                Message = user.EmailConfirmed ? Employee.Msg_EmployeeActivated : Employee.Msg_EmployeeDeactivated
            });
        }

        /* ============================================================
           Envío de aviso de contraseña al empleado (SMTP).
           ============================================================ */

        public ActionResult SendMailUser(long Id)
        {
            try
            {
                var employee = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == Id);
                if (employee == null)
                    return Content("Error: " + Employee.Err_EmployeeNotFound, "text/plain");

                var user = db.AspNetUsers.FirstOrDefault(x => x.Id == employee.LinAspNetUsert);
                if (user == null)
                    return Content("Error: " + Employee.Err_UserNotFound, "text/plain");

                MailModel Model = new MailModel
                {
                    To = user.Email,
                    From = "admin@atenko.net",
                    Subject = "Envio de contraseña",
                    Body = "Envio de contraseña al usuario:  " + employee.AttName + " " + employee.AttSurname +
                           ". Por seguridad no enviamos la contraseña en este correo. Usa «Olvidé mi contraseña» en el login."
                };
                SendMail(Model);
                return Content("Success: " + Employee.Msg_MailSent, "text/plain");
            }
            catch (Exception ex)
            {
                return Content("Error: " + ex.Message, "text/plain");
            }
        }

        [HttpPost]
        public ActionResult SendPluginInstallMail(long Id)
        {
            try
            {
                var employee = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == Id && !x.AttIsDeleted);
                if (employee == null)
                    return Content("Error: " + Employee.Err_EmployeeNotFound, "text/plain");

                var user = db.AspNetUsers.FirstOrDefault(x => x.Id == employee.LinAspNetUsert);
                if (user == null || string.IsNullOrWhiteSpace(user.Email))
                    return Content("Error: " + Employee.Err_UserNotFound, "text/plain");

                var device = PluginCadDeviceHelper.FindAuthorizedForUser(db, employee.LinAspNetUsert);
                if (device == null || string.IsNullOrWhiteSpace(device.MachineName))
                    return Content("Error: " + Employee.Err_PluginDeviceRequired, "text/plain");

                var token = PluginInstallLink.Create(employee.SysObjectID, employee.LinAspNetUsert);
                var installUrl = Url.Action("InstallPlugin", "DesignToolsAutocad", new { t = token }, Request.Url.Scheme);
                var name = ((employee.AttName ?? "") + " " + (employee.AttSurname ?? "")).Trim();
                var body = string.Format(Employee.Mail_PluginInstallBody, name, device.MachineName, installUrl);

                SendMail(new MailModel
                {
                    To = user.Email,
                    From = "admin@atenko.net",
                    Subject = Employee.Mail_PluginInstallSubject,
                    Body = body
                });
                return Content("Success: " + Employee.Msg_MailSent, "text/plain");
            }
            catch (Exception ex)
            {
                return Content("Error: " + ex.Message, "text/plain");
            }
        }

        /* ============================================================
           MySpace
           ============================================================ */

        public ActionResult MySapce()
        {
            try
            {
                string userId = User.Identity.GetUserId();
                AspNetUsers aspNetUser = db.AspNetUsers.Find(userId);
                TSql_Employee employee = db.TSql_Employee.FirstOrDefault(x => x.LinAspNetUsert == userId);
                if (employee == null) return RedirectToAction("Index");

                var totalDesigns = db.TSql_Design.Count(x => x.LinCreatedBy == employee.LinAspNetUsert);

                EmployeeViewMySpaceModel Model = new EmployeeViewMySpaceModel
                {
                    FullName = $"{employee.AttName} {employee.AttSurname}",
                    UserName = aspNetUser != null ? aspNetUser.UserName : string.Empty,
                    AttPhoto = employee.AttPhotoMenu,
                    EmailConfirmed = aspNetUser != null && aspNetUser.EmailConfirmed,
                    AccountCreationDate = employee.AttCreated,
                    TotalDesigns = totalDesigns
                };
                return View("Myspace", Model);
            }
            catch (Exception ex)
            {
                return RedirectToAction("Error500", ex.Message);
            }
        }

        /* ============================================================
           Legacy modal endpoints (Delete / Active popups). Mantenidos
           para no romper enlaces directos; las acciones modernas
           (DeleteEmployee / ToggleEmployee) son las recomendadas.
           ============================================================ */

        public ActionResult Delete()
        {
            try
            {
                var id = Session["IDDesign"];
                TSql_Employee employee = db.TSql_Employee.Find(id);
                return PartialView("_Delete", employee);
            }
            catch (Exception ex)
            {
                return RedirectToAction("Error500", ex.Message);
            }
        }

        public ActionResult _Delete(long Id)
        {
            try
            {
                Session["IDDesign"] = Id;
                return Json(new { data = true, IsOk = true });
            }
            catch (Exception ex)
            {
                return RedirectToAction("Error500", ex);
            }
        }

        [HttpPost, ActionName("Delete")]
        [ValidateAntiForgeryToken]
        public ActionResult DeleteConfirmed(long id)
        {
            try
            {
                TSql_Employee employee = db.TSql_Employee.Find(id);
                if (employee == null)
                    return RedirectToAction("Index");

                var defaults = db.TSql_DefaultDesign.Where(x => x.LinkAspNetUsers == employee.LinAspNetUsert).ToList();
                foreach (var d in defaults) db.TSql_DefaultDesign.Remove(d);

                employee.AttIsDeleted = true;
                employee.LinModifiedBy = User.Identity.GetUserId();
                employee.AttLastModification = DateTime.UtcNow;
                employee.SysUpdateNumber = employee.SysUpdateNumber + 1;
                db.SaveChanges();
                TempData.Clear();
                TempData["ToastType"] = "Act";
                TempData["ToastTitle"] = Employee.ToastTitle_DeleteEmployee;
                TempData["ToastMessage"] = Employee.ToastMessage_EmployeeDeleted;
                return RedirectToAction("Index");
            }
            catch (Exception ex)
            {
                return RedirectToAction("Error500", ex.Message);
            }
        }

        public ActionResult Active()
        {
            try
            {
                long id = (long)Session["IDDesign"];
                TSql_Employee employee = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == id);
                if (employee == null) return RedirectToAction("Index");

                var user = db.AspNetUsers.FirstOrDefault(x => x.Id == employee.LinAspNetUsert);
                var isActive = user != null && user.EmailConfirmed;
                var name = (employee.AttName ?? "") + " " + (employee.AttSurname ?? "");
                name = name.Trim();

                ViewBag.ActiveNoActive = isActive
                    ? Employee.Modal_ActiveLegendActivated
                    : Employee.Modal_ActiveLegendDeactivated;
                ViewBag.Mesaje = string.Format(
                    isActive ? Employee.Modal_ActiveQuestionDeactivate : Employee.Modal_ActiveQuestionActivate,
                    name);
                ViewBag.Button = isActive ? Employee.Modal_BtnDeactivate : Employee.Modal_BtnActivate;
                return PartialView("_Active", employee);
            }
            catch (Exception ex)
            {
                return RedirectToAction("Error500", ex.Message);
            }
        }

        public ActionResult _Active(long Id)
        {
            try
            {
                Session["IDDesign"] = Id;
                return Json(new { data = true, IsOk = true });
            }
            catch (Exception ex)
            {
                return RedirectToAction("Error500", ex);
            }
        }

        [HttpPost, ActionName("Active")]
        [ValidateAntiForgeryToken]
        public ActionResult ActiveConfirmed(long id)
        {
            try
            {
                TSql_Employee employee = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == id);
                if (employee == null) return RedirectToAction("Index");

                var user = db.AspNetUsers.FirstOrDefault(x => x.Id == employee.LinAspNetUsert);
                if (user == null) return RedirectToAction("Index");

                user.EmailConfirmed = !user.EmailConfirmed;
                db.SaveChanges();
                TempData.Clear();
                TempData["ToastType"] = "Act";
                TempData["ToastTitle"] = Employee.ToastTitle_ToggleEmployee;
                TempData["ToastMessage"] = user.EmailConfirmed
                    ? Employee.ToastMessage_EmployeeActivated
                    : Employee.ToastMessage_EmployeeDeactivated;
                return RedirectToAction("Index");
            }
            catch (Exception ex)
            {
                return Json(ex.Message);
            }
        }

        /* ============================================================
           Create / Edit (basado en sesión heredada del flujo de Account)
           ============================================================ */

        public ActionResult Edit_Employee(long Id)
        {
            try
            {
                TSql_Employee employee = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == Id);
                if (employee == null) return RedirectToAction("Index");

                var user = db.AspNetUsers.FirstOrDefault(x => x.Id == employee.LinAspNetUsert);
                Session["EmployeeID"] = Id;
                Session["ItComeFrom"] = "Edit_Employee";
                Session["userSystem"] = user?.Id;
                Session["userVscad"] = user?.UserName;
                Session.Remove("passVscad");
                return RedirectToAction("Create_Employee", "Employee");
            }
            catch (Exception ex)
            {
                return RedirectToAction("Error500", ex);
            }
        }

        public ActionResult Create_Employee()
        {
            var iTComeFrom = Session["ItComeFrom"] as string;
            var isEdit = string.Equals(iTComeFrom, "Edit_Employee", StringComparison.OrdinalIgnoreCase);
            if (!isEdit)
            {
                Session["EmployeeID"] = "";
            }

            ViewBag.MessageHeat = isEdit ? Employee.Page_EditTitle : Employee.Page_CreateTitle;

            var userSystem = Session["userSystem"]?.ToString();
            var userVscad = Session["userVscad"]?.ToString();
            var passVscad = TempData["passVscad"] as string;
            Session.Remove("passVscad");
            if (string.IsNullOrWhiteSpace(userSystem) || string.IsNullOrWhiteSpace(userVscad))
            {
                return RedirectToAction("Index");
            }

            long employeeIdSesion;
            bool tieneEmployeeIdSesion = long.TryParse(Session["EmployeeID"]?.ToString(), out employeeIdSesion) && employeeIdSesion > 0;
            TSql_Employee employee = null;
            if (isEdit && tieneEmployeeIdSesion)
                employee = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == employeeIdSesion);
            if (employee == null)
                employee = db.TSql_Employee.FirstOrDefault(x => x.LinAspNetUsert == userSystem);

            var attName = "";
            var attSurname = "";
            var attPhotoMenu = "~/Files/RRHH/User/AttPhotoMenu/user.png";
            long linCompany = 1;
            if (employee != null)
            {
                attName = employee.AttName;
                attSurname = employee.AttSurname;
                attPhotoMenu = employee.AttPhotoMenu;
                linCompany = employee.LinCompany;
            }
            var authInfo = ObtenerPrimerEquipoAutorizado(userSystem);
            var isCadDev = ObtenerIsCadDeveloper(userSystem);

            var companies = db.TSql_Company.Where(u => u.BitIsDeleted == false).ToList();
            if (employee != null && !companies.Any(c => c.SysObjectID == employee.LinCompany))
            {
                var currentCompany = db.TSql_Company.FirstOrDefault(c => c.SysObjectID == employee.LinCompany);
                if (currentCompany != null)
                {
                    companies.Add(currentCompany);
                }
            }
            ViewBag.LinCompany = new SelectList(companies, "SysObjectID", "TextLabel", linCompany);

            EmployeeViewModel Model = new EmployeeViewModel
            {
                AttName = attName,
                AttSurname = attSurname,
                userSystem = userVscad,
                LinAspNetUsert = userSystem,
                AttPassAspNetUsert = passVscad,
                LinCompany = linCompany,
                LinBusiness = employee != null ? employee.LinBusiness : 1,
                AttPhotoMenu = attPhotoMenu,
                DeviceId = authInfo.DeviceId,
                DeviceName = authInfo.MachineName,
                DeviceAllowed = authInfo.Allowed ?? true,
                IsCadDeveloper = isCadDev,
                EmployeeID = employee?.SysObjectID ?? 0,
                IsEdit = isEdit,
            };
            LoadRoleOptions(Model, userSystem);

            return View(Model);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult Create_Employee([Bind(Include = "AttName, AttSurname, AttPhoto,AttPhotoMenu, LinCompany, LinBusiness, LinAspNetUsert, AttPassAspNetUsert, userSystem, DeviceId, DeviceName, DeviceAllowed, IsCadDeveloper, EmployeeID, IsEdit")] EmployeeViewModel model, HttpPostedFileBase file1)
        {
            return SaveEmployee(model, file1, false);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult Update_Employee([Bind(Include = "AttName, AttSurname, AttPhoto,AttPhotoMenu, LinCompany, LinBusiness, LinAspNetUsert, AttPassAspNetUsert, userSystem, DeviceId, DeviceName, DeviceAllowed, IsCadDeveloper, EmployeeID, IsEdit")] EmployeeViewModel model, HttpPostedFileBase file1)
        {
            return SaveEmployee(model, file1, true);
        }

        private ActionResult SaveEmployee(EmployeeViewModel model, HttpPostedFileBase file1, bool forceEdit)
        {
            try
            {
                var iTComeFrom = Session["ItComeFrom"] as string ?? "";
                var changeFoto = true;
                long employeeId = 0;

                if (model.EmployeeID > 0) employeeId = model.EmployeeID;
                if (employeeId <= 0) long.TryParse(Session["EmployeeID"]?.ToString(), out employeeId);
                var existing = db.TSql_Employee.FirstOrDefault(x => x.SysObjectID == employeeId);
                var isEdit = forceEdit || model.IsEdit || existing != null || string.Equals(iTComeFrom, "Edit_Employee", StringComparison.OrdinalIgnoreCase);
                if (existing != null && isEdit)
                {
                    var check = existing.AttPhotoMenu?.Length >= 35 ? existing.AttPhotoMenu.Substring(35) : "";
                    if (file1 == null) changeFoto = false;
                    else if (file1.FileName == check) changeFoto = false;
                }

                string userId = User.Identity.GetUserId();
                string nombreOriginal = "";
                string extensionOriginal = "";
                string rutaTemp = "";
                string rutaNew = "";
                if (changeFoto)
                {
                    rutaTemp = Server.MapPath("~") + @"\Files\RRHH\User\AttPhotoMenu\Temp\";
                    rutaNew = Server.MapPath("~") + @"\Files\RRHH\User\AttPhotoMenu\";

                    if (file1 != null && file1.ContentLength > 0)
                    {
                        nombreOriginal = Path.GetFileName(file1.FileName);
                        extensionOriginal = Path.GetExtension(file1.FileName);
                    }
                    else
                    {
                        model.AttPhotoMenu = "../../Files/RRHH/User/AttPhotoMenu/User.png";
                    }
                    if (file1 != null && file1.ContentLength > 0)
                    {
                        Directory.CreateDirectory(rutaTemp);
                        Directory.CreateDirectory(rutaNew);
                        file1.SaveAs(Path.Combine(rutaTemp, "_" + nombreOriginal));
                        ImageHelper.RedimensionarImagen(rutaTemp, "_" + nombreOriginal, 100, 100, 0);
                        model.AttPhotoMenu = "../../Files/RRHH/User/AttPhotoMenu/Temp/__" + nombreOriginal;
                    }
                }

                TSql_Employee newEmployee = new TSql_Employee
                {
                    AttName = model.AttName,
                    AttSurname = model.AttSurname,
                    AttPhoto = model.AttPhoto,
                    AttPhotoMenu = model.AttPhotoMenu,
                    LinCompany = model.LinCompany,
                    LinBusiness = model.LinBusiness,
                    SysUpdateNumber = 1,
                    LinAspNetUsert = model.LinAspNetUsert,
                    AttPassAspNetUsert = model.AttPassAspNetUsert,
                    AttIsDeleted = false,
                    Linlanguage = 1,
                    LinCreatedBy = userId,
                    AttCreated = DateTime.UtcNow,
                    LinModifiedBy = userId,
                    AttLastModification = DateTime.UtcNow,
                };
                if (existing == null)
                {
                    db.TSql_Employee.Add(newEmployee);
                    db.SaveChanges();
                }
                if (changeFoto && file1 != null && file1.ContentLength > 0)
                {
                    newEmployee.AttPhotoMenu = "../../Files/RRHH/User/AttPhotoMenu/" + newEmployee.SysObjectID.ToString() + ".1" + extensionOriginal;
                    System.IO.File.Move(rutaTemp + @"\__" + nombreOriginal,
                        rutaNew + @"\" + newEmployee.SysObjectID.ToString() + ".1" + extensionOriginal);
                }

                TSql_DefaultDesign config = new TSql_DefaultDesign
                {
                    LinkAspNetUsers = model.LinAspNetUsert,
                    NumberClosingStartEndWall = 1,
                    NumberWallheigh = 1,
                    NumberwallWidth = 1,
                    NumberwallLength = 1,
                    LinkEnvironment = 2,
                    ExitingPanel2400 = true,
                    LinTapeInialEndWallIsLessThan300 = 1,
                    LinTapeInialEndWallIMoreThan300 = 1,
                    AddTapeWidthExactIfPossible = true,
                    IsSolutionCornerWithUniversalPanel = true,
                    OrbitControlsType = 1,
                    Ntimeschanged = 1,
                    LinkMadeBy = userId,
                    LinModifiedBy = userId,
                    AddChangeBy = userId,
                    AddDateMade = DateTime.UtcNow,
                    AddLastDateChange = DateTime.UtcNow,
                    BitIsDeleted = false,
                };
                if (!isEdit)
                {
                    db.TSql_DefaultDesign.Add(config);
                    db.SaveChanges();
                    UpsertPluginDeviceAuth(model, userId);
                    UpsertIsCadDeveloper(model.LinAspNetUsert, model.IsCadDeveloper);

                    TempData.Clear();
                    TempData["ToastType"] = "Act";
                    TempData["ToastTitle"] = Employee.ToastTitle_CreateEmployee;
                    TempData["ToastMessage"] = Employee.ToastMessage_EmployeeSaved;
                }
                if (isEdit && existing != null)
                {
                    existing.AttName = newEmployee.AttName;
                    existing.AttSurname = newEmployee.AttSurname;
                    existing.AttPhoto = newEmployee.AttPhoto;
                    if (changeFoto) existing.AttPhotoMenu = newEmployee.AttPhotoMenu;
                    existing.LinCompany = newEmployee.LinCompany;
                    existing.LinBusiness = newEmployee.LinBusiness;
                    existing.SysUpdateNumber = newEmployee.SysUpdateNumber;
                    existing.LinAspNetUsert = newEmployee.LinAspNetUsert;
                    if (!string.IsNullOrWhiteSpace(newEmployee.AttPassAspNetUsert))
                        existing.AttPassAspNetUsert = newEmployee.AttPassAspNetUsert;
                    existing.AttIsDeleted = false;
                    existing.Linlanguage = 1;
                    existing.LinModifiedBy = userId;
                    existing.AttLastModification = DateTime.UtcNow;
                    db.SaveChanges();
                    UpsertPluginDeviceAuth(model, userId);
                    UpsertIsCadDeveloper(model.LinAspNetUsert, model.IsCadDeveloper);
                    TempData.Clear();
                    TempData["ToastType"] = "Editar";
                    TempData["ToastTitle"] = Employee.ToastTitle_EditEmployee;
                    TempData["ToastMessage"] = Employee.ToastMessage_EmployeeUpdated;
                }
                RefreshUserChromeAfterCompanyChange(model.LinAspNetUsert);
                Session.Clear();
                return RedirectToAction("Index");
            }
            catch (Exception ex)
            {
                // Volver al formulario (la sesión conserva el usuario) mostrando la causa real.
                var inner = ex;
                while (inner.InnerException != null) inner = inner.InnerException;
                var msg = inner.Message;
                if (ex is System.Data.Entity.Validation.DbEntityValidationException dbv)
                    msg = string.Join("; ", dbv.EntityValidationErrors.SelectMany(v => v.ValidationErrors).Select(v => v.PropertyName + ": " + v.ErrorMessage));
                TempData["EmployeeSaveError"] = msg;
                TempData["passVscad"] = model?.AttPassAspNetUsert;
                return RedirectToAction("Create_Employee");
            }
        }

        /* ============================================================
           Roles del usuario (TSql_UserRole). Solo quien puede usar «Role»
           los ve y los cambia: evita que alguien se dé roles a sí mismo.
           ============================================================ */

        private void LoadRoleOptions(EmployeeViewModel model, string aspNetUserId)
        {
            try
            {
                model.CanManageRoles = !string.IsNullOrWhiteSpace(aspNetUserId)
                    && FunctionAccessService.TablesExist(db)
                    && FunctionAccessService.Can(User.Identity.GetUserId(), "Role");
            }
            catch
            {
                model.CanManageRoles = false;
            }
        }

        /* Vista «Roles del usuario»: asignados a la izquierda, disponibles a la derecha;
           se asignan o quitan arrastrando y se guarda en el momento. */

        [RequireFunction("Role")]
        public ActionResult AssignRoles(string id)
        {
            var user = string.IsNullOrWhiteSpace(id) ? null : db.AspNetUsers.FirstOrDefault(u => u.Id == id);
            if (user == null || !FunctionAccessService.TablesExist(db))
            {
                TempData["ToastType"] = "Error";
                TempData["ToastTitle"] = Security.Employee_AssignRoles_Title;
                TempData["ToastMessage"] = Security.Employee_AssignRoles_UserNotFound;
                return RedirectToAction("Index");
            }

            var employee = db.TSql_Employee.FirstOrDefault(e => e.LinAspNetUsert == id && !e.AttIsDeleted);
            var fullName = employee != null ? ((employee.AttName ?? "") + " " + (employee.AttSurname ?? "")).Trim() : "";
            ViewBag.EmployeeId = employee?.SysObjectID;
            return View(new SecurityUserRolesViewModel
            {
                UserId = user.Id,
                DisplayName = string.IsNullOrEmpty(fullName) ? user.UserName : fullName + " (" + user.UserName + ")"
            });
        }

        [OutputCache(Duration = 0, NoStore = true)]
        [RequireFunction("Role")]
        public JsonResult UserRolesData(string userId)
        {
            if (string.IsNullOrWhiteSpace(userId) || !FunctionAccessService.TablesExist(db)
                || !db.AspNetUsers.Any(u => u.Id == userId))
            {
                return Json(new { IsOk = false, Message = Security.Employee_AssignRoles_UserNotFound }, JsonRequestBehavior.AllowGet);
            }

            var assignedIds = new HashSet<long>(SecurityRepository.GetUserRoleIds(db, userId));
            var rows = SecurityRepository.ListRoles(db).Select(r => new
            {
                r.IdObject,
                TextLabel = r.TextLabel ?? "",
                TextCode = r.TextCode ?? "",
                TextDescription = r.TextDescription ?? "",
                r.Is_Active,
                r.Is_System,
                Assigned = assignedIds.Contains(r.IdObject)
            }).ToList();

            return Json(new
            {
                IsOk = true,
                Assigned = rows.Where(r => r.Assigned),
                Available = rows.Where(r => !r.Assigned && r.Is_Active)
            }, JsonRequestBehavior.AllowGet);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        [RequireFunction("Role")]
        public JsonResult AddUserRole(string userId, long roleId)
        {
            var user = string.IsNullOrWhiteSpace(userId) ? null : db.AspNetUsers.FirstOrDefault(u => u.Id == userId);
            if (user == null || !FunctionAccessService.TablesExist(db))
            {
                return Json(new { IsOk = false, Message = Security.Employee_AssignRoles_UserNotFound });
            }

            var role = SecurityRepository.GetRole(db, roleId);
            if (role == null || !role.Is_Active)
            {
                return Json(new { IsOk = false, Message = Security.Employee_UserRoles_RoleNotFound });
            }

            SecurityRepository.AddUserRole(db, user.Id, role.IdObject, IntranetAuditHelper.ResolveCurrentUserId(User));
            return Json(new { IsOk = true, Message = string.Format(Security.Employee_UserRoles_Added, role.TextLabel, user.UserName) });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        [RequireFunction("Role")]
        public JsonResult RemoveUserRole(string userId, long roleId)
        {
            var user = string.IsNullOrWhiteSpace(userId) ? null : db.AspNetUsers.FirstOrDefault(u => u.Id == userId);
            if (user == null || !FunctionAccessService.TablesExist(db))
            {
                return Json(new { IsOk = false, Message = Security.Employee_AssignRoles_UserNotFound });
            }

            var role = SecurityRepository.GetRole(db, roleId);
            if (role == null)
            {
                return Json(new { IsOk = false, Message = Security.Employee_UserRoles_RoleNotFound });
            }

            var currentUserId = IntranetAuditHelper.ResolveCurrentUserId(User);
            SecurityRepository.RemoveUserRole(db, user.Id, role.IdObject, currentUserId);

            /* Nadie se puede quitar a sí mismo el acceso a la gestión de roles. */
            if (string.Equals(user.Id, User.Identity.GetUserId(), StringComparison.Ordinal)
                && !FunctionAccessService.Can(user.Id, "Role"))
            {
                SecurityRepository.AddUserRole(db, user.Id, role.IdObject, currentUserId);
                return Json(new { IsOk = false, Message = Security.Employee_UserRoles_SelfLockout });
            }

            return Json(new { IsOk = true, Message = string.Format(Security.Employee_UserRoles_Removed, role.TextLabel, user.UserName) });
        }

        /// <summary>
        /// Tras crear/editar un empleado se invalida la cache de chrome del usuario
        /// afectado para que el proximo request relea empresa/plantilla/idioma.
        /// Si el empleado editado es el usuario actual, tambien se refresca la cookie
        /// de plantilla para que el login la vuelva a pintar correctamente.
        /// </summary>
        private void RefreshUserChromeAfterCompanyChange(string aspNetUserId)
        {
            if (string.IsNullOrWhiteSpace(aspNetUserId)) return;
            InvalidateUserChromeCache(aspNetUserId);
            var currentUserId = User.Identity.GetUserId();
            if (!string.IsNullOrEmpty(currentUserId)
                && string.Equals(currentUserId, aspNetUserId, StringComparison.Ordinal))
            {
                WritePlantillaChromeFromUser(aspNetUserId);
            }
        }

        /* ============================================================
           Plugin device auth (sin cambios funcionales)
           ============================================================ */

        private sealed class PluginDeviceAuthInfo
        {
            public string DeviceId { get; set; }
            public string MachineName { get; set; }
            public bool? Allowed { get; set; }
        }

        private bool ObtenerIsCadDeveloper(string aspNetUserId)
        {
            return PluginCadDeviceHelper.IsCadDeveloper(db, aspNetUserId);
        }

        private void UpsertIsCadDeveloper(string aspNetUserId, bool isCadDeveloper)
        {
            if (string.IsNullOrWhiteSpace(aspNetUserId))
                return;
            try
            {
                db.Database.ExecuteSqlCommand(
                    @"UPDATE dbo.TSql_Employee
                         SET Is_CadDeveloper = @p0
                       WHERE LinAspNetUsert = @p1 AND AttIsDeleted = 0",
                    isCadDeveloper ? 1 : 0,
                    aspNetUserId);
            }
            catch
            {
            }
        }

        private PluginDeviceAuthInfo ObtenerPrimerEquipoAutorizado(string aspNetUserId)
        {
            if (string.IsNullOrWhiteSpace(aspNetUserId)) return new PluginDeviceAuthInfo();
            if (!ExisteTablaPluginAuth()) return new PluginDeviceAuthInfo();

            const string sql = @"
SELECT TOP 1 DeviceId, MachineName, Allowed
FROM dbo.TSql_PluginDeviceAuth
WHERE LinAspNetUsert = @UserId
ORDER BY SysObjectID DESC";

            try
            {
                var row = db.Database.SqlQuery<PluginDeviceAuthInfo>(sql, new SqlParameter("@UserId", aspNetUserId)).FirstOrDefault();
                return row ?? new PluginDeviceAuthInfo();
            }
            catch
            {
                return new PluginDeviceAuthInfo();
            }
        }

        private bool UpsertPluginDeviceAuth(EmployeeViewModel model, string actorUserId)
        {
            if (model == null) return false;
            if (string.IsNullOrWhiteSpace(model.DeviceId)) return false;
            if (string.IsNullOrWhiteSpace(model.LinAspNetUsert)) return false;
            if (!ExisteTablaPluginAuth()) return false;

            const string sql = @"
IF EXISTS (SELECT 1 FROM dbo.TSql_PluginDeviceAuth WHERE DeviceId = @DeviceId)
BEGIN
    UPDATE dbo.TSql_PluginDeviceAuth
       SET LinAspNetUsert = @LinAspNetUsert,
           MachineName = @MachineName,
           Allowed = @Allowed,
           IsActive = @Allowed,
           IsRevoked = CASE WHEN @Allowed = 1 THEN 0 ELSE IsRevoked END,
           Estado = CASE WHEN @Allowed = 1 THEN 'Activo' ELSE 'Bloqueado' END,
           AttIsDeleted = 0,
           LinModifiedBy = @Actor,
           AttLastModification = GETUTCDATE()
     WHERE DeviceId = @DeviceId;
END
ELSE
BEGIN
    INSERT INTO dbo.TSql_PluginDeviceAuth
    (
        DeviceId, LinAspNetUsert, MachineName, UsuarioWindows, PluginVersion,
        Allowed, IsActive, IsRevoked, Estado, AttIsDeleted,
        LastCheckUtc, LinCreatedBy, AttCreated, LinModifiedBy, AttLastModification
    )
    VALUES
    (
        @DeviceId, @LinAspNetUsert, @MachineName, @UsuarioWindows, @PluginVersion,
        @Allowed, @Allowed, 0, CASE WHEN @Allowed = 1 THEN 'Activo' ELSE 'Bloqueado' END, 0,
        GETUTCDATE(), @Actor, GETUTCDATE(), @Actor, GETUTCDATE()
    );
END";

            var parameters = new List<SqlParameter>
            {
                new SqlParameter("@DeviceId", model.DeviceId),
                new SqlParameter("@LinAspNetUsert", model.LinAspNetUsert),
                new SqlParameter("@MachineName", (object)(model.DeviceName ?? string.Empty)),
                new SqlParameter("@UsuarioWindows", DBNull.Value),
                new SqlParameter("@PluginVersion", DBNull.Value),
                new SqlParameter("@Allowed", model.DeviceAllowed),
                new SqlParameter("@Actor", (object)(actorUserId ?? string.Empty))
            };

            try
            {
                db.Database.ExecuteSqlCommand(sql, parameters.ToArray());
                return true;
            }
            catch
            {
                return false;
            }
        }

        private bool ExisteTablaPluginAuth()
        {
            const string sql = @"
SELECT COUNT(1)
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = 'dbo'
  AND TABLE_NAME = 'TSql_PluginDeviceAuth'
  AND TABLE_TYPE = 'BASE TABLE'";

            try
            {
                return db.Database.SqlQuery<int>(sql).FirstOrDefault() > 0;
            }
            catch
            {
                return false;
            }
        }

        private void SendMail(MailModel _objModelMail)
        {
            if (!ModelState.IsValid)
                return;
            TandemMailClient.SendHtml(_objModelMail.To, _objModelMail.Subject, _objModelMail.Body);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                db.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
