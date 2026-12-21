from __future__ import annotations

import logging
import signal
import time
import traceback
from collections.abc import Callable

from app.config import get_settings
from app.jobs import daily_backup, prune_logs
from app.services import log_service

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("velocity.worker")

_stop_requested = False


def _handle_signal(signum: int, _frame) -> None:
    global _stop_requested
    logger.info("Received signal %s; shutting down worker after current cycle.", signum)
    _stop_requested = True


def safe_run(name: str, job_fn: Callable[[], object]) -> None:
    try:
        job_fn()
    except Exception as exc:
        logger.exception("Worker job '%s' failed", name)
        log_service.write_isolated(
            message=f"Background task '{name}' ran into a problem and will retry later.",
            action=f"job_{name}_failed",
            area="backups" if "backup" in name else "system",
            level="problem",
            details={
                "job": name,
                "error_type": type(exc).__name__,
                "error": str(exc),
                "traceback": traceback.format_exc(),
            },
        )


def main() -> None:
    settings = get_settings()
    signal.signal(signal.SIGTERM, _handle_signal)
    signal.signal(signal.SIGINT, _handle_signal)

    logger.info(
        "Velocity worker started (timezone=%s, poll=%ss)",
        settings.app_timezone,
        settings.worker_poll_seconds,
    )

    jobs: list[tuple[str, Callable[[], object]]] = [
        ("daily_backup", daily_backup.run),
        ("prune_logs", prune_logs.run),
    ]

    while not _stop_requested:
        for name, job_fn in jobs:
            if _stop_requested:
                break
            safe_run(name, job_fn)

        # Sleep in short increments so container stop signals exit quickly
        for _ in range(settings.worker_poll_seconds):
            if _stop_requested:
                break
            time.sleep(1)

    logger.info("Velocity worker stopped cleanly.")


if __name__ == "__main__":
    main()
