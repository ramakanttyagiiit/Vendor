from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import create_audit_log

router = APIRouter(prefix="/departments", tags=["departments"])


@router.get("", response_model=list)
def list_departments(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    depts = db.query(models.Department).order_by(models.Department.name).all()
    return [_to_out(d, db) for d in depts]


@router.post("", response_model=schemas.DepartmentOut, status_code=201)
def create_department(
    body: schemas.CreateDepartmentBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    existing = db.query(models.Department).filter(models.Department.name == body.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Department name already exists")
    dept = models.Department(name=body.name, head_id=body.headId)
    db.add(dept)
    db.flush()
    create_audit_log(db, "department", dept.id, "created", current_user.id,
                     description=f"Department '{dept.name}' created")
    db.commit()
    db.refresh(dept)
    return _to_out(dept, db)


@router.patch("/{id}", response_model=schemas.DepartmentOut)
def update_department(
    id: int,
    body: schemas.UpdateDepartmentBody,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    dept = _get_or_404(db, id)
    if body.name is not None:
        dept.name = body.name
    if body.headId is not None:
        dept.head_id = body.headId
    create_audit_log(db, "department", dept.id, "updated", current_user.id,
                     description=f"Department '{dept.name}' updated")
    db.commit()
    db.refresh(dept)
    return _to_out(dept, db)


@router.delete("/{id}", status_code=204)
def delete_department(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    dept = _get_or_404(db, id)
    db.delete(dept)
    db.commit()


def _get_or_404(db: Session, id: int) -> models.Department:
    d = db.query(models.Department).filter(models.Department.id == id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Department not found")
    return d


@router.get("/{id}/members")
def list_department_members(
    id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_or_404(db, id)
    users = db.query(models.User).filter(models.User.department_id == id).order_by(models.User.name).all()
    return [{"id": u.id, "name": u.name, "email": u.email, "role": u.role, "status": u.status} for u in users]


@router.post("/{id}/members", status_code=201)
def add_department_member(
    id: int,
    body: dict,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    dept = _get_or_404(db, id)
    user_id = body.get("userId")
    if not user_id:
        raise HTTPException(status_code=400, detail="userId is required")
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.department_id = id
    create_audit_log(db, "department", id, "member_added", current_user.id,
                     description=f"User '{user.name}' added to department '{dept.name}'")
    db.commit()
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role, "status": user.status}


@router.delete("/{id}/members/{user_id}", status_code=204)
def remove_department_member(
    id: int,
    user_id: int,
    current_user: models.User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    dept = _get_or_404(db, id)
    user = db.query(models.User).filter(models.User.id == user_id, models.User.department_id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found in this department")
    user.department_id = None
    create_audit_log(db, "department", id, "member_removed", current_user.id,
                     description=f"User '{user.name}' removed from department '{dept.name}'")
    db.commit()


def _to_out(d: models.Department, db: Session) -> schemas.DepartmentOut:
    count = db.query(models.User).filter(models.User.department_id == d.id).count()
    head = db.query(models.User).filter(models.User.id == d.head_id).first() if d.head_id else None
    return schemas.DepartmentOut(
        id=d.id, name=d.name, headId=d.head_id,
        headName=head.name if head else None,
        memberCount=count, createdAt=d.created_at,
    )
