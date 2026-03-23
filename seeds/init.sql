-- seeds/init.sql
-- Step 2: Database Schema and Seeding

-- The users table must include metadata columns for CDC
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- Indexing for fast chronological querying on CDC tasks
CREATE INDEX IF NOT EXISTS idx_users_updated_at ON users(updated_at);

-- The watermarks table will track export progress for different consumers
CREATE TABLE IF NOT EXISTS watermarks (
    id SERIAL PRIMARY KEY,
    consumer_id VARCHAR(255) NOT NULL UNIQUE,
    last_exported_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Automated, Idempotent Seeding generated via generate_series
-- Creates a massive, varied, realistic chronological dataset securely
WITH generated_data AS (
    SELECT
        seq,
        'User ' || seq as name,
        'user' || seq || '@example.com' as email,
        NOW() - (random() * interval '90 days') as generated_created,
        (random() < 0.05) as generated_deleted -- 5% chance of being soft deleted
    FROM generate_series(1, 100000) AS seq
)
INSERT INTO users (name, email, created_at, updated_at, is_deleted)
SELECT
    name,
    email,
    generated_created as created_at,
    -- Varied updated_at timestamps guaranteeing chronological accuracy
    generated_created + (random() * (NOW() - generated_created)) as updated_at,
    generated_deleted as is_deleted
FROM generated_data
ON CONFLICT (email) DO NOTHING; -- This guarantees Idempotency
