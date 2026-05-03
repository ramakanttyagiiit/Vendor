import csv
import io
import logging
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas
from ..auth import get_current_user, require_roles
from ..database import get_db
from ..utils import create_audit_log
from .. import email_utils

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/report-schedules", tags=["report-schedules"])


def _calc_next_run(frequency: str, day_of_week: Optional[int], day_of_month: Optional[int]) -> datetime:
    now = datetime.utcnow()
    if frequency == "daily":
        return (now + timedelta(days=1)).replace(hour=6, minute=0, second=0, microsecond=0)
    elif frequency == "weekly":
        dow = day_of_week if day_of_week is not None else 0
        days_ahead = dow - now.weekday()
        if days_ahead <= 0:
            days_ahead += 7
        return (now + timedelta(days=days_ahead)).replace(hour=6, minute=0, second=0, microsecond=0)
    elif frequency == "quarterly":
        month = now.month
        quarter_starts = [1, 4, 7, 10]
        next_q = next((m for m in quarter_starts if m > month), quarter_starts[0] + 12)
        year = now.year if next_q <= 12 else now.year + 1
        next_q = next_q % 12 or 12
        dom = day_of_month if day_of_month else 1
        return datetime(year, next_q, min(dom, 28), 6, 0, 0)
    return now + timedelta(days=1)


