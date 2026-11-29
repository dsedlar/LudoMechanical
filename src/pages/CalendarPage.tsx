import { useState } from 'react'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  phaseBg: '#EDE8DB', text: '#111827', sub: '#6B7280', muted: '#9CA3AF',
  dark: '#181818', navy: '#00142D',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

type DayType = 'RED' | 'YELLOW' | 'GREEN' | 'GAME' | 'OFF' | null
type EventKind = 'varsity' | 'jv' | 'lift' | 'game' | 'shootaround' | 'huddle' | 'grade' | 'note'

interface CalEvent { kind: EventKind; label: string; team?: 'V' | 'JV' | 'ALL' }
interface CalDay {
  date: number
  month: 'nov' | 'dec'
  dayType: DayType
  events: CalEvent[]
  gameResult?: { result: 'W' | 'L'; score: string; opp: string }
  isToday?: boolean
  isPlanned?: boolean
}

const DAYS: CalDay[] = [
  { date: 1, month: 'nov', dayType: 'GAME', gameResult: { result: 'W', score: '68-55', opp: 'Opp A' },
    events: [{ kind: 'shootaround', label: 'Shootaround 10:00' }, { kind: 'game', label: 'W 68-55 vs Opp A' }] },
  { date: 2, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }] },
  { date: 3, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }] },
  { date: 4, month: 'nov', dayType: 'YELLOW',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }, { kind: 'huddle', label: 'The Huddle' }] },
  { date: 5, month: 'nov', dayType: 'GAME', gameResult: { result: 'W', score: '71-50', opp: 'Opp B' },
    events: [{ kind: 'shootaround', label: 'Shootaround 10:00' }, { kind: 'game', label: 'W 71-50 vs Opp B' }] },
  { date: 6, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }] },
  { date: 7, month: 'nov', dayType: 'YELLOW',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }] },
  { date: 8, month: 'nov', dayType: 'GAME', gameResult: { result: 'L', score: '59-63', opp: 'Opp C' },
    events: [{ kind: 'shootaround', label: 'Shootaround 10:00' }, { kind: 'game', label: 'L 59-63 vs Opp C' }] },
  { date: 9, month: 'nov', dayType: 'GREEN',
    events: [{ kind: 'note', label: 'Off day · recover' }] },
  { date: 10, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }] },
  { date: 11, month: 'nov', dayType: 'YELLOW',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }, { kind: 'huddle', label: 'The Huddle' }] },
  { date: 12, month: 'nov', dayType: 'GAME', gameResult: { result: 'W', score: '66-58', opp: 'Opp D' },
    events: [{ kind: 'shootaround', label: 'Shootaround 10:00' }, { kind: 'game', label: 'W 66-58 vs Opp D' }] },
  { date: 13, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }, { kind: 'grade', label: 'Grade check' }] },
  { date: 14, month: 'nov', dayType: 'YELLOW',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }] },
  { date: 15, month: 'nov', dayType: 'GAME', gameResult: { result: 'W', score: '80-62', opp: 'Opp E' },
    events: [{ kind: 'shootaround', label: 'Shootaround 10:00' }, { kind: 'game', label: 'W 80-62 vs Opp E' }] },
  { date: 16, month: 'nov', dayType: 'GREEN',
    events: [{ kind: 'note', label: 'Off day · recover' }] },
  { date: 17, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }] },
  { date: 18, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }, { kind: 'huddle', label: 'The Huddle' }] },
  { date: 19, month: 'nov', dayType: 'GAME', gameResult: { result: 'W', score: '63-54', opp: 'Opp F' },
    events: [{ kind: 'shootaround', label: 'Shootaround 10:00' }, { kind: 'game', label: 'W 63-54 vs Opp F' }] },
  { date: 20, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }, { kind: 'grade', label: 'Grade check' }] },
  { date: 21, month: 'nov', dayType: 'YELLOW',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }] },
  { date: 22, month: 'nov', dayType: 'GAME', gameResult: { result: 'W', score: '74-61', opp: 'Opp G' },
    events: [{ kind: 'shootaround', label: 'Shootaround 10:00' }, { kind: 'game', label: 'W 74-61 vs Opp G' }] },
  { date: 23, month: 'nov', dayType: 'GREEN',
    events: [{ kind: 'note', label: 'Off day · recover' }] },
  { date: 24, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }] },
  { date: 25, month: 'nov', dayType: 'YELLOW',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }, { kind: 'huddle', label: 'The Huddle' }] },
  { date: 26, month: 'nov', dayType: 'OFF',
    events: [{ kind: 'note', label: 'Thanksgiving · Off' }] },
  { date: 27, month: 'nov', dayType: 'RED',
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }, { kind: 'grade', label: 'Grade check' }] },
  { date: 28, month: 'nov', dayType: 'YELLOW', isToday: true,
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }] },
  { date: 29, month: 'nov', dayType: 'GAME', isPlanned: true,
    events: [{ kind: 'shootaround', label: 'Shootaround 10:00' }, { kind: 'game', label: 'vs [OPPONENT] 2:00' }] },
  { date: 30, month: 'nov', dayType: 'RED', isPlanned: true,
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'jv', label: 'JV 4:00-5:30', team: 'JV' }, { kind: 'lift', label: 'Lift 3:45' }] },
  { date: 1, month: 'dec', dayType: 'YELLOW', isPlanned: true,
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'lift', label: 'Lift 3:45' }] },
  { date: 2, month: 'dec', dayType: 'RED', isPlanned: true,
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'huddle', label: 'The Huddle' }] },
  { date: 3, month: 'dec', dayType: 'GAME', isPlanned: true,
    events: [{ kind: 'game', label: 'at [OPPONENT] 6:00' }] },
  { date: 4, month: 'dec', dayType: 'YELLOW', isPlanned: true,
    events: [{ kind: 'varsity', label: 'Varsity 5:30-7:30', team: 'V' }, { kind: 'grade', label: 'Grade check' }] },
  { date: 5, month: 'dec', dayType: 'RED', isPlanned: true,
    events: [{ kind: 'varsity', label: 'Varsity 10:00-12:00', team: 'V' }] },
]

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

