// Weekly HomeCourt+ export: one row per player with that week's totals.
import { parseCsv } from './gradebook'

export interface ArcRow {
  name: string
  attempts: number; makes: number; minutes: number; workouts: number; days: number
  fg2: number | null; fg3: number | null; streak: number
}

export const TIERS = [1000, 2500, 5000]

/** The Sunday on or before a date (YYYY-MM-DD). */
export function weekOf(date: string): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - d.getUTCDay())
  return d.toISOString().slice(0, 10)
}

/** "… Week 10-12-25.csv" → 2025-10-12 */
export function weekFromFileName(name: string): string | null {
  const m = name.match(/week\D*(\d{1,2})-(\d{1,2})-(\d{2,4})/i)
  if (!m) return null
  const year = m[3].length === 2 ? `20${m[3]}` : m[3]
  return `${year}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`
}

export function parseHomeCourt(text: string): ArcRow[] {
  const [header = [], ...rows] = parseCsv(text)
  const col = (name: string) => header.findIndex(h => h.trim().toLowerCase() === name.toLowerCase())
  const at = {
    name: col('Player Name'), attempts: col('Total Shots'), makes: col('Shots Made'), minutes: col('Minutes'),
    workouts: col('Workouts'), days: col('Days'), fg2: col('2FG%'), fg3: col('3FG%'), streak: col('Daily Streaks'),
  }
  if (at.name < 0 || at.attempts < 0 || at.makes < 0) throw new Error('This is not a HomeCourt+ weekly export.')
  const num = (v: string | undefined) => Math.round(Number((v ?? '').replace(/[,%]/g, '')) || 0)
  const pct = (v: string | undefined) => (v?.trim().endsWith('%') ? num(v) : null)
  return rows.filter(r => r[at.name]?.trim()).map(r => ({
    name: r[at.name].trim(),
    attempts: num(r[at.attempts]), makes: num(r[at.makes]), minutes: num(r[at.minutes]),
    workouts: num(r[at.workouts]), days: num(r[at.days]),
    fg2: pct(r[at.fg2]), fg3: pct(r[at.fg3]), streak: num(r[at.streak]),
  }))
}
