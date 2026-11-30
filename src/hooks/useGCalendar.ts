import { useEffect, useState } from 'react'

export interface GCalEvent {
  id: string
  date: string
  time: string | null
  endDate: string | null
  endTime: string | null
  summary: string
  type: string
  rpe: string
  team: string
  site: string
  location: string
  isAllDay: boolean
  note: string
  // Set during grid building for multi-day all-day events
  _spanPos?: 'start' | 'mid' | 'end' | 'solo'
  _spanId?: string  // original event id, to group continuation days
}

export interface GCalDay {
  date: string          // YYYY-MM-DD
  dayNum: number
  dayType: 'RED' | 'YELLOW' | 'GREEN' | 'GAME' | 'OFF' | null
  events: GCalEvent[]
  isToday: boolean
  isPast: boolean
}

export type TeamFilter = 'ALL' | 'VARSITY' | 'JV'

function getDayType(events: GCalEvent[]): GCalDay['dayType'] {
  const hasGame = events.some(e => e.type === 'Game')
  const rpeDay  = events.find(e => e.type === 'RPE Day')
  const isOff   = events.some(e =>
    e.type === 'School Calendar' &&
    /break|no class|thanksgiving|christmas|closed/i.test(e.summary)
  )

  if (isOff) return 'OFF'
  if (hasGame && rpeDay) {
    if (/red/i.test(rpeDay.summary)) return 'RED'
    if (/yellow/i.test(rpeDay.summary)) return 'YELLOW'
    return 'GAME'
  }
  if (hasGame) return 'GAME'
  if (rpeDay) {
    if (/red/i.test(rpeDay.summary)) return 'RED'
    if (/yellow/i.test(rpeDay.summary)) return 'YELLOW'
    if (/green/i.test(rpeDay.summary)) return 'GREEN'
  }
  return null
}

function matchesFilter(event: GCalEvent, filter: TeamFilter): boolean {
  if (filter === 'ALL') return true
  const t = event.team.toLowerCase()
  if (filter === 'VARSITY') {
    // Show if no team specified, or Varsity, or all-team events
    if (!event.team) return true
    return /varsity/i.test(t)
  }
  if (filter === 'JV') {
    if (!event.team) return true
    return /jv|junior varsity/i.test(t)
  }
  return true
}

export function filterDayEvents(events: GCalEvent[], filter: TeamFilter): GCalEvent[] {
  if (filter === 'ALL') return events
  return events.filter(e => matchesFilter(e, filter))
}

export function buildMonthGrid(year: number, month: number, allEvents: GCalEvent[]): (GCalDay | null)[] {
  const today = new Date()
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  const firstDay = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const startDow = firstDay.getDay() // 0 = Sunday

  // Expand multi-day all-day events across all their days
  const expandedEvents: GCalEvent[] = []
  for (const ev of allEvents) {
    if (!ev.isAllDay || !ev.endDate || ev.endDate <= ev.date) {
      expandedEvents.push({ ...ev, _spanPos: 'solo', _spanId: ev.id })
      continue
    }
    // iCal DTEND for all-day is exclusive — subtract 1 day for inclusive last day
    const startMs = new Date(ev.date + 'T12:00:00').getTime()
    const endMs   = new Date(ev.endDate + 'T12:00:00').getTime() - 86400000
    const totalDays = Math.round((endMs - startMs) / 86400000) + 1

    for (let i = 0; i < totalDays; i++) {
      const d = new Date(startMs + i * 86400000)
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const spanPos: GCalEvent['_spanPos'] =
        totalDays === 1 ? 'solo' :
        i === 0 ? 'start' :
        i === totalDays - 1 ? 'end' : 'mid'
      expandedEvents.push({ ...ev, date: dateStr, _spanPos: spanPos, _spanId: ev.id })
    }
  }

  const byDate = new Map<string, GCalEvent[]>()
  for (const ev of expandedEvents) {
    if (!byDate.has(ev.date)) byDate.set(ev.date, [])
    byDate.get(ev.date)!.push(ev)
  }

  const cells: (GCalDay | null)[] = []
  for (let i = 0; i < startDow; i++) cells.push(null)

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const events = (byDate.get(dateStr) ?? []).slice().sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
    cells.push({
      date: dateStr,
      dayNum: d,
      dayType: getDayType(events),
      events,
      isToday: dateStr === todayStr,
      isPast: dateStr < todayStr,
    })
  }

  // Pad to full weeks
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

export function useGCalendar() {
  const [events, setEvents]     = useState<GCalEvent[]>([])
  const [isLoading, setLoading] = useState(true)
  const [fetchedAt, setFetchedAt] = useState<string | null>(null)
  const [error, setError]       = useState<string | null>(null)

  async function load(forceFresh = false) {
    setLoading(true)
    setError(null)
    try {
      const url = forceFresh ? `/api/calendar?_t=${Date.now()}` : '/api/calendar'
      const r = await fetch(url)
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const data = await r.json()
      setEvents(data.events ?? [])
      setFetchedAt(data.fetchedAt ?? null)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  return { events, isLoading, error, fetchedAt, reload: load }
}
