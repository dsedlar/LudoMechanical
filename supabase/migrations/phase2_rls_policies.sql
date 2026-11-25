-- =============================================================================
-- Phase 2: Row Level Security Policies
-- Run AFTER phase1_unified_schema.sql and phase1b_practice_stats.sql
-- =============================================================================

-- Helper: get the current user's team_id from their profile
CREATE OR REPLACE FUNCTION my_team_id()
RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT team_id FROM profiles WHERE id = auth.uid()
$$;

-- Helper: get the current user's role
CREATE OR REPLACE FUNCTION my_role()
RETURNS text LANGUAGE sql STABLE AS $$
  SELECT role FROM profiles WHERE id = auth.uid()
$$;

-- Helper: is current user staff (admin, coach, manager)?
CREATE OR REPLACE FUNCTION is_staff()
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT role IN ('admin', 'coach', 'manager') FROM profiles WHERE id = auth.uid()
$$;

-- ─── teams ────────────────────────────────────────────────────────────────────
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read their team"
  ON teams FOR SELECT
  USING (id = my_team_id());

CREATE POLICY "admins and coaches can update team"
  ON teams FOR UPDATE
  USING (id = my_team_id() AND my_role() IN ('admin', 'coach'));

-- ─── profiles ─────────────────────────────────────────────────────────────────
-- (RLS already enabled by Supabase Auth — add team-scoped policies)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users can read profiles in their team"
  ON profiles FOR SELECT
  USING (team_id = my_team_id() OR id = auth.uid());

CREATE POLICY "users can update their own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "admins can manage all profiles in team"
  ON profiles FOR ALL
  USING (team_id = my_team_id() AND my_role() = 'admin');

-- ─── players ──────────────────────────────────────────────────────────────────
CREATE POLICY "team members can read players"
  ON players FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can insert players"
  ON players FOR INSERT
  WITH CHECK (team_id = my_team_id() AND is_staff());

CREATE POLICY "staff can update players"
  ON players FOR UPDATE
  USING (team_id = my_team_id() AND is_staff());

CREATE POLICY "admins can delete players"
  ON players FOR DELETE
  USING (team_id = my_team_id() AND my_role() = 'admin');

-- ─── game_stats ───────────────────────────────────────────────────────────────
ALTER TABLE game_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read game stats"
  ON game_stats FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can insert game stats"
  ON game_stats FOR INSERT
  WITH CHECK (team_id = my_team_id() AND is_staff());

CREATE POLICY "staff can update game stats"
  ON game_stats FOR UPDATE
  USING (team_id = my_team_id() AND is_staff());

CREATE POLICY "staff can delete game stats"
  ON game_stats FOR DELETE
  USING (team_id = my_team_id() AND is_staff());

-- ─── practice_stats ───────────────────────────────────────────────────────────
-- (RLS already enabled in phase1b migration)

CREATE POLICY "team members can read practice stats"
  ON practice_stats FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can insert practice stats"
  ON practice_stats FOR INSERT
  WITH CHECK (team_id = my_team_id() AND is_staff());

CREATE POLICY "staff can update practice stats"
  ON practice_stats FOR UPDATE
  USING (team_id = my_team_id() AND is_staff());

CREATE POLICY "staff can delete practice stats"
  ON practice_stats FOR DELETE
  USING (team_id = my_team_id() AND is_staff());

-- ─── shooting_workouts ────────────────────────────────────────────────────────
ALTER TABLE shooting_workouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read shooting workouts"
  ON shooting_workouts FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can manage shooting workouts"
  ON shooting_workouts FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── inbody_tests ─────────────────────────────────────────────────────────────
ALTER TABLE inbody_tests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff can read all inbody tests"
  ON inbody_tests FOR SELECT
  USING (team_id = my_team_id() AND is_staff());

CREATE POLICY "players can read own inbody tests"
  ON inbody_tests FOR SELECT
  USING (player_id = (SELECT linked_player_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "staff can manage inbody tests"
  ON inbody_tests FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── baseline_tests ───────────────────────────────────────────────────────────
ALTER TABLE baseline_tests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read baseline tests"
  ON baseline_tests FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can manage baseline tests"
  ON baseline_tests FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── college_targets ──────────────────────────────────────────────────────────
ALTER TABLE college_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff can read all college targets"
  ON college_targets FOR SELECT
  USING (team_id = my_team_id() AND is_staff());

CREATE POLICY "players can read own college targets"
  ON college_targets FOR SELECT
  USING (player_id = (SELECT linked_player_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "staff can manage college targets"
  ON college_targets FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── team_messages ────────────────────────────────────────────────────────────
ALTER TABLE team_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read messages"
  ON team_messages FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "team members can insert messages"
  ON team_messages FOR INSERT
  WITH CHECK (team_id = my_team_id());

CREATE POLICY "authors and admins can update messages"
  ON team_messages FOR UPDATE
  USING (team_id = my_team_id() AND (author_id = auth.uid() OR my_role() = 'admin'));

CREATE POLICY "authors and admins can delete messages"
  ON team_messages FOR DELETE
  USING (team_id = my_team_id() AND (author_id = auth.uid() OR my_role() = 'admin'));

-- ─── message_replies ──────────────────────────────────────────────────────────
ALTER TABLE message_replies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read replies"
  ON message_replies FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "team members can insert replies"
  ON message_replies FOR INSERT
  WITH CHECK (team_id = my_team_id());

CREATE POLICY "authors can delete own replies"
  ON message_replies FOR DELETE
  USING (author_id = auth.uid());

-- ─── team_documents ───────────────────────────────────────────────────────────
ALTER TABLE team_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read documents"
  ON team_documents FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can manage documents"
  ON team_documents FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── calendar_events ──────────────────────────────────────────────────────────
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read calendar"
  ON calendar_events FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can manage calendar"
  ON calendar_events FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── team_todos ───────────────────────────────────────────────────────────────
ALTER TABLE team_todos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read todos"
  ON team_todos FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can manage todos"
  ON team_todos FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── team_grades ──────────────────────────────────────────────────────────────
ALTER TABLE team_grades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff can read grades"
  ON team_grades FOR SELECT
  USING (team_id = my_team_id() AND is_staff());

CREATE POLICY "staff can manage grades"
  ON team_grades FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── ludo_prompts ─────────────────────────────────────────────────────────────
ALTER TABLE ludo_prompts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read prompts"
  ON ludo_prompts FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can manage prompts"
  ON ludo_prompts FOR ALL
  USING (team_id = my_team_id() AND is_staff());

-- ─── practices (existing table, add policy) ───────────────────────────────────
ALTER TABLE practices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "team members can read practices"
  ON practices FOR SELECT
  USING (team_id = my_team_id());

CREATE POLICY "staff can manage practices"
  ON practices FOR ALL
  USING (team_id = my_team_id() AND is_staff());
