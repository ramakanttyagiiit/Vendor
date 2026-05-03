import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .database import engine, Base
from . import models
from .routers import (
    auth, users, vendors, forms, tasks, departments,
    notifications, audit, settings, dashboard, reports,
    roles, report_schedules, ocr, escalation,
    assignment_rules, workflow_templates,
    analytics, saved_views, vendor_portal,
)
from .auth import hash_password
from . import email_utils

logger = logging.getLogger(__name__)


def seed_initial_data():
    from sqlalchemy.orm import Session
    from .utils import create_audit_log
    from .routers.roles import seed_default_roles

    db = Session(bind=engine)
    try:
        # Seed app settings
        existing_settings = db.query(models.AppSettings).first()
        if not existing_settings:
            app_settings = models.AppSettings()
            db.add(app_settings)
            db.flush()

        # Seed default SLA config
        if not db.query(models.SlaConfig).first():
            sla = models.SlaConfig(
                name="Default Global SLA",
                config_type="global",
                vendor_response_days=7,
                ops_review_days=3,
                legal_review_days=5,
                subtask_days=3,
                is_default=True,
            )
            db.add(sla)
            db.flush()

        # Seed default roles
        seed_default_roles(db)

        # Seed super admin
        if not db.query(models.User).filter(models.User.email == "admin@vendoraflow.com").first():
            admin = models.User(
                name="Super Admin",
                email="admin@vendoraflow.com",
                password_hash=hash_password("Admin@123"),
                role="super_admin",
                status="active",
            )
            db.add(admin)
            db.flush()

            # Seed departments
            dept_names = ["Operations", "Legal", "Finance", "Security", "IT"]
            dept_map = {}
            for name in dept_names:
                dept = models.Department(name=name)
                db.add(dept)
                db.flush()
                dept_map[name] = dept

            # Seed sample users
            roles_depts = [
                ("Ops Manager", "ops@vendoraflow.com", "ops_team", "Operations"),
                ("Legal Head", "legal@vendoraflow.com", "legal", "Legal"),
                ("Finance Head", "finance@vendoraflow.com", "finance", "Finance"),
                ("Security Lead", "security@vendoraflow.com", "security", "Security"),
                ("IT Head", "it@vendoraflow.com", "it", "IT"),
            ]
            for name, email, role, dept_name in roles_depts:
                u = models.User(
                    name=name, email=email,
                    password_hash=hash_password("Pass@123"),
                    role=role, status="active",
                    department_id=dept_map[dept_name].id,
                )
                db.add(u)
            db.flush()

            # Seed sample vendors
            vendors_data = [
                ("TechCorp Solutions Pvt Ltd", "GSTIN1234567890", "PAN1234F", "Rajesh Kumar", "rajesh@techcorp.com", "9876543210", "preferred"),
                ("LogiTrans Services Ltd", "GSTIN0987654321", "PAN5678G", "Priya Sharma", "priya@logitrans.com", "9812345678", "existing"),
                ("InfraBuilders Co", "GSTIN1122334455", "PAN9012H", "Amit Patel", "amit@infrabuilders.com", "9823456789", "new"),
            ]
            for cname, gst, pan, contact, email, phone, category in vendors_data:
                from .utils import generate_vendor_id
                vid = generate_vendor_id(db)
                v = models.Vendor(
                    vendor_id=vid, company_name=cname, gst=gst, pan=pan,
                    contact_person=contact, email=email, phone=phone,
                    category=category,
                    approval_status="approved" if category == "preferred" else "pending",
                    approval_step="completed" if category == "preferred" else "ops",
                )
                db.add(v)
            db.flush()

            # Seed sample forms
            sample_form = models.Form(
                name="Vendor KYC Form",
                description="Standard KYC verification form for all vendors",
                template_type="kyc",
                version=1,
                is_published=True,
                fields=[
                    {"id": "f1", "type": "text", "label": "Legal Business Name", "required": True, "order": 1},
                    {"id": "f2", "type": "text", "label": "PAN Number", "required": True, "order": 2},
                    {"id": "f3", "type": "text", "label": "GST Number", "required": True, "order": 3},
                    {"id": "f4", "type": "dropdown", "label": "Business Type", "required": True, "options": ["Private Limited", "LLP", "Proprietorship", "Partnership"], "order": 4},
                    {"id": "f5", "type": "date", "label": "Date of Incorporation", "required": True, "order": 5},
                    {"id": "f6", "type": "file_upload", "label": "GST Certificate", "required": True, "order": 6},
                    {"id": "f7", "type": "file_upload", "label": "PAN Card", "required": True, "order": 7},
                    {"id": "f8", "type": "textarea", "label": "Additional Remarks", "required": False, "order": 8},
                ],
                created_by=admin.id,
            )
            db.add(sample_form)
            db.flush()

        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Seeding error (non-fatal): {e}")
    finally:
        db.close()


