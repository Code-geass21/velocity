from __future__ import annotations

import io

from fastapi.testclient import TestClient
from PIL import Image

from app.config import get_settings


def _login(client: TestClient, username: str, password: str):
    return client.post("/api/auth/login", json={"username": username, "password": password})


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _make_png_bytes() -> bytes:
    img = Image.new("RGB", (64, 64), color=(37, 99, 235))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_admin_login_me_and_profile_preferences(client: TestClient):
    settings = get_settings()
    res = _login(client, settings.admin_username, settings.admin_password)
    assert res.status_code == 200
    token = res.json()["access_token"]
    assert res.json()["user"]["role"] == "admin"

    me = client.get("/api/auth/me", headers=_auth_headers(token))
    assert me.status_code == 200
    assert me.json()["username"] == settings.admin_username

    # Update display name
    prof = client.patch(
        "/api/users/me/profile",
        headers=_auth_headers(token),
        json={"display_name": "Chief Admin"},
    )
    assert prof.status_code == 200
    assert prof.json()["display_name"] == "Chief Admin"

    # Update theme & timezone
    pref = client.patch(
        "/api/users/me/preferences",
        headers=_auth_headers(token),
        json={"theme": "dark", "timezone": "UTC"},
    )
    assert pref.status_code == 200
    assert pref.json()["theme"] == "dark"
    assert pref.json()["timezone"] == "UTC"


def test_avatar_upload_fetch_and_remove(client: TestClient):
    settings = get_settings()
    token = _login(client, settings.admin_username, settings.admin_password).json()["access_token"]

    upload = client.post(
        "/api/users/me/avatar",
        headers=_auth_headers(token),
        files={"file": ("photo.png", _make_png_bytes(), "image/png")},
    )
    assert upload.status_code == 200
    avatar_url = upload.json()["avatar_url"]
    assert avatar_url is not None

    fetched = client.get(avatar_url, headers=_auth_headers(token))
    assert fetched.status_code == 200
    assert fetched.headers["content-type"] == "image/jpeg"

    removed = client.delete("/api/users/me/avatar", headers=_auth_headers(token))
    assert removed.status_code == 200
    assert removed.json()["avatar_url"] is None


def test_admin_user_lifecycle_and_permissions(client: TestClient):
    settings = get_settings()
    admin_token = _login(client, settings.admin_username, settings.admin_password).json()["access_token"]

    # Admin creates a regular user
    created = client.post(
        "/api/users",
        headers=_auth_headers(admin_token),
        json={
            "username": "maya",
            "email": "maya@example.com",
            "display_name": "Maya",
            "password": "initial-password-123",
            "role": "user",
        },
    )
    assert created.status_code == 201
    maya_id = created.json()["id"]

    # Maya signs in and changes her own password
    maya_token = _login(client, "maya", "initial-password-123").json()["access_token"]
    chg = client.post(
        "/api/auth/change-password",
        headers=_auth_headers(maya_token),
        json={
            "current_password": "initial-password-123",
            "new_password": "brand-new-password-456",
        },
    )
    assert chg.status_code == 204
    assert _login(client, "maya", "brand-new-password-456").status_code == 200

    # Regular user cannot access admin endpoints
    assert client.get("/api/users", headers=_auth_headers(maya_token)).status_code == 403

    # Admin disables Maya -> existing token is rejected and login fails
    dis = client.patch(
        f"/api/users/{maya_id}",
        headers=_auth_headers(admin_token),
        json={"is_active": False},
    )
    assert dis.status_code == 200
    assert client.get("/api/auth/me", headers=_auth_headers(maya_token)).status_code == 403
    assert _login(client, "maya", "brand-new-password-456").status_code == 403

    # Admin re-enables and resets password
    client.patch(
        f"/api/users/{maya_id}",
        headers=_auth_headers(admin_token),
        json={"is_active": True},
    )
    rst = client.post(
        f"/api/users/{maya_id}/reset-password",
        headers=_auth_headers(admin_token),
        json={"new_password": "reset-password-789"},
    )
    assert rst.status_code == 204
    assert _login(client, "maya@example.com", "reset-password-789").status_code == 200

    # Admin deletes Maya
    deleted = client.delete(f"/api/users/{maya_id}", headers=_auth_headers(admin_token))
    assert deleted.status_code == 204
