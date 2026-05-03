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
