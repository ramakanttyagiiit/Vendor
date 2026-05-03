from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import create_notification, send_webhook, send_email_notification, send_slack_notification, send_teams_notification

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=schemas.NotificationListResponse)
def list_notifications(
    unread_only: Optional[bool] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.Notification).filter(models.Notification.user_id == current_user.id)
    if unread_only:
        q = q.filter(models.Notification.is_read == False)
    notifications = q.order_by(models.Notification.created_at.desc()).limit(100).all()
    unread_count = db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.is_read == False
    ).count()
    data = [_to_out(n) for n in notifications]
    return {"data": data, "unreadCount": unread_count}


@router.post("/{id}/read", response_model=schemas.NotificationOut)
def mark_notification_read(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = db.query(models.Notification).filter(
        models.Notification.id == id,
        models.Notification.user_id == current_user.id
    ).first()
    if not notif:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return _to_out(notif)


@router.post("/read-all", response_model=schemas.MessageResponse)
def mark_all_notifications_read(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read"}


@router.post("/check-expiry")
def check_expiry_now(
    days_ahead: int = 30,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    result = run_expiry_checks(db, days_ahead=days_ahead)
    return result


def run_expiry_checks(db: Session, days_ahead: int = 30) -> dict:
    from datetime import datetime, timezone, timedelta
    import logging
    logger = logging.getLogger(__name__)

    now = datetime.now(timezone.utc)
    deadline = now + timedelta(days=days_ahead)

    docs = (
        db.query(models.VendorDocument)
        .filter(
            models.VendorDocument.expiry_date.isnot(None),
            models.VendorDocument.expiry_date <= deadline,
            models.VendorDocument.expiry_date >= now,
        )
        .all()
    )

    webhook_cfgs = (
        db.query(models.WebhookConfig)
        .filter(models.WebhookConfig.is_enabled == True)
        .all()
    )
    app_settings = db.query(models.AppSettings).first()
    admins = (
        db.query(models.User)
        .filter(models.User.role.in_(["super_admin", "ops_team"]), models.User.status == "active")
        .all()
    )

    notified = 0
    webhooks_fired = 0

    for doc in docs:
        vendor = db.query(models.Vendor).filter(models.Vendor.id == doc.vendor_id).first()
        if not vendor:
            continue

        expiry_dt = doc.expiry_date
        if expiry_dt.tzinfo is None:
            expiry_dt = expiry_dt.replace(tzinfo=timezone.utc)
        days_left = (expiry_dt - now).days

        for admin in admins:
            existing = (
                db.query(models.Notification)
                .filter(
                    models.Notification.user_id == admin.id,
                    models.Notification.entity_id == doc.id,
                    models.Notification.type == "doc_expiry",
                )
                .first()
            )
            if existing:
                continue
            create_notification(
                db, admin.id,
                notif_type="doc_expiry",
                title=f"Document expiring: {doc.document_type}",
                message=f"{vendor.company_name}'s {doc.document_type} expires in {days_left} day(s) on {expiry_dt.strftime('%Y-%m-%d')}.",
                entity_type="vendor",
                entity_id=vendor.id,
            )
            notified += 1

            if app_settings and app_settings.smtp_enabled:
                html = f"""
<div style="font-family:sans-serif;max-width:480px;padding:24px;border:1px solid #e5e7eb;border-radius:8px;">
  <h2 style="font-size:18px;color:#111827;margin:0 0 12px;">Document Expiry Alert</h2>
  <p style="color:#374151;font-size:14px;">
    <strong>{vendor.company_name}</strong>'s document <strong>{doc.document_type}</strong>
    expires in <strong style="color:#ef4444;">{days_left} day(s)</strong> on {expiry_dt.strftime('%d %b %Y')}.
  </p>
  <p style="color:#6b7280;font-size:13px;">Please take action in VendoraFlow to renew or update this document.</p>
</div>"""
                send_email_notification(
                    app_settings, [admin.email],
                    subject=f"[VendoraFlow] Document Expiry: {doc.document_type} – {vendor.company_name}",
                    html_body=html,
                )

        webhook_payload = {
            "vendorId": vendor.id,
            "vendorName": vendor.company_name,
            "documentType": doc.document_type,
            "documentId": doc.id,
            "expiryDate": expiry_dt.isoformat(),
            "daysLeft": days_left,
        }
        for wh in webhook_cfgs:
            if "doc_expiry" in (wh.events or []):
                ok = send_webhook(wh.url, wh.secret, "doc_expiry", webhook_payload)
                if ok:
                    webhooks_fired += 1

        slack_msg = f"*{vendor.company_name}* — _{doc.document_type}_ expires in *{days_left} day(s)* ({expiry_dt.strftime('%d %b %Y')}). Please review."
        teams_msg = f"**{vendor.company_name}** — *{doc.document_type}* expires in **{days_left} day(s)** ({expiry_dt.strftime('%d %b %Y')}). Please review in VendoraFlow."

        if app_settings and app_settings.slack_webhook_url:
            send_slack_notification(app_settings.slack_webhook_url, "Document Expiry Alert", slack_msg, color="#EF4444")

        if app_settings and app_settings.ms_teams_webhook_url:
            send_teams_notification(app_settings.ms_teams_webhook_url, "Document Expiry Alert", teams_msg, color="EF4444")

    try:
        db.commit()
    except Exception as e:
        db.rollback()
        logger.error(f"run_expiry_checks commit error: {e}")

    return {"checked": len(docs), "notified": notified, "webhooksFired": webhooks_fired}


def _to_out(n: models.Notification) -> schemas.NotificationOut:
    return schemas.NotificationOut(
        id=n.id, userId=n.user_id, type=n.type, title=n.title,
        message=n.message, entityType=n.entity_type, entityId=n.entity_id,
        isRead=n.is_read, createdAt=n.created_at,
    )
