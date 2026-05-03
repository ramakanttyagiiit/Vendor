import logging
from datetime import datetime, timedelta
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import create_audit_log, generate_task_id

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/workflow-templates", tags=["workflow-templates"])


@router.get("", response_model=List[schemas.WorkflowTemplateOut])
def list_templates(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    templates = db.query(models.WorkflowTemplate).order_by(
        models.WorkflowTemplate.created_at.desc()
    ).all()
    return [_tmpl_out(t, db) for t in templates]


@router.post("", response_model=schemas.WorkflowTemplateOut, status_code=201)
def create_template(
    body: schemas.CreateWorkflowTemplateBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    t = models.WorkflowTemplate(
        name=body.name,
        description=body.description,
        is_active=True,
        created_by=current_user.id,
    )
    db.add(t)
    db.flush()
    for step_body in (body.steps or []):
        db.add(models.TemplateStep(
            template_id=t.id,
            title=step_body.title,
            description=step_body.description,
            step_order=step_body.stepOrder,
            depends_on=step_body.dependsOn or [],
            assigned_role=step_body.assignedRole,
            due_offset_days=step_body.dueOffsetDays or 1,
        ))
    create_audit_log(db, "workflow_template", t.id, "created", current_user.id,
                     description=f"Workflow template '{body.name}' created")
    db.commit()
    db.refresh(t)
    return _tmpl_out(t, db)


@router.get("/{id}", response_model=schemas.WorkflowTemplateOut)
def get_template(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _tmpl_out(_get_or_404(db, id), db)


@router.patch("/{id}", response_model=schemas.WorkflowTemplateOut)
def update_template(
    id: int,
    body: schemas.UpdateWorkflowTemplateBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    t = _get_or_404(db, id)
    if body.name is not None:
        t.name = body.name
    if body.description is not None:
        t.description = body.description
    if body.isActive is not None:
        t.is_active = body.isActive
    create_audit_log(db, "workflow_template", t.id, "updated", current_user.id,
                     description=f"Workflow template '{t.name}' updated")
    db.commit()
    db.refresh(t)
    return _tmpl_out(t, db)


@router.delete("/{id}", status_code=204)
def delete_template(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    t = _get_or_404(db, id)
    db.query(models.TemplateStep).filter(
        models.TemplateStep.template_id == t.id
    ).delete()
    db.delete(t)
    create_audit_log(db, "workflow_template", t.id, "deleted", current_user.id,
                     description=f"Workflow template '{t.name}' deleted")
    db.commit()


@router.post("/{id}/steps", response_model=schemas.WorkflowTemplateOut, status_code=201)
def add_step(
    id: int,
    body: schemas.CreateTemplateStepBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    t = _get_or_404(db, id)
    db.add(models.TemplateStep(
        template_id=t.id,
        title=body.title,
        description=body.description,
        step_order=body.stepOrder,
        depends_on=body.dependsOn or [],
        assigned_role=body.assignedRole,
        due_offset_days=body.dueOffsetDays or 1,
    ))
    db.commit()
    db.refresh(t)
    return _tmpl_out(t, db)


@router.patch("/{id}/steps/{step_id}", response_model=schemas.WorkflowTemplateOut)
def update_step(
    id: int,
    step_id: int,
    body: schemas.UpdateTemplateStepBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    t = _get_or_404(db, id)
    step = db.query(models.TemplateStep).filter(
        models.TemplateStep.id == step_id,
        models.TemplateStep.template_id == id,
    ).first()
    if not step:
        raise HTTPException(status_code=404, detail="Step not found")
    if body.title is not None:
        step.title = body.title
    if body.description is not None:
        step.description = body.description
    if body.stepOrder is not None:
        step.step_order = body.stepOrder
    if body.dependsOn is not None:
        step.depends_on = body.dependsOn
    if body.assignedRole is not None:
        step.assigned_role = body.assignedRole
    if body.dueOffsetDays is not None:
        step.due_offset_days = body.dueOffsetDays
    db.commit()
    db.refresh(t)
    return _tmpl_out(t, db)


@router.delete("/{id}/steps/{step_id}", status_code=204)
def delete_step(
    id: int,
    step_id: int,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    step = db.query(models.TemplateStep).filter(
        models.TemplateStep.id == step_id,
        models.TemplateStep.template_id == id,
    ).first()
    if not step:
        raise HTTPException(status_code=404, detail="Step not found")
    db.delete(step)
    db.commit()


@router.post("/{id}/apply/{task_id}", response_model=schemas.ApplyTemplateOut)
def apply_template(
    id: int,
    task_id: int,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    t = _get_or_404(db, id)
    parent = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not parent:
        raise HTTPException(status_code=404, detail="Task not found")

    steps = db.query(models.TemplateStep).filter(
        models.TemplateStep.template_id == t.id
    ).order_by(models.TemplateStep.step_order).all()

    now = datetime.utcnow()
    created_subtasks = []
    step_to_subtask: dict = {}

    for step in steps:
        tid = generate_task_id(db)
        due = now + timedelta(days=step.due_offset_days)
        subtask = models.Task(
            task_id=tid,
            title=f"[{t.name}] {step.title}",
            description=step.description or "",
            status="draft",
            priority="medium",
            due_date=due,
            parent_task_id=parent.id,
            assigned_by_id=current_user.id,
            department_id=parent.department_id,
        )
        db.add(subtask)
        db.flush()
        step_to_subtask[step.id] = subtask.id
        created_subtasks.append(subtask)

    create_audit_log(
        db, "task", parent.id, "template_applied", current_user.id,
        description=f"Workflow template '{t.name}' applied — {len(created_subtasks)} subtask(s) created",
    )
    db.commit()

    return schemas.ApplyTemplateOut(
        templateId=t.id,
        templateName=t.name,
        parentTaskId=parent.id,
        subtasksCreated=len(created_subtasks),
        subtaskIds=[s.id for s in created_subtasks],
    )


def _get_or_404(db: Session, id: int) -> models.WorkflowTemplate:
    t = db.query(models.WorkflowTemplate).filter(models.WorkflowTemplate.id == id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    return t


def _tmpl_out(t: models.WorkflowTemplate, db: Session) -> schemas.WorkflowTemplateOut:
    steps = db.query(models.TemplateStep).filter(
        models.TemplateStep.template_id == t.id
    ).order_by(models.TemplateStep.step_order).all()
    return schemas.WorkflowTemplateOut(
        id=t.id, name=t.name, description=t.description,
        isActive=t.is_active,
        steps=[schemas.TemplateStepOut(
            id=s.id, templateId=s.template_id,
            title=s.title, description=s.description,
            stepOrder=s.step_order, dependsOn=s.depends_on or [],
            assignedRole=s.assigned_role,
            dueOffsetDays=s.due_offset_days,
        ) for s in steps],
        createdBy=t.created_by,
        createdAt=t.created_at,
    )
