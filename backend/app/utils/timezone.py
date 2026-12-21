from __future__ import annotations

from datetime import date, datetime
from zoneinfo import ZoneInfo

from app.config import get_settings


def get_zone(tz_name: str | None = None) -> ZoneInfo:
    return ZoneInfo(tz_name or get_settings().app_timezone)


def now_in_app_tz(tz_name: str | None = None) -> datetime:
    return datetime.now(get_zone(tz_name))


def today_in_app_tz(tz_name: str | None = None) -> date:
    return now_in_app_tz(tz_name).date()
