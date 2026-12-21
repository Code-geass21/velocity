CREATE TABLE entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    goal_id UUID NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    entry_date DATE NOT NULL,
    logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_entries_user_goal_date ON entries (user_id, goal_id, entry_date DESC, logged_at DESC);
CREATE INDEX idx_entries_user_date ON entries (user_id, entry_date DESC);

CREATE TABLE entry_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entry_id UUID NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    parameter_id UUID NOT NULL REFERENCES parameters(id) ON DELETE CASCADE,
    value_numeric NUMERIC(18, 4) NULL,
    value_bool BOOLEAN NULL,
    value_text TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_entry_values_entry_param UNIQUE (entry_id, parameter_id),
    CONSTRAINT chk_entry_values_exactly_one_value CHECK (
        (value_numeric IS NOT NULL)::INT +
        (value_bool IS NOT NULL)::INT +
        (value_text IS NOT NULL)::INT = 1
    )
);

CREATE INDEX idx_entry_values_user_param ON entry_values (user_id, parameter_id);
CREATE INDEX idx_entry_values_entry ON entry_values (entry_id);
