from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import get_settings
from app.database import SessionLocal, engine
from app.main import app
from app.migrate import run_migrations


@pytest.fixture(scope="session", autouse=True)
def verify_test_database_and_migrate():
    settings = get_settings()
    if not settings.postgres_db.endswith("_test"):
        raise RuntimeError(
            f"Refusing to run tests against non-test database '{settings.postgres_db}'. "
            "POSTGRES_DB must end with '_test'."
        )
    run_migrations(conninfo=settings.psycopg_conninfo)
    yield
    engine.dispose()


@pytest.fixture(autouse=True)
def clean_tables():
    """Reset user/data tables between tests while preserving schema_migrations and app_settings."""
    with engine.begin() as conn:
        conn.execute(
            text(
                """
                TRUNCATE TABLE
                    entry_values,
                    entries,
                    baselines,
                    parameters,
                    goals,
                    backup_runs,
                    app_logs,
                    user_preferences,
                    attachments,
                    users
                RESTART IDENTITY CASCADE
                """
            )
        )
    yield


@pytest.fixture()
def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client
