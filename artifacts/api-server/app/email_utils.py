import smtplib
import ssl
import csv
import io
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase
from email import encoders

logger = logging.getLogger(__name__)


def _build_msg(from_addr: str, from_name: str, to_emails: list, subject: str,
               html_body: str, attachments: list = None):
    msg = MIMEMultipart("mixed")
    msg["Subject"] = subject
    msg["From"] = f"{from_name} <{from_addr}>" if from_name else from_addr
    msg["To"] = ", ".join(to_emails)

    alt = MIMEMultipart("alternative")
    alt.attach(MIMEText(html_body, "html"))
    msg.attach(alt)

    if attachments:
        for filename, data, mime_type in attachments:
            main_type, sub_type = mime_type.split("/", 1)
            part = MIMEBase(main_type, sub_type)
            part.set_payload(data)
            encoders.encode_base64(part)
            part.add_header("Content-Disposition", f'attachment; filename="{filename}"')
            msg.attach(part)

    return msg


def send_email(settings, to_emails: list, subject: str, html_body: str,
               attachments: list = None) -> bool:
    if not settings or not getattr(settings, "smtp_enabled", False) or not getattr(settings, "smtp_host", None):
        logger.info("SMTP not configured or disabled — skipping email send")
        return False
    try:
        from_addr = settings.smtp_from_email or getattr(settings, "support_email", None) or "noreply@vendoraflow.com"
        from_name = getattr(settings, "smtp_from_name", None) or settings.app_name or "VendoraFlow"
        msg = _build_msg(from_addr, from_name, to_emails, subject, html_body, attachments)
        port = settings.smtp_port or 587
        use_tls = settings.smtp_use_tls if settings.smtp_use_tls is not None else True

        context = ssl.create_default_context()
        with smtplib.SMTP(settings.smtp_host, port, timeout=15) as server:
            server.ehlo()
            if use_tls:
                server.starttls(context=context)
                server.ehlo()
            if settings.smtp_username and settings.smtp_password:
                server.login(settings.smtp_username, settings.smtp_password)
            server.sendmail(from_addr, to_emails, msg.as_string())

        logger.info(f"Email sent to {to_emails}: {subject}")
        return True
    except Exception as e:
        logger.error(f"Email send failed: {e}")
        return False


def invite_email_html(app_name: str, name: str, email: str, temp_password: str) -> str:
    return f"""
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;background:#fff;padding:32px;border-radius:12px;border:1px solid #e5e7eb;">
  <div style="margin-bottom:24px;">
    <h1 style="font-size:22px;font-weight:700;color:#111827;margin:0 0 4px 0;">Welcome to {app_name}</h1>
    <p style="color:#6b7280;font-size:14px;margin:0;">You've been invited to join the team</p>
  </div>
  <p style="color:#374151;font-size:15px;">Hi <strong>{name}</strong>,</p>
  <p style="color:#374151;font-size:14px;line-height:1.6;">
    You've been invited to <strong>{app_name}</strong>. Use the credentials below to sign in for the first time.
  </p>
  <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;margin:20px 0;">
    <table style="width:100%;border-collapse:collapse;">
      <tr>
        <td style="padding:4px 0;color:#6b7280;font-size:13px;width:130px;">Email</td>
        <td style="padding:4px 0;color:#111827;font-size:13px;font-weight:600;">{email}</td>
      </tr>
      <tr>
        <td style="padding:4px 0;color:#6b7280;font-size:13px;">Temp Password</td>
        <td style="padding:4px 0;">
          <code style="background:#ede9fe;color:#6d28d9;padding:2px 8px;border-radius:4px;font-size:13px;font-weight:700;">{temp_password}</code>
        </td>
      </tr>
    </table>
  </div>
  <p style="color:#ef4444;font-size:13px;font-weight:500;">⚠ Please change your password after your first login.</p>
  <hr style="border:none;border-top:1px solid #f3f4f6;margin:24px 0;" />
  <p style="color:#9ca3af;font-size:12px;margin:0;">This is an automated message from {app_name}. Please do not reply.</p>
</div>
"""


def report_email_html(app_name: str, schedule_name: str, frequency: str, report_types: list) -> str:
    types_str = ", ".join(t.title() for t in report_types)
    return f"""
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;background:#fff;padding:32px;border-radius:12px;border:1px solid #e5e7eb;">
  <div style="margin-bottom:24px;">
    <h1 style="font-size:20px;font-weight:700;color:#111827;margin:0 0 4px 0;">Scheduled Report: {schedule_name}</h1>
    <p style="color:#6b7280;font-size:13px;margin:0;text-transform:capitalize;">{frequency} Report · {app_name}</p>
  </div>
  <p style="color:#374151;font-size:14px;line-height:1.6;">
    Your scheduled report has been generated and is attached to this email.
  </p>
  <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:14px 16px;margin:16px 0;">
    <p style="margin:0;color:#166534;font-size:13px;font-weight:600;">Included Reports</p>
    <p style="margin:4px 0 0 0;color:#15803d;font-size:13px;">{types_str}</p>
  </div>
  <hr style="border:none;border-top:1px solid #f3f4f6;margin:24px 0;" />
  <p style="color:#9ca3af;font-size:12px;margin:0;">
    To change your report schedule, go to Reports → Schedules in {app_name}.
  </p>
</div>
"""


def digest_email_html(app_name: str, user_name: str, notifications: list, frequency: str) -> str:
    freq_label = frequency.title()
    items_html = ""
    for n in notifications[:20]:
        items_html += f"""
  <tr>
    <td style="padding:10px 0;border-bottom:1px solid #f3f4f6;vertical-align:top;">
      <p style="margin:0 0 2px 0;font-size:13px;font-weight:600;color:#111827;">{n.get('title','')}</p>
      <p style="margin:0;font-size:12px;color:#6b7280;">{n.get('message','')}</p>
    </td>
  </tr>"""
    if not items_html:
        items_html = '<tr><td style="padding:16px 0;color:#6b7280;font-size:13px;text-align:center;">No new notifications since your last digest.</td></tr>'
    count = len(notifications)
    return f"""
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;background:#fff;padding:32px;border-radius:12px;border:1px solid #e5e7eb;">
  <div style="margin-bottom:24px;">
    <h1 style="font-size:20px;font-weight:700;color:#111827;margin:0 0 4px 0;">Your {freq_label} Digest</h1>
    <p style="color:#6b7280;font-size:13px;margin:0;">{app_name} · {count} notification{'s' if count != 1 else ''}</p>
  </div>
  <p style="color:#374151;font-size:14px;margin:0 0 16px 0;">Hi <strong>{user_name}</strong>, here's a summary of your recent notifications.</p>
  <table style="width:100%;border-collapse:collapse;">{items_html}</table>
  <hr style="border:none;border-top:1px solid #f3f4f6;margin:24px 0;" />
  <p style="color:#9ca3af;font-size:12px;margin:0;">
    To change your digest frequency, go to your <strong>Profile</strong> in {app_name}.
  </p>
</div>
"""


def build_csv_bytes(rows: list[list], headers: list[str]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    writer.writerows(rows)
    return buf.getvalue().encode("utf-8")
