from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, Boolean, Numeric,
    DateTime, ForeignKey, JSON, func
)
from .database import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, unique=True, index=True)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False, default="ops_team")
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    status = Column(String, nullable=False, default="active")
    avatar_url = Column(String, nullable=True)
    last_login = Column(DateTime(timezone=True), nullable=True)
    last_seen = Column(DateTime(timezone=True), nullable=True)
    digest_frequency = Column(String, nullable=True)
    digest_day_of_week = Column(Integer, nullable=True)
    digest_last_sent = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token = Column(String, nullable=False, unique=True, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Department(Base):
    __tablename__ = "departments"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)
    head_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Vendor(Base):
    __tablename__ = "vendors"
    id = Column(Integer, primary_key=True, index=True)
    vendor_id = Column(String, nullable=False, unique=True, index=True)
    company_name = Column(String, nullable=False)
    pan = Column(String, nullable=True)
    gst = Column(String, nullable=True)
    contact_person = Column(String, nullable=False)
    email = Column(String, nullable=False, index=True)
    phone = Column(String, nullable=False)
    address = Column(Text, nullable=True)
    bank_name = Column(String, nullable=True)
    bank_account_number = Column(String, nullable=True)
    bank_ifsc = Column(String, nullable=True)
    category = Column(String, nullable=False, default="new")
    approval_status = Column(String, nullable=False, default="pending")
    approval_step = Column(String, nullable=False, default="ops")
    performance_score = Column(Numeric(5, 2), nullable=True)
    notes = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class VendorDocument(Base):
    __tablename__ = "vendor_documents"
    id = Column(Integer, primary_key=True, index=True)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=False)
    document_type = Column(String, nullable=False)
    file_name = Column(String, nullable=False)
    file_url = Column(String, nullable=False)
    file_size = Column(Integer, nullable=True)
    status = Column(String, nullable=False, default="pending")
    notes = Column(Text, nullable=True)
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    expiry_date = Column(DateTime(timezone=True), nullable=True)
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())


class Form(Base):
    __tablename__ = "forms"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    template_type = Column(String, nullable=False, default="custom")
    version = Column(Integer, nullable=False, default=1)
    is_published = Column(Boolean, nullable=False, default=False)
    fields = Column(JSON, nullable=False, default=list)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Task(Base):
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(String, nullable=False, unique=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String, nullable=False, default="draft", index=True)
    priority = Column(String, nullable=False, default="medium")
    due_date = Column(DateTime(timezone=True), nullable=True)
    form_id = Column(Integer, ForeignKey("forms.id"), nullable=True)
    parent_task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    assigned_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    assignee_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    sla_config_id = Column(Integer, ForeignKey("sla_configs.id"), nullable=True)
    form_data = Column(JSON, nullable=True)
    rejection_reason = Column(Text, nullable=True)
    sla_breached = Column(Boolean, nullable=False, default=False)
    sla_reminder_sent = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TaskVendorAssignment(Base):
    __tablename__ = "task_vendor_assignments"
    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=False)
    status = Column(String, nullable=False, default="assigned")
    assigned_at = Column(DateTime(timezone=True), server_default=func.now())


