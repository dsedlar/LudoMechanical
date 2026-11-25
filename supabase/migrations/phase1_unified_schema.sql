-- =============================================================================
-- Phase 1: Unified VES Basketball Schema
-- Run this in the Practice Stats Supabase project SQL Editor
-- (axwxqbynpfjsthwoavem)
-- =============================================================================

-- ─── 1. Teams (replaces Firebase teamSettings) ───────────────────────────────
CREATE TABLE IF NOT EXISTS teams (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  school_name     text NOT NULL,
  sport           text NOT NULL DEFAULT 'Basketball',
  conference_name text,
  current_season  text NOT NULL,
  join_code       text,
  state_rank      text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ─── 2. Extend existing players table ────────────────────────────────────────
ALTER TABLE players ADD COLUMN IF NOT EXISTS team_id           uuid REFERENCES teams(id);
ALTER TABLE players ADD COLUMN IF NOT EXISTS class_year        text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS graduation_year   integer;
ALTER TABLE players ADD COLUMN IF NOT EXISTS dob               text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS height            text NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN IF NOT EXISTS weight            text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS position          text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS linked_user_id    uuid REFERENCES profiles(id);
ALTER TABLE players ADD COLUMN IF NOT EXISTS parent_user_ids   uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE players ADD COLUMN IF NOT EXISTS profile_photo_url text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS is_active         boolean NOT NULL DEFAULT true;
ALTER TABLE players ADD COLUMN IF NOT EXISTS is_alumni         boolean NOT NULL DEFAULT false;
ALTER TABLE players ADD COLUMN IF NOT EXISTS active_seasons    text[] NOT NULL DEFAULT '{}';
ALTER TABLE players ADD COLUMN IF NOT EXISTS college_destination text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS pursuing_college  boolean NOT NULL DEFAULT false;

-- ─── 3. Extend existing practices table ──────────────────────────────────────
ALTER TABLE practices ADD COLUMN IF NOT EXISTS team_id uuid REFERENCES teams(id);

-- ─── 4. Extend existing profiles table ───────────────────────────────────────
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS team_id          uuid REFERENCES teams(id);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS linked_player_id uuid REFERENCES players(id);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS profile_photo_url text;

-- Extend role to include full hierarchy
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('admin', 'coach', 'manager', 'player', 'parent', 'alumni'));

-- ─── 5. Game stats (normalized — replaces JSONB blob in Game Reports) ────────
CREATE TABLE IF NOT EXISTS game_stats (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id           uuid NOT NULL REFERENCES players(id),
  team_id             uuid NOT NULL REFERENCES teams(id),
  date                date NOT NULL,
  opponent            text NOT NULL,
  game_type           text NOT NULL,
  season              text NOT NULL,
  minutes             integer NOT NULL DEFAULT 0,
  result              text NOT NULL CHECK (result IN ('W', 'L')),
  team_score          integer NOT NULL DEFAULT 0,
  opp_score           integer NOT NULL DEFAULT 0,
  location            text NOT NULL DEFAULT 'home',
  oreb                integer NOT NULL DEFAULT 0,
  dreb                integer NOT NULL DEFAULT 0,
  ast                 integer NOT NULL DEFAULT 0,
  stl                 integer NOT NULL DEFAULT 0,
  blk                 integer NOT NULL DEFAULT 0,
  "to"                integer NOT NULL DEFAULT 0,
  fgm                 integer NOT NULL DEFAULT 0,
  fga                 integer NOT NULL DEFAULT 0,
  fgm2                integer NOT NULL DEFAULT 0,
  fga2                integer NOT NULL DEFAULT 0,
  fgm3                integer NOT NULL DEFAULT 0,
  fga3                integer NOT NULL DEFAULT 0,
  ftm                 integer NOT NULL DEFAULT 0,
  fta                 integer NOT NULL DEFAULT 0,
  pts                 integer NOT NULL DEFAULT 0,
  fouls               integer NOT NULL DEFAULT 0,
  deflections         integer NOT NULL DEFAULT 0,
  charges             integer NOT NULL DEFAULT 0,
  plus_minus          integer NOT NULL DEFAULT 0,
  casper_award        boolean NOT NULL DEFAULT false,
  lock_award          boolean NOT NULL DEFAULT false,
  q1_team             integer,
  q2_team             integer,
  q3_team             integer,
  q4_team             integer,
  q1_opp              integer,
  q2_opp              integer,
  q3_opp              integer,
  q4_opp              integer,
  team_ppp            numeric,
  transition_pts      integer,
  paint_pts           integer,
  second_chance_pts   integer,
  created_at          timestamptz NOT NULL DEFAULT now()
);

