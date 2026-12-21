from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy import func, select, text

from app.main import app, seed_first_admin
from app.models.app_log import AppLog
from app.models.user import User
from app.services import log_service


def test_health_endpoints_return_ok_and_request_id(client: TestClient):
    for path in ("/health", "/api/health"):
        res = client.get(path)
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["database"] == "ok"
        assert res.headers.get("X-Request-ID")


def test_seed_first_admin_runs_once(db_session):
    created_first = seed_first_admin()
    created_second = seed_first_admin()

    assert created_first is True
    assert created_second is False

    users = db_session.scalars(select(User)).all()
    assert len(users) == 1
    assert users[0].role == "admin"


def test_activity_log_service_writes_entry(db_session):
    log_service.write(
        db_session,
        message="You created a goal named Running.",
        action="goal_create",
        area="goals",
        level="info",
    )
    db_session.commit()

    count = db_session.scalar(select(func.count()).select_from(AppLog))
    assert count == 1


def test_all_eight_migrations_applied(db_session):
    applied = db_session.execute(
        text("SELECT filename FROM schema_migrations ORDER BY filename")
    ).scalars().all()
    assert len(applied) == 8
    assert applied[0] == "001_users.sql"
    assert applied[-1] == "008_audit_triggers.sql"


def test_global_error_handler_logs_plain_language_message(db_session):
    @app.get("/api/_test_boom")
    def _boom():
        raise RuntimeError("simulated database crash")

    with TestClient(app, raise_server_exceptions=False) as c:
        res = c.get("/api/_test_boom")

    assert res.status_code == 500
    body = res.json()
    assert "Nothing was changed" in body["detail"]
    assert body["request_id"] == res.headers.get("X-Request-ID")

    log_row = db_session.scalar(
        select(AppLog).where(AppLog.action == "unhandled_error")
    )
    assert log_row is not None
    assert log_row.level == "problem"
    assert log_row.details["error_type"] == "RuntimeError"
