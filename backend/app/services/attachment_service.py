from __future__ import annotations

import io
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.attachment import Attachment
from app.models.user import User
from app.schemas.user import UserRead
from app.services import log_service, user_service

AVATAR_SIZE = (256, 256)
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}


async def upload_avatar(db: Session, user: User, upload: UploadFile) -> UserRead:
    settings = get_settings()
    raw = await upload.read(settings.max_upload_bytes + 1)
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty.",
        )
    if len(raw) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Profile picture must be {settings.max_upload_mb} MB or smaller.",
        )

    try:
        with Image.open(io.BytesIO(raw)) as img:
            if img.format not in ALLOWED_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Please upload a PNG, JPEG, WebP, or GIF image.",
                )
            img = ImageOps.exif_transpose(img)
            img = ImageOps.fit(img.convert("RGB"), AVATAR_SIZE, method=Image.Resampling.LANCZOS)
            out_buf = io.BytesIO()
            img.save(out_buf, format="JPEG", quality=88, optimize=True)
            processed_bytes = out_buf.getvalue()
    except UnidentifiedImageError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="That file does not look like a valid image.",
        ) from exc

    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    stored_filename = f"avatar_{uuid.uuid4().hex}.jpg"
    dest_path = settings.upload_dir / stored_filename
    dest_path.write_bytes(processed_bytes)

    old_filename: str | None = None
    try:
        old_attachment = (
            db.get(Attachment, user.avatar_attachment_id)
            if user.avatar_attachment_id
            else None
        )

        new_attachment = Attachment(
            user_id=user.id,
            stored_filename=stored_filename,
            content_type="image/jpeg",
            size_bytes=len(processed_bytes),
        )
        db.add(new_attachment)
        db.flush()

        user.avatar_attachment_id = new_attachment.id
        db.flush()

        if old_attachment is not None:
            old_filename = old_attachment.stored_filename
            db.delete(old_attachment)

        log_service.write(
            db,
            user_id=user.id,
            message="You updated your profile picture.",
            action="avatar_upload",
            area="account",
            level="info",
        )
        pref = user_service._ensure_preferences(db, user.id)
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        dest_path.unlink(missing_ok=True)
        raise

    if old_filename:
        (settings.upload_dir / Path(old_filename).name).unlink(missing_ok=True)

    return user_service.to_user_read(user, pref)


def remove_avatar(db: Session, user: User) -> UserRead:
    settings = get_settings()
    old_filename: str | None = None

    if user.avatar_attachment_id is not None:
        old_attachment = db.get(Attachment, user.avatar_attachment_id)
        user.avatar_attachment_id = None
        db.flush()
        if old_attachment is not None:
            old_filename = old_attachment.stored_filename
            db.delete(old_attachment)

        log_service.write(
            db,
            user_id=user.id,
            message="You removed your profile picture.",
            action="avatar_delete",
            area="account",
            level="info",
        )

    pref = user_service._ensure_preferences(db, user.id)
    db.commit()
    db.refresh(user)

    if old_filename:
        (settings.upload_dir / Path(old_filename).name).unlink(missing_ok=True)

    return user_service.to_user_read(user, pref)


def get_avatar_file(
    db: Session,
    current_user: User,
    attachment_id: uuid.UUID,
) -> tuple[Path, str]:
    attachment = db.get(Attachment, attachment_id)
    if attachment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Picture not found.")

    if attachment.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    file_path = get_settings().upload_dir / Path(attachment.stored_filename).name
    if not file_path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Picture file missing.")

    return file_path, attachment.content_type
