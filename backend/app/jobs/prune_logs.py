from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select

from app.database import SessionLocal
from app.models.app_log import AppLog
from app.models.setting import AppSetting
from app.services import log_service

logger = logging.getLogger("velocity.jobs.prune_logs")


def run() -> int:
    db = SessionLocal()
    try:
        raw_days = db.scalar(
            select(AppSetting.value).where(AppSetting.key == "log_retention_days")
        )
        retention_days = max(1, int(raw_days)) if raw_days else 90
        cutoff = datetime.now(timezone.utc) - timedelta(days=retention_days)

        result = db.execute(delete(AppLog).where(AppLog.created_at < cutoff))
        deleted_count = result.rowcount or 0
        if deleted_count > 0:
            log_service.write(
                db,
                message=f"Removed {deleted_count} old activity log entries older than {retention_days} days.",
                action="prune_logs",
                area="system",
                level="info",
            )
            logger.info("Pruned %d old activity log entries", deleted_count)
        db.commit()
        return deleted_count
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
