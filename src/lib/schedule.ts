import type { GCalEvent } from '../hooks/useGCalendar'

// Calendar titles read "Home Game vs Name (Varsity)" or "Away Game at Name (JV)"
export const opponentOf = (e: GCalEvent) => e.summary.replace(/\s*\([^)]*\)\s*$/, '').replace(/^.*?\b(?:vs\.?|at|@)\s+/i, '')
export const isAway = (e: GCalEvent) => /away/i.test(e.site) || /^away/i.test(e.summary)
export const tipOff = (time: string | null) => {
  if (!time) return 'Time TBD'
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

/** One team's games, oldest first. */
export const gamesFor = (events: GCalEvent[], team: 'Varsity' | 'JV') => events
  .filter(e => e.type === 'Game' && new RegExp(`\\b${team}\\b`, 'i').test(e.team))
  .sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`))
