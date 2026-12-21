from __future__ import annotations

import logging
import os
from pathlib import Path

import psycopg
from psycopg.conninfo import make_conninfo

logger = logging.getLogger("velocity.migrate")

# Arbitrary fixed lock key unique to Velocity migrations
MIGRATION_LOCK_KEY = 54310001


def _build_conninfo() -> str:
    return make_conninfo(
        host=os.environ["POSTGRES_HOST"],
        port=os.environ.get("POSTGRES_PORT", "5432"),
        user=os.environ["POSTGRES_USER"],
        password=os.environ["POSTGRES_PASSWORD"],
        dbname=os.environ["POSTGRES_DB"],
    )


def _default_migrations_dir() -> Path:
    # Works both inside Docker (/app/db/migrations) and in local repo (velocity/db/migrations)
    candidates = [
        Path("/app/db/migrations"),
        Path(__file__).resolve().parents[2] / "db" / "migrations",
    ]
    for path in candidates:
        if path.is_dir():
            return path
    raise FileNotFoundError("Could not locate db/migrations directory")


def run_migrations(
    conninfo: str | None = None,
    migrations_dir: Path | None = None,
) -> list[str]:
    dsn = conninfo or _build_conninfo()
    mig_dir = migrations_dir or _default_migrations_dir()
    sql_files = sorted(mig_dir.glob("*.sql"))

    applied_now: list[str] = []

    with psycopg.connect(dsn, autocommit=False) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT pg_advisory_lock(%s)", (MIGRATION_LOCK_KEY,))
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                    filename TEXT PRIMARY KEY,
                    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
        conn.commit()

        try:
            with conn.cursor() as cur:
                cur.execute("SELECT filename FROM schema_migrations")
                already_applied = {row[0] for row in cur.fetchall()}

            for sql_file in sql_files:
                if sql_file.name in already_applied:
                    continue

                sql_text = sql_file.read_text(encoding="utf-8").strip()
                if not sql_text:
                    raise RuntimeError(
                        f"Migration file {sql_file.name} is empty; refusing to mark it applied."
                    )

                logger.info("Applying migration: %s", sql_file.name)
                with conn.transaction():
                    with conn.cursor() as cur:
                        cur.execute(sql_text)
                        cur.execute(
                            "INSERT INTO schema_migrations (filename) VALUES (%s)",
                            (sql_file.name,),
                        )
                applied_now.append(sql_file.name)
        finally:
            with conn.cursor() as cur:
                cur.execute("SELECT pg_advisory_unlock(%s)", (MIGRATION_LOCK_KEY,))
            conn.commit()

    return applied_now


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )
    newly_applied = run_migrations()
    if newly_applied:
        logger.info("Applied %d migration(s): %s", len(newly_applied), ", ".join(newly_applied))
    else:
        logger.info("Database schema is up to date.")
