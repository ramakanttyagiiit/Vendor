import secrets
import string
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user, hash_password, require_roles
from ..database import get_db
from ..utils import create_audit_log, paginate
from .. import email_utils

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=schemas.UserOut)
def get_me(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    dept_map = _get_dept_map(db)
    return _build_user_out(current_user, dept_map.get(current_user.department_id))


@router.get("/me/activity")
def get_my_activity(
    limit: int = Query(25, ge=1, le=100),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logs = db.query(models.AuditLog).filter(
        models.AuditLog.user_id == current_user.id
    ).order_by(models.AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "entityType": l.entity_type,
            "action": l.action,
            "description": l.description,
            "ipAddress": l.ip_address,
            "createdAt": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]


@router.get("/me/preferences", response_model=schemas.DigestPreferencesOut)
def get_my_preferences(current_user: models.User = Depends(get_current_user)):
    return {
        "digestFrequency": current_user.digest_frequency or "none",
        "digestDayOfWeek": current_user.digest_day_of_week,
        "digestLastSent": current_user.digest_last_sent.isoformat() if current_user.digest_last_sent else None,
    }


@router.patch("/me/preferences", response_model=schemas.DigestPreferencesOut)
def update_my_preferences(
    body: schemas.DigestPreferencesBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.digest_frequency = body.digestFrequency
    if body.digestDayOfWeek is not None:
        current_user.digest_day_of_week = body.digestDayOfWeek
    elif body.digestFrequency != "weekly":
        current_user.digest_day_of_week = None
    db.commit()
    db.refresh(current_user)
    return {
        "digestFrequency": current_user.digest_frequency or "none",
        "digestDayOfWeek": current_user.digest_day_of_week,
        "digestLastSent": current_user.digest_last_sent.isoformat() if current_user.digest_last_sent else None,
    }


@router.patch("/me", response_model=schemas.UserOut)
def update_me(
    body: schemas.UpdateMeBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if body.name and body.name.strip():
        current_user.name = body.name.strip()
    db.commit()
    db.refresh(current_user)
    dept_map = _get_dept_map(db)
    return _build_user_out(current_user, dept_map.get(current_user.department_id))


@router.get("/online-count")
def get_online_count(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from datetime import datetime, timedelta, timezone
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=5)
    count = db.query(models.User).filter(
        models.User.last_seen >= cutoff,
        models.User.status == "active",
    ).count()
    return {"count": count}


@router.get("", response_model=schemas.UserListResponse)
def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    role: Optional[str] = None,
    department_id: Optional[int] = None,
    search: Optional[str] = None,
    online: Optional[bool] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from datetime import datetime, timedelta, timezone
    q = db.query(models.User)
    if role:
        q = q.filter(models.User.role == role)
    if department_id:
        q = q.filter(models.User.department_id == department_id)
    if search:
        q = q.filter(
            models.User.name.ilike(f"%{search}%") |
            models.User.email.ilike(f"%{search}%")
        )
    if online is True:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=5)
        q = q.filter(models.User.last_seen >= cutoff)
    total = q.count()
    users = q.offset((page - 1) * limit).limit(limit).all()
    dept_map = _get_dept_map(db)
    data = [_build_user_out(u, dept_map.get(u.department_id)) for u in users]
    return {"data": data, "meta": paginate(total, page, limit)}


@router.post("", response_model=schemas.UserOut, status_code=201)
def create_user(
    body: schemas.CreateUserBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    existing = db.query(models.User).filter(models.User.email == body.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = models.User(
        name=body.name,
        email=body.email,
        password_hash=hash_password(body.password),
        role=body.role,
        department_id=body.departmentId,
    )
    db.add(user)
    db.flush()
    create_audit_log(db, "user", user.id, "created", current_user.id, description=f"User {user.name} created")
    db.commit()
    db.refresh(user)
    dept_map = _get_dept_map(db)
    return _build_user_out(user, dept_map.get(user.department_id))


@router.post("/invite", response_model=schemas.UserOut, status_code=201)
def invite_user(
    body: schemas.InviteUserBody,
    request: Request,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    existing = db.query(models.User).filter(models.User.email == body.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    temp_pw = body.tempPassword or _generate_temp_password()
    user = models.User(
        name=body.name,
        email=body.email,
        password_hash=hash_password(temp_pw),
        role=body.role,
        department_id=body.departmentId,
        status="invited",
    )
    db.add(user)
    db.flush()
    notif = models.Notification(
        user_id=user.id,
        type="invite",
        title="Welcome to VendoraFlow",
        message=f"You have been invited. Your temporary password is: {temp_pw}",
        entity_type="user",
        entity_id=user.id,
    )
    db.add(notif)
    create_audit_log(db, "user", user.id, "invited", current_user.id,
                     description=f"User {user.name} invited")
    db.commit()
    db.refresh(user)

    # Send welcome email if SMTP is configured
    try:
        settings = db.query(models.AppSettings).first()
        if settings and settings.smtp_enabled and settings.smtp_host:
            base_url = str(request.base_url).rstrip("/")
            html = email_utils.invite_email_html(
                app_name=settings.app_name,
                name=user.name,
                email=user.email,
                temp_password=temp_pw,
            )
            email_utils.send_email(
                settings=settings,
                to_emails=[user.email],
                subject=f"You've been invited to {settings.app_name}",
                html_body=html,
            )
    except Exception as e:
        pass  # email failure is non-fatal

    dept_map = _get_dept_map(db)
    return _build_user_out(user, dept_map.get(user.department_id))


@router.get("/{id}", response_model=schemas.UserOut)
def get_user(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = _get_or_404(db, id)
    dept_map = _get_dept_map(db)
    return _build_user_out(user, dept_map.get(user.department_id))


@router.patch("/{id}", response_model=schemas.UserOut)
def update_user(
    id: int,
    body: schemas.UpdateUserBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    user = _get_or_404(db, id)
    for field, val in body.model_dump(exclude_none=True).items():
        snake = _camel_to_snake(field)
        setattr(user, snake, val)
    create_audit_log(db, "user", user.id, "updated", current_user.id,
                     description=f"User {user.name} updated")
    db.commit()
    db.refresh(user)
    dept_map = _get_dept_map(db)
    return _build_user_out(user, dept_map.get(user.department_id))


@router.delete("/{id}", status_code=204)
def delete_user(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    user = _get_or_404(db, id)
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete own account")
    db.delete(user)
    db.commit()


def _get_or_404(db: Session, id: int) -> models.User:
    user = db.query(models.User).filter(models.User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


def _get_dept_map(db: Session) -> dict:
    depts = db.query(models.Department).all()
    return {d.id: d for d in depts}


def _build_user_out(user: models.User, dept) -> schemas.UserOut:
    from datetime import datetime, timedelta, timezone
    now = datetime.now(timezone.utc)
    last_seen = user.last_seen
    is_online = (
        last_seen is not None and
        (now - (last_seen if last_seen.tzinfo else last_seen.replace(tzinfo=timezone.utc))) < timedelta(minutes=5)
    )
    return schemas.UserOut(
        id=user.id, name=user.name, email=user.email, role=user.role,
        departmentId=user.department_id,
        departmentName=dept.name if dept else None,
        status=user.status, avatarUrl=user.avatar_url, createdAt=user.created_at,
        lastLogin=user.last_login,
        lastSeen=user.last_seen,
        isOnline=is_online,
    )


def _generate_temp_password(length: int = 12) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$"
    return "".join(secrets.choice(alphabet) for _ in range(length))


def _camel_to_snake(name: str) -> str:
    import re
    s1 = re.sub('(.)([A-Z][a-z]+)', r'\1_\2', name)
    return re.sub('([a-z0-9])([A-Z])', r'\1_\2', s1).lower()
