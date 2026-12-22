from __future__ import annotations

import logging
import traceback
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import func, select

from app.api import auth as auth_api
from app.api import users as users_api
from app.config import get_settings
from app.database import SessionLocal, check_db_connection
from app.models.preference import UserPreference
from app.models.user import User
from app.services import log_service
from app.utils.security import hash_password

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("velocity.main")


def seed_first_admin() -> bool:
    """Create the initial admin account from .env only when no users exist yet."""
    settings = get_settings()
    db = SessionLocal()
    try:
        user_count = db.scalar(select(func.count()).select_from(User))
        if user_count and user_count > 0:
            return False

        admin = User(
            username=settings.admin_username.strip(),
            email=settings.admin_email.strip().lower(),
            password_hash=hash_password(settings.admin_password),
            role="admin",
            display_name=settings.admin_username.strip(),
            is_active=True,
        )
        db.add(admin)
        db.flush()

        db.add(
            UserPreference(
                user_id=admin.id,
                theme="system",
                timezone=settings.app_timezone,
            )
        )
        log_service.write(
            db,
            user_id=admin.id,
            message=f"Created initial admin account '{admin.username}'.",
            action="admin_seed",
            area="account",
            level="info",
        )
        db.commit()
        logger.info("Seeded initial admin user '%s'", admin.username)
        return True
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def _infer_area_from_path(path: str) -> str:
    if "/goals" in path:
        return "goals"
    if "/parameters" in path:
        return "parameters"
    if "/baselines" in path:
        return "baselines"
    if "/entries" in path:
        return "entries"
    if "/backups" in path:
        return "backups"
    if "/auth" in path or "/users" in path:
        return "account"
    return "system"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    settings.backup_app_dir.mkdir(parents=True, exist_ok=True)
    seed_first_admin()
    yield


app = FastAPI(title="Velocity API", version="0.1.0", lifespan=lifespan)
app.include_router(auth_api.router)
app.include_router(users_api.router)


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    req_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:16]
    request.state.request_id = req_id
    token = log_service.request_id_ctx.set(req_id)
    try:
        response = await call_next(request)
        response.headers["X-Request-ID"] = req_id
        return response
    finally:
        log_service.request_id_ctx.reset(token)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    req_id = getattr(request.state, "request_id", None) or uuid.uuid4().hex[:16]
    area = _infer_area_from_path(request.url.path)
    friendly_message = "Something went wrong while processing your request. Nothing was changed."

    logger.exception("Unhandled error [%s] %s %s", req_id, request.method, request.url.path)
    log_service.write_isolated(
        message=friendly_message,
        action="unhandled_error",
        area=area,
        level="problem",
        request_id=req_id,
        details={
            "method": request.method,
            "path": request.url.path,
            "error_type": type(exc).__name__,
            "error": str(exc),
            "traceback": traceback.format_exc(),
        },
    )

    return JSONResponse(
        status_code=500,
        headers={"X-Request-ID": req_id},
        content={
            "detail": friendly_message,
            "request_id": req_id,
        },
    )


def _health_payload() -> dict[str, str]:
    settings = get_settings()
    check_db_connection()
    return {
        "status": "ok",
        "database": "ok",
        "timezone": settings.app_timezone,
    }


@app.get("/health", tags=["system"])
def health():
    return _health_payload()


@app.get("/api/health", tags=["system"])
def api_health():
    return _health_payload()
