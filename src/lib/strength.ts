import type { LiftRow } from '../hooks/useStrength'

export const TESTS: { key: 'cmj' | 'pro_agility' | 'hbj_velocity' | 'sprint_25'; label: string; unit: string; digits: number; lowerIsBetter?: boolean }[] = [
  { key: 'cmj',          label: 'VERTICAL (CMJ)', unit: 'in',  digits: 1 },
  { key: 'pro_agility',  label: 'PRO AGILITY',    unit: 's',   digits: 2, lowerIsBetter: true },
  { key: 'hbj_velocity', label: 'HEX BAR JUMP',   unit: 'm/s', digits: 2 },
  { key: 'sprint_25',    label: '25 YD DASH',     unit: 's',   digits: 2, lowerIsBetter: true },
]

export function daysBefore(date: string, n: number) {
  const d = new Date(date + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

export const shortDay = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/**
 * The TeamBuildr export lists only logged work, so completion is counted by assigned
 * workout. A workout counts for the team once 3 or more players log it (fewer is
 * individual work). rangeDays 0 means the whole season.
 */
export function teamCompletion(lifts: LiftRow[], rangeDays = 0) {
  const logged = new Map<string, Set<string>>() // assigned date → players who did it
  for (const l of lifts) {
    for (const d of l.assigned_dates ?? []) logged.set(d, (logged.get(d) ?? new Set()).add(l.player_id))
  }
  const athletes = new Set(lifts.map(l => l.player_id))
  const newest = [...logged.keys()].sort().at(-1) ?? ''
  const start = rangeDays && newest ? daysBefore(newest, rangeDays - 1) : ''
  const sessions = [...logged]
    .filter(([d, who]) => d >= start && who.size >= 3)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, who]) => ({ date, who }))

  /** Share of team workouts a player logged; null if they are not on TeamBuildr. */
  const rateFor = (id: string) => {
    if (!athletes.has(id) || sessions.length === 0) return null
    const done = sessions.filter(s => s.who.has(id)).length
    return { done, of: sessions.length, pct: Math.round(done / sessions.length * 100) }
  }
  return { sessions, athletes, rateFor }
}
