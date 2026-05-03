import uuid
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db
from ..utils import create_notification

router = APIRouter(tags=["vendor-portal"])


@router.post("/vendors/{id}/portal-link")
def generate_portal_link(
    id: int,
    body: schemas.CreatePortalLinkBody,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    vendor = db.query(models.Vendor).filter(models.Vendor.id == id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")

    token = str(uuid.uuid4()).replace("-", "")
    expires_at = datetime.now(timezone.utc) + timedelta(days=body.expiryDays or 7)

    portal_token = models.VendorPortalToken(
        vendor_id=id,
        token=token,
        form_id=body.formId,
        message=body.message,
        expires_at=expires_at,
        created_by=current_user.id,
    )
    db.add(portal_token)
    db.commit()
    db.refresh(portal_token)
    return {
        "token": token,
        "vendorId": id,
        "expiresAt": expires_at.isoformat(),
        "portalUrl": f"/vendor-portal/{token}",
    }


@router.get("/portal/{token}")
def get_portal_info(token: str, db: Session = Depends(get_db)):
    pt = db.query(models.VendorPortalToken).filter(models.VendorPortalToken.token == token).first()
    if not pt:
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    if pt.is_used:
        raise HTTPException(status_code=410, detail="This link has already been used")
    now = datetime.now(timezone.utc)
    if pt.expires_at and pt.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=410, detail="This link has expired")

    vendor = db.query(models.Vendor).filter(models.Vendor.id == pt.vendor_id).first()
    form = None
    if pt.form_id:
        f = db.query(models.Form).filter(models.Form.id == pt.form_id).first()
        if f:
            form = {"id": f.id, "name": f.name, "description": f.description, "fields": f.fields}

    return {
        "vendorId": vendor.id,
        "vendorName": vendor.company_name,
        "contactPerson": vendor.contact_person,
        "email": vendor.email,
        "message": pt.message,
        "form": form,
        "expiresAt": pt.expires_at.isoformat() if pt.expires_at else None,
    }


@router.post("/portal/{token}/submit")
def submit_portal_form(token: str, body: schemas.PortalSubmitBody, db: Session = Depends(get_db)):
    pt = db.query(models.VendorPortalToken).filter(models.VendorPortalToken.token == token).first()
    if not pt:
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    if pt.is_used:
        raise HTTPException(status_code=410, detail="This link has already been used")
    now = datetime.now(timezone.utc)
    if pt.expires_at and pt.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=410, detail="This link has expired")

    vendor = db.query(models.Vendor).filter(models.Vendor.id == pt.vendor_id).first()

    # Update vendor fields if provided
    if body.contactPerson:
        vendor.contact_person = body.contactPerson
    if body.phone:
        vendor.phone = body.phone
    if body.address:
        vendor.address = body.address
    if body.pan:
        vendor.pan = body.pan
    if body.gst:
        vendor.gst = body.gst
    if body.bankName:
        vendor.bank_name = body.bankName
    if body.bankAccountNumber:
        vendor.bank_account_number = body.bankAccountNumber
    if body.bankIfsc:
        vendor.bank_ifsc = body.bankIfsc

    # Save form data as a document record
    if body.formData:
        import json
        doc = models.VendorDocument(
            vendor_id=vendor.id,
            document_type="portal_submission",
            file_name=f"portal_submission_{now.strftime('%Y%m%d_%H%M%S')}.json",
            file_url="",
            status="pending",
        )
        db.add(doc)

    # Mark token used
    pt.is_used = True

    # Notify creator
    if pt.created_by:
        create_notification(
            db, pt.created_by,
            notif_type="portal_submission",
            title=f"Portal submission from {vendor.company_name}",
            message=f"{vendor.contact_person} has submitted their vendor details via the self-service portal.",
            entity_type="vendor", entity_id=vendor.id,
        )

    db.commit()
    return {"message": "Submission received. Thank you!"}
