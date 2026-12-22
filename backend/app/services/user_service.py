from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.attachment import Attachment
from app.models.preference import UserPreference
from app.models.user import User
from app.schemas.preference import PreferenceRead, PreferenceUpdate
from app.schemas.user import (
    AdminUserCreate,
    AdminUserUpdate,
    ProfileUpdateRequest,
    UserRead,
)
from app.services import log_service
from app.utils.security import hash_password


def _ensure_preferences(db: Session, user_id: uuid.UUID) -> UserPreference:
    pref = db.get(UserPreference, user_id)
    if pref is None:
        pref = UserPreference(
            user_id=user_id,
            theme="system",
            timezone=get_settings().app_timezone,
        )
        db.add(pref)
        db.flush()
    return pref


def to_user_read(user: User, pref: UserPreference | None = None) -> UserRead:
    avatar_url = (
        f"/api/users/avatars/{user.avatar_attachment_id}"
        if user.avatar_attachment_id
        else None
    )
    return UserRead(
        id=user.id,
        username=user.username,
        email=user.email,
        role=user.role,
        display_name=user.display_name,
        avatar_attachment_id=user.avatar_attachment_id,
        avatar_url=avatar_url,
        is_active=user.is_active,
        created_at=user.created_at,
        preferences=PreferenceRead.model_validate(pref) if pref else None,
    )


def get_profile(db: Session, user: User) -> UserRead:
    pref = _ensure_preferences(db, user.id)
    db.commit()
    return to_user_read(user, pref)


def update_own_profile(db: Session, user: User, payload: ProfileUpdateRequest) -> UserRead:
    user.display_name = payload.display_name.strip()
    pref = _ensure_preferences(db, user.id)
    log_service.write(
        db,
        user_id=user.id,
        message=f"You updated your display name to '{user.display_name}'.",
        action="profile_update",
        area="account",
        level="info",
    )
    db.commit()
    db.refresh(user)
    return to_user_read(user, pref)


def update_own_preferences(db: Session, user: User, payload: PreferenceUpdate) -> PreferenceRead:
    pref = _ensure_preferences(db, user.id)
    changes: list[str] = []

    if payload.theme is not None and payload.theme != pref.theme:
        pref.theme = payload.theme
        changes.append(f"theme to {payload.theme}")
    if payload.timezone is not None and payload.timezone != pref.timezone:
        pref.timezone = payload.timezone
        changes.append(f"time zone to {payload.timezone}")
    if "default_goal_id" in payload.model_fields_set:
        pref.default_goal_id = payload.default_goal_id

    if changes:
        log_service.write(
            db,
            user_id=user.id,
            message=f"You updated your preferences ({', '.join(changes)}).",
            action="preferences_update",
            area="account",
            level="info",
        )
    db.commit()
    db.refresh(pref)
    return PreferenceRead.model_validate(pref)


def list_users(db: Session) -> list[UserRead]:
    users = db.scalars(select(User).order_by(User.created_at.asc())).all()
    prefs = {
        p.user_id: p for p in db.scalars(select(UserPreference)).all()
    }
    return [to_user_read(u, prefs.get(u.id)) for u in users]


def create_user(db: Session, admin: User, payload: AdminUserCreate) -> UserRead:
    username = payload.username.strip()
    email = payload.email.strip().lower()

    existing = db.scalar(
        select(User).where(
            or_(
                func.lower(User.username) == username.lower(),
                func.lower(User.email) == email,
            )
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with that username or email already exists.",
        )

    new_user = User(
        username=username,
        email=email,
        display_name=payload.display_name.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=True,
    )
    db.add(new_user)
    db.flush()

    pref = UserPreference(
        user_id=new_user.id,
        theme="system",
        timezone=get_settings().app_timezone,
    )
    db.add(pref)

    log_service.write(
        db,
        user_id=admin.id,
        message=f"Admin created account '{new_user.username}' ({new_user.role}).",
        action="admin_user_create",
        area="account",
        level="info",
    )
    db.commit()
    db.refresh(new_user)
    return to_user_read(new_user, pref)


def _count_other_active_admins(db: Session, exclude_user_id: uuid.UUID) -> int:
    count = db.scalar(
        select(func.count())
        .select_from(User)
        .where(
            User.role == "admin",
            User.is_active.is_(True),
            User.id != exclude_user_id,
        )
    )
    return int(count or 0)


def update_user(
    db: Session,
    admin: User,
    target_user_id: uuid.UUID,
    payload: AdminUserUpdate,
) -> UserRead:
    target = db.get(User, target_user_id)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if target.id == admin.id and payload.is_active is False:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot disable your own account.",
        )

    removing_admin_access = (
        target.role == "admin"
        and target.is_active
        and (payload.role == "user" or payload.is_active is False)
    )
    if removing_admin_access and _count_other_active_admins(db, target.id) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one active admin account must remain.",
        )

    changes: list[str] = []
    if payload.display_name is not None:
        target.display_name = payload.display_name.strip()
        changes.append("display name")
    if payload.role is not None and payload.role != target.role:
        target.role = payload.role
        changes.append(f"role to {payload.role}")
    if payload.is_active is not None and payload.is_active != target.is_active:
        target.is_active = payload.is_active
        changes.append("enabled" if payload.is_active else "disabled")

    if changes:
        log_service.write(
            db,
            user_id=admin.id,
            message=f"Admin updated account '{target.username}' ({', '.join(changes)}).",
            action="admin_user_update",
            area="account",
            level="info",
        )

    pref = _ensure_preferences(db, target.id)
    db.commit()
    db.refresh(target)
    return to_user_read(target, pref)


def reset_user_password(
    db: Session,
    admin: User,
    target_user_id: uuid.UUID,
    new_password: str,
) -> None:
    target = db.get(User, target_user_id)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    target.password_hash = hash_password(new_password)
    log_service.write(
        db,
        user_id=admin.id,
        message=f"Admin reset the password for '{target.username}'.",
        action="admin_password_reset",
        area="account",
        level="warning",
    )
    db.commit()


def delete_user(db: Session, admin: User, target_user_id: uuid.UUID) -> None:
    target = db.get(User, target_user_id)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if target.id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete your own account.",
        )

    if target.role == "admin" and target.is_active and _count_other_active_admins(db, target.id) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one active admin account must remain.",
        )

    # Collect stored attachment filenames so we delete files only after DB commit
    filenames = db.scalars(
        select(Attachment.stored_filename).where(Attachment.user_id == target.id)
    ).all()
    username = target.username

    db.delete(target)
    log_service.write(
        db,
        user_id=admin.id,
        message=f"Admin deleted account '{username}' and all of its data.",
        action="admin_user_delete",
        area="account",
        level="warning",
    )
    db.commit()

    upload_dir = get_settings().upload_dir
    for name in filenames:
        file_path = upload_dir / Path(name).name
        file_path.unlink(missing_ok=True)