def start_scheduler():
    try:
        from apscheduler.schedulers.background import BackgroundScheduler
        from .database import engine
        from sqlalchemy.orm import Session
        from .routers.report_schedules import run_due_schedules

        scheduler = BackgroundScheduler()

        def job():
            db = Session(bind=engine)
            try:
                run_due_schedules(db)
            except Exception as e:
                logger.error(f"Scheduler job error: {e}")
            finally:
                db.close()

        from .routers.escalation import run_escalation_checks

        def escalation_job():
            db = Session(bind=engine)
            try:
                run_escalation_checks(db)
            except Exception as e:
                logger.error(f"Escalation job error: {e}")
            finally:
                db.close()

        from .routers.notifications import run_expiry_checks

        def expiry_job():
            db = Session(bind=engine)
            try:
                run_expiry_checks(db)
            except Exception as e:
                logger.error(f"Expiry check job error: {e}")
            finally:
                db.close()

        def digest_job():
            from datetime import datetime, timedelta, timezone
            from sqlalchemy import and_
            db = Session(bind=engine)
            try:
                settings_row = db.query(models.AppSettings).first()
                if not settings_row or not getattr(settings_row, "smtp_host", None):
                    return
                now = datetime.now(tz=timezone.utc)
                users = db.query(models.User).filter(
                    models.User.digest_frequency.in_(["daily", "weekly"]),
                    models.User.status == "active",
                ).all()
                for user in users:
                    freq = user.digest_frequency
                    last = user.digest_last_sent
                    should_send = False
                    if freq == "daily":
                        should_send = last is None or (now - last) >= timedelta(hours=23)
                    elif freq == "weekly":
                        dow = user.digest_day_of_week if user.digest_day_of_week is not None else 0
                        should_send = (
                            now.weekday() == dow and
                            (last is None or (now - last) >= timedelta(days=6))
                        )
                    if not should_send:
                        continue
                    since = last or (now - timedelta(days=7))
                    notifs = db.query(models.Notification).filter(
                        and_(
                            models.Notification.user_id == user.id,
                            models.Notification.created_at >= since,
                        )
                    ).order_by(models.Notification.created_at.desc()).limit(20).all()
                    notif_dicts = [{"title": n.title, "message": n.message} for n in notifs]
                    html = email_utils.digest_email_html(
                        settings_row.app_name or "VendoraFlow",
                        user.name,
                        notif_dicts,
                        freq,
                    )
                    sent = email_utils.send_email(
                        settings_row,
                        [user.email],
                        f"Your {freq.title()} Notification Digest — {settings_row.app_name or 'VendoraFlow'}",
                        html,
                    )
                    if sent:
                        user.digest_last_sent = now
                        db.commit()
                        logger.info(f"Digest sent to {user.email} ({freq})")
            except Exception as e:
                logger.error(f"Digest job error: {e}")
            finally:
                db.close()

        def sla_reminder_job():
            from datetime import timedelta
            from sqlalchemy import and_
            db = Session(bind=engine)
            try:
                now = datetime.now(tz=timezone.utc)
                open_statuses = ("pending_vendor", "pending_ops", "ops_review", "legal_review")
                tasks = db.query(models.Task).filter(
                    models.Task.status.in_(open_statuses),
                    models.Task.sla_breached == False,
                ).all()
                default_sla = db.query(models.SlaConfig).filter(models.SlaConfig.is_default == True).first()

                for task in tasks:
                    sla = None
                    if task.sla_config_id:
                        sla = db.query(models.SlaConfig).filter(models.SlaConfig.id == task.sla_config_id).first()
                    if not sla:
                        sla = default_sla
                    if not sla:
                        continue

                    phase_days = {
                        "pending_vendor": sla.vendor_response_days,
                        "pending_ops": sla.ops_review_days,
                        "ops_review": sla.ops_review_days,
                        "legal_review": sla.legal_review_days,
                    }
                    days = phase_days.get(task.status, 7)
                    phase_start = task.updated_at.replace(tzinfo=timezone.utc) if task.updated_at else task.created_at.replace(tzinfo=timezone.utc)
                    elapsed = (now - phase_start).total_seconds() / 86400
                    threshold_80 = days * 0.8

                    if elapsed >= days:
                        task.sla_breached = True
                        if not task.sla_reminder_sent:
                            task.sla_reminder_sent = True
                            admins = db.query(models.User).filter(
                                models.User.role.in_(["super_admin", "ops_team"]),
                                models.User.status == "active",
                            ).all()
                            for admin in admins:
                                from .utils import create_notification
                                create_notification(
                                    db, admin.id,
                                    notif_type="sla_breached",
                                    title=f"SLA Breached: Task {task.task_id}",
                                    message=f"Task '{task.title}' has exceeded its {days}-day SLA at '{task.status.replace('_', ' ').title()}' stage.",
                                    entity_type="task", entity_id=task.id,
                                )
                    elif elapsed >= threshold_80 and sla.reminder_at_80_percent and not task.sla_reminder_sent:
                        task.sla_reminder_sent = True
                        days_left = round(days - elapsed, 1)
                        admins = db.query(models.User).filter(
                            models.User.role.in_(["super_admin", "ops_team"]),
                            models.User.status == "active",
                        ).all()
                        for admin in admins:
                            from .utils import create_notification
                            create_notification(
                                db, admin.id,
                                notif_type="sla_warning",
                                title=f"SLA Warning: Task {task.task_id}",
                                message=f"Task '{task.title}' is at 80% of its {days}-day SLA. {days_left} day(s) remaining at '{task.status.replace('_', ' ').title()}' stage.",
                                entity_type="task", entity_id=task.id,
                            )
                db.commit()
            except Exception as e:
                logger.error(f"SLA reminder job error: {e}")
                db.rollback()
            finally:
                db.close()

        scheduler.add_job(job, "interval", hours=1, id="report_schedules")
        scheduler.add_job(escalation_job, "interval", minutes=30, id="escalation_checks")
        scheduler.add_job(expiry_job, "interval", hours=24, id="expiry_checks")
        scheduler.add_job(digest_job, "interval", hours=1, id="notification_digests")
        scheduler.add_job(sla_reminder_job, "interval", hours=6, id="sla_reminders")
        logger.info("Report scheduler started")
        return scheduler
    except Exception as e:
        logger.error(f"Failed to start scheduler: {e}")
        return None