-- ─── 6. Shooting workouts ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS shooting_workouts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id       uuid NOT NULL REFERENCES players(id),
  team_id         uuid NOT NULL REFERENCES teams(id),
  date            date NOT NULL,
  workout_type    text NOT NULL,
  baylor_makes    integer,
  baylor_attempts integer,
  baylor_duration text,
  ft_makes        integer,
  ft_attempts     integer,
  hc_fg2_made     integer,
  hc_fg2_att      integer,
  hc_fg3_made     integer,
  hc_fg3_att      integer,
  release_sec     numeric,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ─── 7. InBody tests ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inbody_tests (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id            uuid NOT NULL REFERENCES players(id),
  team_id              uuid NOT NULL REFERENCES teams(id),
  date                 date NOT NULL,
  weight               numeric NOT NULL,
  total_body_water     numeric NOT NULL,
  lean_body_mass       numeric NOT NULL,
  intracellular_water  numeric NOT NULL,
  extracellular_water  numeric NOT NULL,
  dry_lean_mass        numeric NOT NULL,
  body_fat_mass        numeric NOT NULL,
  skeletal_muscle_mass numeric NOT NULL,
  bmi                  numeric NOT NULL,
  pbf                  numeric NOT NULL,
  ecw_tbw_ratio        numeric NOT NULL,
  basal_metabolic_rate numeric NOT NULL,
  visceral_fat_level   numeric NOT NULL,
  smi                  numeric NOT NULL,
  right_arm_mass       numeric,
  right_arm_pct        numeric,
  left_arm_mass        numeric,
  left_arm_pct         numeric,
  trunk_mass           numeric,
  trunk_pct            numeric,
  right_leg_mass       numeric,
  right_leg_pct        numeric,
  left_leg_mass        numeric,
  left_leg_pct         numeric,
  notes                text,
  created_at           timestamptz NOT NULL DEFAULT now()
);

-- ─── 8. Baseline (athletic) tests ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS baseline_tests (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES players(id),
  team_id   uuid NOT NULL REFERENCES teams(id),
  date      date NOT NULL,
  season    text NOT NULL,
  vertical  numeric,
  max_bench numeric,
  static_10 numeric,
  fly_10    numeric,
  notes     text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ─── 9. College recruiting ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS college_targets (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id       uuid NOT NULL REFERENCES players(id),
  team_id         uuid NOT NULL REFERENCES teams(id),
  added_date      date NOT NULL,
  school          text NOT NULL,
  city            text,
  state           text,
  division        text NOT NULL,
  scorecard_id    integer,
  interest_type   text NOT NULL,
  acceptance_rate numeric,
  avg_sat         integer,
  avg_act         integer,
  offer_received  boolean NOT NULL DEFAULT false,
  official_visit  boolean NOT NULL DEFAULT false,
  contacted       boolean NOT NULL DEFAULT false,
  responded       boolean NOT NULL DEFAULT false,
  coach_name      text,
  notes           text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ─── 10. Team messages ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS team_messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id     uuid NOT NULL REFERENCES teams(id),
  author_id   uuid NOT NULL REFERENCES profiles(id),
  author_name text NOT NULL,
  author_role text NOT NULL,
  body        text NOT NULL,
  audience    text[] NOT NULL DEFAULT '{}',
  pinned      boolean NOT NULL DEFAULT false,
  reply_count integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS message_replies (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id  uuid NOT NULL REFERENCES team_messages(id) ON DELETE CASCADE,
  team_id     uuid NOT NULL REFERENCES teams(id),
  author_id   uuid NOT NULL REFERENCES profiles(id),
  author_name text NOT NULL,
  author_role text NOT NULL,
  body        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ─── 11. Team documents ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS team_documents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id     uuid NOT NULL REFERENCES teams(id),
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  category    text NOT NULL,
  type        text NOT NULL CHECK (type IN ('pdf', 'link')),
  url         text NOT NULL,
  audience    text[] NOT NULL DEFAULT '{}',
  file_size   integer,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

-- ─── 12. Calendar events ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS calendar_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id     uuid NOT NULL REFERENCES teams(id),
  title       text NOT NULL,
  date        date NOT NULL,
  end_date    date,
  is_all_day  boolean NOT NULL DEFAULT true,
  type        text NOT NULL,
  intensity   text NOT NULL,
  description text,
  location    text,
  stream_url  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ─── 13. Team todos ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS team_todos (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id           uuid NOT NULL REFERENCES teams(id),
  text              text NOT NULL,
  creator_id        uuid NOT NULL REFERENCES profiles(id),
  priority          text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'urgent')),
  is_personal       boolean NOT NULL DEFAULT false,
  is_completed      boolean NOT NULL DEFAULT false,
  completed_at      timestamptz,
  assigned_roles    text[]  NOT NULL DEFAULT '{}',
  assigned_user_ids uuid[]  NOT NULL DEFAULT '{}',
  due_date          date,
  created_at        timestamptz NOT NULL DEFAULT now()
);

-- ─── 14. Team grades ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS team_grades (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id     uuid NOT NULL REFERENCES teams(id),
  player_id   uuid NOT NULL REFERENCES players(id),
  player_name text NOT NULL,
  grade_pct   numeric NOT NULL,
  gpa         numeric NOT NULL,
  import_date date NOT NULL,
  season      text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ─── 15. Ludo prompts ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ludo_prompts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id    uuid NOT NULL REFERENCES teams(id),
  text       text NOT NULL,
  author     text NOT NULL,
  date       date NOT NULL,
  pinned     boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ─── 16. Useful indexes ───────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_game_stats_player_season  ON game_stats(player_id, season);
CREATE INDEX IF NOT EXISTS idx_game_stats_team_season    ON game_stats(team_id, season);
CREATE INDEX IF NOT EXISTS idx_practices_team            ON practices(team_id);
CREATE INDEX IF NOT EXISTS idx_players_team              ON players(team_id);
CREATE INDEX IF NOT EXISTS idx_profiles_team             ON profiles(team_id);
CREATE INDEX IF NOT EXISTS idx_shooting_player           ON shooting_workouts(player_id);
CREATE INDEX IF NOT EXISTS idx_college_player            ON college_targets(player_id);
