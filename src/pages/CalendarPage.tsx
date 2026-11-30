import { useState, useMemo } from 'react'
import {
  useGCalendar, buildMonthGrid, filterDayEvents,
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

// ── Chip helpers ───────────────────────────────────────────────────────────

function chipStyle(bg: string, color: string, border?: string): React.CSSProperties {
  return {
    fontFamily: HDG_FONT, fontSize: 9, padding: '1px 5px', borderRadius: 2,
    letterSpacing: '0.04em', display: 'block', whiteSpace: 'nowrap' as const,
    overflow: 'hidden', textOverflow: 'ellipsis',
    background: bg, color, border: border ?? 'none',
  }
}

function formatTime(t: string | null): string {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12  = h % 12 || 12
  return m === 0 ? `${h12} ${ampm}` : `${h12}:${String(m).padStart(2,'0')} ${ampm}`
}

function EventChip({ ev, col = 0 }: { ev: GCalEvent; col?: number }) {
  const timeStr = ev.time ? ` · ${formatTime(ev.time)}` : ''
  const { summary, type, team, site } = ev

  if (type === 'RPE Day') return null // shown as badge, not chip

  // Multi-day all-day band (Thanksgiving Break, Christmas Break, Tournaments, etc.)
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
        display: 'block',
        background: bg,
        color,
        fontFamily: HDG_FONT,
        fontSize: 9,
        fontStyle: isBreak ? 'italic' : 'normal',
        letterSpacing: '0.03em',
        padding: '2px 5px',
        borderRadius: `${hasLeft ? 2 : 0}px ${hasRight ? 2 : 0}px ${hasRight ? 2 : 0}px ${hasLeft ? 2 : 0}px`,
        marginLeft:  hasLeft  ? 0 : -6,
        marginRight: hasRight ? 0 : -6,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}>
        {isRowStart ? summary : ' '}
      </span>
    )
  }

  if (type === 'Game') {
    const teamLabel = team ? ` (${team === 'Varsity' ? 'V' : team === 'JV' ? 'JV' : team})` : ''
    const siteLabel = site === 'Home' ? 'vs' : site === 'Away' ? 'at' : 'vs'
    // "Home Game vs X" or "Away Game at X" → extract opponent
    const opp = summary.replace(/^(Home|Away|Neutral) Game (vs|at)\s+/, '').replace(/\s*\(\w+\)$/, '')
    return <span style={chipStyle(C.navy, '#fff')}>{siteLabel} {opp}{teamLabel}{timeStr}</span>
  }

  if (type === 'Varsity Practice' || summary.toLowerCase().includes('varsity practice')) {
    return <span style={chipStyle('#FEE2E2', C.brand)}>Varsity{timeStr}</span>
  }

  if (type === 'JV Practice') {
    return <span style={chipStyle('#EDE8DB', C.sub)}>JV{timeStr}</span>
  }

  if (type === 'Postseason') {
    return <span style={chipStyle('#7C3AED', '#fff')}>{summary}{timeStr}</span>
  }

  if (type === 'Tournament') {
    return <span style={chipStyle('#0369A1', '#fff')}>{summary}</span>
  }

  if (/film|lift|strength/i.test(summary)) {
    return <span style={{ ...chipStyle('transparent', C.muted), padding: '1px 0', fontSize: 9 }}>{summary}{timeStr}</span>
  }

  if (/huddle|meeting|program meeting/i.test(summary)) {
    return <span style={chipStyle(C.brand, '#fff')}>The Huddle{timeStr}</span>
  }

  if (/skill|shooting workout|open gym/i.test(summary)) {
    return <span style={{ ...chipStyle('transparent', C.muted), padding: '1px 0', fontSize: 9 }}>{summary}{timeStr}</span>
  }

  if (type === 'Team Meeting') {
    return <span style={{ ...chipStyle('transparent', C.sub), padding: '1px 0', fontSize: 9 }}>{summary}{timeStr}</span>
  }

  if (type === 'Travel') {
    return <span style={{ ...chipStyle('#F3F4F6', C.sub), fontSize: 9 }}>Depart{timeStr}</span>
  }

  if (type === 'School Calendar') {
    return <span style={{ ...chipStyle('transparent', C.muted), fontStyle: 'italic', padding: '1px 0', fontSize: 9 }}>{summary}</span>
  }

  if (type === 'Program Event') {
    return <span style={chipStyle('#EDE8DB', C.text)}>{summary}{timeStr}</span>
  }

  return <span style={{ ...chipStyle('transparent', C.muted), padding: '1px 0', fontSize: 9 }}>{summary}{timeStr}</span>
}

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

