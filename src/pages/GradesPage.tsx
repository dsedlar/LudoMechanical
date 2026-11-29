import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  phaseBg: '#EDE8DB', text: '#111827', sub: '#6B7280', muted: '#9CA3AF', dark: '#181818',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

const kpis = [
  { label: 'START-ELIGIBLE · ABOVE 75', value: '41',  sub: '82% of program',              bg: C.dark,  color: '#fff',    subColor: C.muted,  border: false },
  { label: 'PLAY ONLY · 70 TO 75',      value: '6',   sub: 'Down 2 from last check',      bg: C.card,  color: '#D97706', subColor: C.sub,    border: true  },
  { label: 'INELIGIBLE · BELOW 70',     value: '3',   sub: 'Study hall + mentor check-in',bg: C.card,  color: C.brand,   subColor: C.sub,    border: true  },
  { label: 'PROGRAM AVERAGE',           value: '86.4', sub: 'Up 1.2 since Sep',            bg: C.card,  color: C.brand,   subColor: C.sub,    border: true  },
] as const

const weeklyData = [
  { week: 'Sep 19', start: 42, play: 5, inelig: 3 },
  { week: 'Sep 26', start: 41, play: 6, inelig: 3 },
  { week: 'Oct 3',  start: 43, play: 5, inelig: 2 },
  { week: 'Oct 10', start: 44, play: 4, inelig: 2 },
  { week: 'Oct 17', start: 42, play: 5, inelig: 3 },
  { week: 'Oct 24', start: 43, play: 5, inelig: 2 },
  { week: 'Nov 14', start: 42, play: 6, inelig: 2 },
  { week: 'Nov 21', start: 41, play: 6, inelig: 3 },
]

const teams = [
  { name: 'Varsity', start: 13, total: 14 },
  { name: 'JV',      start: 28, total: 36 },
]

const courses = [
  { name: 'Algebra II', count: 4 },
  { name: 'Chemistry',  count: 3 },
  { name: 'English 10', count: 2 },
]

const watchList = [
  { name: 'Player 07', team: 'Varsity', status: 'Play only',  course: 'Chemistry',  grade: 73, trend: 'Up 4',   mentor: 'Coach Landis',    plan: 'Tutoring Tue/Thu' },
  { name: 'Player 22', team: 'JV',     status: 'Ineligible', course: 'Algebra II', grade: 68, trend: 'Down 2', mentor: 'Coach Harris',    plan: 'Study hall + teacher meeting' },
  { name: 'Player 31', team: 'JV',     status: 'Ineligible', course: 'English 10', grade: 66, trend: 'Up 3',   mentor: 'Coach Darnell',   plan: 'Essay rewrite due Dec 2' },
  { name: 'Player 18', team: 'JV',     status: 'Ineligible', course: 'Algebra II', grade: 69, trend: 'Flat',   mentor: 'Coach Harris',    plan: 'Extra help Wed' },
  { name: 'Player 27', team: 'JV',     status: 'Play only',  course: 'Chemistry',  grade: 74, trend: 'Up 1',   mentor: 'Coach Llewellyn', plan: 'Lab make-up' },
  { name: 'Player 35', team: 'JV',     status: 'Play only',  course: 'Spanish II', grade: 72, trend: 'Down 1', mentor: 'Coach Darnell',   plan: 'Study hall' },
]

const BAR_W = 56
const BAR_GAP = 32
const CHART_H = 160

