CREATE TABLE app_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    message TEXT NOT NULL,
    action VARCHAR(64) NOT NULL,
    area VARCHAR(32) NOT NULL
        CHECK (area IN ('account', 'goals', 'parameters', 'baselines', 'entries', 'backups', 'system')),
    level VARCHAR(16) NOT NULL DEFAULT 'info'
        CHECK (level IN ('info', 'warning', 'problem')),
    request_id VARCHAR(64) NULL,
    details JSONB NULL
);

CREATE INDEX idx_app_logs_created ON app_logs (created_at DESC);
CREATE INDEX idx_app_logs_user_created ON app_logs (user_id, created_at DESC);
CREATE INDEX idx_app_logs_area_level ON app_logs (area, level, created_at DESC);

CREATE TABLE backup_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    backup_date DATE NOT NULL,
    kind VARCHAR(16) NOT NULL CHECK (kind IN ('auto', 'manual')),
    status VARCHAR(16) NOT NULL CHECK (status IN ('running', 'succeeded', 'failed')),
    filename VARCHAR(255) NULL,
    app_path TEXT NULL,
    host_path TEXT NULL,
    saved_app BOOLEAN NOT NULL DEFAULT FALSE,
    saved_host BOOLEAN NOT NULL DEFAULT FALSE,
    size_bytes BIGINT NULL,
    error_text TEXT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ NULL
);

-- Guarantees at most one successful automatic backup per user per calendar day,
-- while still allowing retries if an earlier automatic attempt failed.
CREATE UNIQUE INDEX uq_backup_runs_auto_success_per_day
    ON backup_runs (user_id, backup_date)
    WHERE kind = 'auto' AND status = 'succeeded';

CREATE INDEX idx_backup_runs_user_date ON backup_runs (user_id, backup_date DESC, started_at DESC);
