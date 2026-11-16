-- ============================================================================
-- YM Inc. Store Tracking Project: Migration 009
-- File: db/migrations/009_user_password_reset_token.sql
-- Description: Password reset verification token columns for authorized reset flow
-- ============================================================================

ALTER TABLE app_users 
ADD COLUMN IF NOT EXISTS password_reset_token VARCHAR(128) NULL,
ADD COLUMN IF NOT EXISTS reset_token_expires_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_app_users_reset_token ON app_users (password_reset_token) 
WHERE password_reset_token IS NOT NULL;
