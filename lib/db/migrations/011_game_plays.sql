-- Add date_ist column (IST date as text) and game_data JSONB to game_plays.
-- Add unique constraint so one row per user per game per day is enforced.

ALTER TABLE game_plays ADD COLUMN IF NOT EXISTS date_ist TEXT;

UPDATE game_plays
  SET date_ist = TO_CHAR(played_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')
  WHERE date_ist IS NULL;

ALTER TABLE game_plays ALTER COLUMN date_ist SET NOT NULL;

ALTER TABLE game_plays ADD COLUMN IF NOT EXISTS game_data JSONB DEFAULT '{}' NOT NULL;

ALTER TABLE game_plays
  ADD CONSTRAINT game_plays_user_game_date_uniq UNIQUE (user_id, game_type, date_ist);
