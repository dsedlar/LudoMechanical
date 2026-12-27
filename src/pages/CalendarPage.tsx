import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useLibrary, type LibraryDoc } from '../hooks/useLibrary'
import { useState, useMemo, useEffect } from 'react'
import {
  useGCalendar, buildMonthGrid, filterDayEvents, getDayType,
  type GCalDay, type GCalEvent, type TeamFilter,
} from '../hooks/useGCalendar'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF',
  dark: '#181818', navy: '#00142D',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']

// ── Helpers ────────────────────────────────────────────────────────────────

function chipStyle(bg: string, color: string): React.CSSProperties {
  return {
    fontFamily: HDG_FONT, fontSize: 9, padding: '1px 5px', borderRadius: 2,
    letterSpacing: '0.04em', display: 'block', whiteSpace: 'nowrap' as const,
    overflow: 'hidden', textOverflow: 'ellipsis',
    background: bg, color, border: 'none',
  }
}

function formatTime(t: string | null): string {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12  = h % 12 || 12
  return m === 0 ? `${h12} ${ampm}` : `${h12}:${String(m).padStart(2,'0')} ${ampm}`
}

// ── Day overflow modal ─────────────────────────────────────────────────────

function DayModal({ date, events, onSelectEvent, onClose }: {
  date: string
  events: GCalEvent[]
  onSelectEvent: (ev: GCalEvent) => void
  onClose: () => void
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const d = new Date(date + 'T12:00:00')
  const dow = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getDay()]
  const mon = MONTH_NAMES[d.getMonth()]

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(2px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: C.card, borderRadius: 8, width: '100%', maxWidth: 360,
          boxShadow: '0 20px 60px rgba(0,0,0,0.25)', overflow: 'hidden',
        }}
      >
        <div style={{ padding: '16px 20px 8px' }}>
          <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 2px' }}>
            {dow}
          </p>
          <h2 style={{ fontFamily: HDG_FONT, fontSize: 20, fontWeight: 700, color: C.text, margin: '0 0 12px' }}>
            {mon} {d.getDate()}, {d.getFullYear()}
          </h2>
        </div>
        <div style={{ maxHeight: 400, overflowY: 'auto', padding: '0 20px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {events.map((ev, i) => {
            if (ev.type === 'RPE Day') return null
            const timeStr = ev.time ? ` · ${formatTime(ev.time)}` : ''
            const isGame = ev.type === 'Game'
            const opp = isGame ? ev.summary.replace(/^(Home|Away|Neutral) Game (vs|at)\s+/, '').replace(/\s*\(\w+\)$/, '') : ''
            const label = isGame ? `${ev.site === 'Home' ? 'vs' : 'at'} ${opp}` : ev.summary
            const accent = typeAccent(ev.type, ev.summary)
            return (
              <div
                key={i}
                onClick={() => { onClose(); onSelectEvent(ev) }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 10px', borderRadius: 4, cursor: 'pointer',
                  background: C.cream,
                }}
              >
                <div style={{ width: 3, height: 28, borderRadius: 2, background: accent, flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontFamily: HDG_FONT, fontSize: 12, fontWeight: 700, color: C.text, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {label}
                  </p>
                  {(ev.time || ev.team) && (
                    <p style={{ fontSize: 10, color: C.sub, margin: '1px 0 0' }}>
                      {[ev.team, timeStr ? formatTime(ev.time) : ''].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div style={{ padding: '0 20px 20px' }}>
          <button
            onClick={onClose}
            style={{
              width: '100%', padding: '10px', background: C.cream,
              border: `1px solid ${C.border}`, borderRadius: 4,
              fontFamily: HDG_FONT, fontSize: 11, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: C.sub, cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Event detail modal ─────────────────────────────────────────────────────

function typeAccent(type: string, summary: string): string {
  if (type === 'Game') return C.navy
  if (type === 'Postseason' || type === 'Tournament') return '#7C3AED'
  if (/huddle/i.test(summary)) return C.brand
  if (type === 'Varsity Practice') return C.brand
  if (type === 'JV Practice') return C.sub
  return C.sub
}

function EventModal({ ev, onClose }: { ev: GCalEvent; onClose: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const d = new Date(ev.date + 'T12:00:00')
  const dow = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getDay()]
  const mon = MONTH_NAMES[d.getMonth()]
  const dateLabel = `${dow}, ${mon} ${d.getDate()}, ${d.getFullYear()}`
  const accent = typeAccent(ev.type, ev.summary)
  const isGame = ev.type === 'Game'
  const opp    = isGame ? ev.summary.replace(/^(Home|Away|Neutral) Game (vs|at)\s+/, '').replace(/\s*\(\w+\)$/, '') : ''
  const title  = isGame ? `${ev.site === 'Home' ? 'vs' : 'at'} ${opp}` : ev.summary

  const rows: { label: string; value: string }[] = []
  if (ev._spanPos && ev._spanPos !== 'solo' && ev.endDate) {
    const endD = new Date(ev.endDate + 'T12:00:00')
    endD.setDate(endD.getDate() - 1)
    rows.push({ label: 'Dates', value: `${mon} ${d.getDate()} – ${MONTH_NAMES[endD.getMonth()]} ${endD.getDate()}` })
  }
  if (ev.time) {
    rows.push({ label: 'Time', value: formatTime(ev.time) + (ev.endTime ? ` – ${formatTime(ev.endTime)}` : '') })
  }
  if (ev.type && ev.type !== 'School Calendar') rows.push({ label: 'Type', value: ev.type })
  if (ev.team)     rows.push({ label: 'Team',     value: ev.team })
  if (ev.site)     rows.push({ label: 'Site',     value: ev.site })
  if (ev.location) rows.push({ label: 'Location', value: ev.location })
  if (ev.rpe)      rows.push({ label: 'RPE Day',  value: ev.rpe })
  if (ev.note)     rows.push({ label: 'Note',     value: ev.note })

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(2px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: C.card, borderRadius: 8, width: '100%', maxWidth: 380,
          boxShadow: '0 20px 60px rgba(0,0,0,0.25)', overflow: 'hidden',
        }}
      >
        <div style={{ height: 4, background: accent }} />
        <div style={{ padding: '20px 20px 24px' }}>
          <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 4px' }}>
            {dateLabel}
          </p>
          <h2 style={{ fontFamily: HDG_FONT, fontSize: 22, fontWeight: 700, color: C.text, margin: '0 0 16px', lineHeight: 1.2 }}>
            {title}
          </h2>
          {rows.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
              {rows.map(r => (
                <div key={r.label} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', textTransform: 'uppercase', minWidth: 60, paddingTop: 2 }}>
                    {r.label}
                  </span>
                  <span style={{ fontSize: 13, color: C.text, lineHeight: 1.4, flex: 1 }}>{r.value}</span>
                </div>
              ))}
            </div>
          )}
          <button
            onClick={onClose}
            style={{
              width: '100%', padding: '10px', background: C.cream,
              border: `1px solid ${C.border}`, borderRadius: 4,
              fontFamily: HDG_FONT, fontSize: 11, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: C.sub, cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Event chips ────────────────────────────────────────────────────────────

function chipInner(ev: GCalEvent, col: number): React.ReactNode {
  const timeStr = ev.time ? ` · ${formatTime(ev.time)}` : ''
  const { summary, type, team, site } = ev

  if (type === 'RPE Day') return null

  const spanPos = ev._spanPos
  if (spanPos && spanPos !== 'solo') {
    const isRowStart = spanPos === 'start' || col === 0
    const hasLeft  = spanPos === 'start'
    const hasRight = spanPos === 'end'
    const isBreak = type === 'School Calendar' || /break|holiday|closed/i.test(summary)
    const bg    = isBreak ? '#E5E7EB' : type === 'Tournament' ? '#DBEAFE' : '#EDE8DB'
    const color = isBreak ? C.sub : type === 'Tournament' ? '#1E40AF' : C.text
    return (
      <span style={{
        display: 'block', background: bg, color, fontFamily: HDG_FONT, fontSize: 9,
        fontStyle: isBreak ? 'italic' : 'normal', letterSpacing: '0.03em', padding: '2px 5px',
        borderRadius: `${hasLeft ? 2 : 0}px ${hasRight ? 2 : 0}px ${hasRight ? 2 : 0}px ${hasLeft ? 2 : 0}px`,
        marginLeft: hasLeft ? 0 : -6, marginRight: hasRight ? 0 : -6,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }}>
        {isRowStart ? summary : ' '}
      </span>
    )
  }

  if (type === 'Game') {
    const teamLabel = team ? ` (${team === 'Varsity' ? 'V' : team === 'JV' ? 'JV' : team})` : ''
    const siteLabel = site === 'Home' ? 'vs' : site === 'Away' ? 'at' : 'vs'
    const opp = summary.replace(/^(Home|Away|Neutral) Game (vs|at)\s+/, '').replace(/\s*\(\w+\)$/, '')
    return <span style={chipStyle(C.navy, '#fff')}>{siteLabel} {opp}{teamLabel}{timeStr}</span>
  }
  if (type === 'Varsity Practice' || summary.toLowerCase().includes('varsity practice'))
    return <span style={chipStyle('#FEE2E2', C.brand)}>Varsity{timeStr}</span>
  if (type === 'JV Practice')
    return <span style={chipStyle('#EDE8DB', C.sub)}>JV{timeStr}</span>
  if (type === 'Postseason')
    return <span style={chipStyle('#7C3AED', '#fff')}>{summary}{timeStr}</span>
  if (type === 'Tournament')
    return <span style={chipStyle('#0369A1', '#fff')}>{summary}</span>
  if (/film|lift|strength/i.test(summary))
    return <span style={{ ...chipStyle('transparent', C.muted), padding: '1px 0', fontSize: 9 }}>{summary}{timeStr}</span>
  if (/huddle|meeting|program meeting/i.test(summary))
    return <span style={chipStyle(C.brand, '#fff')}>The Huddle{timeStr}</span>
  if (/skill|shooting workout|open gym/i.test(summary))
    return <span style={{ ...chipStyle('transparent', C.muted), padding: '1px 0', fontSize: 9 }}>{summary}{timeStr}</span>
  if (type === 'Team Meeting')
    return <span style={{ ...chipStyle('transparent', C.sub), padding: '1px 0', fontSize: 9 }}>{summary}{timeStr}</span>
  if (type === 'Travel')
    return <span style={{ ...chipStyle('#F3F4F6', C.sub), fontSize: 9 }}>Depart{timeStr}</span>
  if (type === 'School Calendar')
    return <span style={{ ...chipStyle('transparent', C.muted), fontStyle: 'italic', padding: '1px 0', fontSize: 9 }}>{summary}</span>
  if (type === 'Program Event')
    return <span style={chipStyle('#EDE8DB', C.text)}>{summary}{timeStr}</span>
  return <span style={{ ...chipStyle('transparent', C.muted), padding: '1px 0', fontSize: 9 }}>{summary}{timeStr}</span>
}

function EventChip({ ev, col = 0, onSelect }: { ev: GCalEvent; col?: number; onSelect?: (ev: GCalEvent) => void }) {
  const inner = chipInner(ev, col)
  if (!inner) return null
  return (
    <span
      onClick={e => { e.stopPropagation(); onSelect?.(ev) }}
      title={ev.summary}
      style={{ display: 'contents', cursor: 'pointer' }}
    >
      {inner}
    </span>
  )
}

// ── Shared sub-components ──────────────────────────────────────────────────

function DayTypeBadge({ dt }: { dt: GCalDay['dayType'] }) {
  if (!dt) return null
  const cfg: Record<string, { bg: string; color: string }> = {
    RED:    { bg: C.brand, color: '#fff' },
    YELLOW: { bg: '#D97706', color: '#fff' },
    GREEN:  { bg: '#16A34A', color: '#fff' },
    GAME:   { bg: C.navy, color: '#fff' },
    OFF:    { bg: '#E5E7EB', color: C.sub },
  }
  const c = cfg[dt]
  return (
    <span style={{
      background: c.bg, color: c.color, fontFamily: HDG_FONT,
      fontSize: 8, padding: '1px 5px', borderRadius: 2, letterSpacing: '0.06em',
      textTransform: 'uppercase' as const, fontWeight: 700, whiteSpace: 'nowrap' as const,
    }}>{dt}</span>
  )
}

function TabBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      background: active ? C.brand : C.card, color: active ? '#fff' : C.sub,
      border: `1px solid ${active ? C.brand : C.border}`,
      borderRadius: 3, padding: '4px 12px', fontSize: 11,
      fontFamily: HDG_FONT, letterSpacing: '0.08em',
      textTransform: 'uppercase' as const, cursor: 'pointer', fontWeight: 700,
    }}>{label}</button>
  )
}

// ── Sidebar helpers ────────────────────────────────────────────────────────

function computeSeasonStats(events: GCalEvent[], todayStr: string, liftDates: string[]) {
  const firstPractice = events
    .filter(e => e.type === 'Varsity Practice' || e.type === 'JV Practice')
    .map(e => e.date).sort()[0]

  const seasonEvents = events.filter(e => e.date >= (firstPractice ?? '2026-11-09'))
  const pastEvents   = seasonEvents.filter(e => e.date <= todayStr)

  const practices    = pastEvents.filter(e => e.type === 'Varsity Practice').length
  const games        = pastEvents.filter(e => e.type === 'Game' && /varsity/i.test(e.team)).length
  // Team workouts logged in TeamBuildr; the calendar lists only a few of them
  const liftSessions = liftDates.filter(d => d >= (firstPractice ?? '2026-11-09') && d <= todayStr).length
  const huddles      = pastEvents.filter(e => /huddle/i.test(e.summary)).length
  const redDays      = pastEvents.filter(e => e.type === 'RPE Day' && /red/i.test(e.summary)).length
  const yellowDays   = pastEvents.filter(e => e.type === 'RPE Day' && /yellow/i.test(e.summary)).length
  const greenDays    = pastEvents.filter(e => e.type === 'RPE Day' && /green/i.test(e.summary)).length

  const daysInSeason = firstPractice
    ? Math.floor((new Date(todayStr).getTime() - new Date(firstPractice).getTime()) / 86400000) + 1
    : 0

  const visaa = events.filter(e => /visaa/i.test(e.summary) && e.date > todayStr)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const daysUntilVisaa = visaa
    ? Math.ceil((new Date(visaa.date).getTime() - new Date(todayStr).getTime()) / 86400000)
    : null

  return { practices, games, liftSessions, huddles, redDays, yellowDays, greenDays, daysInSeason, daysUntilVisaa }
}

function computeNextUp(events: GCalEvent[], todayStr: string): GCalEvent[] {
  const important = ['Game', 'Varsity Practice', 'Program Event', 'Postseason', 'Tournament']
  const upcoming = events
    .filter(e => e.date >= todayStr && important.includes(e.type))
    .sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`))
  const seen = new Set<string>()
  const deduped: GCalEvent[] = []
  for (const e of upcoming) {
    const key = `${e.date}|${e.summary}`
    if (!seen.has(key)) { seen.add(key); deduped.push(e) }
  }
  return deduped.slice(0, 5)
}

function nextUpBarColor(ev: GCalEvent): string {
  if (ev.type === 'Game') return C.navy
  if (ev.type === 'Postseason' || ev.type === 'Tournament') return '#7C3AED'
  return C.brand
}

function nextUpLabel(ev: GCalEvent): string {
  if (ev.type === 'Game') {
    const site = ev.site === 'Home' ? 'Home Game vs' : ev.site === 'Away' ? 'Away Game at' : 'Game vs'
    const team = ev.team ? ` (${ev.team})` : ''
    const opp  = ev.summary.replace(/^(Home|Away|Neutral) Game (vs|at)\s+/, '').replace(/\s*\(\w+\)$/, '')
    return `${site} ${opp}${team}`
  }
  return ev.summary
}

function nextUpDetail(ev: GCalEvent): string {
  const d = new Date(ev.date + 'T12:00:00')
  const dow = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]
  const mon = MONTH_NAMES[d.getMonth()].slice(0, 3)
  const parts = [`${dow} ${mon} ${d.getDate()}`]
  if (ev.time) parts.push(formatTime(ev.time))
  if (ev.site) parts.push(ev.site)
  if (ev.location) parts.push(ev.location)
  return parts.join(' · ')
}

// ── Upcoming Games strip ───────────────────────────────────────────────────

function UpcomingGames({ events, todayStr, onSelect }: {
  events: GCalEvent[]
  todayStr: string
  onSelect: (ev: GCalEvent) => void
}) {
  const games = useMemo(() => {
    const seen = new Set<string>()
    return events
      .filter(e => e.type === 'Game' && e.date >= todayStr)
      .sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`))
      .filter(e => {
        const key = `${e.date}|${e.summary}|${e.team}`
        if (seen.has(key)) return false
        seen.add(key); return true
      })
      .slice(0, 8)
  }, [events, todayStr])

  if (games.length === 0) return null

  return (
    <div style={{ marginTop: 20 }}>
      <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.15em', textTransform: 'uppercase', margin: '0 0 10px' }}>
        UPCOMING GAMES
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
        {games.map((ev, i) => {
          const d   = new Date(ev.date + 'T12:00:00')
          const dow = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]
          const mon = MONTH_NAMES[d.getMonth()].slice(0, 3)
          const opp = ev.summary.replace(/^(Home|Away|Neutral) Game (vs|at)\s+/, '').replace(/\s*\(\w+\)$/, '')
          const isHome = ev.site === 'Home'
          const isAway = ev.site === 'Away'
          const isVarsity = /varsity/i.test(ev.team)
          const teamLabel = isVarsity ? 'V' : ev.team ? 'JV' : ''
          return (
            <div
              key={i}
              onClick={() => onSelect(ev)}
              style={{
                background: C.card, border: `1px solid ${C.border}`, borderRadius: 5,
                padding: '12px 14px', cursor: 'pointer', position: 'relative', overflow: 'hidden',
              }}
            >
              {/* left accent bar */}
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: C.navy }} />
              <div style={{ paddingLeft: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                  <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    {dow} {mon} {d.getDate()}{ev.time ? ` · ${formatTime(ev.time)}` : ''}
                  </span>
                  {teamLabel && (
                    <span style={{ fontFamily: HDG_FONT, fontSize: 8, color: '#fff', background: C.navy, padding: '1px 5px', borderRadius: 2, letterSpacing: '0.06em' }}>
                      {teamLabel}
                    </span>
                  )}
                </div>
                <p style={{ fontFamily: HDG_FONT, fontSize: 14, fontWeight: 700, color: C.text, margin: '0 0 4px', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {isHome ? 'vs' : isAway ? 'at' : 'vs'} {opp}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{
                    fontFamily: HDG_FONT, fontSize: 8, letterSpacing: '0.08em', textTransform: 'uppercase',
                    padding: '1px 6px', borderRadius: 2,
                    background: isHome ? '#DCFCE7' : isAway ? '#FEE2E2' : '#F3F4F6',
                    color: isHome ? '#16A34A' : isAway ? C.brand : C.muted,
                  }}>
                    {isHome ? 'Home' : isAway ? 'Away' : ev.site || 'TBD'}
                  </span>
                  {ev.location && (
                    <span style={{ fontSize: 10, color: C.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ev.location}</span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PlanChip({ plan, onOpen }: { plan: LibraryDoc; onOpen: (doc: LibraryDoc) => void }) {
  return (
    <button onClick={e => { e.stopPropagation(); onOpen(plan) }} title={plan.title}
      style={{ background: C.card, border: `1px solid ${C.brand}`, color: C.brand, borderRadius: 2, padding: '1px 4px', fontFamily: HDG_FONT, fontSize: 9, fontWeight: 700, cursor: 'pointer', textAlign: 'left', width: 'fit-content' }}>
      PRACTICE PLAN ↗
    </button>
  )
}

// ── Main component ─────────────────────────────────────────────────────────

export default function CalendarPage() {
  const { events, isLoading, error, fetchedAt, reload } = useGCalendar()
  // A phone is too narrow for seven columns, so it opens on the list
  const [viewMode,    setViewMode]    = useState<'MONTH' | 'LIST'>(() => (window.innerWidth < 700 ? 'LIST' : 'MONTH'))
  const [showPast,    setShowPast]    = useState(false)
  const [liftDates,   setLiftDates]   = useState<string[]>([])
  useEffect(() => {
    supabase.rpc('team_lift_dates').then(({ data }) => setLiftDates((data ?? []) as string[]))
  }, [])
  const { currentUser } = useAuth()
  const library = useLibrary(currentUser?.teamId ?? '')
  const plansByDate = useMemo(() => {
    const map = new Map<string, LibraryDoc[]>()
    for (const d of library.docs) if (d.planDate) map.set(d.planDate, [...(map.get(d.planDate) ?? []), d])
    return map
  }, [library.docs])
  const [teamFilter,  setTeamFilter]  = useState<TeamFilter>('ALL')
  const [selectedEv,  setSelectedEv]  = useState<GCalEvent | null>(null)
  const [expandedDay, setExpandedDay] = useState<{ date: string; events: GCalEvent[] } | null>(null)
  const [isSyncing,   setIsSyncing]   = useState(false)

  async function syncNow() {
    setIsSyncing(true)
    await reload(true)
    setIsSyncing(false)
  }

  const today    = new Date()
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`

  const [viewYear,  setViewYear]  = useState(() => today.getFullYear())
  const [viewMonth, setViewMonth] = useState(() => today.getMonth())

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11) }
    else setViewMonth(m => m - 1)
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0) }
    else setViewMonth(m => m + 1)
  }

  const cells  = useMemo(() => buildMonthGrid(viewYear, viewMonth, events), [viewYear, viewMonth, events])
  const stats  = useMemo(() => computeSeasonStats(events, todayStr, liftDates), [events, todayStr, liftDates])
  const nextUp = useMemo(() => computeNextUp(events, todayStr), [events, todayStr])

  const totalRPE  = stats.redDays + stats.yellowDays + stats.greenDays
  const fetchTime = fetchedAt
    ? new Date(fetchedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    : null

  const listDays = useMemo(() => {
    const byDate = new Map<string, GCalEvent[]>()
    for (const ev of events) {
      if (!byDate.has(ev.date)) byDate.set(ev.date, [])
      byDate.get(ev.date)!.push(ev)
    }
    return Array.from(byDate.entries())
      .filter(([, evs]) => filterDayEvents(evs, teamFilter).length > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, evs]) => ({
        date,
        dayType: getDayType(evs),
        events: filterDayEvents(evs, teamFilter).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
      }))
  }, [events, teamFilter])

  if (isLoading) return (
    <>
      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
      <div style={{ background: C.cream, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 14, color: C.muted, letterSpacing: '0.1em' }}>LOADING CALENDAR…</span>
      </div>
    </>
  )

  if (error) return (
    <div style={{ background: C.cream, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ fontFamily: HDG_FONT, fontSize: 13, color: C.brand }}>Calendar unavailable · {error}</span>
    </div>
  )

  return (
    <div style={{ background: C.cream, fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh', padding: '0 20px 32px' }}>
      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>

      {selectedEv  && <EventModal ev={selectedEv} onClose={() => setSelectedEv(null)} />}
      {expandedDay && (
        <DayModal
          date={expandedDay.date}
          events={expandedDay.events}
          onSelectEvent={setSelectedEv}
          onClose={() => setExpandedDay(null)}
        />
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, padding: '12px 0 8px' }}>
        <div>
          <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.15em', textTransform: 'uppercase', margin: '0 0 2px' }}>
            {stats.daysInSeason > 0 ? `DAY ${stats.daysInSeason} OF THE SEASON` : 'VES BASKETBALL'}
          </p>
          <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(44px, 5.5vw, 64px)', fontWeight: 900, color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 1 }}>
            CALENDAR
          </h1>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, paddingTop: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 8, height: 8, background: '#16A34A', borderRadius: 1 }} />
            <span style={{ fontSize: 11, color: C.sub }}>
              Synced from Google Calendar{fetchTime ? ` · ${fetchTime}` : ''}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <TabBtn label="MONTH" active={viewMode === 'MONTH'} onClick={() => setViewMode('MONTH')} />
            <TabBtn label="LIST"  active={viewMode === 'LIST'}  onClick={() => setViewMode('LIST')}  />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>

        {/* Left column: calendar card + upcoming games */}
        <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16 }}>
          {/* Nav + filter */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button onClick={prevMonth} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.brand, fontSize: 18, lineHeight: 1, padding: '0 4px', fontWeight: 700 }}>‹</button>
              <span style={{ fontFamily: HDG_FONT, fontSize: 20, fontWeight: 700, color: C.text }}>
                {MONTH_NAMES[viewMonth].toUpperCase()} {viewYear}
              </span>
              <button onClick={nextMonth} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.brand, fontSize: 18, lineHeight: 1, padding: '0 4px', fontWeight: 700 }}>›</button>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <TabBtn label="ALL"     active={teamFilter === 'ALL'}     onClick={() => setTeamFilter('ALL')} />
              <TabBtn label="VARSITY" active={teamFilter === 'VARSITY'} onClick={() => setTeamFilter('VARSITY')} />
              <TabBtn label="JV"      active={teamFilter === 'JV'}      onClick={() => setTeamFilter('JV')} />
            </div>
          </div>

          {viewMode === 'MONTH' ? (
            <div style={{ overflowX: 'auto' }}><div style={{ minWidth: 560 }}>
              {/* Weekday headers */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: `1px solid ${C.border}` }}>
                {WEEKDAYS.map(d => (
                  <div key={d} style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 6px 6px', textAlign: 'center' }}>{d}</div>
                ))}
              </div>

              {/* Grid */}
              {Array.from({ length: Math.ceil(cells.length / 7) }, (_, row) => (
                <div key={row} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
                  {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
                    if (!day) return (
                      <div key={col} style={{ borderRight: col < 6 ? `1px solid ${C.border}` : 'none', borderBottom: `1px solid ${C.border}`, minHeight: 90, background: '#FAFAF8' }} />
                    )
                    const visible = filterDayEvents(day.events, teamFilter)
                    return (
                      <div key={col} style={{
                        borderRight: col < 6 ? `1px solid ${C.border}` : 'none',
                        borderBottom: `1px solid ${C.border}`,
                        minHeight: 90, padding: 5, verticalAlign: 'top', overflow: 'hidden',
                        outline: day.isToday ? '2px solid #D97706' : undefined,
                        outlineOffset: day.isToday ? '-2px' : undefined,
                        opacity: day.isPast && !day.isToday ? 0.7 : 1,
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 3 }}>
                          <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: day.isToday ? '#D97706' : C.text }}>
                            {day.dayNum}
                          </span>
                          <DayTypeBadge dt={day.dayType} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          {plansByDate.get(day.date)?.map(plan => <PlanChip key={plan.id} plan={plan} onOpen={library.open} />)}
                          {visible.slice(0, 4).map((ev, i) => (
                            <EventChip key={i} ev={ev} col={col} onSelect={setSelectedEv} />
                          ))}
                          {visible.length > 4 && (
                            <span
                              onClick={e => { e.stopPropagation(); setExpandedDay({ date: day.date, events: visible }) }}
                              style={{ fontSize: 9, color: C.brand, fontFamily: HDG_FONT, cursor: 'pointer', fontWeight: 700 }}
                            >
                              +{visible.length - 4} more
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}

              {/* Legend */}
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' as const, marginTop: 10, paddingTop: 8, borderTop: `1px solid ${C.border}` }}>
                {[
                  { color: C.brand,   label: 'Red day' },
                  { color: '#D97706', label: 'Yellow day' },
                  { color: '#16A34A', label: 'Green / off' },
                  { color: C.navy,    label: 'Game day' },
                  { color: '#7C3AED', label: 'Postseason' },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 1, background: item.color }} />
                    <span style={{ fontSize: 10, color: C.sub }}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div></div>
          ) : (
            /* List view */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button onClick={() => setShowPast(v => !v)} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: C.brand, fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700 }}>
                {showPast ? 'HIDE EARLIER DAYS' : 'SHOW EARLIER DAYS'}
              </button>
              {listDays.filter(d => showPast || d.date >= todayStr).map(({ date, dayType, events: dayEvs }) => {
                const d = new Date(date + 'T12:00:00')
                const isToday = date === todayStr
                const mon = MONTH_NAMES[d.getMonth()].slice(0, 3)
                return (
                  <div key={date} style={{ background: C.cream, borderRadius: 4, padding: '8px 12px', outline: isToday ? '2px solid #D97706' : undefined }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text }}>{mon} {d.getDate()}</span>
                      <DayTypeBadge dt={dayType} />
                      {isToday && <span style={{ fontSize: 9, color: '#D97706', fontFamily: HDG_FONT, fontWeight: 700 }}>TODAY</span>}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: 4 }}>
                      {plansByDate.get(date)?.map(plan => <PlanChip key={plan.id} plan={plan} onOpen={library.open} />)}
                      {dayEvs.map((ev, i) => <EventChip key={i} ev={ev} onSelect={setSelectedEv} />)}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <UpcomingGames events={events} todayStr={todayStr} onSelect={setSelectedEv} />

        </div>{/* end left column wrapper */}

        {/* Sidebar */}
        <div style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Action buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              onClick={syncNow}
              disabled={isSyncing}
              style={{
                width: '100%', padding: '10px 0',
                background: isSyncing ? '#E5E7EB' : C.brand,
                color: isSyncing ? C.muted : '#fff',
                border: 'none', borderRadius: 4, cursor: isSyncing ? 'default' : 'pointer',
                fontFamily: HDG_FONT, fontSize: 11, letterSpacing: '0.1em',
                textTransform: 'uppercase', fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
            >
              {isSyncing ? (
                <>
                  <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite', fontSize: 13 }}>&#8635;</span>
                  SYNCING…
                </>
              ) : (
                <>↻ Sync Now</>
              )}
            </button>
            <a
              href="https://calendar.google.com/calendar/u/0?cid=Y184ZTIyMTM3NWM1YWFkMTZlMTg0YmU2ZTYwOWU1NWJlNzJlYTVhNmM2NzRhMmEwMGViNmE0YmI0OTkyNTFhN2Q1QGdyb3VwLmNhbGVuZGFyLmdvb2dsZS5jb20"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'block', width: '100%', padding: '10px 0', boxSizing: 'border-box',
                background: C.card, color: C.sub,
                border: `1px solid ${C.border}`, borderRadius: 4,
                fontFamily: HDG_FONT, fontSize: 11, letterSpacing: '0.1em',
                textTransform: 'uppercase', fontWeight: 700, textDecoration: 'none',
                textAlign: 'center',
              }}
            >
              + Subscribe to Calendar
            </a>
          </div>

          {/* Season to date */}
          <div style={{ background: C.dark, borderRadius: 5, padding: 16 }}>
            <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 4px' }}>
              SEASON TO DATE
            </p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 2 }}>
              <span style={{ fontFamily: NUM_FONT, fontSize: 56, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{stats.practices}</span>
              <span style={{ fontSize: 11, color: C.muted }}>practices</span>
            </div>
            {totalRPE > 0 && (
              <div style={{ display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 12 }}>
                <div style={{ width: `${(stats.redDays/totalRPE)*100}%`, background: C.brand }} />
                <div style={{ width: `${(stats.yellowDays/totalRPE)*100}%`, background: '#D97706' }} />
                <div style={{ width: `${(stats.greenDays/totalRPE)*100}%`, background: '#16A34A' }} />
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[
                { label: 'RED',        value: String(stats.redDays),    color: '#fff',  size: 32 },
                { label: 'YELLOW',     value: String(stats.yellowDays), color: '#fff',  size: 32 },
                { label: 'GREEN · OFF', value: String(stats.greenDays),  color: C.muted, size: 24 },
                { label: 'GAMES',      value: String(stats.games),      color: C.muted, size: 24 },
              ].map(s => (
                <div key={s.label}>
                  <div style={{ fontFamily: NUM_FONT, fontSize: s.size, fontWeight: 900, color: s.color, lineHeight: 1 }}>{s.value}</div>
                  <div style={{ fontFamily: HDG_FONT, fontSize: 8, color: C.muted, letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 1 }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Every Day Counted */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16 }}>
            <h3 style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 10px' }}>
              EVERY DAY COUNTED
            </h3>
            {[
              { label: 'Days in season',        value: String(stats.daysInSeason) },
              { label: 'Games played (Varsity)', value: String(stats.games) },
              { label: 'Lift sessions',          value: String(stats.liftSessions) },
              { label: 'The Huddle',             value: String(stats.huddles) },
              { label: 'Days until VISAA',       value: stats.daysUntilVisaa != null ? String(stats.daysUntilVisaa) : '—', highlight: true },
            ].map((row, i, arr) => (
              <div key={row.label} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '6px 0', borderBottom: i < arr.length - 1 ? `1px solid ${C.border}` : 'none',
              }}>
                <span style={{ fontSize: 12, color: C.sub }}>{row.label}</span>
                <span style={{ fontFamily: NUM_FONT, fontSize: 18, fontWeight: 700, color: row.highlight ? C.brand : C.text }}>{row.value}</span>
              </div>
            ))}
          </div>

          {/* Next Up */}
          {nextUp.length > 0 && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16 }}>
              <h3 style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 10px' }}>
                NEXT UP
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {nextUp.map((ev, i) => (
                  <div
                    key={i}
                    onClick={() => setSelectedEv(ev)}
                    style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}
                  >
                    <div style={{ width: 3, minHeight: 36, borderRadius: 2, background: nextUpBarColor(ev), flexShrink: 0 }} />
                    <div>
                      <p style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text, margin: '0 0 2px' }}>{nextUpLabel(ev)}</p>
                      <p style={{ fontSize: 10, color: C.sub, margin: 0 }}>{nextUpDetail(ev)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
