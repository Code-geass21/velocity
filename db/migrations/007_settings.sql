CREATE TABLE app_settings (
    key VARCHAR(120) PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_settings (key, value) VALUES
    ('backup_host_subdir', ''),
    ('auto_backup_skip_if_manual_today', 'true'),
    ('log_retention_days', '90')
ON CONFLICT (key) DO NOTHING;
