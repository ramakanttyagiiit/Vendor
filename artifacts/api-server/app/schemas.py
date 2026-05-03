from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, EmailStr


class PaginationMeta(BaseModel):
    total: int
    page: int
    limit: int
    totalPages: int


class MessageResponse(BaseModel):
    message: str


# ── AUTH ─────────────────────────────────────────────────────────────────────

class LoginBody(BaseModel):
    email: str
    password: str


class RefreshTokenBody(BaseModel):
    refreshToken: str


class ChangePasswordBody(BaseModel):
    currentPassword: str
    newPassword: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    departmentId: Optional[int] = None
    departmentName: Optional[str] = None
    status: str
    avatarUrl: Optional[str] = None
    createdAt: datetime
    lastLogin: Optional[datetime] = None
    lastSeen: Optional[datetime] = None
    isOnline: bool = False

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    accessToken: str
    refreshToken: str
    user: UserOut


# ── USERS ─────────────────────────────────────────────────────────────────────

class CreateUserBody(BaseModel):
    name: str
    email: str
    password: str
    role: str
    departmentId: Optional[int] = None


class UpdateUserBody(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    departmentId: Optional[int] = None
    status: Optional[str] = None
    avatarUrl: Optional[str] = None


class UpdateMeBody(BaseModel):
    name: Optional[str] = None


class DigestPreferencesOut(BaseModel):
    digestFrequency: str
    digestDayOfWeek: Optional[int] = None
    digestLastSent: Optional[str] = None


class DigestPreferencesBody(BaseModel):
    digestFrequency: str
    digestDayOfWeek: Optional[int] = None


class UserListResponse(BaseModel):
    data: List[UserOut]
    meta: PaginationMeta


# ── VENDORS ───────────────────────────────────────────────────────────────────

class VendorOut(BaseModel):
    id: int
    vendorId: str
    companyName: str
    pan: Optional[str] = None
    gst: Optional[str] = None
    contactPerson: str
    email: str
    phone: str
    address: Optional[str] = None
    bankName: Optional[str] = None
    bankAccountNumber: Optional[str] = None
    bankIfsc: Optional[str] = None
    category: str
    approvalStatus: str
    approvalStep: str
    performanceScore: Optional[float] = None
    notes: Optional[str] = None
    userId: Optional[int] = None
    createdAt: datetime
    updatedAt: datetime

    class Config:
        from_attributes = True


class CreateVendorBody(BaseModel):
    companyName: str
    pan: Optional[str] = None
    gst: Optional[str] = None
    contactPerson: str
    email: str
    phone: str
    address: Optional[str] = None
    bankName: Optional[str] = None
    bankAccountNumber: Optional[str] = None
    bankIfsc: Optional[str] = None
    category: Optional[str] = "new"
    notes: Optional[str] = None


class UpdateVendorBody(BaseModel):
    companyName: Optional[str] = None
    pan: Optional[str] = None
    gst: Optional[str] = None
    contactPerson: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    bankName: Optional[str] = None
    bankAccountNumber: Optional[str] = None
    bankIfsc: Optional[str] = None
    category: Optional[str] = None
    notes: Optional[str] = None


class ApproveVendorBody(BaseModel):
    comments: Optional[str] = None


class RejectBody(BaseModel):
    reason: str


class VendorListResponse(BaseModel):
    data: List[VendorOut]
    meta: PaginationMeta


class VendorDocumentOut(BaseModel):
    id: int
    vendorId: int
    documentType: str
    fileName: str
    fileUrl: str
    fileSize: Optional[int] = None
    status: str
    notes: Optional[str] = None
    uploadedBy: Optional[int] = None
    uploadedByName: Optional[str] = None
    expiryDate: Optional[datetime] = None
    uploadedAt: datetime

    class Config:
        from_attributes = True


class UploadDocumentBody(BaseModel):
    documentType: str
    fileName: str
    fileUrl: str
    fileSize: Optional[int] = None
    expiryDate: Optional[str] = None
    notes: Optional[str] = None


class UpdateDocumentBody(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    expiryDate: Optional[str] = None


class ApprovalHistoryItem(BaseModel):
    id: int
    action: str
    description: str
    approverName: str
    createdAt: Optional[str] = None


class ExpiringDocumentOut(BaseModel):
    id: int
    vendorId: int
    vendorName: str
    vendorRef: str
    documentType: str
    fileName: str
    expiryDate: datetime
    daysUntilExpiry: int
    status: str


class VendorRiskScoreOut(BaseModel):
    vendorId: int
    riskScore: float
    riskLevel: str
    rejectionRate: float
    slaBreachRate: float
    docCompleteness: float
    totalTasks: int


class VendorPerformance(BaseModel):
    vendorId: int
    onTimeSubmissionRate: float
    rejectionRate: float
    avgCompletionDays: float
    qualityScore: float
    totalTasks: int
    completedTasks: int
    pendingTasks: int
    rejectedTasks: int


# ── FORMS ─────────────────────────────────────────────────────────────────────

class FormFieldSchema(BaseModel):
    id: str
    type: str
    label: str
    placeholder: Optional[str] = None
    required: bool = False
    options: Optional[List[str]] = None
    conditionalLogic: Optional[dict] = None
    order: int


class FormOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    templateType: str
    version: int
    isPublished: bool
    fields: List[Any]
    createdBy: int
    createdAt: datetime
    updatedAt: datetime

    class Config:
        from_attributes = True


class CreateFormBody(BaseModel):
    name: str
    description: Optional[str] = None
    templateType: str = "custom"
    fields: List[Any] = []


class UpdateFormBody(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    templateType: Optional[str] = None
    fields: Optional[List[Any]] = None


class FormListResponse(BaseModel):
    data: List[FormOut]
    meta: PaginationMeta


# ── TASKS ─────────────────────────────────────────────────────────────────────

class TaskOut(BaseModel):
    id: int
    taskId: str
    title: str
    description: Optional[str] = None
    status: str
    priority: str
    dueDate: Optional[datetime] = None
    formId: Optional[int] = None
    formName: Optional[str] = None
    formFields: Optional[List[Any]] = None
    parentTaskId: Optional[int] = None
    assignedById: Optional[int] = None
    assignedByName: Optional[str] = None
    assigneeId: Optional[int] = None
    assigneeName: Optional[str] = None
    departmentId: Optional[int] = None
    departmentName: Optional[str] = None
    vendorIds: List[int] = []
    vendorNames: List[str] = []
    slaConfigId: Optional[int] = None
    formData: Optional[dict] = None
    rejectionReason: Optional[str] = None
    slaBreached: bool = False
    slaRemainingHours: Optional[float] = None
    createdAt: datetime
    updatedAt: datetime

    class Config:
        from_attributes = True


class CreateTaskBody(BaseModel):
    title: str
    description: Optional[str] = None
    vendorIds: List[int]
    formId: Optional[int] = None
    priority: str = "medium"
    dueDate: Optional[str] = None
    slaConfigId: Optional[int] = None
    departmentId: Optional[int] = None
    parentTaskId: Optional[int] = None


class UpdateTaskBody(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    dueDate: Optional[str] = None
    slaConfigId: Optional[int] = None
    departmentId: Optional[int] = None


class SubmitTaskBody(BaseModel):
    formData: dict


class ApproveTaskBody(BaseModel):
    comments: Optional[str] = None
    assigneeId: Optional[int] = None


class TaskListResponse(BaseModel):
    data: List[TaskOut]
    meta: PaginationMeta


class TaskCommentOut(BaseModel):
    id: int
    taskId: int
    userId: int
    userName: str
    userRole: str
    content: str
    mentions: List[int] = []
    createdAt: datetime

    class Config:
        from_attributes = True


class CreateCommentBody(BaseModel):
    content: str
    mentions: Optional[List[int]] = []


# ── DEPARTMENTS ───────────────────────────────────────────────────────────────

class DepartmentOut(BaseModel):
    id: int
    name: str
    headId: Optional[int] = None
    headName: Optional[str] = None
    memberCount: int = 0
    createdAt: datetime

    class Config:
        from_attributes = True


class CreateDepartmentBody(BaseModel):
    name: str
    headId: Optional[int] = None


class UpdateDepartmentBody(BaseModel):
    name: Optional[str] = None
    headId: Optional[int] = None


# ── NOTIFICATIONS ─────────────────────────────────────────────────────────────

class NotificationOut(BaseModel):
    id: int
    userId: int
    type: str
    title: str
    message: str
    entityType: Optional[str] = None
    entityId: Optional[int] = None
    isRead: bool
    createdAt: datetime

    class Config:
        from_attributes = True


class NotificationListResponse(BaseModel):
    data: List[NotificationOut]
    unreadCount: int


# ── AUDIT ─────────────────────────────────────────────────────────────────────

class AuditLogOut(BaseModel):
    id: int
    entityType: str
    entityId: int
    action: str
    userId: Optional[int] = None
    userName: Optional[str] = None
    userRole: Optional[str] = None
    oldValue: Optional[dict] = None
    newValue: Optional[dict] = None
    ipAddress: Optional[str] = None
    description: str
    createdAt: datetime

    class Config:
        from_attributes = True


class AuditLogListResponse(BaseModel):
    data: List[AuditLogOut]
    meta: PaginationMeta


# ── SETTINGS ──────────────────────────────────────────────────────────────────

class AppSettingsOut(BaseModel):
    id: int
    appName: str
    logoUrl: Optional[str] = None
    faviconUrl: Optional[str] = None
    primaryColor: str
    secondaryColor: str
    accentColor: str
    theme: str
    supportEmail: Optional[str] = None
    maxFileUploadMb: int
    sessionTimeoutMinutes: int
    loginMode: str
    ssoEnabled: bool
    ssoProvider: Optional[str] = None
    ssoClientId: Optional[str] = None
    ssoMetadataUrl: Optional[str] = None
    ssoRedirectUrl: Optional[str] = None
    landingQuoteText: Optional[str] = None
    landingQuoteAuthor: Optional[str] = None
    landingQuoteAuthorTitle: Optional[str] = None
    powerbiEnabled: bool
    powerbiWorkspaceId: Optional[str] = None
    powerbiReportId: Optional[str] = None
    powerbiEmbedUrl: Optional[str] = None
    smtpEnabled: bool = False
    smtpHost: Optional[str] = None
    smtpPort: Optional[int] = None
    smtpUsername: Optional[str] = None
    smtpFromEmail: Optional[str] = None
    smtpFromName: Optional[str] = None
    smtpUseTls: bool = True
    slackWebhookUrl: Optional[str] = None
    msTeamsWebhookUrl: Optional[str] = None
    updatedAt: datetime

    class Config:
        from_attributes = True


class SsoConfigOut(BaseModel):
    loginMode: str
    ssoEnabled: bool
    ssoProvider: Optional[str] = None
    ssoClientId: Optional[str] = None
    ssoMetadataUrl: Optional[str] = None
    ssoRedirectUrl: Optional[str] = None
    appName: str
    logoUrl: Optional[str] = None
    landingQuoteText: Optional[str] = None
    landingQuoteAuthor: Optional[str] = None
    landingQuoteAuthorTitle: Optional[str] = None

    class Config:
        from_attributes = True


class UpdateSettingsBody(BaseModel):
    appName: Optional[str] = None
    logoUrl: Optional[str] = None
    faviconUrl: Optional[str] = None
    primaryColor: Optional[str] = None
    secondaryColor: Optional[str] = None
    accentColor: Optional[str] = None
    theme: Optional[str] = None
    supportEmail: Optional[str] = None
    maxFileUploadMb: Optional[int] = None
    sessionTimeoutMinutes: Optional[int] = None
    loginMode: Optional[str] = None
    ssoEnabled: Optional[bool] = None
    ssoProvider: Optional[str] = None
    ssoClientId: Optional[str] = None
    ssoClientSecret: Optional[str] = None
    ssoMetadataUrl: Optional[str] = None
    ssoRedirectUrl: Optional[str] = None
    landingQuoteText: Optional[str] = None
    landingQuoteAuthor: Optional[str] = None
    landingQuoteAuthorTitle: Optional[str] = None
    powerbiEnabled: Optional[bool] = None
    powerbiWorkspaceId: Optional[str] = None
    powerbiReportId: Optional[str] = None
    powerbiEmbedUrl: Optional[str] = None
    powerbiAccessToken: Optional[str] = None
    smtpEnabled: Optional[bool] = None
    smtpHost: Optional[str] = None
    smtpPort: Optional[int] = None
    smtpUsername: Optional[str] = None
    smtpPassword: Optional[str] = None
    smtpFromEmail: Optional[str] = None
    smtpFromName: Optional[str] = None
    smtpUseTls: Optional[bool] = None
    slackWebhookUrl: Optional[str] = None
    msTeamsWebhookUrl: Optional[str] = None


class InviteUserBody(BaseModel):
    name: str
    email: str
    role: str
    departmentId: Optional[int] = None
    tempPassword: Optional[str] = None


# ── ROLES ─────────────────────────────────────────────────────────────────────

class RoleOut(BaseModel):
    id: int
    name: str
    displayName: str
    description: Optional[str] = None
    isSystem: bool
    permissions: List[str]
    createdAt: datetime

    class Config:
        from_attributes = True


class CreateRoleBody(BaseModel):
    name: str
    displayName: str
    description: Optional[str] = None
    permissions: Optional[List[str]] = []


class UpdateRoleBody(BaseModel):
    displayName: Optional[str] = None
    description: Optional[str] = None


class PermissionOut(BaseModel):
    key: str
    canAccess: bool


class SetPermissionsBody(BaseModel):
    permissions: List[str]


# ── REPORT SCHEDULES ──────────────────────────────────────────────────────────

class ReportScheduleOut(BaseModel):
    id: int
    name: str
    frequency: str
    dayOfWeek: Optional[int] = None
    dayOfMonth: Optional[int] = None
    reportTypes: List[str]
    recipients: List[str]
    isActive: bool
    nextRunAt: Optional[datetime] = None
    lastRunAt: Optional[datetime] = None
    createdBy: Optional[int] = None
    createdAt: datetime

    class Config:
        from_attributes = True


class CreateReportScheduleBody(BaseModel):
    name: str
    frequency: str
    dayOfWeek: Optional[int] = None
    dayOfMonth: Optional[int] = None
    reportTypes: List[str]
    recipients: List[str]


class UpdateReportScheduleBody(BaseModel):
    name: Optional[str] = None
    frequency: Optional[str] = None
    dayOfWeek: Optional[int] = None
    dayOfMonth: Optional[int] = None
    reportTypes: Optional[List[str]] = None
    recipients: Optional[List[str]] = None
    isActive: Optional[bool] = None


class ReportSummary(BaseModel):
    totalVendors: int
    approvedVendors: int
    pendingVendors: int
    rejectedVendors: int
    totalTasks: int
    completedTasks: int
    overdueTasks: int
    slaBreachedTasks: int
    avgTaskCompletionDays: float
    totalAuditEvents: int


class SlaConfigOut(BaseModel):
    id: int
    name: str
    configType: str
    vendorResponseDays: int
    opsReviewDays: int
    legalReviewDays: int
    subtaskDays: int
    reminderAt50Percent: bool
    reminderAt80Percent: bool
    escalateOnBreach: bool
    isDefault: bool
    createdAt: datetime

    class Config:
        from_attributes = True


class CreateSlaConfigBody(BaseModel):
    name: str
    configType: str = "global"
    vendorResponseDays: int = 7
    opsReviewDays: int = 3
    legalReviewDays: int = 5
    subtaskDays: int = 3
    reminderAt50Percent: bool = True
    reminderAt80Percent: bool = True
    escalateOnBreach: bool = True
    isDefault: bool = False


class UpdateSlaConfigBody(BaseModel):
    name: Optional[str] = None
    vendorResponseDays: Optional[int] = None
    opsReviewDays: Optional[int] = None
    legalReviewDays: Optional[int] = None
    subtaskDays: Optional[int] = None
    reminderAt50Percent: Optional[bool] = None
    reminderAt80Percent: Optional[bool] = None
    escalateOnBreach: Optional[bool] = None
    isDefault: Optional[bool] = None


# ── DASHBOARD ─────────────────────────────────────────────────────────────────

class DashboardSummary(BaseModel):
    totalVendors: int
    activeVendors: int
    pendingOnboarding: int
    totalTasks: int
    openTasks: int
    overdueTasks: int
    completedToday: int
    slaBreachedCount: int
    pendingApprovals: int
    totalForms: int


class TrendDataPoint(BaseModel):
    date: str
    created: int
    completed: int
    rejected: int


class DeptComplianceItem(BaseModel):
    department: str
    complianceRate: float
    count: int


class SlaComplianceReport(BaseModel):
    overallComplianceRate: float
    onTimeCount: int
    breachedCount: int
    avgCompletionDays: float
    byDepartment: List[DeptComplianceItem]


class DepartmentTaskStat(BaseModel):
    departmentId: int
    departmentName: str
    pending: int
    inProgress: int
    completed: int
    overdue: int


class VendorStats(BaseModel):
    total: int
    newCount: int
    existingCount: int
    preferredCount: int
    blacklistedCount: int
    pendingApproval: int
    approvedThisMonth: int


# ── BULK ACTIONS ──────────────────────────────────────────────────────────────

class BulkVendorBody(BaseModel):
    ids: List[int]
    action: str  # "approve" | "reject" | "delete" | "set_category"
    value: Optional[str] = None


class BulkTaskBody(BaseModel):
    ids: List[int]
    action: str  # "delete" | "set_priority" | "set_status"
    value: Optional[str] = None


class BulkResultOut(BaseModel):
    processed: int
    failed: int
    message: str


# ── SAVED VIEWS ────────────────────────────────────────────────────────────────

class SavedViewOut(BaseModel):
    id: int
    userId: int
    entityType: str
    name: str
    filters: dict
    createdAt: datetime

    class Config:
        from_attributes = True


class CreateSavedViewBody(BaseModel):
    entityType: str
    name: str
    filters: dict


# ── VENDOR PORTAL ─────────────────────────────────────────────────────────────

class CreatePortalLinkBody(BaseModel):
    formId: Optional[int] = None
    taskId: Optional[int] = None
    message: Optional[str] = None
    expiryDays: Optional[int] = 7


class PortalSubmitBody(BaseModel):
    contactPerson: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    pan: Optional[str] = None
    gst: Optional[str] = None
    bankName: Optional[str] = None
    bankAccountNumber: Optional[str] = None
    bankIfsc: Optional[str] = None
    formData: Optional[dict] = None


# ── OCR ───────────────────────────────────────────────────────────────────────

class OcrExtractOut(BaseModel):
    rawText: str
    extractedFields: dict
    pageCount: int = 1
    fileName: str = ""


# ── ESCALATION ────────────────────────────────────────────────────────────────

class EscalationLevelOut(BaseModel):
    id: int
    matrixId: int
    levelNumber: int
    thresholdHours: int
    label: str
    assigneeUserIds: List[int]
    notifyUserIds: List[int]
    actionType: str


class CreateEscalationLevelBody(BaseModel):
    levelNumber: int
    thresholdHours: int
    label: str
    assigneeUserIds: Optional[List[int]] = []
    notifyUserIds: Optional[List[int]] = []
    actionType: Optional[str] = "notify"


class UpdateEscalationLevelBody(BaseModel):
    levelNumber: Optional[int] = None
    thresholdHours: Optional[int] = None
    label: Optional[str] = None
    assigneeUserIds: Optional[List[int]] = None
    notifyUserIds: Optional[List[int]] = None
    actionType: Optional[str] = None


class EscalationMatrixOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    isActive: bool
    levels: List[EscalationLevelOut]
    createdBy: Optional[int] = None
    createdAt: datetime


class CreateEscalationMatrixBody(BaseModel):
    name: str
    description: Optional[str] = None
    levels: Optional[List[CreateEscalationLevelBody]] = []


class UpdateEscalationMatrixBody(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    isActive: Optional[bool] = None


class TriggeredLevelOut(BaseModel):
    matrixName: str
    levelNumber: int
    label: str
    thresholdHours: int
    actionType: str
    assigneeUserIds: List[int]
    notifyUserIds: List[int]


class OverdueTaskEscalationOut(BaseModel):
    taskId: int
    taskRef: str
    title: str
    status: str
    dueDate: datetime
    hoursOverdue: int
    triggeredLevels: List[TriggeredLevelOut]


# ── ASSIGNMENT RULES ──────────────────────────────────────────────────────────

class AssignmentRuleOut(BaseModel):
    id: int
    name: str
    ruleType: str
    conditions: dict
    userPool: List[int]
    priority: int
    isActive: bool
    createdBy: Optional[int] = None
    createdAt: datetime


class CreateAssignmentRuleBody(BaseModel):
    name: str
    ruleType: str
    conditions: Optional[dict] = {}
    userPool: List[int]
    priority: Optional[int] = 0


class UpdateAssignmentRuleBody(BaseModel):
    name: Optional[str] = None
    ruleType: Optional[str] = None
    conditions: Optional[dict] = None
    userPool: Optional[List[int]] = None
    priority: Optional[int] = None
    isActive: Optional[bool] = None


class ApplyAssignmentBody(BaseModel):
    priority: Optional[str] = None
    departmentId: Optional[int] = None
    skills: Optional[List[str]] = []


class AssignmentTestOut(BaseModel):
    assignedUserId: Optional[int] = None
    assignedUserName: Optional[str] = None
    reason: str
    ruleId: Optional[int] = None
    ruleName: Optional[str] = None


# ── WORKFLOW TEMPLATES ────────────────────────────────────────────────────────

class TemplateStepOut(BaseModel):
    id: int
    templateId: int
    title: str
    description: Optional[str] = None
    stepOrder: int
    dependsOn: List[int]
    assignedRole: Optional[str] = None
    dueOffsetDays: int


class CreateTemplateStepBody(BaseModel):
    title: str
    description: Optional[str] = None
    stepOrder: int
    dependsOn: Optional[List[int]] = []
    assignedRole: Optional[str] = None
    dueOffsetDays: Optional[int] = 1


class UpdateTemplateStepBody(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    stepOrder: Optional[int] = None
    dependsOn: Optional[List[int]] = None
    assignedRole: Optional[str] = None
    dueOffsetDays: Optional[int] = None


class WorkflowTemplateOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    isActive: bool
    steps: List[TemplateStepOut]
    createdBy: Optional[int] = None
    createdAt: datetime


class CreateWorkflowTemplateBody(BaseModel):
    name: str
    description: Optional[str] = None
    steps: Optional[List[CreateTemplateStepBody]] = []


class UpdateWorkflowTemplateBody(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    isActive: Optional[bool] = None


class ApplyTemplateOut(BaseModel):
    templateId: int
    templateName: str
    parentTaskId: int
    subtasksCreated: int
    subtaskIds: List[int]


# ── WEBHOOKS ──────────────────────────────────────────────────────────────────

WEBHOOK_EVENTS = ["portal_submission", "doc_expiry", "vendor_approved", "task_approved", "vendor_rejected", "task_rejected"]


class WebhookConfigOut(BaseModel):
    id: int
    url: str
    secret: Optional[str] = None
    isEnabled: bool
    events: List[str]
    createdAt: datetime

    class Config:
        from_attributes = True


class CreateWebhookBody(BaseModel):
    url: str
    secret: Optional[str] = None
    events: List[str] = []


class UpdateWebhookBody(BaseModel):
    url: Optional[str] = None
    secret: Optional[str] = None
    isEnabled: Optional[bool] = None
    events: Optional[List[str]] = None


class ExpiryCheckResult(BaseModel):
    checked: int
    notified: int
    webhooksFired: int
