from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field

from app.schemas.preference import PreferenceRead


class UserRead(BaseModel):
    id: uuid.UUID
    username: str
    email: str
    role: Literal["admin", "user"]
    display_name: str
    avatar_attachment_id: uuid.UUID | None = None
    avatar_url: str | None = None
    is_active: bool
    created_at: datetime
    preferences: PreferenceRead | None = None


class ProfileUpdateRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=120)


class AdminUserCreate(BaseModel):
    username: str = Field(min_length=2, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    email: EmailStr
    display_name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=8, max_length=255)
    role: Literal["admin", "user"] = "user"


class AdminUserUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    role: Literal["admin", "user"] | None = None
    is_active: bool | None = None


class AdminResetPasswordRequest(BaseModel):
    new_password: str = Field(min_length=8, max_length=255)
