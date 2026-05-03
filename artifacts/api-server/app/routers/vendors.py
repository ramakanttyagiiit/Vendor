from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db
from ..utils import create_audit_log, paginate, generate_vendor_id, create_notification

router = APIRouter(prefix="/vendors", tags=["vendors"])


@router.get("", response_model=schemas.VendorListResponse)
def list_vendors(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    category: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.Vendor)
    if category:
        q = q.filter(models.Vendor.category == category)
    if status:
        q = q.filter(models.Vendor.approval_status == status)
    if search:
        q = q.filter(
            models.Vendor.company_name.ilike(f"%{search}%") |
            models.Vendor.contact_person.ilike(f"%{search}%") |
            models.Vendor.email.ilike(f"%{search}%") |
            models.Vendor.vendor_id.ilike(f"%{search}%")
        )
    total = q.count()
    vendors = q.order_by(models.Vendor.created_at.desc()).offset((page - 1) * limit).limit(limit).all()
    return {"data": [_to_out(v) for v in vendors], "meta": paginate(total, page, limit)}


@router.post("", response_model=schemas.VendorOut, status_code=201)
def create_vendor(
    body: schemas.CreateVendorBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    vendor_id = generate_vendor_id(db)
    vendor = models.Vendor(
        vendor_id=vendor_id,
        company_name=body.companyName,
        pan=body.pan,
        gst=body.gst,
        contact_person=body.contactPerson,
        email=body.email,
        phone=body.phone,
        address=body.address,
        bank_name=body.bankName,
        bank_account_number=body.bankAccountNumber,
        bank_ifsc=body.bankIfsc,
        category=body.category or "new",
        notes=body.notes,
    )
    db.add(vendor)
    db.flush()
    create_audit_log(db, "vendor", vendor.id, "created", current_user.id,
                     description=f"Vendor {vendor.company_name} ({vendor.vendor_id}) registered")
    db.commit()
    db.refresh(vendor)
    return _to_out(vendor)


@router.get("/{id}", response_model=schemas.VendorOut)
def get_vendor(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    return _to_out(_get_or_404(db, id))


@router.patch("/{id}", response_model=schemas.VendorOut)
def update_vendor(
    id: int,
    body: schemas.UpdateVendorBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    vendor = _get_or_404(db, id)
    updates = body.model_dump(exclude_none=True)
    field_map = {
        "companyName": "company_name", "contactPerson": "contact_person",
        "bankName": "bank_name", "bankAccountNumber": "bank_account_number",
        "bankIfsc": "bank_ifsc",
    }
    for k, v in updates.items():
        snake = field_map.get(k, k)
        setattr(vendor, snake, v)
    create_audit_log(db, "vendor", vendor.id, "updated", current_user.id,
                     description=f"Vendor {vendor.company_name} updated")
    db.commit()
    db.refresh(vendor)
    return _to_out(vendor)


@router.delete("/{id}", status_code=204)
def delete_vendor(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    vendor = _get_or_404(db, id)
    db.delete(vendor)
    db.commit()


@router.post("/{id}/approve", response_model=schemas.VendorOut)
def approve_vendor(
    id: int,
    body: schemas.ApproveVendorBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    vendor = _get_or_404(db, id)
    step_flow = {"ops": ("ops_review", "legal"), "legal": ("legal_review", "finance"), "finance": ("approved", "completed")}
    current_step = vendor.approval_step
    if current_step not in step_flow:
        raise HTTPException(status_code=400, detail="Vendor already processed")
    new_status, next_step = step_flow[current_step]
    vendor.approval_status = new_status if next_step != "completed" else "approved"
    vendor.approval_step = next_step
    desc = f"Vendor approved at {current_step} stage by {current_user.name}"
    if body.comments:
        desc += f" — {body.comments}"
    create_audit_log(db, "vendor", vendor.id, f"approved_{current_step}", current_user.id, description=desc)
    db.commit()
    db.refresh(vendor)
    stage_label = {"ops": "Ops Review", "legal": "Legal Review", "finance": "Finance Approval"}
    next_stage = {"ops": "Legal", "legal": "Finance", "finance": "Completed"}
    _notify_reviewers_by_role(db, vendor, current_user,
        notif_type="vendor_approved",
        title=f"Vendor approved: {vendor.company_name}",
        message=f"{current_user.name} approved {vendor.company_name} at the {stage_label.get(current_step, current_step)} stage. Next: {next_stage.get(current_step, 'Done')}.",
    )
    return _to_out(vendor)


@router.post("/{id}/reject", response_model=schemas.VendorOut)
def reject_vendor(
    id: int,
    body: schemas.RejectBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    vendor = _get_or_404(db, id)
    vendor.approval_status = "rejected"
    vendor.notes = (vendor.notes or "") + f"\nRejected: {body.reason}"
    create_audit_log(db, "vendor", vendor.id, "rejected", current_user.id,
                     description=f"Vendor rejected: {body.reason}")
    db.commit()
    db.refresh(vendor)
    _notify_reviewers_by_role(db, vendor, current_user,
        notif_type="vendor_rejected",
        title=f"Vendor rejected: {vendor.company_name}",
        message=f"{current_user.name} rejected {vendor.company_name}. Reason: {body.reason}",
    )
    return _to_out(vendor)


def _notify_reviewers_by_role(db, vendor, actor, notif_type: str, title: str, message: str):
    roles = ["super_admin", "ops_team", "legal", "finance"]
    reviewers = db.query(models.User).filter(
        models.User.role.in_(roles),
        models.User.status == "active",
        models.User.id != actor.id,
    ).all()
    for u in reviewers:
        create_notification(db, u.id, notif_type=notif_type, title=title, message=message,
                            entity_type="vendor", entity_id=vendor.id)
    try:
        db.commit()
    except Exception:
        db.rollback()


@router.get("/expiring-documents", response_model=list)
def list_expiring_documents(
    days: int = Query(30, ge=1, le=365),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(days=days)
    docs = db.query(models.VendorDocument).filter(
        models.VendorDocument.expiry_date != None,
        models.VendorDocument.expiry_date <= cutoff,
        models.VendorDocument.expiry_date >= now,
    ).order_by(models.VendorDocument.expiry_date.asc()).all()
    result = []
    for d in docs:
        vendor = db.query(models.Vendor).filter(models.Vendor.id == d.vendor_id).first()
        if not vendor:
            continue
        delta = d.expiry_date.replace(tzinfo=timezone.utc) - now
        result.append(schemas.ExpiringDocumentOut(
            id=d.id, vendorId=d.vendor_id,
            vendorName=vendor.company_name, vendorRef=vendor.vendor_id,
            documentType=d.document_type, fileName=d.file_name,
            expiryDate=d.expiry_date, daysUntilExpiry=int(delta.days),
            status=d.status,
        ))
    return result


@router.post("/bulk", response_model=schemas.BulkResultOut)
def bulk_vendor_action(
    body: schemas.BulkVendorBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    vendors = db.query(models.Vendor).filter(models.Vendor.id.in_(body.ids)).all()
    processed = 0
    failed = 0
    for vendor in vendors:
        try:
            if body.action == "delete":
                db.delete(vendor)
            elif body.action == "approve":
                vendor.approval_status = "approved"
                vendor.approval_step = "completed"
            elif body.action == "reject":
                vendor.approval_status = "rejected"
            elif body.action == "set_category" and body.value:
                vendor.category = body.value
            processed += 1
        except Exception:
            failed += 1
    db.commit()
    return schemas.BulkResultOut(
        processed=processed, failed=failed,
        message=f"Bulk {body.action}: {processed} processed, {failed} failed"
    )


@router.get("/{id}/risk-score", response_model=schemas.VendorRiskScoreOut)
def get_vendor_risk_score(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    vendor = _get_or_404(db, id)
    assignments = db.query(models.TaskVendorAssignment).filter(
        models.TaskVendorAssignment.vendor_id == id
    ).all()
    task_ids = [a.task_id for a in assignments]
    tasks = db.query(models.Task).filter(models.Task.id.in_(task_ids)).all() if task_ids else []
    total = len(tasks)
    rejected = sum(1 for t in tasks if t.status == "rejected")
    breached = sum(1 for t in tasks if t.sla_breached)
    rejection_rate = round((rejected / total * 100), 1) if total > 0 else 0.0
    breach_rate = round((breached / total * 100), 1) if total > 0 else 0.0
    doc_count = db.query(models.VendorDocument).filter(models.VendorDocument.vendor_id == id).count()
    doc_completeness = round(min(100.0, doc_count * 20), 1)
    risk_score = round(min(100.0, rejection_rate * 0.4 + breach_rate * 0.4 + (100 - doc_completeness) * 0.2), 1)
    if risk_score < 30:
        risk_level = "low"
    elif risk_score < 60:
        risk_level = "medium"
    else:
        risk_level = "high"
    return schemas.VendorRiskScoreOut(
        vendorId=id, riskScore=risk_score, riskLevel=risk_level,
        rejectionRate=rejection_rate, slaBreachRate=breach_rate,
        docCompleteness=doc_completeness, totalTasks=total,
    )


@router.get("/{id}/documents", response_model=list)
def list_vendor_documents(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _get_or_404(db, id)
    docs = db.query(models.VendorDocument).filter(models.VendorDocument.vendor_id == id).all()
    uploader_ids = [d.uploaded_by for d in docs if d.uploaded_by]
    uploaders = {u.id: u for u in db.query(models.User).filter(models.User.id.in_(uploader_ids)).all()} if uploader_ids else {}
    return [schemas.VendorDocumentOut(
        id=d.id, vendorId=d.vendor_id, documentType=d.document_type,
        fileName=d.file_name, fileUrl=d.file_url, fileSize=d.file_size,
        status=d.status, notes=d.notes, uploadedBy=d.uploaded_by,
        uploadedByName=uploaders[d.uploaded_by].name if d.uploaded_by and d.uploaded_by in uploaders else None,
        expiryDate=d.expiry_date, uploadedAt=d.uploaded_at,
    ) for d in docs]


@router.post("/{id}/documents", response_model=schemas.VendorDocumentOut, status_code=201)
def upload_vendor_document(
    id: int,
    body: schemas.UploadDocumentBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_or_404(db, id)
    expiry = None
    if body.expiryDate:
        try:
            expiry = datetime.fromisoformat(body.expiryDate.replace("Z", "+00:00"))
        except ValueError:
            pass
    doc = models.VendorDocument(
        vendor_id=id,
        document_type=body.documentType,
        file_name=body.fileName,
        file_url=body.fileUrl,
        file_size=body.fileSize,
        notes=body.notes,
        uploaded_by=current_user.id,
        expiry_date=expiry,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return schemas.VendorDocumentOut(
        id=doc.id, vendorId=doc.vendor_id, documentType=doc.document_type,
        fileName=doc.file_name, fileUrl=doc.file_url, fileSize=doc.file_size,
        status=doc.status, notes=doc.notes, uploadedBy=doc.uploaded_by,
        uploadedByName=current_user.name, expiryDate=doc.expiry_date, uploadedAt=doc.uploaded_at
    )


@router.patch("/{id}/documents/{doc_id}", response_model=schemas.VendorDocumentOut)
def update_vendor_document(
    id: int,
    doc_id: int,
    body: schemas.UpdateDocumentBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_or_404(db, id)
    doc = db.query(models.VendorDocument).filter(
        models.VendorDocument.id == doc_id,
        models.VendorDocument.vendor_id == id,
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if body.status is not None:
        doc.status = body.status
    if body.notes is not None:
        doc.notes = body.notes
    if body.expiryDate is not None:
        try:
            doc.expiry_date = datetime.fromisoformat(body.expiryDate.replace("Z", "+00:00"))
        except ValueError:
            pass
    db.commit()
    db.refresh(doc)
    uploader = db.query(models.User).filter(models.User.id == doc.uploaded_by).first() if doc.uploaded_by else None
    return schemas.VendorDocumentOut(
        id=doc.id, vendorId=doc.vendor_id, documentType=doc.document_type,
        fileName=doc.file_name, fileUrl=doc.file_url, fileSize=doc.file_size,
        status=doc.status, notes=doc.notes, uploadedBy=doc.uploaded_by,
        uploadedByName=uploader.name if uploader else None,
        expiryDate=doc.expiry_date, uploadedAt=doc.uploaded_at,
    )


@router.delete("/{id}/documents/{doc_id}", status_code=204)
def delete_vendor_document(
    id: int,
    doc_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_or_404(db, id)
    doc = db.query(models.VendorDocument).filter(
        models.VendorDocument.id == doc_id,
        models.VendorDocument.vendor_id == id,
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    db.delete(doc)
    db.commit()


@router.get("/{id}/approval-history", response_model=list)
def get_vendor_approval_history(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_or_404(db, id)
    logs = db.query(models.AuditLog).filter(
        models.AuditLog.entity_type == "vendor",
        models.AuditLog.entity_id == id,
        models.AuditLog.action.in_(["approved_ops", "approved_legal", "approved_finance", "rejected", "created"]),
    ).order_by(models.AuditLog.created_at.asc()).all()
    user_ids = [l.user_id for l in logs if l.user_id]
    users = {u.id: u for u in db.query(models.User).filter(models.User.id.in_(user_ids)).all()} if user_ids else {}
    return [schemas.ApprovalHistoryItem(
        id=l.id,
        action=l.action,
        description=l.description,
        approverName=users[l.user_id].name if l.user_id and l.user_id in users else "System",
        createdAt=l.created_at.isoformat() if l.created_at else None,
    ) for l in logs]


@router.get("/{id}/performance", response_model=schemas.VendorPerformance)
def get_vendor_performance(id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    _get_or_404(db, id)
    assignments = db.query(models.TaskVendorAssignment).filter(
        models.TaskVendorAssignment.vendor_id == id
    ).all()
    task_ids = [a.task_id for a in assignments]
    tasks = db.query(models.Task).filter(models.Task.id.in_(task_ids)).all() if task_ids else []

    total = len(tasks)
    completed = sum(1 for t in tasks if t.status == "closed")
    pending = sum(1 for t in tasks if t.status in ("assigned", "in_progress", "submitted"))
    rejected = sum(1 for t in tasks if t.status == "rejected")
    on_time = sum(1 for t in tasks if t.status == "closed" and not t.sla_breached)

    on_time_rate = (on_time / completed * 100) if completed > 0 else 100.0
    rejection_rate = (rejected / total * 100) if total > 0 else 0.0
    quality = max(0.0, 100.0 - rejection_rate - (0 if not tasks else sum(1 for t in tasks if t.sla_breached) / total * 20))

    return schemas.VendorPerformance(
        vendorId=id,
        onTimeSubmissionRate=round(on_time_rate, 2),
        rejectionRate=round(rejection_rate, 2),
        avgCompletionDays=0.0,
        qualityScore=round(quality, 2),
        totalTasks=total,
        completedTasks=completed,
        pendingTasks=pending,
        rejectedTasks=rejected,
    )


def _get_or_404(db: Session, id: int) -> models.Vendor:
    v = db.query(models.Vendor).filter(models.Vendor.id == id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vendor not found")
    return v


def _to_out(v: models.Vendor) -> schemas.VendorOut:
    return schemas.VendorOut(
        id=v.id, vendorId=v.vendor_id, companyName=v.company_name,
        pan=v.pan, gst=v.gst, contactPerson=v.contact_person,
        email=v.email, phone=v.phone, address=v.address,
        bankName=v.bank_name, bankAccountNumber=v.bank_account_number,
        bankIfsc=v.bank_ifsc, category=v.category,
        approvalStatus=v.approval_status, approvalStep=v.approval_step,
        performanceScore=float(v.performance_score) if v.performance_score else None,
        notes=v.notes, userId=v.user_id,
        createdAt=v.created_at, updatedAt=v.updated_at,
    )
