from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db
from ..utils import create_audit_log, paginate

router = APIRouter(prefix="/forms", tags=["forms"])


@router.get("", response_model=schemas.FormListResponse)
def list_forms(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    template_type: Optional[str] = None,
    search: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.Form)
    if template_type:
        q = q.filter(models.Form.template_type == template_type)
    if search:
        q = q.filter(models.Form.name.ilike(f"%{search}%"))
    total = q.count()
    forms = q.order_by(models.Form.updated_at.desc()).offset((page - 1) * limit).limit(limit).all()
    return {"data": [_to_out(f) for f in forms], "meta": paginate(total, page, limit)}


@router.post("", response_model=schemas.FormOut, status_code=201)
def create_form(
    body: schemas.CreateFormBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    form = models.Form(
        name=body.name,
        description=body.description,
        template_type=body.templateType,
        fields=body.fields,
        created_by=current_user.id,
    )
    db.add(form)
    db.flush()
    create_audit_log(db, "form", form.id, "created", current_user.id,
                     description=f"Form '{form.name}' created")
    db.commit()
    db.refresh(form)
    return _to_out(form)


@router.get("/{id}", response_model=schemas.FormOut)
def get_form(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    return _to_out(_get_or_404(db, id))


@router.patch("/{id}", response_model=schemas.FormOut)
def update_form(
    id: int,
    body: schemas.UpdateFormBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    form = _get_or_404(db, id)
    updates = body.model_dump(exclude_none=True)
    field_map = {"templateType": "template_type", "isPublished": "is_published"}
    for k, v in updates.items():
        snake = field_map.get(k, k)
        setattr(form, snake, v)
    form.version = form.version + 1
    create_audit_log(db, "form", form.id, "updated", current_user.id,
                     description=f"Form '{form.name}' updated to v{form.version}")
    db.commit()
    db.refresh(form)
    return _to_out(form)


@router.delete("/{id}", status_code=204)
def delete_form(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    form = _get_or_404(db, id)
    db.delete(form)
    db.commit()


@router.post("/{id}/publish", response_model=schemas.FormOut)
def publish_form(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    form = _get_or_404(db, id)
    form.is_published = True
    create_audit_log(db, "form", form.id, "published", current_user.id,
                     description=f"Form '{form.name}' v{form.version} published")
    db.commit()
    db.refresh(form)
    return _to_out(form)


def _get_or_404(db: Session, id: int) -> models.Form:
    f = db.query(models.Form).filter(models.Form.id == id).first()
    if not f:
        raise HTTPException(status_code=404, detail="Form not found")
    return f


def _to_out(f: models.Form) -> schemas.FormOut:
    return schemas.FormOut(
        id=f.id, name=f.name, description=f.description,
        templateType=f.template_type, version=f.version,
        isPublished=f.is_published, fields=f.fields or [],
        createdBy=f.created_by, createdAt=f.created_at, updatedAt=f.updated_at,
    )
