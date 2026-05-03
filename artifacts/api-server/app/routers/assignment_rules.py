import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func as sqlfunc
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import create_audit_log

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/assignment-rules", tags=["assignment-rules"])


@router.get("", response_model=List[schemas.AssignmentRuleOut])
def list_rules(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rules = db.query(models.AssignmentRule).order_by(
        models.AssignmentRule.priority.desc(),
        models.AssignmentRule.created_at.desc(),
    ).all()
    return [_to_out(r) for r in rules]


@router.post("", response_model=schemas.AssignmentRuleOut, status_code=201)
def create_rule(
    body: schemas.CreateAssignmentRuleBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    r = models.AssignmentRule(
        name=body.name,
        rule_type=body.ruleType,
        conditions=body.conditions or {},
        user_pool=body.userPool,
        priority=body.priority or 0,
        is_active=True,
        created_by=current_user.id,
    )
    db.add(r)
    create_audit_log(db, "assignment_rule", 0, "created", current_user.id,
                     description=f"Assignment rule '{body.name}' created")
    db.commit()
    db.refresh(r)
    return _to_out(r)


@router.patch("/{id}", response_model=schemas.AssignmentRuleOut)
def update_rule(
    id: int,
    body: schemas.UpdateAssignmentRuleBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    r = _get_or_404(db, id)
    if body.name is not None:
        r.name = body.name
    if body.ruleType is not None:
        r.rule_type = body.ruleType
    if body.conditions is not None:
        r.conditions = body.conditions
    if body.userPool is not None:
        r.user_pool = body.userPool
    if body.priority is not None:
        r.priority = body.priority
    if body.isActive is not None:
        r.is_active = body.isActive
    create_audit_log(db, "assignment_rule", r.id, "updated", current_user.id,
                     description=f"Assignment rule '{r.name}' updated")
    db.commit()
    db.refresh(r)
    return _to_out(r)


@router.delete("/{id}", status_code=204)
def delete_rule(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    r = _get_or_404(db, id)
    db.delete(r)
    create_audit_log(db, "assignment_rule", r.id, "deleted", current_user.id,
                     description=f"Assignment rule '{r.name}' deleted")
    db.commit()


@router.post("/apply", response_model=schemas.AssignmentTestOut)
def apply_rules(
    body: schemas.ApplyAssignmentBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Find the best matching user for a hypothetical task using active rules."""
    rules = db.query(models.AssignmentRule).filter(
        models.AssignmentRule.is_active == True
    ).order_by(models.AssignmentRule.priority.desc()).all()

    for rule in rules:
        conds = rule.conditions or {}
        if conds.get("priority") and body.priority and conds["priority"] != body.priority:
            continue
        if conds.get("department_id") and body.departmentId and conds["department_id"] != body.departmentId:
            continue

        pool = rule.user_pool or []
        if not pool:
            continue

        if rule.rule_type == "round_robin":
            idx = rule.last_assigned_index % len(pool)
            assigned_id = pool[idx]
            rule.last_assigned_index = idx + 1
            db.commit()

        elif rule.rule_type == "load_balanced":
            task_counts = {}
            for uid in pool:
                cnt = db.query(models.Task).filter(
                    models.Task.status.notin_(["approved", "rejected", "completed"]),
                ).count()
                task_counts[uid] = cnt
            assigned_id = min(task_counts, key=task_counts.get)

        elif rule.rule_type == "skill_based":
            required_skills = set(conds.get("skills", []))
            best_uid = None
            for uid in pool:
                user = db.query(models.User).filter(models.User.id == uid).first()
                if user and user.role in required_skills:
                    best_uid = uid
                    break
            assigned_id = best_uid or (pool[0] if pool else None)
        else:
            assigned_id = pool[0] if pool else None

        if assigned_id:
            user = db.query(models.User).filter(models.User.id == assigned_id).first()
            return schemas.AssignmentTestOut(
                assignedUserId=assigned_id,
                assignedUserName=user.name if user else None,
                reason=f"Rule '{rule.name}' ({rule.rule_type})",
                ruleId=rule.id,
                ruleName=rule.name,
            )

    return schemas.AssignmentTestOut(
        assignedUserId=None,
        assignedUserName=None,
        reason="No matching active assignment rule found",
        ruleId=None,
        ruleName=None,
    )


def _get_or_404(db: Session, id: int) -> models.AssignmentRule:
    r = db.query(models.AssignmentRule).filter(models.AssignmentRule.id == id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Assignment rule not found")
    return r


def _to_out(r: models.AssignmentRule) -> schemas.AssignmentRuleOut:
    return schemas.AssignmentRuleOut(
        id=r.id, name=r.name, ruleType=r.rule_type,
        conditions=r.conditions or {},
        userPool=r.user_pool or [],
        priority=r.priority,
        isActive=r.is_active,
        createdBy=r.created_by,
        createdAt=r.created_at,
    )
