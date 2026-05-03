import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import paginate

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("", response_model=schemas.AuditLogListResponse)
def list_audit_logs(
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team", "legal")),
    db: Session = Depends(get_db),
):
    q = db.query(models.AuditLog)
    if entity_type:
        q = q.filter(models.AuditLog.entity_type == entity_type)
    if entity_id:
        q = q.filter(models.AuditLog.entity_id == entity_id)
    if user_id:
        q = q.filter(models.AuditLog.user_id == user_id)
    if action:
        q = q.filter(models.AuditLog.action == action)
    total = q.count()
    logs = q.order_by(models.AuditLog.created_at.desc()).offset((page - 1) * limit).limit(limit).all()
    user_ids = list({l.user_id for l in logs if l.user_id})
    user_map = {}
    if user_ids:
        users = db.query(models.User).filter(models.User.id.in_(user_ids)).all()
        user_map = {u.id: u for u in users}
    data = [_to_out(l, user_map) for l in logs]
    return {"data": data, "meta": paginate(total, page, limit)}


def _to_out(l: models.AuditLog, user_map: dict) -> schemas.AuditLogOut:
    u = user_map.get(l.user_id) if l.user_id else None
    return schemas.AuditLogOut(
        id=l.id, entityType=l.entity_type, entityId=l.entity_id,
        action=l.action, userId=l.user_id,
        userName=u.name if u else None, userRole=u.role if u else None,
        oldValue=json.loads(l.old_value) if l.old_value else None,
        newValue=json.loads(l.new_value) if l.new_value else None,
        ipAddress=l.ip_address, description=l.description, createdAt=l.created_at,
    )
