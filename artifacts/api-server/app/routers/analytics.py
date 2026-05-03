from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from .. import models
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/vendor-funnel")
def vendor_onboarding_funnel(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    statuses = ["pending", "ops_review", "legal_review", "approved", "rejected"]
    labels = {
        "pending": "Submitted",
        "ops_review": "Ops Review",
        "legal_review": "Legal Review",
        "approved": "Approved",
        "rejected": "Rejected",
    }
    result = []
    for s in statuses:
        count = db.query(models.Vendor).filter(models.Vendor.approval_status == s).count()
        result.append({"stage": labels[s], "status": s, "count": count})
    return result


@router.get("/task-velocity")
def task_velocity(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    result = []
    for i in range(11, -1, -1):
        week_start = (now - timedelta(weeks=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        week_end = week_start + timedelta(weeks=1)
        created = db.query(models.Task).filter(
            models.Task.created_at >= week_start, models.Task.created_at < week_end
        ).count()
        completed = db.query(models.Task).filter(
            models.Task.status.in_(["approved", "closed"]),
            models.Task.updated_at >= week_start, models.Task.updated_at < week_end
        ).count()
        rejected = db.query(models.Task).filter(
            models.Task.status == "rejected",
            models.Task.updated_at >= week_start, models.Task.updated_at < week_end
        ).count()
        label = week_start.strftime("W%U %b")
        result.append({"week": label, "created": created, "completed": completed, "rejected": rejected})
    return result


@router.get("/sla-trend")
def sla_trend(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    result = []
    for i in range(11, -1, -1):
        week_start = (now - timedelta(weeks=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        week_end = week_start + timedelta(weeks=1)
        closed = db.query(models.Task).filter(
            models.Task.status.in_(["approved", "closed"]),
            models.Task.updated_at >= week_start, models.Task.updated_at < week_end
        ).all()
        total = len(closed)
        breached = sum(1 for t in closed if t.sla_breached)
        on_time = total - breached
        rate = round((on_time / total * 100), 1) if total > 0 else 100.0
        label = week_start.strftime("W%U %b")
        result.append({"week": label, "complianceRate": rate, "onTime": on_time, "breached": breached, "total": total})
    return result


@router.get("/dept-performance")
def department_performance(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    depts = db.query(models.Department).all()
    result = []
    for dept in depts:
        tasks = db.query(models.Task).filter(models.Task.department_id == dept.id).all()
        total = len(tasks)
        if total == 0:
            continue
        completed = sum(1 for t in tasks if t.status in ("approved", "closed"))
        overdue = sum(1 for t in tasks if t.due_date and
                      t.due_date.replace(tzinfo=timezone.utc) < now and
                      t.status not in ("approved", "closed", "rejected"))
        breached = sum(1 for t in tasks if t.sla_breached)
        on_time = completed - sum(1 for t in tasks if t.status in ("approved", "closed") and t.sla_breached)
        completion_rate = round(completed / total * 100, 1)
        sla_rate = round((completed - breached) / completed * 100, 1) if completed > 0 else 100.0
        result.append({
            "departmentId": dept.id,
            "department": dept.name,
            "total": total,
            "completed": completed,
            "overdue": overdue,
            "completionRate": completion_rate,
            "slaComplianceRate": sla_rate,
        })
    return result


@router.get("/vendor-risk-overview")
def vendor_risk_overview(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    vendors = db.query(models.Vendor).all()
    low = medium = high = 0
    for v in vendors:
        score = _compute_risk_score(v, db)
        if score < 30:
            low += 1
        elif score < 60:
            medium += 1
        else:
            high += 1
    return {"low": low, "medium": medium, "high": high, "total": len(vendors)}


@router.get("/summary")
def analytics_summary(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    from datetime import datetime, timezone, timedelta

    total_vendors = db.query(models.Vendor).count()
    approved_vendors = db.query(models.Vendor).filter(models.Vendor.approval_status == "approved").count()
    pending_vendors = db.query(models.Vendor).filter(models.Vendor.approval_status == "pending").count()
    rejected_vendors = db.query(models.Vendor).filter(models.Vendor.approval_status == "rejected").count()

    total_tasks = db.query(models.Task).count()
    open_tasks = db.query(models.Task).filter(models.Task.status.in_(["pending", "in_progress", "under_review"])).count()
    completed_tasks = db.query(models.Task).filter(models.Task.status.in_(["approved", "closed"])).count()
    sla_breached = db.query(models.Task).filter(models.Task.sla_breached == True).count()
    overdue = db.query(models.Task).filter(
        models.Task.due_date < datetime.now(timezone.utc),
        ~models.Task.status.in_(["approved", "closed", "rejected"])
    ).count()

    total_users = db.query(models.User).filter(models.User.status == "active").count()
    total_docs = db.query(models.VendorDocument).count()

    now = datetime.now(timezone.utc)
    expiring_docs = db.query(models.VendorDocument).filter(
        models.VendorDocument.expiry_date.isnot(None),
        models.VendorDocument.expiry_date <= now + timedelta(days=30),
        models.VendorDocument.expiry_date >= now,
    ).count()

    category_rows = db.query(models.Vendor.category, func.count().label("cnt")).group_by(models.Vendor.category).all()
    categories = [{"category": r.category or "uncategorized", "count": r.cnt} for r in category_rows]

    status_rows = db.query(models.Task.status, func.count().label("cnt")).group_by(models.Task.status).all()
    task_statuses = [{"status": r.status, "count": r.cnt} for r in status_rows]

    priority_rows = db.query(models.Task.priority, func.count().label("cnt")).group_by(models.Task.priority).all()
    task_priorities = [{"priority": r.priority or "medium", "count": r.cnt} for r in priority_rows]

    return {
        "vendors": {
            "total": total_vendors,
            "approved": approved_vendors,
            "pending": pending_vendors,
            "rejected": rejected_vendors,
            "byCategory": categories,
        },
        "tasks": {
            "total": total_tasks,
            "open": open_tasks,
            "completed": completed_tasks,
            "slaBreached": sla_breached,
            "overdue": overdue,
            "byStatus": task_statuses,
            "byPriority": task_priorities,
        },
        "users": {"active": total_users},
        "documents": {"total": total_docs, "expiringSoon": expiring_docs},
    }


def _compute_risk_score(vendor: models.Vendor, db: Session) -> float:
    assignments = db.query(models.TaskVendorAssignment).filter(
        models.TaskVendorAssignment.vendor_id == vendor.id
    ).all()
    task_ids = [a.task_id for a in assignments]
    tasks = db.query(models.Task).filter(models.Task.id.in_(task_ids)).all() if task_ids else []
    total = len(tasks)
    rejected = sum(1 for t in tasks if t.status == "rejected")
    breached = sum(1 for t in tasks if t.sla_breached)
    rejection_rate = (rejected / total * 100) if total > 0 else 0.0
    breach_rate = (breached / total * 100) if total > 0 else 0.0
    doc_count = db.query(models.VendorDocument).filter(
        models.VendorDocument.vendor_id == vendor.id
    ).count()
    doc_completeness = min(100.0, doc_count * 20)
    score = rejection_rate * 0.4 + breach_rate * 0.4 + (100 - doc_completeness) * 0.2
    return round(min(100.0, score), 1)
