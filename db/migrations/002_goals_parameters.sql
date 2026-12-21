CREATE TABLE goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    color VARCHAR(24) NOT NULL DEFAULT '#2563EB',
    icon VARCHAR(40) NOT NULL DEFAULT 'zap',
    start_date DATE NOT NULL,
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_goals_user_archived ON goals (user_id, is_archived, created_at DESC);

ALTER TABLE user_preferences
    ADD CONSTRAINT fk_user_preferences_default_goal
    FOREIGN KEY (default_goal_id) REFERENCES goals(id) ON DELETE SET NULL;

CREATE TABLE parameters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    goal_id UUID NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    data_type VARCHAR(24) NOT NULL
        CHECK (data_type IN ('integer', 'decimal', 'rating', 'percentage', 'duration', 'boolean', 'text')),
    min_value NUMERIC(18, 4) NULL,
    max_value NUMERIC(18, 4) NULL,
    unit VARCHAR(32) NOT NULL DEFAULT '',
    direction VARCHAR(16) NOT NULL DEFAULT 'higher'
        CHECK (direction IN ('higher', 'lower', 'neutral')),
    daily_aggregation VARCHAR(16) NOT NULL DEFAULT 'avg'
        CHECK (daily_aggregation IN ('avg', 'latest', 'best', 'total')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_parameters_min_le_max
        CHECK (min_value IS NULL OR max_value IS NULL OR min_value <= max_value)
);

CREATE INDEX idx_parameters_goal_sort ON parameters (user_id, goal_id, sort_order, created_at);
