from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import create_audit_log

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("/sso-config", response_model=schemas.SsoConfigOut)
def get_sso_config(db: Session = Depends(get_db)):
    settings = db.query(models.AppSettings).first()
    if not settings:
        settings = models.AppSettings()
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return schemas.SsoConfigOut(
        loginMode=settings.login_mode or "password",
        ssoEnabled=settings.sso_enabled or False,
        ssoProvider=settings.sso_provider,
        ssoClientId=settings.sso_client_id,
        ssoMetadataUrl=settings.sso_metadata_url,
        ssoRedirectUrl=settings.sso_redirect_url,
        appName=settings.app_name,
        logoUrl=settings.logo_url,
        landingQuoteText=settings.landing_quote_text,
        landingQuoteAuthor=settings.landing_quote_author,
        landingQuoteAuthorTitle=settings.landing_quote_author_title,
    )


@router.get("", response_model=schemas.AppSettingsOut)
def get_settings(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    settings = db.query(models.AppSettings).first()
    if not settings:
        settings = models.AppSettings()
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return _to_out(settings)


@router.patch("", response_model=schemas.AppSettingsOut)
def update_settings(
    body: schemas.UpdateSettingsBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    settings = db.query(models.AppSettings).first()
    if not settings:
        settings = models.AppSettings()
        db.add(settings)
        db.flush()
    field_map = {
        "appName": "app_name", "logoUrl": "logo_url", "faviconUrl": "favicon_url",
        "primaryColor": "primary_color", "secondaryColor": "secondary_color",
        "accentColor": "accent_color", "supportEmail": "support_email",
        "maxFileUploadMb": "max_file_upload_mb",
        "sessionTimeoutMinutes": "session_timeout_minutes",
        "loginMode": "login_mode", "ssoEnabled": "sso_enabled",
        "ssoProvider": "sso_provider", "ssoClientId": "sso_client_id",
        "ssoClientSecret": "sso_client_secret", "ssoMetadataUrl": "sso_metadata_url",
        "ssoRedirectUrl": "sso_redirect_url",
        "landingQuoteText": "landing_quote_text",
        "landingQuoteAuthor": "landing_quote_author",
        "landingQuoteAuthorTitle": "landing_quote_author_title",
        "powerbiEnabled": "powerbi_enabled", "powerbiWorkspaceId": "powerbi_workspace_id",
        "powerbiReportId": "powerbi_report_id", "powerbiEmbedUrl": "powerbi_embed_url",
        "powerbiAccessToken": "powerbi_access_token",
        "smtpEnabled": "smtp_enabled", "smtpHost": "smtp_host",
        "smtpPort": "smtp_port", "smtpUsername": "smtp_username",
        "smtpPassword": "smtp_password", "smtpFromEmail": "smtp_from_email",
        "smtpFromName": "smtp_from_name", "smtpUseTls": "smtp_use_tls",
        "slackWebhookUrl": "slack_webhook_url",
        "msTeamsWebhookUrl": "ms_teams_webhook_url",
    }
    for k, v in body.model_dump(exclude_none=True).items():
        snake = field_map.get(k, k)
        setattr(settings, snake, v)
    create_audit_log(db, "settings", settings.id, "updated", current_user.id,
                     description="Application settings updated")
    db.commit()
    db.refresh(settings)
    return _to_out(settings)


@router.post("/smtp/test")
def test_smtp(
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    from .. import email_utils
    settings = db.query(models.AppSettings).first()
    if not settings or not settings.smtp_host:
        raise HTTPException(status_code=400, detail="SMTP not configured")
    html = f"<p>This is a test email from <strong>{settings.app_name}</strong>. Your SMTP configuration is working correctly.</p>"
    sent = email_utils.send_email(
        settings=settings,
        to_emails=[current_user.email],
        subject=f"[{settings.app_name}] SMTP Test Email",
        html_body=html,
    )
    if sent:
        return {"message": f"Test email sent to {current_user.email}"}
    raise HTTPException(status_code=502, detail="Failed to send test email. Check SMTP settings.")


@router.get("/sla", response_model=list)
def list_sla_configs(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    configs = db.query(models.SlaConfig).order_by(models.SlaConfig.created_at.desc()).all()
    return [_sla_out(c) for c in configs]


@router.post("/sla", response_model=schemas.SlaConfigOut, status_code=201)
def create_sla_config(
    body: schemas.CreateSlaConfigBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    if body.isDefault:
        db.query(models.SlaConfig).filter(models.SlaConfig.is_default == True).update({"is_default": False})
    config = models.SlaConfig(
        name=body.name, config_type=body.configType,
        vendor_response_days=body.vendorResponseDays, ops_review_days=body.opsReviewDays,
        legal_review_days=body.legalReviewDays, subtask_days=body.subtaskDays,
        reminder_at_50_percent=body.reminderAt50Percent, reminder_at_80_percent=body.reminderAt80Percent,
        escalate_on_breach=body.escalateOnBreach, is_default=body.isDefault,
    )
    db.add(config)
    db.commit()
    db.refresh(config)
    return _sla_out(config)


@router.patch("/sla/{id}", response_model=schemas.SlaConfigOut)
def update_sla_config(
    id: int,
    body: schemas.UpdateSlaConfigBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    config = db.query(models.SlaConfig).filter(models.SlaConfig.id == id).first()
    if not config:
        raise HTTPException(status_code=404, detail="SLA config not found")
    field_map = {
        "vendorResponseDays": "vendor_response_days", "opsReviewDays": "ops_review_days",
        "legalReviewDays": "legal_review_days", "subtaskDays": "subtask_days",
        "reminderAt50Percent": "reminder_at_50_percent", "reminderAt80Percent": "reminder_at_80_percent",
        "escalateOnBreach": "escalate_on_breach", "isDefault": "is_default",
    }
    updates = body.model_dump(exclude_none=True)
    if updates.get("isDefault"):
        db.query(models.SlaConfig).filter(models.SlaConfig.id != id).update({"is_default": False})
    for k, v in updates.items():
        snake = field_map.get(k, k)
        setattr(config, snake, v)
    db.commit()
    db.refresh(config)
    return _sla_out(config)


@router.delete("/sla/{id}", status_code=204)
def delete_sla_config(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    config = db.query(models.SlaConfig).filter(models.SlaConfig.id == id).first()
    if not config:
        raise HTTPException(status_code=404, detail="SLA config not found")
    db.delete(config)
    db.commit()


@router.get("/cms/{page}")
def get_cms_content(
    page: str,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = db.query(models.AppSettings).first()
    if not s or not s.cms_data:
        return {"sections": [], "customSections": []}
    data = s.cms_data or {}
    return data.get(page, {"sections": [], "customSections": []})


@router.put("/cms/{page}")
def set_cms_content(
    page: str,
    body: dict,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    s = db.query(models.AppSettings).first()
    if not s:
        s = models.AppSettings()
        db.add(s)
        db.flush()
    current = dict(s.cms_data or {})
    current[page] = body
    s.cms_data = current
    create_audit_log(db, "settings", s.id, "cms_updated", current_user.id,
                     description=f"CMS content updated for page '{page}'")
    db.commit()
    db.refresh(s)
    return (s.cms_data or {}).get(page, {})


@router.post("/messaging/test")
def test_messaging(
    body: dict,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    from ..utils import send_slack_notification, send_teams_notification
    from fastapi import Body
    channel = body.get("channel")
    url = body.get("url", "").strip()
    if not url:
        raise HTTPException(status_code=400, detail="URL is required")

    test_title = "VendoraFlow Test Message"
    test_text = f"This is a test message from *VendoraFlow* sent by {current_user.email}. Your integration is working correctly."

    if channel == "slack":
        ok = send_slack_notification(url, test_title, test_text)
    elif channel == "teams":
        ok = send_teams_notification(url, test_title, test_text)
    else:
        raise HTTPException(status_code=400, detail="channel must be 'slack' or 'teams'")

    if ok:
        return {"message": f"Test message delivered to {channel.title()}"}
    raise HTTPException(status_code=502, detail=f"Failed to deliver test message to {channel.title()}. Check the webhook URL.")


@router.get("/webhook", response_model=list)
def list_webhooks(
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    webhooks = db.query(models.WebhookConfig).order_by(models.WebhookConfig.created_at.desc()).all()
    return [_webhook_out(w) for w in webhooks]


@router.post("/webhook", status_code=201)
def create_webhook(
    body: schemas.CreateWebhookBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    wh = models.WebhookConfig(
        url=body.url,
        secret=body.secret,
        events=body.events or [],
        is_enabled=True,
        created_by=current_user.id,
    )
    db.add(wh)
    db.commit()
    db.refresh(wh)
    create_audit_log(db, "webhook", wh.id, "created", current_user.id, f"Webhook created: {body.url}")
    db.commit()
    return _webhook_out(wh)


@router.patch("/webhook/{id}")
def update_webhook(
    id: int,
    body: schemas.UpdateWebhookBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    wh = db.query(models.WebhookConfig).filter(models.WebhookConfig.id == id).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Webhook not found")
    for field, attr in [("url", "url"), ("secret", "secret"), ("isEnabled", "is_enabled"), ("events", "events")]:
        val = getattr(body, field, None) if hasattr(body, field) else body.model_dump(exclude_none=True).get(field)
    updates = body.model_dump(exclude_none=True)
    if "url" in updates:
        wh.url = updates["url"]
    if "secret" in updates:
        wh.secret = updates["secret"]
    if "isEnabled" in updates:
        wh.is_enabled = updates["isEnabled"]
    if "events" in updates:
        wh.events = updates["events"]
    db.commit()
    db.refresh(wh)
    return _webhook_out(wh)


@router.delete("/webhook/{id}", status_code=204)
def delete_webhook(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    wh = db.query(models.WebhookConfig).filter(models.WebhookConfig.id == id).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Webhook not found")
    db.delete(wh)
    db.commit()


@router.post("/webhook/{id}/test")
def test_webhook(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    from ..utils import send_webhook
    wh = db.query(models.WebhookConfig).filter(models.WebhookConfig.id == id).first()
    if not wh:
        raise HTTPException(status_code=404, detail="Webhook not found")
    ok = send_webhook(wh.url, wh.secret, "test", {
        "message": "This is a test webhook from VendoraFlow",
        "sentBy": current_user.email,
    })
    if ok:
        return {"message": f"Test webhook delivered to {wh.url}"}
    raise HTTPException(status_code=502, detail=f"Failed to deliver webhook to {wh.url}")


def _webhook_out(w: models.WebhookConfig) -> dict:
    return {
        "id": w.id,
        "url": w.url,
        "secret": "•" * 8 if w.secret else None,
        "isEnabled": w.is_enabled,
        "events": w.events or [],
        "createdAt": w.created_at.isoformat() if w.created_at else None,
    }


def _to_out(s: models.AppSettings) -> schemas.AppSettingsOut:
    return schemas.AppSettingsOut(
        id=s.id, appName=s.app_name, logoUrl=s.logo_url, faviconUrl=s.favicon_url,
        primaryColor=s.primary_color, secondaryColor=s.secondary_color,
        accentColor=s.accent_color, theme=s.theme, supportEmail=s.support_email,
        maxFileUploadMb=s.max_file_upload_mb,
        sessionTimeoutMinutes=s.session_timeout_minutes,
        loginMode=s.login_mode or "password",
        ssoEnabled=s.sso_enabled or False,
        ssoProvider=s.sso_provider,
        ssoClientId=s.sso_client_id,
        ssoMetadataUrl=s.sso_metadata_url,
        ssoRedirectUrl=s.sso_redirect_url,
        landingQuoteText=s.landing_quote_text,
        landingQuoteAuthor=s.landing_quote_author,
        landingQuoteAuthorTitle=s.landing_quote_author_title,
        powerbiEnabled=s.powerbi_enabled or False,
        powerbiWorkspaceId=s.powerbi_workspace_id,
        powerbiReportId=s.powerbi_report_id,
        powerbiEmbedUrl=s.powerbi_embed_url,
        smtpEnabled=s.smtp_enabled or False,
        smtpHost=s.smtp_host,
        smtpPort=s.smtp_port,
        smtpUsername=s.smtp_username,
        smtpFromEmail=s.smtp_from_email,
        smtpFromName=s.smtp_from_name,
        smtpUseTls=s.smtp_use_tls if s.smtp_use_tls is not None else True,
        slackWebhookUrl=s.slack_webhook_url,
        msTeamsWebhookUrl=s.ms_teams_webhook_url,
        updatedAt=s.updated_at,
    )


def _sla_out(c: models.SlaConfig) -> schemas.SlaConfigOut:
    return schemas.SlaConfigOut(
        id=c.id, name=c.name, configType=c.config_type,
        vendorResponseDays=c.vendor_response_days, opsReviewDays=c.ops_review_days,
        legalReviewDays=c.legal_review_days, subtaskDays=c.subtask_days,
        reminderAt50Percent=c.reminder_at_50_percent, reminderAt80Percent=c.reminder_at_80_percent,
        escalateOnBreach=c.escalate_on_breach, isDefault=c.is_default,
        createdAt=c.created_at,
    )
