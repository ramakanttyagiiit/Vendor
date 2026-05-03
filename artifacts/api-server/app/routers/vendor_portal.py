import uuid
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db
from ..utils import create_notification, send_webhook, send_email_notification, send_slack_notification, send_teams_notification

router = APIRouter(tags=["vendor-portal"])


@router.post("/vendors/{id}/portal-link")
def generate_portal_link(
    id: int,
    body: schemas.CreatePortalLinkBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    vendor = db.query(models.Vendor).filter(models.Vendor.id == id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")

    if body.taskId:
        task = db.query(models.Task).filter(models.Task.id == body.taskId).first()
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")

    token = str(uuid.uuid4()).replace("-", "")
    expires_at = datetime.now(timezone.utc) + timedelta(days=body.expiryDays or 7)

    portal_token = models.VendorPortalToken(
        vendor_id=id,
        token=token,
        form_id=body.formId,
        task_id=body.taskId,
        message=body.message,
        expires_at=expires_at,
        created_by=current_user.id,
    )
    db.add(portal_token)
    db.commit()
    db.refresh(portal_token)
    return {
        "token": token,
        "vendorId": id,
        "taskId": body.taskId,
        "expiresAt": expires_at.isoformat(),
        "portalUrl": f"/vendor-portal/{token}",
    }


@router.get("/portal/{token}")
def get_portal_info(token: str, db: Session = Depends(get_db)):
    pt = db.query(models.VendorPortalToken).filter(models.VendorPortalToken.token == token).first()
    if not pt:
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    if pt.is_used:
        raise HTTPException(status_code=410, detail="This link has already been used")
    now = datetime.now(timezone.utc)
    if pt.expires_at and pt.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=410, detail="This link has expired")

    vendor = db.query(models.Vendor).filter(models.Vendor.id == pt.vendor_id).first()
    form = None
    if pt.form_id:
        f = db.query(models.Form).filter(models.Form.id == pt.form_id).first()
        if f:
            form = {"id": f.id, "name": f.name, "description": f.description, "fields": f.fields}

    task_info = None
    if pt.task_id:
        t = db.query(models.Task).filter(models.Task.id == pt.task_id).first()
        if t:
            task_info = {
                "id": t.id,
                "taskId": t.task_id,
                "title": t.title,
                "description": t.description,
                "status": t.status,
                "rejectionReason": t.rejection_reason,
            }
            if not form and t.form_id:
                f = db.query(models.Form).filter(models.Form.id == t.form_id).first()
                if f:
                    form = {"id": f.id, "name": f.name, "description": f.description, "fields": f.fields}

    return {
        "vendorId": vendor.id,
        "vendorName": vendor.company_name,
        "contactPerson": vendor.contact_person,
        "email": vendor.email,
        "message": pt.message,
        "form": form,
        "task": task_info,
        "expiresAt": pt.expires_at.isoformat() if pt.expires_at else None,
    }


@router.post("/portal/{token}/submit")
def submit_portal_form(token: str, body: schemas.PortalSubmitBody, db: Session = Depends(get_db)):
    pt = db.query(models.VendorPortalToken).filter(models.VendorPortalToken.token == token).first()
    if not pt:
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    if pt.is_used:
        raise HTTPException(status_code=410, detail="This link has already been used")
    now = datetime.now(timezone.utc)
    if pt.expires_at and pt.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=410, detail="This link has expired")

    vendor = db.query(models.Vendor).filter(models.Vendor.id == pt.vendor_id).first()

    if body.contactPerson:
        vendor.contact_person = body.contactPerson
    if body.phone:
        vendor.phone = body.phone
    if body.address:
        vendor.address = body.address
    if body.pan:
        vendor.pan = body.pan
    if body.gst:
        vendor.gst = body.gst
    if body.bankName:
        vendor.bank_name = body.bankName
    if body.bankAccountNumber:
        vendor.bank_account_number = body.bankAccountNumber
    if body.bankIfsc:
        vendor.bank_ifsc = body.bankIfsc

    if body.formData:
        doc = models.VendorDocument(
            vendor_id=vendor.id,
            document_type="portal_submission",
            file_name=f"portal_submission_{now.strftime('%Y%m%d_%H%M%S')}.json",
            file_url="",
            status="pending",
        )
        db.add(doc)

    if pt.task_id:
        task = db.query(models.Task).filter(models.Task.id == pt.task_id).first()
        if task and task.status == "pending_vendor":
            task.status = "pending_ops"
            task.rejection_reason = None
            if body.formData:
                task.form_data = body.formData
            from ..utils import create_audit_log
            create_audit_log(db, "task", task.id, "submitted_via_portal", None,
                             description=f"Task '{task.title}' submitted via vendor portal by {vendor.company_name} — pending ops review")

    pt.is_used = True

    if pt.created_by:
        create_notification(
            db, pt.created_by,
            notif_type="portal_submission",
            title=f"Portal submission from {vendor.company_name}",
            message=f"{vendor.contact_person} has submitted their vendor details via the self-service portal.",
            entity_type="vendor", entity_id=vendor.id,
        )

    db.commit()

    webhook_payload = {
        "vendorId": vendor.id,
        "vendorName": vendor.company_name,
        "contactPerson": vendor.contact_person,
        "email": vendor.email,
        "submittedAt": now.isoformat(),
    }
    webhook_cfgs = db.query(models.WebhookConfig).filter(models.WebhookConfig.is_enabled == True).all()
    for wh in webhook_cfgs:
        if "portal_submission" in (wh.events or []):
            send_webhook(wh.url, wh.secret, "portal_submission", webhook_payload)

    app_settings = db.query(models.AppSettings).first()
    slack_msg = f"*{vendor.company_name}* ({vendor.contact_person}) has submitted their vendor details via the self-service portal. Review in VendoraFlow."
    teams_msg = f"**{vendor.company_name}** ({vendor.contact_person}) submitted vendor details via the self-service portal. Review in VendoraFlow."
    if app_settings and app_settings.slack_webhook_url:
        send_slack_notification(app_settings.slack_webhook_url, "New Portal Submission", slack_msg, color="#10B981")
    if app_settings and app_settings.ms_teams_webhook_url:
        send_teams_notification(app_settings.ms_teams_webhook_url, "New Portal Submission", teams_msg, color="10B981")

    if pt.created_by:
        creator = db.query(models.User).filter(models.User.id == pt.created_by).first()
        app_settings_for_email = db.query(models.AppSettings).first()
        if creator and app_settings_for_email and app_settings_for_email.smtp_enabled:
            html = f"""
<div style="font-family:sans-serif;max-width:480px;padding:24px;border:1px solid #e5e7eb;border-radius:8px;">
  <h2 style="font-size:18px;color:#111827;margin:0 0 12px;">Portal Submission Received</h2>
  <p style="color:#374151;font-size:14px;">
    <strong>{vendor.company_name}</strong> ({vendor.contact_person}) has submitted their vendor details via the self-service portal.
  </p>
  <p style="color:#6b7280;font-size:13px;">Review and verify the details in VendoraFlow.</p>
</div>"""
            send_email_notification(
                app_settings_for_email, [creator.email],
                subject=f"[VendoraFlow] Portal Submission: {vendor.company_name}",
                html_body=html,
            )

    return {"message": "Submission received. Thank you!"}
