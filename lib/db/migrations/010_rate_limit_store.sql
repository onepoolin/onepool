-- Migration 010: Persistent rate-limit store shared across restarts and instances

CREATE TABLE IF NOT EXISTS rate_limit_hits (
  key         TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  hits        INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_hits_window
  ON rate_limit_hits (window_start);
