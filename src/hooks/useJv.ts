import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface JvSession { session_date: string; kind: 'practice' | 'lift'; grade: number; note: string | null; present: string[] }
export interface JvGame { id: string; game_date: string; opponent: string; our_score: number; opp_score: number }

/** JV scores and games (staff only), and who is JV or Varsity on the latest grade sheet. */
export function useJv() {
  const [sessions, setSessions] = useState<JvSession[]>([])
  const [games, setGames] = useState<JvGame[]>([])
  const [jvIds, setJvIds] = useState(new Set<string>())
  const [grades, setGrades] = useState(new Map<string, number>())
  const [isLoading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const now = new Date()
    const start = `${now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1}-07-01`
    const [s, g, gr] = await Promise.all([
      supabase.from('jv_sessions').select('session_date,kind,grade,note,present').gte('session_date', start).order('session_date'),
      supabase.from('jv_games').select('*').gte('game_date', start).order('game_date'),
      supabase.from('team_grades').select('player_id,squad,grade_pct,import_date').order('import_date', { ascending: false }),
    ])
    setError([s, g, gr].find(r => r.error)?.error?.message ?? '')
    setSessions((s.data ?? []) as JvSession[])
    setGames((g.data ?? []) as JvGame[])
    // Newest first, so the first row seen for a player is their current squad
    const squad = new Map<string, string>()
    const latest = new Map<string, number>()
    for (const r of gr.data ?? []) {
      if (!r.player_id || squad.has(r.player_id)) continue
      squad.set(r.player_id, r.squad ?? 'Varsity')
      latest.set(r.player_id, Number(r.grade_pct))
    }
    setGrades(latest)
    setJvIds(new Set([...squad].filter(([, v]) => v === 'JV').map(([id]) => id)))
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])
  return { sessions, games, jvIds, grades, isLoading, error, reload: load }
}
