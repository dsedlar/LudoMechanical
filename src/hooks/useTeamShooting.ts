import { useState, useEffect } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '../firebase'
import type { ShootingWorkout, WorkoutType, BaylorDuration, Player } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

function normalize(raw: any): ShootingWorkout {
  return { ...raw, date: toIso(raw.date) } as ShootingWorkout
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

// ── Per-player aggregate ──────────────────────────────────────────────────────
export interface PlayerShootingSummary {
  playerId: string
  workouts: ShootingWorkout[]
  totalWorkouts: number
  currentStreak: number
  daysThisMonth: number
  // FT
  ftMakes: number; ftAttempts: number
  // 3FG (Baylor + HC+ combined)
  fg3Made: number; fg3Att: number
  // All shots
  totalMade: number; totalAtt: number
}

export function buildPlayerSummary(workouts: ShootingWorkout[]): PlayerShootingSummary {
  const playerId = workouts[0]?.playerId ?? ''
  // Streak
  const days = new Set(workouts.map(w => {
    const d = new Date(w.date); d.setHours(0,0,0,0); return d.getTime()
  }))
  let streak = 0
  const today = new Date(); today.setHours(0,0,0,0)
  let cur = today.getTime()
  if (!days.has(cur)) cur -= 86400000
  while (days.has(cur)) { streak++; cur -= 86400000 }

  // Days this month
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const daysThisMonth = [...days].filter(d => d >= monthStart).length

  // FT
  const ftMakes = workouts.reduce((n, w) => n + (w.ftMakes ?? 0), 0)
  const ftAttempts = workouts.reduce((n, w) => n + (w.ftAttempts ?? 0), 0)

  // 3FG (Baylor counts as 3FG at target)
  let fg3Made = 0, fg3Att = 0
  for (const w of workouts) {
    if (w.workoutType === 'Baylor' && w.baylorMakes != null) {
      fg3Made += w.baylorMakes; fg3Att += baylorTarget(w)
    } else if (w.workoutType === 'HomeCourt+') {
      fg3Made += w.hcFg3Made ?? 0; fg3Att += w.hcFg3Att ?? 0
    }
  }

  // All shots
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

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useTeamShooting(teamId: string, filterPlayerId?: string) {
  const [workouts, setWorkouts]   = useState<ShootingWorkout[]>([])
  const [players, setPlayers]     = useState<Map<string, Player>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  async function load() {
    if (!teamId) return
    setIsLoading(true); setError(null)
    try {
      const constraints = filterPlayerId
        ? [where('playerId', '==', filterPlayerId)]
        : [where('teamId', '==', teamId)]
      const [wSnap, pSnap] = await Promise.all([
        getDocs(query(collection(db, 'shootingWorkouts'), ...constraints)),
        getDocs(query(collection(db, 'players'), where('teamId', '==', teamId))),
      ])
      const all = wSnap.docs.map(d => normalize({ id: d.id, ...d.data() }))
        .sort((a, b) => b.date.localeCompare(a.date))
      setWorkouts(all)
      const pMap = new Map<string, Player>()
      pSnap.docs.forEach(d => pMap.set(d.id, { id: d.id, ...d.data() } as Player))
      setPlayers(pMap)
    } catch (e: any) {
      setError(e.message ?? 'Failed to load')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { load() }, [teamId, filterPlayerId])

  // Per-player summaries (sorted by totalMade desc)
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
