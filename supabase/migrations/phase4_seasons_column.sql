-- Add seasons[] column to teams so added seasons persist across sessions.
-- Run once in the Supabase SQL Editor (axwxqbynpfjsthwoavem).

ALTER TABLE teams
  ADD COLUMN IF NOT EXISTS seasons text[] NOT NULL DEFAULT '{}';
