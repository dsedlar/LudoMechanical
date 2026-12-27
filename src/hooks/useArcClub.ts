import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { weekOf, type ArcRow } from '../lib/arc'
import { findPlayer } from '../lib/strengthImport'

export interface ArcWeek extends Omit<ArcRow, 'name'> { player_id: string; week_start: string }
export interface CamShots { player_id: string; workout_date: string; makes: number }
export interface ArcPlayer { id: string; name: string; jersey: string }

export function seasonStart(now = new Date()): string {
  return `${now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1}-07-01`
}

export function useArcClub(teamId: string) {
  const [players, setPlayers] = useState<ArcPlayer[]>([])
  const [weeks, setWeeks]     = useState<ArcWeek[]>([])
  const [cam, setCam]         = useState<CamShots[]>([])
  const [goals, setGoals]     = useState<Map<string, number>>(new Map())
  const [minimum, setMinimum] = useState<number | null>(null)
  const [isLoading, setLoading] = useState(true)
  const [error, setError]       = useState('')

  const load = useCallback(async () => {
    if (!teamId) { setLoading(false); return }
    const from = seasonStart()
    const [pl, wk, sc, gl] = await Promise.all([
      supabase.from('players').select('id,name,jersey,is_active,is_alumni').eq('team_id', teamId),
      supabase.from('arc_weeks').select('*').gte('week_start', weekOf(from)).order('week_start').limit(5000),
      supabase.from('shot_cam_sessions').select('player_id,workout_date,makes').gte('workout_date', from).limit(5000),
      supabase.from('arc_goals').select('player_id,weekly_makes'),
    ])
    setError([pl, wk, sc, gl].find(r => r.error)?.error?.message ?? '')
    setPlayers((pl.data ?? []).filter(p => p.is_active && !p.is_alumni).map(p => ({ id: p.id, name: p.name, jersey: p.jersey ?? '' })))
    setWeeks((wk.data ?? []) as ArcWeek[])
    setCam((sc.data ?? []) as CamShots[])
    setGoals(new Map((gl.data ?? []).filter(g => g.player_id).map(g => [g.player_id, g.weekly_makes])))
    setMinimum((gl.data ?? []).find(g => !g.player_id)?.weekly_makes ?? null)
    setLoading(false)
  }, [teamId])

  useEffect(() => { load() }, [load])

  /** Saves one weekly export. Uploading the same week again replaces it. */
  async function importWeek(rows: ArcRow[], week: string): Promise<string> {
    const missing: string[] = []
    const records = rows.flatMap(({ name, ...values }) => {
      const player = findPlayer(name, players)
      if (!player) { missing.push(name); return [] }
      return [{ ...values, team_id: teamId, player_id: player.id, week_start: weekOf(week) }]
    })
    if (records.length === 0) throw new Error('No names in this file matched your roster.')
    const { error } = await supabase.from('arc_weeks').upsert(records, { onConflict: 'player_id,week_start' })
    if (error) throw new Error(error.message)
    await load()
    return `Saved ${records.length} players for the week of ${weekOf(week)}.`
      + (missing.length ? ` Not on the roster, skipped: ${missing.join(', ')}.` : '')
      + (week < seasonStart() ? ' That week is before this season, so it will not show here.' : '')
  }

  /** Weekly makes goal; playerId null is the program minimum, and null makes clears it. */
  async function saveGoal(playerId: string | null, makes: number | null) {
    let result
    if (makes) {
      result = await supabase.from('arc_goals').upsert({ team_id: teamId, player_id: playerId, weekly_makes: makes }, { onConflict: 'team_id,player_id' })
    } else {
      const query = supabase.from('arc_goals').delete().eq('team_id', teamId)
      result = await (playerId ? query.eq('player_id', playerId) : query.is('player_id', null))
    }
    if (result.error) setError(result.error.message)
    await load()
  }

  return { players, weeks, cam, goals, minimum, isLoading, error, importWeek, saveGoal }
}