export default function GradesPage() {
  const { currentUser } = useAuth()
  const canEdit = currentUser ? isStaff(currentUser.role) : false
  void canEdit

  const [watchFilter, setWatchFilter] = useState<'UNDER75' | 'VARSITY' | 'JV'>('UNDER75')

  const filteredWatch = watchList.filter(r => {
    if (watchFilter === 'VARSITY') return r.team === 'Varsity'
    if (watchFilter === 'JV') return r.team === 'JV'
    return true
  })

  function trendColor(t: string): string {
    if (t.startsWith('Up')) return '#34D399'
    if (t.startsWith('Down')) return '#EF4444'
    return C.muted
  }

  const filterBtns: { key: 'UNDER75' | 'VARSITY' | 'JV'; label: string }[] = [
    { key: 'UNDER75', label: 'UNDER 75' },
    { key: 'VARSITY', label: 'VARSITY' },
    { key: 'JV',      label: 'JV' },
  ]

  return (
    <div style={{ background: C.cream, padding: '0 20px 32px', fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh' }}>

      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '14px 0 12px' }}>
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.muted, marginBottom: 2 }}>
            ONCAMPUS · FRIDAY GRADE CHECK · NOV 21 · NEXT CHECK DEC 5
          </div>
          <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(44px, 5.5vw, 64px)', fontWeight: 900, color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 1 }}>
            GRADES
          </h1>
        </div>
        <p style={{ fontSize: 13, fontStyle: 'italic', color: C.sub, maxWidth: 300, textAlign: 'right', marginTop: 8, lineHeight: 1.5 }}>
          "Excellence: small details, done every single day. In the gym and in the classroom."
        </p>
      </div>

      {/* ── KPI Tiles ────────────────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 16 }}>
        {kpis.map(k => (
          <div key={k.label} style={{ background: k.bg, borderRadius: 5, padding: '14px 18px', border: k.border ? `1px solid ${C.border}` : undefined }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: k.subColor, marginBottom: 4 }}>
              {k.label}
            </div>
            <div style={{ fontFamily: NUM_FONT, fontSize: 44, fontWeight: 900, color: k.color, lineHeight: 1 }}>
              {k.value}
            </div>
            <div style={{ fontSize: 11, color: k.subColor, marginTop: 4 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* ── Eligibility + By Team ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginBottom: 20 }}>

        {/* Left — Eligibility by Week */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px', flex: 1 }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>
            ELIGIBILITY BY WEEK
          </div>
          <div style={{ fontSize: 10, color: C.sub, marginBottom: 12 }}>Players per status at each Friday check</div>

          <svg viewBox="0 0 700 200" width="100%" height={200}>
            {weeklyData.map((d, i) => {
              const total = d.start + d.play + d.inelig
              const x = 20 + i * (BAR_W + BAR_GAP)

              const hStart  = (d.start  / total) * CHART_H
              const hPlay   = (d.play   / total) * CHART_H
              const hInelig = (d.inelig / total) * CHART_H

              const yInelig = CHART_H - hInelig
              const yPlay   = yInelig - hPlay
              const yStart  = yPlay - hStart

              return (
                <g key={d.week}>
                  <rect x={x} y={yInelig} width={BAR_W} height={hInelig} fill={C.brand} />
                  <rect x={x} y={yPlay}   width={BAR_W} height={hPlay}   fill="#D97706" />
                  <rect x={x} y={yStart}  width={BAR_W} height={hStart}  fill={C.dark} />
                  <text
                    x={x + BAR_W / 2} y={185}
                    textAnchor="middle"
                    style={{ fontFamily: HDG_FONT, fontSize: 8, fill: C.muted }}
                  >
                    {d.week}
                  </text>
                </g>
              )
            })}
          </svg>

          {/* Legend */}
          <div style={{ display: 'flex', gap: 20, marginTop: 8 }}>
            {[
              { color: C.dark,    label: 'Start-eligible' },
              { color: '#D97706', label: 'Play only' },
              { color: C.brand,   label: 'Ineligible' },
            ].map(l => (
              <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <div style={{ width: 10, height: 10, background: l.color, borderRadius: 1, flexShrink: 0 }} />
                <span style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.sub }}>{l.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right — By Team */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px', width: 240, flexShrink: 0 }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>
            BY TEAM
          </div>

          {teams.map((t, i) => (
            <div key={t.name} style={{ marginBottom: i < teams.length - 1 ? 12 : 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text }}>{t.name}</span>
                <span style={{ fontSize: 10, color: C.sub }}>{t.start} of {t.total} start-eligible</span>
              </div>
              <div style={{ height: 4, background: C.border, borderRadius: 2 }}>
                <div style={{ width: `${(t.start / t.total) * 100}%`, height: 4, background: C.brand, borderRadius: 2 }} />
              </div>
            </div>
          ))}

          <div style={{ borderTop: `1px solid ${C.border}`, margin: '14px 0 0' }} />

          <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', margin: '12px 0 6px' }}>
            COURSES TO WATCH
          </div>
          {courses.map(c => (
            <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: C.text }}>{c.name}</span>
              <span style={{ fontFamily: HDG_FONT, fontSize: 12, fontWeight: 700, color: C.brand }}>{c.count} players under 75</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Watch List ────────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h2 style={{ fontFamily: HDG_FONT, fontSize: 'clamp(22px, 3vw, 28px)', fontWeight: 700, color: C.brand, textTransform: 'uppercase', margin: 0, letterSpacing: '0.03em' }}>
          WATCH LIST
        </h2>
        <div style={{ display: 'flex', gap: 6 }}>
          {filterBtns.map(b => (
            <button
              key={b.key}
              onClick={() => setWatchFilter(b.key)}
              style={{
                borderRadius: 3,
                padding: '5px 14px',
                fontSize: 11,
                fontFamily: HDG_FONT,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: 'pointer',
                border: watchFilter === b.key ? 'none' : `1px solid ${C.border}`,
                background: watchFilter === b.key ? C.brand : C.card,
                color: watchFilter === b.key ? '#fff' : C.sub,
              }}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['PLAYER', 'TEAM', 'STATUS', 'LOWEST COURSE', 'GRADE', 'TREND', 'MENTOR', 'PLAN'].map(col => (
                <th key={col} style={{
                  fontFamily: HDG_FONT, fontSize: 9, color: C.muted,
                  textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 400,
                  borderBottom: `2px solid ${C.border}`, padding: '0 12px 6px 0',
                  textAlign: 'left', whiteSpace: 'nowrap',
                }}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredWatch.map(r => (
              <tr key={r.name + r.team}>
                <td style={{ padding: '10px 12px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.text, fontWeight: 700 }}>{r.name}</td>
                <td style={{ padding: '10px 12px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 11, color: C.sub }}>{r.team}</td>
                <td style={{ padding: '10px 12px 10px 0', borderBottom: `1px solid ${C.border}` }}>
                  <span style={r.status === 'Ineligible'
                    ? { background: C.brand, color: '#fff', borderRadius: 3, padding: '2px 8px', fontSize: 10, fontFamily: HDG_FONT }
                    : { border: '1.5px solid #D97706', color: '#D97706', background: 'transparent', borderRadius: 3, padding: '2px 8px', fontSize: 10, fontFamily: HDG_FONT }
                  }>
                    {r.status}
                  </span>
                </td>
                <td style={{ padding: '10px 12px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.sub }}>{r.course}</td>
                <td style={{ padding: '10px 12px 10px 0', borderBottom: `1px solid ${C.border}`, fontFamily: NUM_FONT, fontSize: 15, fontWeight: 700, color: C.text }}>{r.grade}</td>
                <td style={{ padding: '10px 12px 10px 0', borderBottom: `1px solid ${C.border}`, fontFamily: NUM_FONT, fontSize: 13, fontWeight: 700, color: trendColor(r.trend) }}>{r.trend}</td>
                <td style={{ padding: '10px 12px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 11, color: C.sub }}>{r.mentor}</td>
                <td style={{ padding: '10px 12px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 11, color: C.sub, fontStyle: 'italic' }}>{r.plan}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Footer ───────────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 20, marginTop: 8 }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          NON-NEGOTIABLE · ABOVE 70 TO PLAY · ABOVE 75 TO START
        </span>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          SAMPLE DATA · ONCAMPUS · STAFF VIEW ONLY
        </span>
      </div>
    </div>
  )
}
