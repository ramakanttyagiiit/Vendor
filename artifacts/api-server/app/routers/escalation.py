import logging
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import create_audit_log, create_notification

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/escalation", tags=["escalation"])


@router.get("", response_model=List[schemas.EscalationMatrixOut])
def list_matrices(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    matrices = db.query(models.EscalationMatrix).order_by(
        models.EscalationMatrix.created_at.desc()
    ).all()
    return [_matrix_out(m, db) for m in matrices]


@router.post("", response_model=schemas.EscalationMatrixOut, status_code=201)
def create_matrix(
    body: schemas.CreateEscalationMatrixBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    m = models.EscalationMatrix(
        name=body.name,
        description=body.description,
        is_active=True,
        created_by=current_user.id,
    )
    db.add(m)
    db.flush()
    for level_body in (body.levels or []):
        db.add(models.EscalationLevel(
            matrix_id=m.id,
            level_number=level_body.levelNumber,
            threshold_hours=level_body.thresholdHours,
            label=level_body.label,
            assignee_user_ids=level_body.assigneeUserIds or [],
            notify_user_ids=level_body.notifyUserIds or [],
            action_type=level_body.actionType or "notify",
        ))
    create_audit_log(db, "escalation_matrix", m.id, "created", current_user.id,
                     description=f"Escalation matrix '{body.name}' created")
    db.commit()
    db.refresh(m)
    return _matrix_out(m, db)


@router.get("/{id}", response_model=schemas.EscalationMatrixOut)
def get_matrix(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _matrix_out(_get_or_404(db, id), db)


@router.patch("/{id}", response_model=schemas.EscalationMatrixOut)
def update_matrix(
    id: int,
    body: schemas.UpdateEscalationMatrixBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    m = _get_or_404(db, id)
    if body.name is not None:
        m.name = body.name
    if body.description is not None:
        m.description = body.description
    if body.isActive is not None:
        m.is_active = body.isActive
    create_audit_log(db, "escalation_matrix", m.id, "updated", current_user.id,
                     description=f"Escalation matrix '{m.name}' updated")
    db.commit()
    db.refresh(m)
    return _matrix_out(m, db)


@router.delete("/{id}", status_code=204)
def delete_matrix(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    m = _get_or_404(db, id)
    db.query(models.EscalationLevel).filter(
        models.EscalationLevel.matrix_id == m.id
    ).delete()
    db.delete(m)
    create_audit_log(db, "escalation_matrix", m.id, "deleted", current_user.id,
                     description=f"Escalation matrix '{m.name}' deleted")
    db.commit()


@router.post("/{id}/levels", response_model=schemas.EscalationMatrixOut, status_code=201)
def add_level(
    id: int,
    body: schemas.CreateEscalationLevelBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    m = _get_or_404(db, id)
    level = models.EscalationLevel(
        matrix_id=m.id,
        level_number=body.levelNumber,
        threshold_hours=body.thresholdHours,
        label=body.label,
        assignee_user_ids=body.assigneeUserIds or [],
        notify_user_ids=body.notifyUserIds or [],
        action_type=body.actionType or "notify",
    )
    db.add(level)
    db.commit()
    db.refresh(m)
    return _matrix_out(m, db)


@router.patch("/{id}/levels/{level_id}", response_model=schemas.EscalationMatrixOut)
def update_level(
    id: int,
    level_id: int,
    body: schemas.UpdateEscalationLevelBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    m = _get_or_404(db, id)
    level = db.query(models.EscalationLevel).filter(
        models.EscalationLevel.id == level_id,
        models.EscalationLevel.matrix_id == id,
    ).first()
    if not level:
        raise HTTPException(status_code=404, detail="Level not found")
    if body.levelNumber is not None:
        level.level_number = body.levelNumber
    if body.thresholdHours is not None:
        level.threshold_hours = body.thresholdHours
    if body.label is not None:
        level.label = body.label
    if body.assigneeUserIds is not None:
        level.assignee_user_ids = body.assigneeUserIds
    if body.notifyUserIds is not None:
        level.notify_user_ids = body.notifyUserIds
    if body.actionType is not None:
        level.action_type = body.actionType
    db.commit()
    db.refresh(m)
    return _matrix_out(m, db)


@router.delete("/{id}/levels/{level_id}", status_code=204)
def delete_level(
    id: int,
    level_id: int,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    level = db.query(models.EscalationLevel).filter(
        models.EscalationLevel.id == level_id,
        models.EscalationLevel.matrix_id == id,
    ).first()
    if not level:
        raise HTTPException(status_code=404, detail="Level not found")
    db.delete(level)
    db.commit()


@router.get("/overdue/tasks", response_model=List[schemas.OverdueTaskEscalationOut])
def get_overdue_tasks_with_escalation(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.utcnow()
    overdue = db.query(models.Task).filter(
        models.Task.status.notin_(["approved", "rejected", "completed"]),
        models.Task.due_date.isnot(None),
        models.Task.due_date < now,
    ).order_by(models.Task.due_date.asc()).limit(100).all()

    result = []
    matrices = db.query(models.EscalationMatrix).filter(
        models.EscalationMatrix.is_active == True
    ).all()

    for task in overdue:
        hours_overdue = int((now - task.due_date.replace(tzinfo=None)).total_seconds() / 3600)
        triggered_levels = []
        for matrix in matrices:
            levels = db.query(models.EscalationLevel).filter(
                models.EscalationLevel.matrix_id == matrix.id
            ).order_by(models.EscalationLevel.threshold_hours).all()
            for level in levels:
                if hours_overdue >= level.threshold_hours:
                    triggered_levels.append(schemas.TriggeredLevelOut(
                        matrixName=matrix.name,
                        levelNumber=level.level_number,
                        label=level.label,
                        thresholdHours=level.threshold_hours,
                        actionType=level.action_type,
                        assigneeUserIds=level.assignee_user_ids or [],
                        notifyUserIds=level.notify_user_ids or [],
                    ))
        result.append(schemas.OverdueTaskEscalationOut(
            taskId=task.id,
            taskRef=task.task_id,
            title=task.title,
            status=task.status,
            dueDate=task.due_date,
            hoursOverdue=hours_overdue,
            triggeredLevels=triggered_levels,
        ))
    return result


def run_escalation_checks(db: Session):
    """Called by APScheduler to fire notifications for overdue tasks."""
    now = datetime.utcnow()
    overdue = db.query(models.Task).filter(
        models.Task.status.notin_(["approved", "rejected", "completed"]),
        models.Task.due_date.isnot(None),
        models.Task.due_date < now,
    ).all()

    matrices = db.query(models.EscalationMatrix).filter(
        models.EscalationMatrix.is_active == True
    ).all()

    for task in overdue:
        hours_overdue = int((now - task.due_date.replace(tzinfo=None)).total_seconds() / 3600)
        for matrix in matrices:
            levels = db.query(models.EscalationLevel).filter(
                models.EscalationLevel.matrix_id == matrix.id,
                models.EscalationLevel.threshold_hours <= hours_overdue,
            ).order_by(models.EscalationLevel.threshold_hours.desc()).limit(1).all()
            for level in levels:
                all_users = list(set((level.assignee_user_ids or []) + (level.notify_user_ids or [])))
                for uid in all_users:
                    try:
                        create_notification(
                            db, uid, "escalation",
                            f"Escalation: {task.task_id}",
                            f"Task '{task.title}' is {hours_overdue}h overdue — {level.label} triggered.",
                            entity_type="task", entity_id=task.id,
                        )
                    except Exception:
                        pass
                create_audit_log(
                    db, "task", task.id, "escalated", None,
                    description=f"Task escalated to level {level.level_number} ({matrix.name}): {hours_overdue}h overdue",
                )
    try:
        db.commit()
    except Exception as e:
        logger.error(f"Escalation check failed: {e}")
        db.rollback()


def _get_or_404(db: Session, id: int) -> models.EscalationMatrix:
    m = db.query(models.EscalationMatrix).filter(models.EscalationMatrix.id == id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Matrix not found")
    return m


def _matrix_out(m: models.EscalationMatrix, db: Session) -> schemas.EscalationMatrixOut:
    levels = db.query(models.EscalationLevel).filter(
        models.EscalationLevel.matrix_id == m.id
    ).order_by(models.EscalationLevel.level_number).all()
    return schemas.EscalationMatrixOut(
        id=m.id, name=m.name, description=m.description,
        isActive=m.is_active,
        levels=[schemas.EscalationLevelOut(
            id=lv.id, matrixId=lv.matrix_id,
            levelNumber=lv.level_number, thresholdHours=lv.threshold_hours,
            label=lv.label,
            assigneeUserIds=lv.assignee_user_ids or [],
            notifyUserIds=lv.notify_user_ids or [],
            actionType=lv.action_type,
        ) for lv in levels],
        createdBy=m.created_by,
        createdAt=m.created_at,
    )