function computeSeasonStats(events: GCalEvent[], todayStr: string) {
  const firstPractice = events
    .filter(e => e.type === 'Varsity Practice' || e.type === 'JV Practice')
    .map(e => e.date).sort()[0]

  const seasonEvents = events.filter(e => e.date >= (firstPractice ?? '2026-11-09'))
  const pastEvents   = seasonEvents.filter(e => e.date <= todayStr)

  const practices    = pastEvents.filter(e => e.type === 'Varsity Practice').length
  const games        = pastEvents.filter(e => e.type === 'Game' && /varsity/i.test(e.team)).length
  const liftSessions = pastEvents.filter(e => /lift|strength/i.test(e.summary)).length
  const huddles      = pastEvents.filter(e => /huddle/i.test(e.summary)).length

  const redDays    = pastEvents.filter(e => e.type === 'RPE Day' && /red/i.test(e.summary)).length
  const yellowDays = pastEvents.filter(e => e.type === 'RPE Day' && /yellow/i.test(e.summary)).length
  const greenDays  = pastEvents.filter(e => e.type === 'RPE Day' && /green/i.test(e.summary)).length

  const seasonStart  = firstPractice ?? todayStr
  const daysInSeason = firstPractice
    ? Math.floor((new Date(todayStr).getTime() - new Date(firstPractice).getTime()) / 86400000) + 1
    : 0

  // Days until VISAA
  const visaa = events.find(e => /visaa/i.test(e.summary) && e.date > todayStr)
  const daysUntilVisaa = visaa
    ? Math.ceil((new Date(visaa.date).getTime() - new Date(todayStr).getTime()) / 86400000)
    : null

  return { practices, games, liftSessions, huddles, redDays, yellowDays, greenDays, daysInSeason, daysUntilVisaa, seasonStart }
}

function computeNextUp(events: GCalEvent[], todayStr: string): GCalEvent[] {
  const important = ['Game', 'Varsity Practice', 'Program Event', 'Postseason', 'Tournament']
  const upcoming = events
    .filter(e => e.date >= todayStr && important.includes(e.type))
    .sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`))

  // Deduplicate by date+summary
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
  if (/huddle/i.test(ev.summary)) return C.brand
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

// ── Main component ─────────────────────────────────────────────────────────

export default function CalendarPage() {
  const { events, isLoading, error, fetchedAt } = useGCalendar()
  const [viewMode, setViewMode]   = useState<'MONTH' | 'LIST'>('MONTH')
  const [teamFilter, setTeamFilter] = useState<TeamFilter>('ALL')

  const today = new Date()
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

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

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, events),
    [viewYear, viewMonth, events]
  )

  const stats   = useMemo(() => computeSeasonStats(events, todayStr), [events, todayStr])
  const nextUp  = useMemo(() => computeNextUp(events, todayStr), [events, todayStr])

  const totalRPE = stats.redDays + stats.yellowDays + stats.greenDays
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
        dayType: getDayTypeFromEvents(evs),
        events: filterDayEvents(evs, teamFilter).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
      }))
  }, [events, teamFilter])

  if (isLoading) return (
    <div style={{ background: C.cream, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ fontFamily: HDG_FONT, fontSize: 14, color: C.muted, letterSpacing: '0.1em' }}>LOADING CALENDAR…</span>
    </div>
  )

  if (error) return (
    <div style={{ background: C.cream, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ fontFamily: HDG_FONT, fontSize: 13, color: C.brand }}>Calendar unavailable · {error}</span>
    </div>
  )

  return (
    <div style={{ background: C.cream, fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh', padding: '0 20px 32px' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '12px 0 8px' }}>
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

      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>

        {/* Calendar card */}
        <div style={{ flex: 1, background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16, minWidth: 0 }}>
          {/* Nav + filter */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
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
            <>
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
                        outline: day.isToday ? `2px solid #D97706` : undefined,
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
                          {visible.slice(0, 4).map((ev, i) => <EventChip key={i} ev={ev} col={col} />)}
                          {visible.length > 4 && (
                            <span style={{ fontSize: 9, color: C.muted, fontFamily: HDG_FONT }}>+{visible.length - 4} more</span>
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
                  { color: C.brand, label: 'Red day' },
                  { color: '#D97706', label: 'Yellow day' },
                  { color: '#16A34A', label: 'Green / off' },
                  { color: C.navy, label: 'Game day' },
                  { color: '#7C3AED', label: 'Postseason' },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 1, background: item.color }} />
                    <span style={{ fontSize: 10, color: C.sub }}>{item.label}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            /* List view */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {listDays.map(({ date, dayType, events: dayEvs }) => {
                const d = new Date(date + 'T12:00:00')
                const isToday = date === todayStr
                const mon = MONTH_NAMES[d.getMonth()].slice(0, 3)
                return (
                  <div key={date} style={{ background: C.cream, borderRadius: 4, padding: '8px 12px', outline: isToday ? `2px solid #D97706` : undefined }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text }}>{mon} {d.getDate()}</span>
                      <DayTypeBadge dt={dayType} />
                      {isToday && <span style={{ fontSize: 9, color: '#D97706', fontFamily: HDG_FONT, fontWeight: 700 }}>TODAY</span>}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: 4 }}>
                      {dayEvs.map((ev, i) => <EventChip key={i} ev={ev} />)}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div style={{ width: 280, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>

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
                { label: 'RED', value: String(stats.redDays), color: '#fff', size: 32 },
                { label: 'YELLOW', value: String(stats.yellowDays), color: '#fff', size: 32 },
                { label: 'GREEN · OFF', value: String(stats.greenDays), color: C.muted, size: 24 },
                { label: 'GAMES', value: String(stats.games), color: C.muted, size: 24 },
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
              { label: 'Days in season',              value: String(stats.daysInSeason) },
              { label: 'Games played (Varsity)',       value: String(stats.games) },
              { label: 'Lift sessions',               value: String(stats.liftSessions) },
              { label: 'The Huddle',                  value: String(stats.huddles) },
              { label: 'Days until VISAA',            value: stats.daysUntilVisaa != null ? String(stats.daysUntilVisaa) : '—', highlight: true },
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
                  <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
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

// Module-level helper used in list view (needs to match hook's getDayType)
function getDayTypeFromEvents(events: GCalEvent[]): GCalDay['dayType'] {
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
