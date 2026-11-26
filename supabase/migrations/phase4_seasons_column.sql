-- Add seasons[] column to teams so added seasons persist across sessions.
-- Run once in the Supabase SQL Editor (axwxqbynpfjsthwoavem).

ALTER TABLE teams
  ADD COLUMN IF NOT EXISTS seasons text[] NOT NULL DEFAULT '{}';

-- bmi is not stored in Firebase (height is a string, not numeric).
ALTER TABLE inbody_tests ALTER COLUMN bmi DROP NOT NULL;
