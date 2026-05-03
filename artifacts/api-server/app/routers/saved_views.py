from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/saved-views", tags=["saved-views"])


@router.get("", response_model=list)
def list_saved_views(
    entity_type: Optional[str] = Query(None),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.SavedView).filter(models.SavedView.user_id == current_user.id)
    if entity_type:
        q = q.filter(models.SavedView.entity_type == entity_type)
    views = q.order_by(models.SavedView.created_at.asc()).all()
    return [_to_out(v) for v in views]


@router.post("", status_code=201)
def create_saved_view(
    body: schemas.CreateSavedViewBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    view = models.SavedView(
        user_id=current_user.id,
        entity_type=body.entityType,
        name=body.name,
        filters=body.filters,
    )
    db.add(view)
    db.commit()
    db.refresh(view)
    return _to_out(view)


@router.delete("/{id}", status_code=204)
def delete_saved_view(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    view = db.query(models.SavedView).filter(
        models.SavedView.id == id,
        models.SavedView.user_id == current_user.id,
    ).first()
    if not view:
        raise HTTPException(status_code=404, detail="View not found")
    db.delete(view)
    db.commit()


def _to_out(v: models.SavedView) -> dict:
    return {
        "id": v.id,
        "userId": v.user_id,
        "entityType": v.entity_type,
        "name": v.name,
        "filters": v.filters,
        "createdAt": v.created_at.isoformat(),
    }
