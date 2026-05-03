from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import create_audit_log

router = APIRouter(prefix="/roles", tags=["roles"])

ALL_PERMISSION_KEYS = [
    "dashboard", "vendors", "tasks", "forms",
    "users", "reports", "departments", "audit",
    "notifications", "settings",
    "analytics", "escalation", "assignment_rules", "workflow_templates",
    "saved_views", "vendor_portal", "developer",
]

DEFAULT_ROLE_PERMISSIONS = {
    "super_admin": ALL_PERMISSION_KEYS,
    "ops_team": [
        "dashboard", "vendors", "tasks", "forms", "notifications",
        "analytics", "saved_views", "vendor_portal", "workflow_templates",
    ],
    "legal": [
        "dashboard", "tasks", "forms", "notifications",
        "analytics", "saved_views",
    ],
    "finance": [
        "dashboard", "vendors", "reports", "notifications",
        "analytics", "saved_views",
    ],
    "security": [
        "dashboard", "audit", "notifications",
        "analytics", "escalation",
    ],
    "it": [
        "dashboard", "settings", "notifications",
        "developer", "assignment_rules", "workflow_templates",
    ],
    "viewer": ["dashboard", "analytics"],
}


@router.get("", response_model=List[schemas.RoleOut])
def list_roles(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    roles = db.query(models.Role).order_by(models.Role.is_system.desc(), models.Role.name).all()
    return [_role_out(r, db) for r in roles]


@router.post("", response_model=schemas.RoleOut, status_code=201)
def create_role(
    body: schemas.CreateRoleBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    existing = db.query(models.Role).filter(models.Role.name == body.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Role name already exists")
    role = models.Role(
        name=body.name,
        display_name=body.displayName,
        description=body.description,
        is_system=False,
    )
    db.add(role)
    db.flush()
    for key in (body.permissions or []):
        if key in ALL_PERMISSION_KEYS:
            perm = models.RolePermission(role_name=role.name, permission_key=key, can_access=True)
            db.add(perm)
    create_audit_log(db, "role", role.id, "created", current_user.id,
                     description=f"Role '{role.name}' created")
    db.commit()
    db.refresh(role)
    return _role_out(role, db)


@router.patch("/{id}", response_model=schemas.RoleOut)
def update_role(
    id: int,
    body: schemas.UpdateRoleBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    role = _get_or_404(db, id)
    if body.displayName is not None:
        role.display_name = body.displayName
    if body.description is not None:
        role.description = body.description
    create_audit_log(db, "role", role.id, "updated", current_user.id,
                     description=f"Role '{role.name}' updated")
    db.commit()
    db.refresh(role)
    return _role_out(role, db)


@router.delete("/{id}", status_code=204)
def delete_role(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    role = _get_or_404(db, id)
    if role.is_system:
        raise HTTPException(status_code=400, detail="Cannot delete system roles")
    create_audit_log(db, "role", role.id, "deleted", current_user.id,
                     description=f"Role '{role.name}' deleted")
    db.query(models.RolePermission).filter(models.RolePermission.role_name == role.name).delete()
    db.delete(role)
    db.commit()


@router.get("/{id}/permissions", response_model=List[schemas.PermissionOut])
def get_role_permissions(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    role = _get_or_404(db, id)
    perms = db.query(models.RolePermission).filter(
        models.RolePermission.role_name == role.name
    ).all()
    perm_map = {p.permission_key: p.can_access for p in perms}
    return [
        schemas.PermissionOut(key=k, canAccess=perm_map.get(k, False))
        for k in ALL_PERMISSION_KEYS
    ]


@router.put("/{id}/permissions", response_model=List[schemas.PermissionOut])
def set_role_permissions(
    id: int,
    body: schemas.SetPermissionsBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    role = _get_or_404(db, id)
    db.query(models.RolePermission).filter(
        models.RolePermission.role_name == role.name
    ).delete()
    for key in ALL_PERMISSION_KEYS:
        can = key in body.permissions
        db.add(models.RolePermission(role_name=role.name, permission_key=key, can_access=can))
    create_audit_log(db, "role", role.id, "permissions_updated", current_user.id,
                     description=f"Permissions updated for role '{role.name}'")
    db.commit()
    return [
        schemas.PermissionOut(key=k, canAccess=k in body.permissions)
        for k in ALL_PERMISSION_KEYS
    ]


@router.get("/permissions/keys")
def get_permission_keys(current_user: models.User = Depends(get_current_user)):
    return ALL_PERMISSION_KEYS


def _get_or_404(db: Session, id: int) -> models.Role:
    role = db.query(models.Role).filter(models.Role.id == id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    return role


def _role_out(role: models.Role, db: Session) -> schemas.RoleOut:
    perms = db.query(models.RolePermission).filter(
        models.RolePermission.role_name == role.name,
        models.RolePermission.can_access == True
    ).all()
    return schemas.RoleOut(
        id=role.id, name=role.name, displayName=role.display_name,
        description=role.description, isSystem=role.is_system,
        permissions=[p.permission_key for p in perms],
        createdAt=role.created_at,
    )


def seed_default_roles(db):
    for role_name, allowed_keys in DEFAULT_ROLE_PERMISSIONS.items():
        try:
            existing = db.query(models.Role).filter(models.Role.name == role_name).first()
            if existing:
                continue
            display = role_name.replace("_", " ").title()
            role = models.Role(name=role_name, display_name=display, is_system=True)
            db.add(role)
            db.flush()
            for key in ALL_PERMISSION_KEYS:
                db.add(models.RolePermission(
                    role_name=role.name,
                    permission_key=key,
                    can_access=(key in allowed_keys),
                ))
            db.flush()
        except Exception:
            db.rollback()
