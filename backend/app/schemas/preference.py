from __future__ import annotations

import uuid
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, field_validator


class PreferenceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    theme: Literal["light", "dark", "system"]
    timezone: str
    default_goal_id: uuid.UUID | None = None


class PreferenceUpdate(BaseModel):
    theme: Literal["light", "dark", "system"] | None = None
    timezone: str | None = None
    default_goal_id: uuid.UUID | None = None

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        try:
            ZoneInfo(value)
        except ZoneInfoNotFoundError as exc:
            raise ValueError(f"Unknown time zone: {value}") from exc
        return value