class TaskComment(Base):
    __tablename__ = "task_comments"
    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    mentions = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AppSettings(Base):
    __tablename__ = "app_settings"
    id = Column(Integer, primary_key=True, index=True)
    app_name = Column(String, nullable=False, default="VendoraFlow")
    logo_url = Column(String, nullable=True)
    favicon_url = Column(String, nullable=True)
    primary_color = Column(String, nullable=False, default="#6366f1")
    secondary_color = Column(String, nullable=False, default="#8b5cf6")
    accent_color = Column(String, nullable=False, default="#06b6d4")
    theme = Column(String, nullable=False, default="light")
    support_email = Column(String, nullable=True)
    max_file_upload_mb = Column(Integer, nullable=False, default=10)
    session_timeout_minutes = Column(Integer, nullable=False, default=60)
    # Login / SSO
    login_mode = Column(String, nullable=False, default="password")
    sso_enabled = Column(Boolean, nullable=False, default=False)
    sso_provider = Column(String, nullable=True)
    sso_client_id = Column(String, nullable=True)
    sso_client_secret = Column(String, nullable=True)
    sso_metadata_url = Column(String, nullable=True)
    sso_redirect_url = Column(String, nullable=True)
    # Landing page
    landing_quote_text = Column(Text, nullable=True, default="The platform that transformed how we onboard and manage our vendor ecosystem — from weeks to days.")
    landing_quote_author = Column(String, nullable=True, default="Rahul Mehta")
    landing_quote_author_title = Column(String, nullable=True, default="VP Procurement, Infosys")
    # Power BI
    powerbi_enabled = Column(Boolean, nullable=False, default=False)
    powerbi_workspace_id = Column(String, nullable=True)
    powerbi_report_id = Column(String, nullable=True)
    powerbi_embed_url = Column(String, nullable=True)
    powerbi_access_token = Column(String, nullable=True)
    # SMTP / Email
    smtp_enabled = Column(Boolean, nullable=False, default=False)
    smtp_host = Column(String, nullable=True)
    smtp_port = Column(Integer, nullable=True, default=587)
    smtp_username = Column(String, nullable=True)
    smtp_password = Column(String, nullable=True)
    smtp_from_email = Column(String, nullable=True)
    smtp_from_name = Column(String, nullable=True)
    smtp_use_tls = Column(Boolean, nullable=False, default=True)
    # Messaging integrations
    slack_webhook_url = Column(String, nullable=True)
    ms_teams_webhook_url = Column(String, nullable=True)
    cms_data = Column(JSON, nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class SlaConfig(Base):
    __tablename__ = "sla_configs"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    config_type = Column(String, nullable=False, default="global")
    vendor_response_days = Column(Integer, nullable=False, default=7)
    ops_review_days = Column(Integer, nullable=False, default=3)
    legal_review_days = Column(Integer, nullable=False, default=5)
    subtask_days = Column(Integer, nullable=False, default=3)
    reminder_at_50_percent = Column(Boolean, nullable=False, default=True)
    reminder_at_80_percent = Column(Boolean, nullable=False, default=True)
    escalate_on_breach = Column(Boolean, nullable=False, default=True)
    is_default = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    type = Column(String, nullable=False)
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    entity_type = Column(String, nullable=True)
    entity_id = Column(Integer, nullable=True)
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String, nullable=False, index=True)
    entity_id = Column(Integer, nullable=False, index=True)
    action = Column(String, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    old_value = Column(Text, nullable=True)
    new_value = Column(Text, nullable=True)
    ip_address = Column(String, nullable=True)
    description = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Role(Base):
    __tablename__ = "roles"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True, index=True)
    display_name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    is_system = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class RolePermission(Base):
    __tablename__ = "role_permissions"
    id = Column(Integer, primary_key=True, index=True)
    role_name = Column(String, ForeignKey("roles.name"), nullable=False, index=True)
    permission_key = Column(String, nullable=False)
    can_access = Column(Boolean, nullable=False, default=True)


class EscalationMatrix(Base):
    __tablename__ = "escalation_matrices"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class EscalationLevel(Base):
    __tablename__ = "escalation_levels"
    id = Column(Integer, primary_key=True, index=True)
    matrix_id = Column(Integer, ForeignKey("escalation_matrices.id"), nullable=False, index=True)
    level_number = Column(Integer, nullable=False)
    threshold_hours = Column(Integer, nullable=False)
    label = Column(String, nullable=False)
    assignee_user_ids = Column(JSON, nullable=False, default=list)
    notify_user_ids = Column(JSON, nullable=False, default=list)
    action_type = Column(String, nullable=False, default="notify")  # notify | reassign | both


class AssignmentRule(Base):
    __tablename__ = "assignment_rules"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    rule_type = Column(String, nullable=False)  # round_robin | load_balanced | skill_based
    conditions = Column(JSON, nullable=False, default=dict)
    user_pool = Column(JSON, nullable=False, default=list)
    priority = Column(Integer, nullable=False, default=0)
    last_assigned_index = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class WorkflowTemplate(Base):
    __tablename__ = "workflow_templates"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TemplateStep(Base):
    __tablename__ = "template_steps"
    id = Column(Integer, primary_key=True, index=True)
    template_id = Column(Integer, ForeignKey("workflow_templates.id"), nullable=False, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    step_order = Column(Integer, nullable=False, default=0)
    depends_on = Column(JSON, nullable=False, default=list)
    assigned_role = Column(String, nullable=True)
    due_offset_days = Column(Integer, nullable=False, default=1)


class SavedView(Base):
    __tablename__ = "saved_views"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    entity_type = Column(String, nullable=False)  # "vendor" | "task"
    name = Column(String, nullable=False)
    filters = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class VendorPortalToken(Base):
    __tablename__ = "vendor_portal_tokens"
    id = Column(Integer, primary_key=True, index=True)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=False)
    token = Column(String, nullable=False, unique=True, index=True)
    form_id = Column(Integer, ForeignKey("forms.id"), nullable=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    message = Column(Text, nullable=True)
    is_used = Column(Boolean, nullable=False, default=False)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class WebhookConfig(Base):
    __tablename__ = "webhook_configs"
    id = Column(Integer, primary_key=True, index=True)
    url = Column(String, nullable=False)
    secret = Column(String, nullable=True)
    is_enabled = Column(Boolean, nullable=False, default=True)
    events = Column(JSON, nullable=False, default=list)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ReportSchedule(Base):
    __tablename__ = "report_schedules"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    frequency = Column(String, nullable=False)  # daily | weekly | quarterly
    day_of_week = Column(Integer, nullable=True)   # 0=Mon, 6=Sun
    day_of_month = Column(Integer, nullable=True)  # 1-28
    report_types = Column(JSON, nullable=False, default=list)  # ["vendors","tasks","audit"]
    recipients = Column(JSON, nullable=False, default=list)
    is_active = Column(Boolean, nullable=False, default=True)
    next_run_at = Column(DateTime(timezone=True), nullable=True)
    last_run_at = Column(DateTime(timezone=True), nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
