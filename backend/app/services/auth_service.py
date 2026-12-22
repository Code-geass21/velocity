from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.auth import ChangePasswordRequest, LoginRequest, TokenResponse
from app.services import log_service, user_service
from app.utils.security import create_access_token, hash_password, verify_password


def login(db: Session, payload: LoginRequest) -> TokenResponse:
    identifier = payload.username.strip().lower()
    user = db.scalar(
        select(User).where(
            or_(
                func.lower(User.username) == identifier,
                func.lower(User.email) == identifier,
            )
        )
    )

    if user is None or not verify_password(payload.password, user.password_hash):
        log_service.write(
            db,
            user_id=user.id if user else None,
            message=f"Failed sign-in attempt for '{payload.username.strip()}'.",
            action="login_failed",
            area="account",
            level="warning",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password.",
        )

    if not user.is_active:
        log_service.write(
            db,
            user_id=user.id,
            message=f"Blocked sign-in attempt for disabled account '{user.username}'.",
            action="login_blocked_disabled",
            area="account",
            level="warning",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been disabled by an administrator.",
        )

    token = create_access_token(subject=str(user.id), role=user.role)
    pref = user_service._ensure_preferences(db, user.id)
    log_service.write(
        db,
        user_id=user.id,
        message=f"Signed in as '{user.username}'.",
        action="login_success",
        area="account",
        level="info",
    )
    db.commit()

    return TokenResponse(
        access_token=token,
        user=user_service.to_user_read(user, pref),
    )


def change_password(db: Session, user: User, payload: ChangePasswordRequest) -> None:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your current password is incorrect.",
        )

    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )

    user.password_hash = hash_password(payload.new_password)
    log_service.write(
        db,
        user_id=user.id,
        message="You changed your password.",
        action="password_change",
        area="account",
        level="info",
    )
    db.commit()
