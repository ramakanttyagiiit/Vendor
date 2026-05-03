from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=schemas.DashboardSummary)
def get_dashboard_summary(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    total_vendors = db.query(models.Vendor).count()
    active_vendors = db.query(models.Vendor).filter(models.Vendor.approval_status == "approved").count()
    pending_onboarding = db.query(models.Vendor).filter(
        models.Vendor.approval_status.in_(["pending", "ops_review", "legal_review"])
    ).count()
    total_tasks = db.query(models.Task).count()
    open_tasks = db.query(models.Task).filter(
        models.Task.status.in_(["draft", "assigned", "in_progress", "submitted", "ops_review", "legal_review"])
    ).count()
    overdue_tasks = db.query(models.Task).filter(
        models.Task.due_date < now,
        models.Task.status.in_(["assigned", "in_progress", "submitted"])
    ).count()
    completed_today = db.query(models.Task).filter(
        models.Task.status.in_(["approved", "closed"]),
        models.Task.updated_at >= today_start,
    ).count()
    sla_breached = db.query(models.Task).filter(models.Task.sla_breached == True).count()
    pending_approvals = db.query(models.Task).filter(
        models.Task.status.in_(["submitted", "ops_review", "legal_review"])
    ).count()
    total_forms = db.query(models.Form).count()

    return schemas.DashboardSummary(
        totalVendors=total_vendors, activeVendors=active_vendors,
        pendingOnboarding=pending_onboarding, totalTasks=total_tasks,
        openTasks=open_tasks, overdueTasks=overdue_tasks,
        completedToday=completed_today, slaBreachedCount=sla_breached,
        pendingApprovals=pending_approvals, totalForms=total_forms,
    )


@router.get("/task-trends", response_model=list)
def get_task_trends(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    result = []
    for i in range(29, -1, -1):
        day = now - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)
        created = db.query(models.Task).filter(
            models.Task.created_at >= day_start, models.Task.created_at < day_end
        ).count()
        completed = db.query(models.Task).filter(
            models.Task.status.in_(["approved", "closed"]),
            models.Task.updated_at >= day_start, models.Task.updated_at < day_end
        ).count()
        rejected = db.query(models.Task).filter(
            models.Task.status == "rejected",
            models.Task.updated_at >= day_start, models.Task.updated_at < day_end
        ).count()
        result.append(schemas.TrendDataPoint(
            date=day_start.strftime("%Y-%m-%d"),
            created=created, completed=completed, rejected=rejected
        ))
    return result


@router.get("/sla-compliance", response_model=schemas.SlaComplianceReport)
def get_sla_compliance(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    closed = db.query(models.Task).filter(models.Task.status.in_(["approved", "closed"])).all()
    total = len(closed)
    breached = sum(1 for t in closed if t.sla_breached)
    on_time = total - breached
    overall = (on_time / total * 100) if total > 0 else 100.0

    depts = db.query(models.Department).all()
    by_dept = []
    for dept in depts:
        dept_tasks = [t for t in closed if t.department_id == dept.id]
        dept_total = len(dept_tasks)
        dept_breached = sum(1 for t in dept_tasks if t.sla_breached)
        dept_rate = ((dept_total - dept_breached) / dept_total * 100) if dept_total > 0 else 100.0
        by_dept.append(schemas.DeptComplianceItem(
            department=dept.name, complianceRate=round(dept_rate, 2), count=dept_total
        ))

    return schemas.SlaComplianceReport(
        overallComplianceRate=round(overall, 2),
        onTimeCount=on_time, breachedCount=breached,
        avgCompletionDays=0.0, byDepartment=by_dept,
    )


@router.get("/department-tasks", response_model=list)
def get_department_task_stats(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    depts = db.query(models.Department).all()
    result = []
    for dept in depts:
        tasks = db.query(models.Task).filter(models.Task.department_id == dept.id).all()
        pending = sum(1 for t in tasks if t.status in ("draft", "assigned"))
        in_progress = sum(1 for t in tasks if t.status in ("in_progress", "submitted", "ops_review", "legal_review"))
        completed = sum(1 for t in tasks if t.status in ("approved", "closed"))
        overdue = sum(1 for t in tasks if t.due_date and t.due_date.replace(tzinfo=timezone.utc) < now and t.status not in ("approved", "closed", "rejected"))
        result.append(schemas.DepartmentTaskStat(
            departmentId=dept.id, departmentName=dept.name,
            pending=pending, inProgress=in_progress,
            completed=completed, overdue=overdue,
        ))
    return result


@router.get("/recent-activity", response_model=list)
def get_recent_activity(
    limit: int = Query(10, ge=1, le=50),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logs = db.query(models.AuditLog).order_by(
        models.AuditLog.created_at.desc()
    ).limit(limit).all()
    user_ids = list({l.user_id for l in logs if l.user_id})
    user_map = {}
    if user_ids:
        users = db.query(models.User).filter(models.User.id.in_(user_ids)).all()
        user_map = {u.id: u for u in users}
    import json
    return [schemas.AuditLogOut(
        id=l.id, entityType=l.entity_type, entityId=l.entity_id,
        action=l.action, userId=l.user_id,
        userName=user_map.get(l.user_id, type("U", (), {"name": None})).name if l.user_id else None,
        userRole=user_map.get(l.user_id, type("U", (), {"role": None})).role if l.user_id else None,
        oldValue=json.loads(l.old_value) if l.old_value else None,
        newValue=json.loads(l.new_value) if l.new_value else None,
        ipAddress=l.ip_address, description=l.description, createdAt=l.created_at,
    ) for l in logs]


@router.get("/onboarding-progress")
def get_onboarding_progress(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    vendors = (
        db.query(models.Vendor)
        .filter(models.Vendor.approval_status.in_(["pending", "ops_review", "legal_review"]))
        .order_by(models.Vendor.created_at.asc())
        .limit(12)
        .all()
    )
    STEP_PROGRESS = {"ops": 15, "legal": 45, "finance": 75, "completed": 100}
    STEP_LABEL = {
        "ops": "Ops Review",
        "legal": "Legal Review",
        "finance": "Finance Review",
        "completed": "Approved",
    }
    STAGE_ORDER = ["ops", "legal", "finance"]

    result = []
    for v in vendors:
        step = v.approval_step or "ops"
        created = v.created_at.replace(tzinfo=timezone.utc) if v.created_at else now
        days_in_pipeline = (now - created).days
        step_idx = STAGE_ORDER.index(step) if step in STAGE_ORDER else 0
        result.append({
            "id": v.id,
            "vendorId": v.vendor_id,
            "companyName": v.company_name,
            "category": v.category or "new",
            "approvalStatus": v.approval_status,
            "approvalStep": step,
            "currentStepLabel": STEP_LABEL.get(step, step),
            "progressPct": STEP_PROGRESS.get(step, 15),
            "daysInPipeline": days_in_pipeline,
            "stepsCompleted": step_idx,
            "totalSteps": len(STAGE_ORDER),
        })
    return result


@router.get("/vendor-stats", response_model=schemas.VendorStats)
def get_vendor_stats(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    total = db.query(models.Vendor).count()
    new_count = db.query(models.Vendor).filter(models.Vendor.category == "new").count()
    existing = db.query(models.Vendor).filter(models.Vendor.category == "existing").count()
    preferred = db.query(models.Vendor).filter(models.Vendor.category == "preferred").count()
    blacklisted = db.query(models.Vendor).filter(models.Vendor.category == "blacklisted").count()
    pending = db.query(models.Vendor).filter(
        models.Vendor.approval_status.in_(["pending", "ops_review", "legal_review"])
    ).count()
    approved_this_month = db.query(models.Vendor).filter(
        models.Vendor.approval_status == "approved",
        models.Vendor.updated_at >= month_start,
    ).count()
    return schemas.VendorStats(
        total=total, newCount=new_count, existingCount=existing,
        preferredCount=preferred, blacklistedCount=blacklisted,
        pendingApproval=pending, approvedThisMonth=approved_this_month,
    )
