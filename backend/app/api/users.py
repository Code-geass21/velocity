from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_admin_user, get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.preference import PreferenceRead, PreferenceUpdate
from app.schemas.user import (
    AdminResetPasswordRequest,
    AdminUserCreate,
    AdminUserUpdate,
    ProfileUpdateRequest,
    UserRead,
)
from app.services import attachment_service, user_service

router = APIRouter(prefix="/api/users", tags=["users"])


# --- Current user profile, preferences, and avatar ---

@router.patch("/me/profile", response_model=UserRead)
def update_my_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return user_service.update_own_profile(db, current_user, payload)


@router.patch("/me/preferences", response_model=PreferenceRead)
def update_my_preferences(
    payload: PreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return user_service.update_own_preferences(db, current_user, payload)


@router.post("/me/avatar", response_model=UserRead)
async def upload_my_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await attachment_service.upload_avatar(db, current_user, file)


@router.delete("/me/avatar", response_model=UserRead)
def delete_my_avatar(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return attachment_service.remove_avatar(db, current_user)


@router.get("/avatars/{attachment_id}")
def get_avatar(
    attachment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file_path, content_type = attachment_service.get_avatar_file(db, current_user, attachment_id)
    return FileResponse(path=file_path, media_type=content_type)


# --- Admin account management ---

@router.get("", response_model=list[UserRead])
def list_users(
    _admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    return user_service.list_users(db)


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AdminUserCreate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    return user_service.create_user(db, admin, payload)


@router.patch("/{user_id}", response_model=UserRead)
def update_user(
    user_id: uuid.UUID,
    payload: AdminUserUpdate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    return user_service.update_user(db, admin, user_id, payload)


@router.post("/{user_id}/reset-password", status_code=status.HTTP_204_NO_CONTENT)
def reset_user_password(
    user_id: uuid.UUID,
    payload: AdminResetPasswordRequest,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    user_service.reset_user_password(db, admin, user_id, payload.new_password)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: uuid.UUID,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    user_service.delete_user(db, admin, user_id)
