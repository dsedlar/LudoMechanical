-- =============================================================================
-- Phase 3: Practice Stats → LudoWeb sync
--
-- Auto-aggregates practice data into practice_stats when a practice is
-- marked 'finished' in the Practice Stats app.
--
-- Source tables (Practice Stats app):
--   practices     – session metadata (date, grade, player_of_day, status)
--   drill_results – per-player drill scores (baylor, ft, ninetys)
--   events        – per-play scrimmage events (fg3, atr, ast, stl, to, …)
--
-- Target table (LudoWeb):
--   practice_stats – aggregated per-player summary rows
--
-- Run once in the Practice Stats Supabase project SQL Editor.
-- =============================================================================

-- ── 1. Unique constraint so we can safely re-aggregate (upsert) ───────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_practice_stats_player_session'
  ) THEN
    ALTER TABLE practice_stats
      ADD CONSTRAINT uq_practice_stats_player_session
      UNIQUE (player_id, date, session_name);
  END IF;
END;
$$;

-- ── 2. Derive basketball season from a date (Aug-Jul school year) ─────────────
CREATE OR REPLACE FUNCTION season_from_date(d date)
RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN EXTRACT(MONTH FROM d) >= 8
    THEN EXTRACT(YEAR FROM d)::text || '-' || RIGHT((EXTRACT(YEAR FROM d) + 1)::text, 2)
    ELSE (EXTRACT(YEAR FROM d) - 1)::text || '-' || RIGHT(EXTRACT(YEAR FROM d)::text, 2)
  END;
$$;

