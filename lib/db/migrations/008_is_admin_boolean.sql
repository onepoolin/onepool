-- Migration 008: Convert is_admin column from text to boolean
-- Safe: uses explicit USING cast so existing "true"/"false" strings map correctly.

ALTER TABLE users
  ALTER COLUMN is_admin DROP DEFAULT,
  ALTER COLUMN is_admin TYPE boolean
    USING (is_admin = 'true'),
  ALTER COLUMN is_admin SET NOT NULL,
  ALTER COLUMN is_admin SET DEFAULT false;
