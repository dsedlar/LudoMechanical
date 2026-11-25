-- =============================================================================
-- Phase 1b: practice_stats table
-- LudoWeb's per-player practice stat rows (separate from the Practice Stats
-- app's drill_results/events tables — this stores the aggregated per-player
-- summary that LudoWeb reads and writes)
-- Run in the Practice Stats Supabase project SQL Editor
-- =============================================================================

CREATE TABLE IF NOT EXISTS practice_stats (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id          uuid NOT NULL REFERENCES players(id),
  team_id            uuid NOT NULL REFERENCES teams(id),
  date               date NOT NULL,
  season             text NOT NULL,
  session_name       text NOT NULL,
  practice_type      text NOT NULL CHECK (practice_type IN ('Full Contact', 'Some Contact', 'Non-Contact')),

  -- Shooting
  fgm                integer NOT NULL DEFAULT 0,
  fga                integer NOT NULL DEFAULT 0,
  fgm3               integer NOT NULL DEFAULT 0,
  fga3               integer NOT NULL DEFAULT 0,
  ftm                integer NOT NULL DEFAULT 0,
  fta                integer NOT NULL DEFAULT 0,
  layups_made        integer NOT NULL DEFAULT 0,
  layups_att         integer NOT NULL DEFAULT 0,
  t3fgm              integer NOT NULL DEFAULT 0,
  t3fga              integer NOT NULL DEFAULT 0,

  -- Scrimmage
  pts                integer NOT NULL DEFAULT 0,
  oreb               integer NOT NULL DEFAULT 0,
  dreb               integer NOT NULL DEFAULT 0,
  ast                integer NOT NULL DEFAULT 0,
  stl                integer NOT NULL DEFAULT 0,
  blk                integer NOT NULL DEFAULT 0,
  "to"               integer NOT NULL DEFAULT 0,
  charges            integer NOT NULL DEFAULT 0,
  w                  integer NOT NULL DEFAULT 0,
  l                  integer NOT NULL DEFAULT 0,

  -- Skill development
  bay                integer NOT NULL DEFAULT 0,
  nftm               integer NOT NULL DEFAULT 0,
  ninety_s           integer NOT NULL DEFAULT 0,

  -- Session quality / conditioning
  practice_level     smallint,
  effort_rating      smallint,
  sprint_time_sec    numeric,
  conditioning_score numeric,
  coach_notes        text,
  is_player_of_day   boolean NOT NULL DEFAULT false,

  created_at         timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE practice_stats ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_practice_stats_player  ON practice_stats(player_id);
CREATE INDEX IF NOT EXISTS idx_practice_stats_team    ON practice_stats(team_id, season);
CREATE INDEX IF NOT EXISTS idx_practice_stats_session ON practice_stats(team_id, session_name, date);