_scheduler = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _scheduler
    Base.metadata.create_all(bind=engine)
    # Safe column migrations for existing databases
    try:
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS cms_data JSONB"))
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ"))
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ"))
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS digest_frequency VARCHAR"))
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS digest_day_of_week INTEGER"))
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS digest_last_sent TIMESTAMPTZ"))
            conn.execute(text("ALTER TABLE vendor_documents ADD COLUMN IF NOT EXISTS notes TEXT"))
            conn.execute(text("ALTER TABLE vendor_documents ADD COLUMN IF NOT EXISTS uploaded_by INTEGER"))
            conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS assignee_id INTEGER REFERENCES users(id)"))
            conn.execute(text("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS sla_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE"))
            conn.execute(text("ALTER TABLE vendor_portal_tokens ADD COLUMN IF NOT EXISTS task_id INTEGER REFERENCES tasks(id)"))
            conn.execute(text("UPDATE tasks SET status = 'pending_vendor' WHERE status = 'assigned'"))
            conn.execute(text("UPDATE tasks SET status = 'pending_ops' WHERE status = 'submitted'"))
            conn.commit()
    except Exception as e:
        logger.warning(f"Column migration skipped: {e}")
    seed_initial_data()
    _scheduler = start_scheduler()
    yield
    if _scheduler:
        _scheduler.shutdown(wait=False)


app = FastAPI(
    title="VendoraFlow API",
    description="Vendor Onboarding & Task Lifecycle Management",
    version="1.0.0",
    root_path="/api",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"error": str(exc)})


# Register routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(vendors.router)
app.include_router(forms.router)
app.include_router(tasks.router)
app.include_router(departments.router)
app.include_router(notifications.router)
app.include_router(audit.router)
app.include_router(settings.router)
app.include_router(dashboard.router)
app.include_router(reports.router)
app.include_router(roles.router)
app.include_router(report_schedules.router)
app.include_router(ocr.router)
app.include_router(escalation.router)
app.include_router(assignment_rules.router)
app.include_router(workflow_templates.router)
app.include_router(analytics.router)
app.include_router(saved_views.router)
app.include_router(vendor_portal.router)


@app.get("/healthz")
def health_check():
    return {"status": "ok"}
