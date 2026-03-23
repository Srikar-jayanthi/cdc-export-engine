CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_users_updated_at ON users(updated_at);

CREATE TABLE IF NOT EXISTS watermarks (
    id SERIAL PRIMARY KEY,
    consumer_id VARCHAR(255) NOT NULL UNIQUE,
    last_exported_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

WITH data AS (
    SELECT
        seq,
        'User ' || seq as name,
        'user' || seq || '@example.com' as email,
        NOW() - (random() * interval '30 days') as created_at,
        (random() < 0.02) as is_deleted
    FROM generate_series(1, 100000) AS seq
)
INSERT INTO users (name, email, created_at, updated_at, is_deleted)
SELECT
    name,
    email,
    created_at,
    created_at + (random() * (NOW() - created_at)) as updated_at,
    is_deleted
FROM data
ON CONFLICT (email) DO NOTHING;
