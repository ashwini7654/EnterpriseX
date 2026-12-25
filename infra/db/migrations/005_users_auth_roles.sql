-- 005_users_auth_roles.sql
-- Forward-only migration adding direct role column and updated_at for DB-backed signup & auth

ALTER TABLE users
  ALTER COLUMN role_id DROP NOT NULL;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role VARCHAR(32) NOT NULL DEFAULT 'viewer'
  CHECK (role IN ('admin', 'finance', 'procurement', 'sales', 'warehouse', 'viewer'));

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_users_email_role
  ON users (email, role);
