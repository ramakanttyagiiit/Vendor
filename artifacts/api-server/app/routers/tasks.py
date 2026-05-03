from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db
from ..utils import create_audit_log, paginate, generate_task_id, create_notification

router = APIRouter(prefix="/tasks", tags=["tasks"])

OPEN_STATUSES = ("draft", "pending_vendor", "in_progress", "pending_ops", "ops_review", "legal_review")

STATUS_FLOW = {
    "pending_ops": "ops_review",
    "ops_review": "legal_review",
    "legal_review": "approved",
}

STAGE_LABELS = {
    "pending_ops": "Pending Ops",
    "ops_review": "Ops Review",
    "legal_review": "Legal Review",
}


@router.get("", response_model=schemas.TaskListResponse)
def list_tasks(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status: Optional[str] = None,
    priority: Optional[str] = None,
    vendor_id: Optional[int] = None,
    assigned_to_me: Optional[bool] = None,
    search: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.Task)
    if status:
        q = q.filter(models.Task.status == status)
    if priority:
        q = q.filter(models.Task.priority == priority)
    if assigned_to_me:
        q = q.filter(models.Task.assigned_by_id == current_user.id)
    if vendor_id:
        task_ids = db.query(models.TaskVendorAssignment.task_id).filter(
            models.TaskVendorAssignment.vendor_id == vendor_id
        ).subquery()
        q = q.filter(models.Task.id.in_(task_ids))
    if search:
        q = q.filter(
            models.Task.title.ilike(f"%{search}%") |
            models.Task.task_id.ilike(f"%{search}%")
        )
    total = q.count()
    tasks = q.order_by(models.Task.created_at.desc()).offset((page - 1) * limit).limit(limit).all()
    data = [_to_out(t, db) for t in tasks]
    return {"data": data, "meta": paginate(total, page, limit)}


