-- Create social_tasks table (task definitions managed by admin)
CREATE TABLE IF NOT EXISTS social_tasks (
  id              SERIAL PRIMARY KEY,
  title           TEXT NOT NULL,
  description     TEXT,
  url             TEXT NOT NULL,
  icon            TEXT NOT NULL DEFAULT '🎯',
  reward_tickets  INTEGER NOT NULL DEFAULT 1,
  display_order   INTEGER NOT NULL DEFAULT 0,
  is_active       TEXT NOT NULL DEFAULT 'true',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create user_task_completions table (one-time per-user completions)
CREATE TABLE IF NOT EXISTS user_task_completions (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id),
  task_id         INTEGER NOT NULL REFERENCES social_tasks(id),
  completed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tickets_awarded INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT user_task_completions_user_id_task_id_key UNIQUE (user_id, task_id)
);
