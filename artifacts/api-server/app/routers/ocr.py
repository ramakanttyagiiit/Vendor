import io
import re
import logging
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ocr", tags=["ocr"])


def extract_fields_from_text(text: str) -> dict:
    fields: dict = {}

    email = re.search(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}", text)
    if email:
        fields["email"] = email.group()

    phone = re.search(r"(?:\+91[\s\-]?)?[6-9]\d{9}", text)
    if phone:
        fields["phone"] = re.sub(r"[\s\-]", "", phone.group())

    pan = re.search(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b", text)
    if pan:
        fields["pan"] = pan.group()

    gst = re.search(r"\b\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][0-9A-Z]\b", text)
    if gst:
        fields["gst"] = gst.group()

    date = re.search(r"\b\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4}\b", text)
    if date:
        fields["date"] = date.group()

    pin = re.search(r"\b[1-9][0-9]{5}\b", text)
    if pin:
        fields["pincode"] = pin.group()

    ifsc = re.search(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", text)
    if ifsc:
        fields["ifsc"] = ifsc.group()

    bank_acc = re.search(r"\b\d{9,18}\b", text)
    if bank_acc:
        fields["bank_account"] = bank_acc.group()

    for line in text.split("\n"):
        line = line.strip()
        if re.search(r"(?:Pvt|Ltd|LLP|Inc|Corp|Services|Solutions|Technologies|Enterprises|Group)\b", line, re.IGNORECASE):
            cleaned = re.sub(r"\s+", " ", line).strip()
            if 5 < len(cleaned) < 120:
                fields["company_name"] = cleaned
                break

    name_match = re.search(r"(?:Name|Proprietor|Director|Partner)[:\s]+([A-Z][a-z]+(?: [A-Z][a-z]+)+)", text)
    if name_match:
        fields["contact_person"] = name_match.group(1)

    addr_match = re.search(
        r"(?:Address|Addr)[:\s]+(.{10,120}?)(?:\n|$)", text, re.IGNORECASE
    )
    if addr_match:
        fields["address"] = addr_match.group(1).strip()

    return fields


@router.post("/extract", response_model=schemas.OcrExtractOut)
async def extract_document(
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    content = await file.read()
    filename = file.filename.lower()
    raw_text = ""

    if filename.endswith(".pdf"):
        try:
            import pdfplumber
            with pdfplumber.open(io.BytesIO(content)) as pdf:
                parts = []
                for page in pdf.pages:
                    t = page.extract_text()
                    if t:
                        parts.append(t)
            raw_text = "\n".join(parts)
        except ImportError:
            raise HTTPException(status_code=500, detail="PDF processing library not available")
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"Could not read PDF: {e}")

    elif filename.endswith((".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".webp")):
        try:
            import pytesseract
            from PIL import Image
            img = Image.open(io.BytesIO(content))
            raw_text = pytesseract.image_to_string(img)
        except ImportError:
            try:
                from PIL import Image
                img = Image.open(io.BytesIO(content))
                raw_text = f"[Image {img.size[0]}x{img.size[1]} — Tesseract OCR not installed; only PDF text extraction is supported]"
            except Exception:
                raw_text = "[Could not process image]"
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"Image OCR failed: {e}")

    elif filename.endswith(".txt"):
        try:
            raw_text = content.decode("utf-8")
        except Exception:
            raw_text = content.decode("latin-1", errors="replace")

    else:
        raise HTTPException(status_code=415, detail="Unsupported file type. Upload PDF, image, or .txt")

    extracted_fields = extract_fields_from_text(raw_text) if raw_text else {}

    return schemas.OcrExtractOut(
        rawText=raw_text[:8000],
        extractedFields=extracted_fields,
        pageCount=raw_text.count("\f") + 1 if raw_text else 0,
        fileName=file.filename,
    )
