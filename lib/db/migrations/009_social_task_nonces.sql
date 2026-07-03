-- Migration 009: DB-backed one-time nonces for social task visit tokens
-- Replaces the in-process Map which does not survive restarts or scale-out.

CREATE TABLE IF NOT EXISTS social_task_visit_nonces (
  nonce       UUID        PRIMARY KEY,
  user_id     INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id     INTEGER     NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL
);

-- Auto-clean expired entries on insert via a partial index (kept tidy by the app cleanup job)
CREATE INDEX IF NOT EXISTS idx_social_task_visit_nonces_expires
  ON social_task_visit_nonces (expires_at);
