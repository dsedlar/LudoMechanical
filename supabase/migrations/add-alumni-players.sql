-- ── Step 1: Insert alumni players from last season (safe to re-run) ──
-- These players played in 2025-26 but are no longer active.
INSERT INTO players (team_id, name, jersey, is_active, is_alumni, active_seasons)
SELECT
  (SELECT id FROM teams LIMIT 1),
  v.name, v.jersey, false, true, ARRAY['2025-26']
FROM (VALUES
  ('Iyan Nkangwen'::text, '0'::text),
  ('Marquez Barrera', '1'),
  ('Asher Joyce', '25'),
  ('Ryan Briggs', '13'),
  ('Kaloyan Kolev', '3'),
  ('Austin Ebreneyin', '4'),
  ('Braden Norris', '20'),
  ('Aubrey Williams', '21')
) AS v(name, jersey)
WHERE NOT EXISTS (SELECT 1 FROM players WHERE name = v.name);

-- ── Step 2: Run firebase-import.sql next ──
-- After running this, paste the contents of:
--   supabase/migrations/firebase-import.sql
