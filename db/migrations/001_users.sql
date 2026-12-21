CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(64) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role VARCHAR(16) NOT NULL DEFAULT 'user'
        CHECK (role IN ('admin', 'user')),
    display_name VARCHAR(120) NOT NULL,
    avatar_attachment_id UUID NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_preferences (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    theme VARCHAR(16) NOT NULL DEFAULT 'system'
        CHECK (theme IN ('light', 'dark', 'system')),
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    default_goal_id UUID NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
