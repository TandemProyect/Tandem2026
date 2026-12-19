using Desing.Models;
using System;
using System.Collections.Generic;
using System.Configuration;
using System.IO;
using System.Net;
using System.Net.Mail;
using System.Net.Mime;
using System.Threading.Tasks;
using System.Web;

namespace Desing.Services
{
    /// <summary>
    /// Envío de correo por SMTP de SmarterASP (atenko.net).
    /// En el sitio publicado: mail.atenko.net puerto 25.
    /// En local (IIS Express): puerto 587 con TLS.
    /// Contraseña: appSetting SMTP_Password (GoogleMaps.local.config o el fichero de secretos del servidor).
    /// </summary>
    public static class TandemMailClient
    {
        public static Task SendHtmlAsync(
            string to,
            string subject,
            string html,
            IList<Documents> documents = null)
        {
            if (string.IsNullOrWhiteSpace(to))
                throw new ArgumentException("Destinatario vacío.", nameof(to));

            return Task.Run(() => SendHtmlCore(to.Trim(), subject, html, documents));
        }

        public static void SendHtml(string to, string subject, string html)
        {
            SendHtmlAsync(to, subject, html).GetAwaiter().GetResult();
        }

        private static void SendHtmlCore(
            string to,
            string subject,
            string html,
            IList<Documents> documents)
        {
            var settings = SmtpMailConfig.Read();
            if (settings.EnableSsl)
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;

            using (var message = new MailMessage())
            {
                message.From = new MailAddress(settings.From, settings.FromName);
                message.To.Add(to);
                message.Subject = subject ?? "";
                message.SubjectEncoding = System.Text.Encoding.UTF8;
                message.BodyEncoding = System.Text.Encoding.UTF8;
                message.IsBodyHtml = true;

                var htmlBody = string.IsNullOrEmpty(html) ? " " : html;
                var inline = new List<LinkedResource>();
                var attachments = new List<Attachment>();

                if (documents != null)
                {
                    foreach (var item in documents)
                    {
                        if (item == null || string.IsNullOrWhiteSpace(item.Path) || !File.Exists(item.Path))
                            continue;

                        var mediaType = string.IsNullOrWhiteSpace(item.Type)
                            ? MediaTypeNames.Application.Octet
                            : item.Type;
                        var isInline = !string.IsNullOrWhiteSpace(item.ContentId)
                            || string.Equals(item.Disposition, Disposition.inline.ToString(), StringComparison.OrdinalIgnoreCase);

                        if (isInline)
                        {
                            var linked = new LinkedResource(item.Path, mediaType)
                            {
                                ContentId = string.IsNullOrWhiteSpace(item.ContentId)
                                    ? Path.GetFileNameWithoutExtension(item.Path)
                                    : item.ContentId,
                                TransferEncoding = TransferEncoding.Base64
                            };
                            inline.Add(linked);
                        }
                        else
                        {
                            var attachment = new Attachment(item.Path, mediaType);
                            if (!string.IsNullOrWhiteSpace(item.Filename))
                                attachment.Name = item.Filename;
                            attachments.Add(attachment);
                        }
                    }
                }

                if (inline.Count > 0)
                {
                    var view = AlternateView.CreateAlternateViewFromString(htmlBody, null, MediaTypeNames.Text.Html);
                    foreach (var linked in inline)
                        view.LinkedResources.Add(linked);
                    message.AlternateViews.Add(view);
                }
                else
                {
                    message.Body = htmlBody;
                }

                foreach (var attachment in attachments)
                    message.Attachments.Add(attachment);

                using (var client = new SmtpClient(settings.Host, settings.Port))
                {
                    client.DeliveryMethod = SmtpDeliveryMethod.Network;
                    client.EnableSsl = settings.EnableSsl;
                    client.UseDefaultCredentials = false;
                    client.Credentials = new NetworkCredential(settings.User, settings.Password);
                    client.Timeout = 30000;
                    client.Send(message);
                }
            }
        }
    }

    public static class SmtpMailConfig
    {
        public sealed class Settings
        {
            public string Host { get; set; }
            public int Port { get; set; }
            public bool EnableSsl { get; set; }
            public string User { get; set; }
            public string Password { get; set; }
            public string From { get; set; }
            public string FromName { get; set; }
        }

        public static Settings Read()
        {
            var local = IsLocalRequest();
            var host = FirstNonEmpty(
                ConfigurationManager.AppSettings["SMTP_Host"],
                "mail.atenko.net");
            // En 587/SSL el certificado es *.site4now.net; mail.atenko.net no valida.
            if (local)
            {
                host = FirstNonEmpty(
                    ConfigurationManager.AppSettings["SMTP_HostSsl"],
                    "mail5009.site4now.net");
            }
            var user = FirstNonEmpty(
                ConfigurationManager.AppSettings["SMTP_User"],
                ConfigurationManager.AppSettings["MAIL_From"],
                "noreply@atenko.net");
            var from = FirstNonEmpty(
                ConfigurationManager.AppSettings["MAIL_From"],
                user);
            var fromName = FirstNonEmpty(
                ConfigurationManager.AppSettings["MAIL_FromName"],
                "T Desing.net");
            var password = FirstNonEmpty(
                ConfigurationManager.AppSettings["SMTP_Password"],
                Environment.GetEnvironmentVariable("SMTP_PASSWORD"));

            if (string.IsNullOrWhiteSpace(password)
                || password.StartsWith("REPLACE_", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    "Falta SMTP_Password. Ponla en GoogleMaps.local.config (local) o en el fichero de secretos del sitio en SmarterASP.");
            }

            int port;
            if (!int.TryParse(ConfigurationManager.AppSettings["SMTP_Port"], out port) || port <= 0)
                port = local ? 587 : 25;
            if (local)
                port = 587;

            bool enableSsl;
            var sslRaw = (ConfigurationManager.AppSettings["SMTP_EnableSsl"] ?? "").Trim();
            if (local)
                enableSsl = true;
            else if (sslRaw.Length == 0)
                enableSsl = port == 465 || port == 587;
            else
                enableSsl = sslRaw == "1" || sslRaw.Equals("true", StringComparison.OrdinalIgnoreCase);

            return new Settings
            {
                Host = host.Trim(),
                Port = port,
                EnableSsl = enableSsl,
                User = user.Trim(),
                Password = password.Trim(),
                From = from.Trim(),
                FromName = fromName.Trim()
            };
        }

        private static bool IsLocalRequest()
        {
            try
            {
                var request = HttpContext.Current != null ? HttpContext.Current.Request : null;
                return request != null && request.IsLocal;
            }
            catch
            {
                return false;
            }
        }

        private static string FirstNonEmpty(params string[] values)
        {
            if (values == null)
                return "";
            foreach (var value in values)
            {
                if (!string.IsNullOrWhiteSpace(value))
                    return value.Trim();
            }
            return "";
        }
    }
}