@router.post("", response_model=schemas.TaskOut, status_code=201)
def create_task(
    body: schemas.CreateTaskBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task_id_str = generate_task_id(db)
    due = None
    if body.dueDate:
        try:
            due = datetime.fromisoformat(body.dueDate.replace("Z", "+00:00"))
        except ValueError:
            pass

    task = models.Task(
        task_id=task_id_str,
        title=body.title,
        description=body.description,
        priority=body.priority,
        due_date=due,
        form_id=body.formId,
        parent_task_id=body.parentTaskId,
        assigned_by_id=current_user.id,
        department_id=body.departmentId,
        sla_config_id=body.slaConfigId,
        status="draft",
    )
    db.add(task)
    db.flush()

    for vid in body.vendorIds:
        vendor = db.query(models.Vendor).filter(models.Vendor.id == vid).first()
        if not vendor:
            raise HTTPException(status_code=400, detail=f"Vendor {vid} not found")
        assignment = models.TaskVendorAssignment(task_id=task.id, vendor_id=vid)
        db.add(assignment)

    task.status = "pending_vendor"
    create_audit_log(db, "task", task.id, "created", current_user.id,
                     description=f"Task '{task.title}' ({task.task_id}) created and assigned to vendor")
    db.commit()
    db.refresh(task)
    return _to_out(task, db)


@router.get("/{id}", response_model=schemas.TaskOut)
def get_task(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    return _to_out(_get_or_404(db, id), db)


@router.patch("/{id}", response_model=schemas.TaskOut)
def update_task(
    id: int,
    body: schemas.UpdateTaskBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_or_404(db, id)
    updates = body.model_dump(exclude_none=True)
    field_map = {"slaConfigId": "sla_config_id", "departmentId": "department_id", "dueDate": "due_date"}
    for k, v in updates.items():
        snake = field_map.get(k, k)
        if snake == "due_date" and v:
            try:
                v = datetime.fromisoformat(str(v).replace("Z", "+00:00"))
            except ValueError:
                continue
        setattr(task, snake, v)
    create_audit_log(db, "task", task.id, "updated", current_user.id, description=f"Task '{task.title}' updated to status '{task.status}'")
    db.commit()
    db.refresh(task)
    if task.status == "closed" and task.parent_task_id:
        _check_auto_close_parent(db, task.parent_task_id, current_user)
    return _to_out(task, db)


@router.delete("/{id}", status_code=204)
def delete_task(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    task = _get_or_404(db, id)
    db.delete(task)
    db.commit()


@router.post("/{id}/submit", response_model=schemas.TaskOut)
def submit_task(
    id: int,
    body: schemas.SubmitTaskBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_or_404(db, id)
    if task.status not in ("pending_vendor", "in_progress"):
        raise HTTPException(status_code=400, detail=f"Cannot submit task in status '{task.status}'")
    task.status = "pending_ops"
    task.form_data = body.formData
    task.rejection_reason = None
    create_audit_log(db, "task", task.id, "submitted", current_user.id,
                     description=f"Task '{task.title}' submitted by {current_user.name} — pending ops review")
    _notify_ops_users(db, task, f"Vendor submitted task {task.task_id} — ready for your review")
    db.commit()
    db.refresh(task)
    return _to_out(task, db)


@router.post("/{id}/approve", response_model=schemas.TaskOut)
def approve_task(
    id: int,
    body: schemas.ApproveTaskBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_or_404(db, id)
    if task.status not in STATUS_FLOW:
        raise HTTPException(status_code=400, detail=f"Cannot approve task in status '{task.status}'")

    old_status = task.status
    new_status = STATUS_FLOW[task.status]
    task.status = new_status

    if body.assigneeId:
        task.assignee_id = body.assigneeId

    if new_status == "approved":
        _create_subtasks(task, current_user, db)

    stage_label = STAGE_LABELS.get(old_status, old_status.replace("_", " ").title())
    create_audit_log(db, "task", task.id, f"approved_{old_status}", current_user.id,
                     description=f"Task '{task.title}' approved at {stage_label} → {new_status.replace('_', ' ').title()} by {current_user.name}")

    _notify_role_users(db, task, new_status,
                       title=f"Task {task.task_id} advanced to {new_status.replace('_', ' ').title()}",
                       message=f"'{task.title}' approved by {current_user.name} and is now in {new_status.replace('_', ' ').title()} stage.")

    db.commit()
    db.refresh(task)
    return _to_out(task, db)


@router.post("/{id}/reject", response_model=schemas.TaskOut)
def reject_task(
    id: int,
    body: schemas.RejectBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_or_404(db, id)
    if task.status not in ("pending_ops", "ops_review", "legal_review"):
        raise HTTPException(status_code=400, detail=f"Cannot reject task in status '{task.status}'")

    old_status = task.status

    if old_status == "pending_ops":
        task.status = "pending_vendor"
        task.rejection_reason = body.reason
        _reset_portal_token(db, task.id)
        create_audit_log(db, "task", task.id, "rejected_to_vendor", current_user.id,
                         description=f"Task '{task.title}' rejected by {current_user.name} and sent back to vendor: {body.reason}")
        _notify_vendor_rejection(db, task, body.reason)
    else:
        task.status = "rejected"
        task.rejection_reason = body.reason
        create_audit_log(db, "task", task.id, "rejected", current_user.id,
                         description=f"Task '{task.title}' rejected at {old_status.replace('_', ' ').title()} by {current_user.name}: {body.reason}")

    db.commit()
    db.refresh(task)
    return _to_out(task, db)


@router.post("/{id}/close", response_model=schemas.TaskOut)
def close_task(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = _get_or_404(db, id)
    if task.status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail=f"Can only close approved or rejected tasks")
    task.status = "closed"
    create_audit_log(db, "task", task.id, "closed", current_user.id,
                     description=f"Task '{task.title}' closed by {current_user.name}")
    db.commit()
    db.refresh(task)
    return _to_out(task, db)


@router.post("/bulk", response_model=schemas.BulkResultOut)
def bulk_task_action(
    body: schemas.BulkTaskBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tasks = db.query(models.Task).filter(models.Task.id.in_(body.ids)).all()
    processed = 0
    failed = 0
    # Pre-fetch assignee once for reassign action to avoid per-task queries
    _reassign_user = None
    if body.action == "reassign" and body.value:
        try:
            _reassign_user = db.query(models.User).filter(models.User.id == int(body.value)).first()
        except (ValueError, TypeError):
            pass

    for task in tasks:
        try:
            ok = True
            if body.action == "delete":
                db.delete(task)
            elif body.action == "set_priority" and body.value:
                task.priority = body.value
            elif body.action == "set_status" and body.value:
                task.status = body.value
            elif body.action == "approve":
                if task.status not in STATUS_FLOW:
                    ok = False
                else:
                    old_status = task.status
                    new_status = STATUS_FLOW[task.status]
                    task.status = new_status
                    if new_status == "approved":
                        _create_subtasks(task, current_user, db)
                    stage_label = STAGE_LABELS.get(old_status, old_status.replace("_", " ").title())
                    create_audit_log(
                        db, "task", task.id, f"approved_{old_status}", current_user.id,
                        description=f"Task '{task.title}' bulk-approved at {stage_label} → "
                                    f"{new_status.replace('_', ' ').title()} by {current_user.name}",
                    )
            elif body.action == "reassign":
                if not _reassign_user:
                    ok = False
                else:
                    old_assignee = task.assignee_id
                    task.assignee_id = _reassign_user.id
                    create_audit_log(
                        db, "task", task.id, "updated", current_user.id,
                        description=f"Task '{task.title}' bulk-reassigned to {_reassign_user.name} by {current_user.name}",
                        old_value={"assigneeId": old_assignee},
                        new_value={"assigneeId": _reassign_user.id},
                    )
            elif body.action == "close":
                if task.status not in ("approved", "rejected"):
                    ok = False
                else:
                    task.status = "closed"
                    create_audit_log(
                        db, "task", task.id, "closed", current_user.id,
                        description=f"Task '{task.title}' bulk-closed by {current_user.name}",
                    )
            else:
                ok = False

            if ok:
                processed += 1
            else:
                failed += 1
        except Exception:
            failed += 1
    db.commit()
    return schemas.BulkResultOut(
        processed=processed, failed=failed,
        message=f"{processed} task{'s' if processed != 1 else ''} updated"
                + (f", {failed} skipped" if failed else ""),
    )


@router.get("/{id}/comments", response_model=list)
def list_task_comments(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _get_or_404(db, id)
    comments = db.query(models.TaskComment).filter(
        models.TaskComment.task_id == id
    ).order_by(models.TaskComment.created_at.asc()).all()
    user_ids = list({c.user_id for c in comments})
    users = {u.id: u for u in db.query(models.User).filter(models.User.id.in_(user_ids)).all()}
    return [schemas.TaskCommentOut(
        id=c.id, taskId=c.task_id, userId=c.user_id,
        userName=users.get(c.user_id, type("U", (), {"name": "Unknown"})).name,
        userRole=users.get(c.user_id, type("U", (), {"role": "unknown"})).role,
        content=c.content, mentions=c.mentions or [], createdAt=c.created_at
    ) for c in comments]


@router.post("/{id}/comments", response_model=schemas.TaskCommentOut, status_code=201)
def create_task_comment(
    id: int,
    body: schemas.CreateCommentBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_or_404(db, id)
    comment = models.TaskComment(
        task_id=id, user_id=current_user.id,
        content=body.content, mentions=body.mentions or [],
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    task_obj = db.query(models.Task).filter(models.Task.id == id).first()
    if task_obj and task_obj.assignee_id and task_obj.assignee_id != current_user.id:
        create_notification(
            db, task_obj.assignee_id,
            notif_type="task_comment",
            title=f"New comment on task {task_obj.task_id}",
            message=f"{current_user.name}: {body.content[:120]}{'...' if len(body.content) > 120 else ''}",
            entity_type="task",
            entity_id=id,
        )
        try:
            db.commit()
        except Exception:
            db.rollback()
    return schemas.TaskCommentOut(
        id=comment.id, taskId=comment.task_id, userId=comment.user_id,
        userName=current_user.name, userRole=current_user.role,
        content=comment.content, mentions=comment.mentions or [],
        createdAt=comment.created_at,
    )


@router.delete("/{id}/comments/{cid}", status_code=204)
def delete_task_comment(
    id: int,
    cid: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_or_404(db, id)
    comment = db.query(models.TaskComment).filter(
        models.TaskComment.id == cid,
        models.TaskComment.task_id == id,
    ).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.user_id != current_user.id and current_user.role not in ("super_admin", "admin"):
        raise HTTPException(status_code=403, detail="Cannot delete another user's comment")
    db.delete(comment)
    db.commit()


@router.get("/{id}/subtasks", response_model=list)
def list_subtasks(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _get_or_404(db, id)
    subtasks = db.query(models.Task).filter(models.Task.parent_task_id == id).all()
    return [_to_out(t, db) for t in subtasks]


@router.get("/{id}/audit", response_model=list)
def get_task_audit(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _get_or_404(db, id)
    logs = db.query(models.AuditLog).filter(
        models.AuditLog.entity_type == "task",
        models.AuditLog.entity_id == id,
    ).order_by(models.AuditLog.created_at.desc()).all()
    user_map = _get_user_map(db, [l.user_id for l in logs if l.user_id])
    return [_audit_out(l, user_map) for l in logs]


def _create_subtasks(task: models.Task, creator: models.User, db: Session):
    dept_names = ["Legal", "Security", "IT", "Finance"]
    depts = db.query(models.Department).filter(models.Department.name.in_(dept_names)).all()
    dept_map = {d.name: d for d in depts}
    for name in dept_names:
        dept = dept_map.get(name)
        if not dept:
            continue
        sub_id = generate_task_id(db)
        sub = models.Task(
            task_id=sub_id,
            title=f"{task.title} — {name} Review",
            description=f"Internal {name} department review sub-task for vendor onboarding task {task.task_id}",
            status="assigned",
            priority=task.priority,
            parent_task_id=task.id,
            assigned_by_id=creator.id,
            department_id=dept.id,
        )
        db.add(sub)
        db.flush()


def _check_auto_close_parent(db: Session, parent_id: int, current_user: models.User):
    siblings = db.query(models.Task).filter(models.Task.parent_task_id == parent_id).all()
    if not siblings:
        return
    all_closed = all(s.status == "closed" for s in siblings)
    if all_closed:
        parent = db.query(models.Task).filter(models.Task.id == parent_id).first()
        if parent and parent.status == "approved":
            parent.status = "closed"
            create_audit_log(db, "task", parent.id, "auto_closed", current_user.id,
                             description=f"Task '{parent.title}' auto-closed — all subtasks completed")
            db.commit()


def _reset_portal_token(db: Session, task_id: int):
    token = db.query(models.VendorPortalToken).filter(
        models.VendorPortalToken.task_id == task_id,
        models.VendorPortalToken.is_used == True,
    ).order_by(models.VendorPortalToken.created_at.desc()).first()
    if token:
        token.is_used = False


def _notify_ops_users(db: Session, task: models.Task, message: str):
    ops_users = db.query(models.User).filter(
        models.User.role.in_(["ops_team", "super_admin"]),
        models.User.status == "active",
    ).all()
    for u in ops_users:
        create_notification(
            db, u.id,
            notif_type="task_submitted",
            title=f"Task {task.task_id} awaiting ops review",
            message=message,
            entity_type="task",
            entity_id=task.id,
        )


def _notify_role_users(db: Session, task: models.Task, new_status: str, title: str, message: str):
    role_map = {
        "ops_review": ["ops_team", "super_admin"],
        "legal_review": ["legal", "super_admin"],
        "approved": ["super_admin", "admin"],
    }
    roles = role_map.get(new_status, ["super_admin"])
    users = db.query(models.User).filter(
        models.User.role.in_(roles),
        models.User.status == "active",
    ).all()
    for u in users:
        create_notification(
            db, u.id,
            notif_type="task_status_change",
            title=title,
            message=message,
            entity_type="task",
            entity_id=task.id,
        )


def _notify_vendor_rejection(db: Session, task: models.Task, reason: str):
    pass


def _to_out(t: models.Task, db: Session) -> schemas.TaskOut:
    assignments = db.query(models.TaskVendorAssignment).filter(
        models.TaskVendorAssignment.task_id == t.id
    ).all()
    vendor_ids = [a.vendor_id for a in assignments]
    vendors = db.query(models.Vendor).filter(models.Vendor.id.in_(vendor_ids)).all() if vendor_ids else []
    vendor_map = {v.id: v for v in vendors}

    form_name = None
    form_fields = None
    if t.form_id:
        form = db.query(models.Form).filter(models.Form.id == t.form_id).first()
        if form:
            form_name = form.name
            form_fields = form.fields

    assigned_by_name = None
    if t.assigned_by_id:
        u = db.query(models.User).filter(models.User.id == t.assigned_by_id).first()
        assigned_by_name = u.name if u else None

    assignee_name = None
    if t.assignee_id:
        u = db.query(models.User).filter(models.User.id == t.assignee_id).first()
        assignee_name = u.name if u else None

    dept_name = None
    if t.department_id:
        d = db.query(models.Department).filter(models.Department.id == t.department_id).first()
        dept_name = d.name if d else None

    remaining_hours = None
    if t.due_date and t.status not in ("approved", "closed", "rejected"):
        delta = t.due_date.replace(tzinfo=timezone.utc) - datetime.now(timezone.utc)
        remaining_hours = delta.total_seconds() / 3600

    return schemas.TaskOut(
        id=t.id, taskId=t.task_id, title=t.title, description=t.description,
        status=t.status, priority=t.priority, dueDate=t.due_date,
        formId=t.form_id, formName=form_name, formFields=form_fields,
        parentTaskId=t.parent_task_id,
        assignedById=t.assigned_by_id, assignedByName=assigned_by_name,
        assigneeId=t.assignee_id, assigneeName=assignee_name,
        departmentId=t.department_id, departmentName=dept_name,
        vendorIds=vendor_ids,
        vendorNames=[vendor_map[vid].company_name for vid in vendor_ids if vid in vendor_map],
        slaConfigId=t.sla_config_id,
        formData=t.form_data,
        rejectionReason=t.rejection_reason,
        slaBreached=t.sla_breached,
        slaRemainingHours=remaining_hours,
        createdAt=t.created_at, updatedAt=t.updated_at,
    )


def _get_or_404(db: Session, id: int) -> models.Task:
    t = db.query(models.Task).filter(models.Task.id == id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Task not found")
    return t


def _get_user_map(db: Session, user_ids: list) -> dict:
    if not user_ids:
        return {}
    users = db.query(models.User).filter(models.User.id.in_(user_ids)).all()
    return {u.id: u for u in users}


def _audit_out(l: models.AuditLog, user_map: dict) -> schemas.AuditLogOut:
    import json
    u = user_map.get(l.user_id) if l.user_id else None
    return schemas.AuditLogOut(
        id=l.id, entityType=l.entity_type, entityId=l.entity_id,
        action=l.action, userId=l.user_id,
        userName=u.name if u else None, userRole=u.role if u else None,
        oldValue=json.loads(l.old_value) if l.old_value else None,
        newValue=json.loads(l.new_value) if l.new_value else None,
        ipAddress=l.ip_address, description=l.description, createdAt=l.created_at,
    )