function dayTypeBadge(dt: DayType) {
  if (!dt) return null
  const cfg: Record<string, { bg: string; color: string; label: string }> = {
    RED:    { bg: '#B20000', color: '#fff', label: 'RED' },
    YELLOW: { bg: '#D97706', color: '#fff', label: 'YELLOW' },
    GREEN:  { bg: '#16A34A', color: '#fff', label: 'GREEN' },
    GAME:   { bg: '#00142D', color: '#fff', label: 'GAME' },
    OFF:    { bg: '#E5E7EB', color: '#6B7280', label: 'OFF' },
  }
  const c = cfg[dt]
  if (!c) return null
  return (
    <span style={{
      background: c.bg, color: c.color, fontFamily: HDG_FONT,
      fontSize: 8, padding: '1px 5px', borderRadius: 2, letterSpacing: '0.06em',
      textTransform: 'uppercase' as const, fontWeight: 700, whiteSpace: 'nowrap' as const,
    }}>{c.label}</span>
  )
}

function eventChip(ev: CalEvent, key: number) {
  const base: React.CSSProperties = {
    fontFamily: HDG_FONT, fontSize: 9, padding: '1px 5px', borderRadius: 2,
    letterSpacing: '0.04em', display: 'block', whiteSpace: 'nowrap' as const,
    overflow: 'hidden', textOverflow: 'ellipsis',
  }
  switch (ev.kind) {
    case 'varsity':
      return <span key={key} style={{ ...base, background: '#FEE2E2', color: '#B20000' }}>{ev.label}</span>
    case 'jv':
      return <span key={key} style={{ ...base, background: '#EDE8DB', color: '#6B7280' }}>{ev.label}</span>
    case 'lift':
      return <span key={key} style={{ ...base, fontSize: 9, color: '#6B7280', background: 'transparent', padding: '1px 0' }}>{ev.label}</span>
    case 'shootaround':
      return <span key={key} style={{ ...base, fontSize: 9, color: '#6B7280', background: 'transparent', padding: '1px 0' }}>{ev.label}</span>
    case 'game':
      return <span key={key} style={{ ...base, background: '#00142D', color: '#fff', fontWeight: 700 }}>{ev.label}</span>
    case 'huddle':
      return <span key={key} style={{ ...base, background: '#B20000', color: '#fff' }}>{ev.label}</span>
    case 'grade':
      return <span key={key} style={{ ...base, border: '1px dashed #D97706', color: '#D97706', background: 'transparent' }}>{ev.label}</span>
    case 'note':
      return <span key={key} style={{ ...base, color: '#9CA3AF', background: 'transparent', fontStyle: 'italic', padding: '1px 0' }}>{ev.label}</span>
    default:
      return <span key={key} style={{ ...base, color: '#6B7280', background: 'transparent' }}>{ev.label}</span>
  }
}

function filterEvents(events: CalEvent[], filter: 'ALL' | 'VARSITY' | 'JV'): CalEvent[] {
  if (filter === 'ALL') return events
  return events.filter(e => {
    if (!e.team) return true
    if (filter === 'VARSITY') return e.team === 'V' || e.team === 'ALL'
    if (filter === 'JV') return e.team === 'JV' || e.team === 'ALL'
    return true
  })
}

function TabBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      background: active ? C.brand : C.card,
      color: active ? '#fff' : C.sub,
      border: `1px solid ${active ? C.brand : C.border}`,
      borderRadius: 3, padding: '4px 12px', fontSize: 11,
      fontFamily: HDG_FONT, letterSpacing: '0.08em',
      textTransform: 'uppercase' as const, cursor: 'pointer', fontWeight: 700,
    }}>{label}</button>
  )
}

export default function CalendarPage() {
  const [viewMode, setViewMode] = useState<'MONTH' | 'LIST'>('MONTH')
  const [teamFilter, setTeamFilter] = useState<'ALL' | 'VARSITY' | 'JV'>('ALL')

  // Build 5-row grid: Nov starts Sunday, so 35 cells total (5 weeks × 7)
  // Nov 1–30 = 30 days, Dec 1–5 = 5 days = 35 total, perfect
  const gridCells: (CalDay | null)[] = DAYS.slice(0, 35)

  return (
    <div style={{ background: C.cream, fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh', padding: '0 20px 32px' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '12px 0 8px' }}>
        <div>
          <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.15em', textTransform: 'uppercase', margin: '0 0 2px' }}>
            PHASE II · SEASON · DAY 28 OF THE SEASON
          </p>
          <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(44px, 5.5vw, 64px)', fontWeight: 900, color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 1 }}>
            CALENDAR
          </h1>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, paddingTop: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 8, height: 8, background: '#16A34A', borderRadius: 1 }} />
            <span style={{ fontSize: 11, color: C.sub }}>Synced from Google Calendar · 10:52 PM</span>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <TabBtn label="MONTH" active={viewMode === 'MONTH'} onClick={() => setViewMode('MONTH')} />
            <TabBtn label="LIST"  active={viewMode === 'LIST'}  onClick={() => setViewMode('LIST')}  />
          </div>
        </div>
      </div>

      {/* ── Main ── */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>

        {/* ── Calendar Card ── */}
        <div style={{ flex: 1, background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16, minWidth: 0 }}>

          {/* Month nav + filter */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.brand, fontSize: 18, lineHeight: 1, padding: '0 4px', fontWeight: 700 }}>‹</button>
              <span style={{ fontFamily: HDG_FONT, fontSize: 20, fontWeight: 700, color: C.text }}>NOVEMBER 2026</span>
              <button style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: C.brand, fontSize: 18, lineHeight: 1, padding: '0 4px', fontWeight: 700 }}>›</button>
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
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: `1px solid ${C.border}`, marginBottom: 0 }}>
                {WEEKDAYS.map(d => (
                  <div key={d} style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 6px 6px', textAlign: 'center' }}>{d}</div>
                ))}
              </div>

              {/* Grid rows */}
              {[0, 1, 2, 3, 4].map(row => (
                <div key={row} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
                  {gridCells.slice(row * 7, row * 7 + 7).map((day, col) => {
                    if (!day) {
                      return <div key={col} style={{ borderRight: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, minHeight: 100 }} />
                    }
                    const visibleEvents = filterEvents(day.events, teamFilter)
                    const isLastCol = col === 6
                    const cellBorder = day.isPlanned
                      ? `2px dashed ${C.border}`
                      : `1px solid ${C.border}`
                    return (
                      <div key={col} style={{
                        borderRight: isLastCol ? 'none' : `1px solid ${C.border}`,
                        borderBottom: `1px solid ${C.border}`,
                        minHeight: 100,
                        padding: 6,
                        verticalAlign: 'top',
                        outline: day.isToday ? `2px solid #D97706` : undefined,
                        outlineOffset: day.isToday ? '-2px' : undefined,
                        background: day.isPlanned ? 'transparent' : undefined,
                        position: 'relative' as const,
                        ...(day.isPlanned ? { border: cellBorder } : {}),
                      }}>
                        {/* Date + badge row */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                          <span style={{
                            fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700,
                            color: day.isToday ? C.brand : day.month === 'dec' ? C.muted : C.text,
                          }}>
                            {day.date}
                          </span>
                          {dayTypeBadge(day.dayType)}
                        </div>
                        {/* Events */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          {visibleEvents.map((ev, i) => eventChip(ev, i))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}

              {/* Legend */}
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' as const, marginTop: 10, paddingTop: 8, borderTop: `1px solid ${C.border}` }}>
                {[
                  { color: '#B20000', label: 'Red practice', solid: true },
                  { color: '#D97706', label: 'Yellow practice', solid: true },
                  { color: '#16A34A', label: 'Green · off day', solid: true },
                  { color: '#00142D', label: 'Game day · shootaround', solid: true },
                  { color: '#9CA3AF', label: 'Planned', solid: false },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <div style={{
                      width: 10, height: 10, borderRadius: 1, flexShrink: 0,
                      background: item.solid ? item.color : 'transparent',
                      border: item.solid ? 'none' : `1px dashed ${item.color}`,
                    }} />
                    <span style={{ fontSize: 10, color: C.sub }}>{item.label}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            /* ── List View ── */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DAYS.filter(d => filterEvents(d.events, teamFilter).length > 0).map((day, i) => (
                <div key={i} style={{ background: C.cream, borderRadius: 4, padding: '8px 12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text }}>
                      {day.month === 'nov' ? 'Nov' : 'Dec'} {day.date}
                    </span>
                    {dayTypeBadge(day.dayType)}
                    {day.isToday && <span style={{ fontSize: 9, color: '#D97706', fontFamily: HDG_FONT, fontWeight: 700 }}>TODAY</span>}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: 4 }}>
                    {filterEvents(day.events, teamFilter).map((ev, j) => eventChip(ev, j))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Sidebar ── */}
        <div style={{ width: 280, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Season to Date */}
          <div style={{ background: C.dark, borderRadius: 5, padding: 16 }}>
            <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 4px' }}>
              SEASON TO DATE · NOV 1 TO TODAY
            </p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 2 }}>
              <span style={{ fontFamily: NUM_FONT, fontSize: 56, fontWeight: 900, color: '#fff', lineHeight: 1 }}>17</span>
              <span style={{ fontSize: 11, color: C.muted }}>practices</span>
            </div>
            {/* Stacked color bar */}
            <div style={{ display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 12 }}>
              <div style={{ width: `${(10/21)*100}%`, background: '#B20000' }} />
              <div style={{ width: `${(7/21)*100}%`, background: '#D97706' }} />
              <div style={{ width: `${(4/21)*100}%`, background: '#16A34A' }} />
            </div>
            {/* 2×2 stat grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[
                { label: 'RED', value: '10', color: '#fff', size: 32 },
                { label: 'YELLOW', value: '7', color: '#fff', size: 32 },
                { label: 'GREEN · OFF', value: '4', color: C.muted, size: 24 },
                { label: 'SHOOTAROUNDS', value: '7', color: C.muted, size: 24 },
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
              { label: 'Days in season',              value: '28',    color: C.text },
              { label: 'Games played',                value: '7·6-1', color: C.text },
              { label: 'Lift sessions',               value: '13',    color: C.text },
              { label: 'The Huddle',                  value: '4',     color: C.text },
              { label: 'Friday grade checks',         value: '4',     color: C.text },
              { label: 'Days until VISAA Tournament', value: '[##]',  color: C.brand },
            ].map((row, i, arr) => (
              <div key={row.label} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '6px 0',
                borderBottom: i < arr.length - 1 ? `1px solid ${C.border}` : 'none',
              }}>
                <span style={{ fontSize: 12, color: C.sub }}>{row.label}</span>
                <span style={{ fontFamily: NUM_FONT, fontSize: 18, fontWeight: 700, color: row.color }}>{row.value}</span>
              </div>
            ))}
          </div>

          {/* Next Up */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16 }}>
            <h3 style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 10px' }}>
              NEXT UP
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { bar: '#B20000', title: 'Game vs [OPPONENT]',      detail: 'Sun Nov 29 · 2:00 PM · Home · shootaround 10:00' },
                { bar: '#B20000', title: 'Red practice + lift',      detail: 'Mon Nov 30 · Varsity 5:30 · JV 4:00' },
                { bar: '#374151', title: 'The Huddle',               detail: 'Wed Dec 2 · 40 minutes · bring your Journal' },
                { bar: '#00142D', title: 'BRAC game at [OPPONENT]',  detail: 'Thu Dec 3 · 6:00 PM · Away' },
              ].map((item, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <div style={{ width: 3, minHeight: 36, borderRadius: 2, background: item.bar, flexShrink: 0 }} />
                  <div>
                    <p style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text, margin: '0 0 2px' }}>{item.title}</p>
                    <p style={{ fontSize: 10, color: C.sub, margin: 0 }}>{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <p style={{ marginTop: 12, marginBottom: 0 }}>
              <span style={{ fontSize: 11, color: C.brand, cursor: 'pointer', fontFamily: HDG_FONT }}>
                Open in Google Calendar →
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* ── Footer ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, marginTop: 8 }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          COMMIT TO THE PROCESS · EMBRACE CHALLENGES · CREATE LEGACY
        </span>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          SAMPLE DATA · GOOGLE CALENDAR · DAY TYPE SET BY COACHES
        </span>
      </div>
    </div>
  )
}
