from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from .. import models, schemas
from ..auth import (
    hash_password, verify_password, create_access_token,
    create_refresh_token, decode_token, get_current_user
)
from ..database import get_db
from ..utils import create_audit_log

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=schemas.AuthResponse)
def login(body: schemas.LoginBody, request: Request, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == body.email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.status != "active":
        raise HTTPException(status_code=403, detail="Account is inactive")

    access_token = create_access_token(user.id, user.role)
    refresh_token_str = create_refresh_token(user.id)

    expires_at = datetime.now(timezone.utc) + timedelta(days=30)
    db_token = models.RefreshToken(
        user_id=user.id,
        token=refresh_token_str,
        expires_at=expires_at,
    )
    db.add(db_token)
    now = datetime.now(timezone.utc)
    user.last_login = now
    user.last_seen = now

    create_audit_log(db, "user", user.id, "login", user.id,
                     description=f"User {user.name} logged in",
                     ip_address=request.client.host if request.client else None)
    db.commit()

    dept = db.query(models.Department).filter(models.Department.id == user.department_id).first() if user.department_id else None
    user_out = _build_user_out(user, dept)
    return schemas.AuthResponse(accessToken=access_token, refreshToken=refresh_token_str, user=user_out)


@router.post("/refresh", response_model=schemas.AuthResponse)
def refresh_token(body: schemas.RefreshTokenBody, db: Session = Depends(get_db)):
    payload = decode_token(body.refreshToken)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid token type")

    db_token = db.query(models.RefreshToken).filter(
        models.RefreshToken.token == body.refreshToken
    ).first()
    if not db_token:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    if db_token.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        db.delete(db_token)
        db.commit()
        raise HTTPException(status_code=401, detail="Refresh token expired")

    user = db.query(models.User).filter(models.User.id == db_token.user_id).first()
    if not user or user.status != "active":
        raise HTTPException(status_code=401, detail="User not found or inactive")

    db.delete(db_token)

    access_token = create_access_token(user.id, user.role)
    new_refresh = create_refresh_token(user.id)
    expires_at = datetime.now(timezone.utc) + timedelta(days=30)
    new_token = models.RefreshToken(user_id=user.id, token=new_refresh, expires_at=expires_at)
    db.add(new_token)
    db.commit()

    dept = db.query(models.Department).filter(models.Department.id == user.department_id).first() if user.department_id else None
    return schemas.AuthResponse(accessToken=access_token, refreshToken=new_refresh, user=_build_user_out(user, dept))


@router.post("/logout", response_model=schemas.MessageResponse)
def logout(body: schemas.RefreshTokenBody, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(models.RefreshToken).filter(
        models.RefreshToken.token == body.refreshToken,
        models.RefreshToken.user_id == current_user.id
    ).delete()
    db.commit()
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=schemas.UserOut)
def get_me(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    dept = db.query(models.Department).filter(models.Department.id == current_user.department_id).first() if current_user.department_id else None
    return _build_user_out(current_user, dept)


@router.post("/change-password", response_model=schemas.MessageResponse)
def change_password(body: schemas.ChangePasswordBody, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(body.currentPassword, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    current_user.password_hash = hash_password(body.newPassword)
    db.commit()
    return {"message": "Password changed successfully"}


def _build_user_out(user: models.User, dept) -> schemas.UserOut:
    from datetime import timedelta, timezone as tz
    now = datetime.now(tz.utc)
    last_seen = user.last_seen
    is_online = (
        last_seen is not None and
        (now - (last_seen if last_seen.tzinfo else last_seen.replace(tzinfo=tz.utc))) < timedelta(minutes=5)
    )
    return schemas.UserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        departmentId=user.department_id,
        departmentName=dept.name if dept else None,
        status=user.status,
        avatarUrl=user.avatar_url,
        createdAt=user.created_at,
        lastLogin=user.last_login,
        lastSeen=user.last_seen,
        isOnline=is_online,
    )
