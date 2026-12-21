from __future__ import annotations

import logging
import uuid
from contextvars import ContextVar
from typing import Any

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.app_log import AppLog

logger = logging.getLogger("velocity.activity")

request_id_ctx: ContextVar[str | None] = ContextVar("request_id", default=None)

VALID_AREAS = {"account", "goals", "parameters", "baselines", "entries", "backups", "system"}
VALID_LEVELS = {"info", "warning", "problem"}


def write(
    db: Session,
    *,
    message: str,
    action: str,
    area: str,
    level: str = "info",
    user_id: uuid.UUID | None = None,
    request_id: str | None = None,
    details: dict[str, Any] | None = None,
) -> AppLog:
    if area not in VALID_AREAS:
        raise ValueError(f"Unsupported log area: {area}")
    if level not in VALID_LEVELS:
        raise ValueError(f"Unsupported log level: {level}")

    entry = AppLog(
        user_id=user_id,
        message=message,
        action=action,
        area=area,
        level=level,
        request_id=request_id or request_id_ctx.get(),
        details=details,
    )
    db.add(entry)
    return entry


def write_isolated(
    *,
    message: str,
    action: str,
    area: str,
    level: str = "problem",
    user_id: uuid.UUID | None = None,
    request_id: str | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    """Persist a log entry in its own transaction (safe after request rollback)."""
    db = SessionLocal()
    try:
        write(
            db,
            message=message,
            action=action,
            area=area,
            level=level,
            user_id=user_id,
            request_id=request_id,
            details=details,
        )
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Failed to persist isolated activity log: %s", message)
    finally:
        db.close()
