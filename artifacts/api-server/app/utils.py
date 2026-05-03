from datetime import datetime, timezone
from sqlalchemy.orm import Session
from . import models


def paginate(total: int, page: int, limit: int) -> dict:
    import math
    return {
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": math.ceil(total / limit) if total > 0 else 1,
    }


def generate_vendor_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(models.Vendor).count()
    return f"VEND-{year}-{str(count + 1).zfill(4)}"


def generate_task_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(models.Task).count()
    return f"TASK-{year}-{str(count + 1).zfill(4)}"


def create_audit_log(
    db: Session,
    entity_type: str,
    entity_id: int,
    action: str,
    user_id: int | None,
    description: str,
    old_value: dict | None = None,
    new_value: dict | None = None,
    ip_address: str | None = None,
):
    import json
    log = models.AuditLog(
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        user_id=user_id,
        description=description,
        old_value=json.dumps(old_value) if old_value else None,
        new_value=json.dumps(new_value) if new_value else None,
        ip_address=ip_address,
    )
    db.add(log)


def send_webhook(url: str, secret: str | None, event: str, payload: dict) -> bool:
    import json
    import urllib.request
    import urllib.error
    import hmac
    import hashlib
    from datetime import datetime, timezone

    body = json.dumps({"event": event, "timestamp": datetime.now(timezone.utc).isoformat(), "data": payload}).encode("utf-8")
    headers_dict = {"Content-Type": "application/json", "User-Agent": "VendoraFlow-Webhook/1.0"}
    if secret:
        sig = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        headers_dict["X-Vendora-Signature"] = f"sha256={sig}"
    req = urllib.request.Request(url, data=body, headers=headers_dict, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status < 300
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Webhook delivery failed to {url}: {e}")
        return False


def send_email_notification(settings, to_emails: list, subject: str, html_body: str) -> bool:
    from . import email_utils
    return email_utils.send_email(settings=settings, to_emails=to_emails, subject=subject, html_body=html_body)


def send_slack_notification(url: str, title: str, text: str, color: str = "#F59E0B") -> bool:
    import json, urllib.request
    payload = {
        "text": f"*{title}*\n{text}",
        "blocks": [
            {
                "type": "header",
                "text": {"type": "plain_text", "text": title, "emoji": True},
            },
            {
                "type": "section",
                "text": {"type": "mrkdwn", "text": text},
            },
            {
                "type": "context",
                "elements": [{"type": "mrkdwn", "text": "_Sent by VendoraFlow_"}],
            },
        ],
        "attachments": [{"color": color, "fallback": title}],
    }
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status < 300
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Slack notification failed: {e}")
        return False


def send_teams_notification(url: str, title: str, text: str, color: str = "F59E0B") -> bool:
    import json, urllib.request
    payload = {
        "@type": "MessageCard",
        "@context": "http://schema.org/extensions",
        "themeColor": color,
        "summary": title,
        "sections": [
            {
                "activityTitle": f"**{title}**",
                "activitySubtitle": "VendoraFlow",
                "activityText": text,
                "markdown": True,
            }
        ],
    }
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status < 300
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Teams notification failed: {e}")
        return False


def create_notification(
    db: Session,
    user_id: int,
    notif_type: str,
    title: str,
    message: str,
    entity_type: str | None = None,
    entity_id: int | None = None,
):
    notif = models.Notification(
        user_id=user_id,
        type=notif_type,
        title=title,
        message=message,
        entity_type=entity_type,
        entity_id=entity_id,
    )
    db.add(notif)