-- ── 3. Core aggregation function ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION aggregate_practice_stats_for_practice(p_practice_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_practice    practices%ROWTYPE;
  v_player_id   uuid;
  v_team_id     uuid;
  v_squad_id    uuid;
  v_squad_wins  integer;
  v_squad_losses integer;
BEGIN
  SELECT * INTO v_practice FROM practices WHERE id = p_practice_id;
  IF NOT FOUND THEN RETURN; END IF;

  -- Iterate over every player who has drill or event data for this practice
  FOR v_player_id IN
    SELECT DISTINCT player_id FROM (
      SELECT player_id FROM drill_results WHERE practice_id = p_practice_id
      UNION
      SELECT player_id FROM events       WHERE practice_id = p_practice_id
    ) sub
  LOOP
    -- Resolve team_id from player (practices.team_id may be null)
    SELECT team_id INTO v_team_id FROM players WHERE id = v_player_id LIMIT 1;
    IF v_team_id IS NULL THEN
      v_team_id := COALESCE(v_practice.team_id,
                    '64de0697-9ae0-4a3d-be61-bf32057c90ab'::uuid); -- VES team UUID
    END IF;

    -- Resolve player's squad and its W/L record for this practice
    v_squad_id := NULL;
    SELECT squad_id INTO v_squad_id
      FROM drill_results
      WHERE practice_id = p_practice_id AND player_id = v_player_id
      LIMIT 1;
    IF v_squad_id IS NULL THEN
      SELECT squad_id INTO v_squad_id
        FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
        LIMIT 1;
    END IF;
    v_squad_wins   := 0;
    v_squad_losses := 0;
    IF v_squad_id IS NOT NULL THEN
      SELECT wins, losses INTO v_squad_wins, v_squad_losses
        FROM squads WHERE id = v_squad_id;
    END IF;

    INSERT INTO practice_stats (
      player_id, team_id, date, season, session_name, practice_type,

      -- Drill results
      bay,         -- Baylor makes
      nftm,        -- FT drill makes (non-contact drill, attempts not tracked)
      ninety_s,    -- 90-second drill makes

      -- Scrimmage free throws (from events — has individual made/missed tracking)
      ftm, fta,

      -- Shot events (all segments)
      fgm, fga,
      fgm3, fga3,
      layups_made, layups_att,

      -- Scrimmage counting stats
      pts,
      oreb, dreb,
      ast, stl, blk, "to",
      w, l,

      -- Session quality
      practice_level,
      is_player_of_day
    )
    VALUES (
      v_player_id,
      v_team_id,
      v_practice.practice_date,
      season_from_date(v_practice.practice_date),
      INITCAP(COALESCE(v_practice.session_type, 'practice')) || ' – ' || to_char(v_practice.practice_date, 'Mon DD, YYYY'),
      'Full Contact',

      -- ── Drill: baylor ──
      COALESCE((
        SELECT SUM(makes) FROM drill_results
        WHERE practice_id = p_practice_id AND player_id = v_player_id AND drill = 'baylor'
      ), 0),

      -- ── Drill: FT makes (drill only — no attempts tracked, stored in nftm) ──
      COALESCE((
        SELECT SUM(makes) FROM drill_results
        WHERE practice_id = p_practice_id AND player_id = v_player_id AND drill = 'ft'
      ), 0),

      -- ── Drill: ninetys ──
      COALESCE((
        SELECT SUM(makes) FROM drill_results
        WHERE practice_id = p_practice_id AND player_id = v_player_id AND drill = 'ninetys'
      ), 0),

      -- ── Scrimmage FT makes (from events, accurate made/missed) ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'ft' AND made = true
      ), 0),

      -- ── Scrimmage FT attempts ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'ft'
      ), 0),

      -- ── All FG makes (3s + at-rim + mid-range) ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type IN ('fg3', 'atr', 'nonatr2') AND made = true
      ), 0),

      -- ── All FG attempts ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type IN ('fg3', 'atr', 'nonatr2')
      ), 0),

      -- ── 3-point makes ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'fg3' AND made = true
      ), 0),

      -- ── 3-point attempts ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'fg3'
      ), 0),

      -- ── Layup / at-rim makes ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'atr' AND made = true
      ), 0),

      -- ── Layup / at-rim attempts ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'atr'
      ), 0),

      -- ── Points: 3×fg3_made + 2×2fg_made + 1×ft_made ──
      COALESCE((
        SELECT
          COUNT(*) FILTER (WHERE type = 'fg3'              AND made = true) * 3 +
          COUNT(*) FILTER (WHERE type IN ('atr','nonatr2') AND made = true) * 2 +
          COUNT(*) FILTER (WHERE type = 'ft'               AND made = true)
        FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
      ), 0),

      -- ── Offensive rebounds (or + tip-ins) ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type IN ('or', 'tip')
      ), 0),

      -- ── Defensive rebounds ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'dr'
      ), 0),

      -- ── Assists ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'ast'
      ), 0),

      -- ── Steals ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'stl'
      ), 0),

      -- ── Blocks ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'blk'
      ), 0),

      -- ── Turnovers ──
      COALESCE((
        SELECT COUNT(*) FROM events
        WHERE practice_id = p_practice_id AND player_id = v_player_id
          AND type = 'to'
      ), 0),

      -- ── Squad wins / losses ──
      COALESCE(v_squad_wins,  0),
      COALESCE(v_squad_losses, 0),

      -- ── Practice grade (1-5) ──
      v_practice.grade,

      -- ── Player of the day flag ──
      COALESCE(v_practice.player_of_day = v_player_id, false)
    )
    ON CONFLICT (player_id, date, session_name) DO UPDATE SET
      fgm              = EXCLUDED.fgm,
      fga              = EXCLUDED.fga,
      fgm3             = EXCLUDED.fgm3,
      fga3             = EXCLUDED.fga3,
      layups_made      = EXCLUDED.layups_made,
      layups_att       = EXCLUDED.layups_att,
      ftm              = EXCLUDED.ftm,
      fta              = EXCLUDED.fta,
      nftm             = EXCLUDED.nftm,
      ninety_s         = EXCLUDED.ninety_s,
      bay              = EXCLUDED.bay,
      pts              = EXCLUDED.pts,
      oreb             = EXCLUDED.oreb,
      dreb             = EXCLUDED.dreb,
      ast              = EXCLUDED.ast,
      stl              = EXCLUDED.stl,
      blk              = EXCLUDED.blk,
      "to"             = EXCLUDED."to",
      w                = EXCLUDED.w,
      l                = EXCLUDED.l,
      practice_level   = EXCLUDED.practice_level,
      is_player_of_day = EXCLUDED.is_player_of_day;

  END LOOP;
END;
$$;

-- ── 4. Trigger function ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION trg_practice_finished()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Only fire when status transitions TO 'finished'
  IF NEW.status = 'finished' AND (OLD.status IS DISTINCT FROM 'finished') THEN
    PERFORM aggregate_practice_stats_for_practice(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

-- ── 5. Attach trigger to practices ───────────────────────────────────────────
DROP TRIGGER IF EXISTS practice_finished_trigger ON practices;
CREATE TRIGGER practice_finished_trigger
  AFTER UPDATE ON practices
  FOR EACH ROW
  EXECUTE FUNCTION trg_practice_finished();

-- ── 6. Backfill all existing finished practices ───────────────────────────────
-- Run this once to populate practice_stats from historical data.
-- Safe to re-run (upserts on conflict).
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM practices WHERE status = 'finished'
  LOOP
    PERFORM aggregate_practice_stats_for_practice(r.id);
  END LOOP;
END;
$$;
