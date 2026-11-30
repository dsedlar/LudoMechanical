import type { VercelRequest, VercelResponse } from '@vercel/node'

const ICAL_URL =
  'https://calendar.google.com/calendar/ical/c_8e221375c5aad16e184be6e609e55be72ea5a6c674a2a00eb6a4bb499251a7d5%40group.calendar.google.com/public/basic.ics'

export interface CalEvent {
  id: string
  date: string        // YYYY-MM-DD (Eastern Time)
  time: string | null // HH:MM local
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
}

function parseIcalDt(raw: string): { date: string; time: string | null; isAllDay: boolean } {
  if (!raw) return { date: '', time: null, isAllDay: true }
  const v = raw.split(':').pop()!.trim()
  if (v.includes('T')) {
    // Date-time
    const isUtc = raw.endsWith('Z') || v.endsWith('Z')
    const clean = v.replace('Z', '')
    const y = clean.slice(0, 4), mo = clean.slice(4, 6), d = clean.slice(6, 8)
    const h = parseInt(clean.slice(9, 11)), min = parseInt(clean.slice(11, 13))
    if (isUtc) {
      // Convert UTC → Eastern (EST = -5, EDT = -4; use -5 during basketball season Nov-Mar)
      const utcMs = Date.UTC(+y, +mo - 1, +d, h, min)
      const easternMs = utcMs - 5 * 3600000
      const e = new Date(easternMs)
      const ey = e.getUTCFullYear(), em = String(e.getUTCMonth() + 1).padStart(2, '0')
      const ed = String(e.getUTCDate()).padStart(2, '0')
      const eh = String(e.getUTCHours()).padStart(2, '0'), emin = String(e.getUTCMinutes()).padStart(2, '0')
      return { date: `${ey}-${em}-${ed}`, time: `${eh}:${emin}`, isAllDay: false }
    }
    const th = String(h).padStart(2, '0'), tmin = String(min).padStart(2, '0')
    return { date: `${y}-${mo}-${d}`, time: `${th}:${tmin}`, isAllDay: false }
  } else {
    // All-day
    const y = v.slice(0, 4), mo = v.slice(4, 6), d = v.slice(6, 8)
    return { date: `${y}-${mo}-${d}`, time: null, isAllDay: true }
  }
}

function getField(block: string, key: string): string {
  const re = new RegExp(`^${key}[^:\\r\\n]*:(.*)`, 'm')
  const m = block.match(re)
  if (!m) return ''
  // unfold continuation lines
  return m[1].replace(/\r?\n[ \t]/g, '').trim()
}

function parseIcal(icsText: string): CalEvent[] {
  const events: CalEvent[] = []
  const blocks = icsText.split('BEGIN:VEVENT')
  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i].split('END:VEVENT')[0]
    const summary = getField(block, 'SUMMARY')
    const rawDesc = getField(block, 'DESCRIPTION').replace(/\\n/g, '\n')
    const dtstart = getField(block, 'DTSTART')
    const dtend = getField(block, 'DTEND')
    const location = getField(block, 'LOCATION')
    const uid = getField(block, 'UID')

    const { date, time, isAllDay } = parseIcalDt(dtstart)
    const { date: endDate, time: endTime } = parseIcalDt(dtend)
    if (!date) continue

    const type = rawDesc.match(/Type: (.+)/)?.[1]?.trim() ?? ''
    const rpe  = rawDesc.match(/RPE: (.+)/)?.[1]?.trim() ?? ''
    const team = rawDesc.match(/Team: (.+)/)?.[1]?.trim() ?? ''
    const site = rawDesc.match(/Site: (.+)/)?.[1]?.trim() ?? ''
    const note = rawDesc.match(/Note: (.+)/)?.[1]?.trim() ?? ''

    events.push({ id: uid, date, time, endDate, endTime, summary, type, rpe, team, site, location, isAllDay, note })
  }
  return events
}

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const r = await fetch(ICAL_URL)
    if (!r.ok) throw new Error(`Google Calendar fetch failed: ${r.status}`)
    const ics = await r.text()
    const events = parseIcal(ics)
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.json({ events, fetchedAt: new Date().toISOString() })
  } catch (err: any) {
    res.status(500).json({ error: err.message })
  }
}
