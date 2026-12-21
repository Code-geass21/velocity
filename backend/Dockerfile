FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install timezone data so APP_TIMEZONE works reliably in Python zoneinfo
RUN apt-get update \
    && apt-get install -y --no-install-recommends tzdata \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/app ./app
COPY db/migrations ./db/migrations

RUN mkdir -p /data/uploads /data/backups /mnt/host_backups

EXPOSE 8000

# Backend runs pending SQL migrations before accepting traffic
CMD ["sh", "-c", "python -m app.migrate && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
