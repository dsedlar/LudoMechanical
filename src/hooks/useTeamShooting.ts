import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import type { ShootingWorkout, WorkoutType, BaylorDuration, Player } from '../types'

function rowToPlayer(row: any): Player {
  return {
    id:                 row.id,
    teamId:             row.team_id ?? '',
    name:               row.name,
    number:             row.jersey ?? '',
    classYear:          row.class_year ?? '',
    graduationYear:     row.graduation_year ?? undefined,
    dob:                row.dob ?? undefined,
    height:             row.height ?? '',
    weight:             row.weight ?? undefined,
    position:           row.position ?? undefined,
    linkedUserId:       row.linked_user_id ?? undefined,
    parentUserIds:      row.parent_user_ids ?? [],
    profilePhotoURL:    row.profile_photo_url ?? undefined,
    isActive:           row.is_active ?? row.active ?? true,
    isAlumni:           row.is_alumni ?? false,
    activeSeasons:      row.active_seasons ?? [],
    collegeDestination: row.college_destination ?? undefined,
    pursuingCollege:    row.pursuing_college ?? false,
  }
}

function rowToWorkout(row: any): ShootingWorkout {
  return {
    id:             row.id,
    playerId:       row.player_id,
    teamId:         row.team_id ?? '',
    date:           row.date ?? '',
    workoutType:    row.workout_type,
    baylorMakes:    row.baylor_makes ?? undefined,
    baylorAttempts: row.baylor_attempts ?? undefined,
    baylorDuration: row.baylor_duration as BaylorDuration | undefined,
    ftMakes:        row.ft_makes ?? undefined,
    ftAttempts:     row.ft_attempts ?? undefined,
    hcFg2Made:      row.hc_fg2_made ?? undefined,
    hcFg2Att:       row.hc_fg2_att ?? undefined,
    hcFg3Made:      row.hc_fg3_made ?? undefined,
    hcFg3Att:       row.hc_fg3_att ?? undefined,
    releaseSec:     row.release_sec ?? undefined,
  }
}

// ── Computed helpers ──────────────────────────────────────────────────────────
export function baylorTarget(w: ShootingWorkout): number {
  return w.baylorDuration === '10min' ? 100 : 75
}
export function baylorPct(w: ShootingWorkout): number | null {
  if (w.baylorMakes == null) return null
  return w.baylorMakes / baylorTarget(w)
}
export function ftPct(w: ShootingWorkout): number | null {
  if (!w.ftAttempts || w.ftAttempts === 0) return null
  return (w.ftMakes ?? 0) / w.ftAttempts
}
export function hcFg3Pct(w: ShootingWorkout): number | null {
  if (!w.hcFg3Att || w.hcFg3Att === 0) return null
  return (w.hcFg3Made ?? 0) / w.hcFg3Att
}
export function releaseColor(sec: number): string {
  if (sec <= 0.7) return '#34D399'
  if (sec <= 0.9) return '#F59E0B'
  return '#EF4444'
}
export function releaseLabel(sec: number): string {
  if (sec <= 0.7) return 'Fast'
  if (sec <= 0.9) return 'Good'
  return 'Slow'
}

export const WORKOUT_TYPE_COLOR: Record<WorkoutType, string> = {
  'Baylor':      '#F97316',
  'Free Throws': '#3B82F6',
  'HomeCourt+':  '#8B5CF6',
}
export const WORKOUT_TYPE_ICON: Record<WorkoutType, string> = {
  'Baylor':      '🔥',
  'Free Throws': '🏆',
  'HomeCourt+':  '🎯',
}

export interface PlayerShootingSummary {
  playerId: string
  workouts: ShootingWorkout[]
  totalWorkouts: number
  currentStreak: number
  daysThisMonth: number
  ftMakes: number; ftAttempts: number
  fg3Made: number; fg3Att: number
  totalMade: number; totalAtt: number
}

export function buildPlayerSummary(workouts: ShootingWorkout[]): PlayerShootingSummary {
  const playerId = workouts[0]?.playerId ?? ''
  const days = new Set(workouts.map(w => {
    const d = new Date(w.date); d.setHours(0,0,0,0); return d.getTime()
  }))
  let streak = 0
  const today = new Date(); today.setHours(0,0,0,0)
  let cur = today.getTime()
  if (!days.has(cur)) cur -= 86400000
  while (days.has(cur)) { streak++; cur -= 86400000 }

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const daysThisMonth = [...days].filter(d => d >= monthStart).length

  const ftMakes    = workouts.reduce((n, w) => n + (w.ftMakes    ?? 0), 0)
  const ftAttempts = workouts.reduce((n, w) => n + (w.ftAttempts ?? 0), 0)

  let fg3Made = 0, fg3Att = 0
  for (const w of workouts) {
    if (w.workoutType === 'Baylor' && w.baylorMakes != null) {
      fg3Made += w.baylorMakes; fg3Att += baylorTarget(w)
    } else if (w.workoutType === 'HomeCourt+') {
      fg3Made += w.hcFg3Made ?? 0; fg3Att += w.hcFg3Att ?? 0
    }
  }

  let totalMade = 0, totalAtt = 0
  for (const w of workouts) {
    if (w.workoutType === 'Baylor') {
      totalMade += w.baylorMakes ?? 0; totalAtt += baylorTarget(w)
    } else if (w.workoutType === 'Free Throws') {
      totalMade += w.ftMakes ?? 0; totalAtt += w.ftAttempts ?? 0
    } else {
      totalMade += (w.hcFg2Made ?? 0) + (w.hcFg3Made ?? 0)
      totalAtt  += (w.hcFg2Att  ?? 0) + (w.hcFg3Att  ?? 0)
    }
  }

  return { playerId, workouts, totalWorkouts: workouts.length,
           currentStreak: streak, daysThisMonth,
           ftMakes, ftAttempts, fg3Made, fg3Att, totalMade, totalAtt }
}

export function useTeamShooting(teamId: string, filterPlayerId?: string) {
  const [workouts, setWorkouts]   = useState<ShootingWorkout[]>([])
  const [players, setPlayers]     = useState<Map<string, Player>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  async function load() {
    if (!teamId) return
    setIsLoading(true); setError(null)
    try {
      let q = supabase.from('shooting_workouts').select('*')
      if (filterPlayerId) {
        q = q.eq('player_id', filterPlayerId)
      } else {
        q = q.eq('team_id', teamId)
      }
      const [{ data: wData }, { data: pData }] = await Promise.all([
        q.order('date', { ascending: false }),
        supabase.from('players').select('*').eq('team_id', teamId),
      ])
      setWorkouts((wData ?? []).map(rowToWorkout))
      const pMap = new Map<string, Player>()
      ;(pData ?? []).forEach(r => pMap.set(r.id, rowToPlayer(r)))
      setPlayers(pMap)
    } catch (e: any) {
      setError(e.message ?? 'Failed to load')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { load() }, [teamId, filterPlayerId])

  const summaries: PlayerShootingSummary[] = (() => {
    const byPlayer = new Map<string, ShootingWorkout[]>()
    for (const w of workouts) {
      const arr = byPlayer.get(w.playerId) ?? []
      arr.push(w); byPlayer.set(w.playerId, arr)
    }
    return [...byPlayer.values()]
      .map(buildPlayerSummary)
      .sort((a, b) => b.totalMade - a.totalMade)
  })()

  return { workouts, players, summaries, isLoading, error, reload: load }
}
