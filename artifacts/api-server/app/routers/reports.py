import csv
import io
from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/summary", response_model=schemas.ReportSummary)
def get_report_summary(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    total_vendors = db.query(models.Vendor).count()
    approved_vendors = db.query(models.Vendor).filter(models.Vendor.approval_status == "approved").count()
    pending_vendors = db.query(models.Vendor).filter(models.Vendor.approval_status == "pending").count()
    rejected_vendors = db.query(models.Vendor).filter(models.Vendor.approval_status == "rejected").count()

    total_tasks = db.query(models.Task).count()
    completed_tasks = db.query(models.Task).filter(models.Task.status.in_(["approved", "closed"])).count()
    overdue_tasks = db.query(models.Task).filter(
        models.Task.due_date < datetime.utcnow(),
        models.Task.status.notin_(["approved", "closed", "rejected"])
    ).count()
    sla_breached = db.query(models.Task).filter(models.Task.sla_breached == True).count()

    completed = db.query(models.Task).filter(models.Task.status.in_(["approved", "closed"])).all()
    avg_days = 0.0
    if completed:
        durations = []
        for t in completed:
            if t.updated_at and t.created_at:
                diff = (t.updated_at - t.created_at).days
                durations.append(diff)
        avg_days = round(sum(durations) / len(durations), 1) if durations else 0.0

    total_audit = db.query(models.AuditLog).count()

    return schemas.ReportSummary(
        totalVendors=total_vendors,
        approvedVendors=approved_vendors,
        pendingVendors=pending_vendors,
        rejectedVendors=rejected_vendors,
        totalTasks=total_tasks,
        completedTasks=completed_tasks,
        overdueTasks=overdue_tasks,
        slaBreachedTasks=sla_breached,
        avgTaskCompletionDays=avg_days,
        totalAuditEvents=total_audit,
    )


@router.get("/export/vendors")
def export_vendors(
    status: Optional[str] = None,
    category: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.Vendor)
    if status:
        q = q.filter(models.Vendor.approval_status == status)
    if category:
        q = q.filter(models.Vendor.category == category)
    if date_from:
        q = q.filter(models.Vendor.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(models.Vendor.created_at <= datetime.fromisoformat(date_to))
    vendors = q.order_by(models.Vendor.created_at.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Vendor ID", "Company Name", "Contact Person", "Email", "Phone",
        "Category", "Approval Status", "PAN", "GST", "Bank Name",
        "Bank Account", "IFSC", "Created At"
    ])
    for v in vendors:
        writer.writerow([
            v.vendor_id, v.company_name, v.contact_person, v.email, v.phone,
            v.category, v.approval_status, v.pan or "", v.gst or "",
            v.bank_name or "", v.bank_account_number or "", v.bank_ifsc or "",
            v.created_at.strftime("%Y-%m-%d %H:%M") if v.created_at else "",
        ])
    output.seek(0)
    filename = f"vendors_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/export/tasks")
def export_tasks(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.Task)
    if status:
        q = q.filter(models.Task.status == status)
    if priority:
        q = q.filter(models.Task.priority == priority)
    if date_from:
        q = q.filter(models.Task.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(models.Task.created_at <= datetime.fromisoformat(date_to))
    tasks = q.order_by(models.Task.created_at.desc()).all()

    user_map = {u.id: u for u in db.query(models.User).all()}
    dept_map = {d.id: d for d in db.query(models.Department).all()}

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Task ID", "Title", "Status", "Priority", "Assigned By",
        "Department", "Due Date", "SLA Breached", "Created At", "Updated At"
    ])
    for t in tasks:
        assigned_by = user_map.get(t.assigned_by_id)
        dept = dept_map.get(t.department_id)
        writer.writerow([
            t.task_id, t.title, t.status, t.priority,
            assigned_by.name if assigned_by else "",
            dept.name if dept else "",
            t.due_date.strftime("%Y-%m-%d") if t.due_date else "",
            "Yes" if t.sla_breached else "No",
            t.created_at.strftime("%Y-%m-%d %H:%M") if t.created_at else "",
            t.updated_at.strftime("%Y-%m-%d %H:%M") if t.updated_at else "",
        ])
    output.seek(0)
    filename = f"tasks_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/export/audit")
def export_audit(
    entity_type: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.AuditLog)
    if entity_type:
        q = q.filter(models.AuditLog.entity_type == entity_type)
    if date_from:
        q = q.filter(models.AuditLog.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(models.AuditLog.created_at <= datetime.fromisoformat(date_to))
    logs = q.order_by(models.AuditLog.created_at.desc()).limit(5000).all()

    user_map = {u.id: u for u in db.query(models.User).all()}

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Entity Type", "Entity ID", "Action", "Description", "User", "IP Address", "Timestamp"])
    for l in logs:
        user = user_map.get(l.user_id) if l.user_id else None
        writer.writerow([
            l.id, l.entity_type, l.entity_id, l.action, l.description,
            user.name if user else "System",
            l.ip_address or "",
            l.created_at.strftime("%Y-%m-%d %H:%M") if l.created_at else "",
        ])
    output.seek(0)
    filename = f"audit_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