@router.get("", response_model=List[schemas.ReportScheduleOut])
def list_schedules(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    schedules = db.query(models.ReportSchedule).order_by(
        models.ReportSchedule.created_at.desc()
    ).all()
    return [_to_out(s) for s in schedules]


@router.post("", response_model=schemas.ReportScheduleOut, status_code=201)
def create_schedule(
    body: schemas.CreateReportScheduleBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    next_run = _calc_next_run(body.frequency, body.dayOfWeek, body.dayOfMonth)
    s = models.ReportSchedule(
        name=body.name,
        frequency=body.frequency,
        day_of_week=body.dayOfWeek,
        day_of_month=body.dayOfMonth,
        report_types=body.reportTypes,
        recipients=body.recipients,
        is_active=True,
        next_run_at=next_run,
        created_by=current_user.id,
    )
    db.add(s)
    create_audit_log(db, "report_schedule", 0, "created", current_user.id,
                     description=f"Report schedule '{body.name}' created")
    db.commit()
    db.refresh(s)
    return _to_out(s)


@router.patch("/{id}", response_model=schemas.ReportScheduleOut)
def update_schedule(
    id: int,
    body: schemas.UpdateReportScheduleBody,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    s = _get_or_404(db, id)
    if body.name is not None:
        s.name = body.name
    if body.frequency is not None:
        s.frequency = body.frequency
        s.next_run_at = _calc_next_run(body.frequency, body.dayOfWeek or s.day_of_week, body.dayOfMonth or s.day_of_month)
    if body.dayOfWeek is not None:
        s.day_of_week = body.dayOfWeek
    if body.dayOfMonth is not None:
        s.day_of_month = body.dayOfMonth
    if body.reportTypes is not None:
        s.report_types = body.reportTypes
    if body.recipients is not None:
        s.recipients = body.recipients
    if body.isActive is not None:
        s.is_active = body.isActive
    db.commit()
    db.refresh(s)
    return _to_out(s)


@router.delete("/{id}", status_code=204)
def delete_schedule(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    s = _get_or_404(db, id)
    create_audit_log(db, "report_schedule", s.id, "deleted", current_user.id,
                     description=f"Report schedule '{s.name}' deleted")
    db.delete(s)
    db.commit()


@router.post("/{id}/run", response_model=schemas.MessageResponse)
def run_schedule_now(
    id: int,
    current_user: models.User = Depends(require_roles("super_admin", "ops_team")),
    db: Session = Depends(get_db),
):
    s = _get_or_404(db, id)
    sent = _execute_schedule(s, db)
    msg = (f"Report sent to {len(s.recipients)} recipient(s)"
           if sent else "Report generated (email not sent — SMTP not configured)")
    create_audit_log(db, "report_schedule", s.id, "run", current_user.id,
                     description=f"Report schedule '{s.name}' manually triggered — {msg}")
    db.commit()
    return {"message": msg}


def run_due_schedules(db: Session):
    now = datetime.utcnow()
    due = db.query(models.ReportSchedule).filter(
        models.ReportSchedule.is_active == True,
        models.ReportSchedule.next_run_at <= now,
    ).all()
    for s in due:
        try:
            _execute_schedule(s, db)
            s.last_run_at = now
            s.next_run_at = _calc_next_run(s.frequency, s.day_of_week, s.day_of_month)
            db.commit()
        except Exception as e:
            logger.error(f"Schedule {s.id} run failed: {e}")
            db.rollback()


def _execute_schedule(s: models.ReportSchedule, db: Session) -> bool:
    from ..database import engine
    from sqlalchemy.orm import Session as Sess

    settings = db.query(models.AppSettings).first()
    if not s.recipients:
        return False

    attachments = []
    now_str = datetime.utcnow().strftime("%Y%m%d")

    for rtype in s.report_types:
        try:
            if rtype == "vendors":
                rows = db.query(models.Vendor).all()
                headers = ["Vendor ID", "Company", "Category", "Status", "Contact", "Email", "Phone", "Created"]
                data = [[v.vendor_id, v.company_name, v.category, v.approval_status,
                         v.contact_person, v.email, v.phone,
                         v.created_at.strftime("%Y-%m-%d") if v.created_at else ""] for v in rows]
                csv_bytes = email_utils.build_csv_bytes(data, headers)
                attachments.append((f"vendors_{now_str}.csv", csv_bytes, "text/csv"))

            elif rtype == "tasks":
                rows = db.query(models.Task).all()
                headers = ["Task ID", "Title", "Status", "Priority", "SLA Breached", "Due Date", "Created"]
                data = [[t.task_id, t.title, t.status, t.priority,
                         "Yes" if t.sla_breached else "No",
                         t.due_date.strftime("%Y-%m-%d") if t.due_date else "",
                         t.created_at.strftime("%Y-%m-%d") if t.created_at else ""] for t in rows]
                csv_bytes = email_utils.build_csv_bytes(data, headers)
                attachments.append((f"tasks_{now_str}.csv", csv_bytes, "text/csv"))

            elif rtype == "audit":
                rows = db.query(models.AuditLog).order_by(
                    models.AuditLog.created_at.desc()
                ).limit(1000).all()
                headers = ["ID", "Entity Type", "Entity ID", "Action", "Description", "Time"]
                data = [[l.id, l.entity_type, l.entity_id, l.action, l.description,
                         l.created_at.strftime("%Y-%m-%d %H:%M") if l.created_at else ""] for l in rows]
                csv_bytes = email_utils.build_csv_bytes(data, headers)
                attachments.append((f"audit_{now_str}.csv", csv_bytes, "text/csv"))
        except Exception as e:
            logger.error(f"Failed to generate {rtype} CSV: {e}")

    if not attachments:
        return False

    subject = f"[{settings.app_name if settings else 'VendoraFlow'}] Scheduled Report: {s.name}"
    html = email_utils.report_email_html(
        app_name=settings.app_name if settings else "VendoraFlow",
        schedule_name=s.name,
        frequency=s.frequency,
        report_types=s.report_types,
    )
    return email_utils.send_email(settings, s.recipients, subject, html, attachments)


def _get_or_404(db: Session, id: int) -> models.ReportSchedule:
    s = db.query(models.ReportSchedule).filter(models.ReportSchedule.id == id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Schedule not found")
    return s


def _to_out(s: models.ReportSchedule) -> schemas.ReportScheduleOut:
    return schemas.ReportScheduleOut(
        id=s.id, name=s.name, frequency=s.frequency,
        dayOfWeek=s.day_of_week, dayOfMonth=s.day_of_month,
        reportTypes=s.report_types or [],
        recipients=s.recipients or [],
        isActive=s.is_active,
        nextRunAt=s.next_run_at,
        lastRunAt=s.last_run_at,
        createdBy=s.created_by,
        createdAt=s.created_at,
    )
