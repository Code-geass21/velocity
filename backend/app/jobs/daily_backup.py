from __future__ import annotations

import logging

logger = logging.getLogger("velocity.jobs.daily_backup")


def run() -> None:
    """Check if each active user needs today's automatic backup (implemented in Phase 5)."""
    logger.debug("daily_backup job tick (Phase 5 stub)")
