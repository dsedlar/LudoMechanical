import { useState } from 'react'
import { useParams } from 'react-router-dom'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  phaseBg: '#EDE8DB', text: '#111827', sub: '#6B7280', muted: '#9CA3AF',
  dark: '#181818', darkGarnet: '#3C0019', navy: '#00142D'
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

const ranges = [
  { label: 'PPS',  value: '1.72', tier: 'Elite',     target: 'target 1.70', pipPct: 95 },
  { label: 'TS%',  value: '66%',  tier: 'Elite',     target: 'target 65%',  pipPct: 92 },
  { label: 'A/TO', value: '1.7',  tier: 'Above avg', target: 'target 2.0',  pipPct: 50 },
]

interface Zone { label: string; pct: number; colSpan?: number }
const topZones: Zone[] = [
  { label: 'L Corner 3', pct: 44 },
  { label: 'L Wing 3',   pct: 38 },
  { label: 'Top 3',      pct: 34 },
  { label: 'R Wing 3',   pct: 39 },
  { label: 'R Corner 3', pct: 47 },
]
const botZones: Zone[] = [
  { label: 'Mid-range',   pct: 41, colSpan: 2 },
  { label: 'Rim',         pct: 68, colSpan: 1 },
  { label: 'Free throws', pct: 88, colSpan: 2 },
]

const courses = [
  { name: 'AP Computer Science A', grade: 94 },
  { name: 'English 11',            grade: 88 },
  { name: 'Math Analysis',         grade: 81 },
  { name: 'AP US History',         grade: 85 },
]

const goals = [
  { text: 'FT% above 85',    met: true  },
  { text: 'TS% above 60',    met: true  },
  { text: '5 AM workouts/wk',met: true  },
  { text: 'Lean mass +3 lb', met: true  },
  { text: 'A/TO above 2.0',  met: false },
]

function zoneColor(pct: number): { background: string; color: string } {
  if (pct >= 65) return { background: '#B20000', color: '#fff' }
  if (pct >= 45) return { background: '#DC2626', color: '#fff' }
  if (pct >= 35) return { background: '#FCA5A5', color: '#B20000' }
  return { background: '#FEE2E2', color: '#B20000' }
}

function gradeColor(g: number) {
  if (g >= 85) return '#16A34A'
  if (g >= 75) return C.text
  return C.brand
}

function Toggle({ on }: { on: boolean }) {
  return (
    <div style={{
      width: 36, height: 20, borderRadius: 10,
      background: on ? C.brand : '#E8E3D8',
      position: 'relative', cursor: 'pointer', flexShrink: 0,
    }}>
      <div style={{
        position: 'absolute', top: 2,
        left: on ? 18 : 2,
        width: 16, height: 16, borderRadius: 8,
        background: '#fff',
        transition: 'left 0.2s',
      }} />
    </div>
  )
}

export default function PlayerProfilePage() {
  useParams<{ id: string }>()
  const [timeFilter, setTimeFilter] = useState<string>('SEASON TO DATE')

  const timeButtons = ['SEASON TO DATE', 'LAST 7 DAYS', 'PHASE I VS II', 'COMPARE TO LAST YEAR']

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: "'Instrument Sans', sans-serif" }}>

      {/* ── LEFT SIDEBAR ── */}
      <div style={{
        width: 230, flexShrink: 0,
        background: C.darkGarnet,
        padding: 20,
        display: 'flex', flexDirection: 'column',
      }}>
        <div style={{
          fontFamily: HDG_FONT, fontSize: 8, color: 'rgba(255,255,255,0.4)',
          textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 12,
        }}>
          LUDOLYTICS · PLAYER PROFILE
        </div>

        {/* Jersey card */}
        <div style={{
          background: 'rgba(0,0,0,0.25)', borderRadius: 4, padding: 12, marginBottom: 16,
        }}>
          <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 48, color: '#fff', lineHeight: 1 }}>23</div>
          <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 20, color: '#fff', textTransform: 'uppercase', lineHeight: 1.1, marginTop: 4 }}>
            [PLAYER NAME]
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 4 }}>Class of 2027 · Varsity</div>
        </div>

        {/* 2×2 attributes */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
          {[
            { lbl: 'OFFENSIVE ROLE', val: 'Shooter' },
            { lbl: 'SHOOTING LEVEL', val: 'A · Elite' },
            { lbl: 'HUNT ROLE',      val: 'Hawk' },
            { lbl: 'LIFT GROUP',     val: 'Explode' },
          ].map(({ lbl, val }) => (
            <div key={lbl}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 8, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>{lbl}</div>
              <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 14, color: '#fff' }}>{val}</div>
            </div>
          ))}
        </div>

        {/* Divider */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.15)', marginBottom: 12 }} />

        {/* Mentor */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 8, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 3 }}>
            PROJECT HAIL MARY MENTOR
          </div>
          <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 13, color: '#fff' }}>Coach Llewellyn</div>
        </div>

        {/* Journal quote */}
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 8, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
            FROM THE LUDO MECHANICAL JOURNAL
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', fontStyle: 'italic', lineHeight: 1.5 }}>
            [Player's goal for this phase, in his own words]
          </div>
        </div>

        {/* Divider */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.15)', marginTop: 16, marginBottom: 16 }} />

        {/* Time filters */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {timeButtons.map(btn => (
            <button
              key={btn}
              onClick={() => setTimeFilter(btn)}
              style={{
                fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700,
                textTransform: 'uppercase', letterSpacing: '0.08em',
                padding: '8px 12px', borderRadius: 3, cursor: 'pointer',
                textAlign: 'left', width: '100%',
                background: timeFilter === btn ? 'rgba(255,255,255,0.15)' : 'transparent',
                color:      timeFilter === btn ? '#fff' : 'rgba(255,255,255,0.5)',
                border:     timeFilter === btn ? '1px solid rgba(255,255,255,0.3)' : '1px solid rgba(255,255,255,0.15)',
              }}
            >
              {btn}
            </button>
          ))}
        </div>
      </div>

      {/* ── RIGHT MAIN ── */}
      <div style={{ flex: 1, background: C.cream, padding: '20px 24px 32px', overflowY: 'auto' }}>

        {/* Header */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 4 }}>
            GROWTH SINCE BASELINE · SEP 1 TO TODAY
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(36px,4.5vw,56px)', color: C.brand, textTransform: 'uppercase', lineHeight: 1 }}>
              RELENTLESS GROWTH
            </div>
            <div style={{ fontSize: 11, color: C.muted }}>Last updated after Practice 18 · Nov 25</div>
          </div>
        </div>

        {/* KPI tiles */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          {[
            { lbl: 'PRACTICE GRADE AVG',      val: '4.3', from: '3.6', sub: '+0.7 since Phase I' },
            { lbl: 'CASPER POINTS / PRACTICE', val: '5.4', from: '3.1', sub: '+74% effort plays' },
            { lbl: 'HOMECOURT MAKES',          val: '4,960', from: '0', sub: '99% to 5K Club' },
            { lbl: 'AM WORKOUTS',              val: '38', from: 'goal 40', sub: 'Fall attendance 95%' },
          ].map(({ lbl, val, from, sub }) => (
            <div key={lbl} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px', flex: 1 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>{lbl}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 42, color: C.text, lineHeight: 1 }}>{val}</span>
                <span style={{ fontSize: 13, color: C.muted }}>from {from}</span>
              </div>
              <div style={{ fontSize: 11, color: '#16A34A', marginTop: 4 }}>{sub}</div>
            </div>
          ))}
        </div>

        {/* Efficiency ranges */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px', marginBottom: 16 }}>
          <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 15, color: C.brand, textTransform: 'uppercase', marginBottom: 16 }}>
            EFFICIENCY VS PROGRAM RANGES
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {ranges.map(r => (
              <div key={r.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 12, color: C.text }}>{r.label}</span>
                  <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: C.text }}>
                    {r.value} · {r.tier} · {r.target}
                  </span>
                </div>
                <div style={{ position: 'relative' }}>
                  <div style={{ display: 'flex', height: 10, borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ flex: 1, background: '#E5E7EB' }} />
                    <div style={{ flex: 1, background: '#D1D5DB' }} />
                    <div style={{ flex: 1, background: '#FCA5A5' }} />
                    <div style={{ flex: 1, background: '#F87171' }} />
                    <div style={{ flex: 1, background: '#B20000' }} />
                  </div>
                  <div style={{
                    position: 'absolute', top: -2,
                    left: `calc(${r.pipPct}% - 1.5px)`,
                    width: 3, height: 14,
                    background: '#111827', borderRadius: 1,
                  }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                  {['Below', 'Average', 'Above', 'High-level', 'Elite'].map(s => (
                    <span key={s} style={{ fontFamily: HDG_FONT, fontSize: 8, color: C.muted }}>{s}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3-column row */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'flex-start' }}>

          {/* Shooting zones */}
          <div style={{ flex: 1.2, background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16 }}>
            <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 14, color: C.brand, textTransform: 'uppercase' }}>SHOOTING ZONES</div>
            <div style={{ fontSize: 10, color: C.muted, marginBottom: 10 }}>Ludo Arc Live Play · last 30 days</div>

            {/* Top row: 5 zones */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 4, marginBottom: 4 }}>
              {topZones.map(z => (
                <div key={z.label} style={{ ...zoneColor(z.pct), padding: '8px 4px', textAlign: 'center', borderRadius: 3, border: '1px solid rgba(0,0,0,0.05)' }}>
                  <div style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 20 }}>{z.pct}%</div>
                  <div style={{ fontFamily: HDG_FONT, fontSize: 7, opacity: 0.8, marginTop: 2 }}>{z.label}</div>
                </div>
              ))}
            </div>

            {/* Bottom row: mid / rim / ft */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 4, marginBottom: 10 }}>
              {botZones.map(z => (
                <div key={z.label} style={{
                  ...zoneColor(z.pct),
                  gridColumn: `span ${z.colSpan ?? 1}`,
                  padding: '8px 4px', textAlign: 'center', borderRadius: 3, border: '1px solid rgba(0,0,0,0.05)',
                }}>
                  <div style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 20 }}>{z.pct}%</div>
                  <div style={{ fontFamily: HDG_FONT, fontSize: 7, opacity: 0.8, marginTop: 2 }}>{z.label}</div>
                </div>
              ))}
            </div>

            {/* 5K club */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 11, color: C.text }}>5K Shooting Club</span>
              <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: C.brand }}>4,960 / 5,000</span>
            </div>
            <div style={{ width: '100%', height: 5, background: C.border, borderRadius: 2 }}>
              <div style={{ width: '99.2%', height: '100%', background: C.brand, borderRadius: 2 }} />
            </div>
          </div>

          {/* Body & Strength */}
          <div style={{ flex: 1, background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16 }}>
            <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 14, color: C.brand, textTransform: 'uppercase' }}>BODY &amp; STRENGTH</div>
            <div style={{ fontSize: 10, color: C.muted, marginBottom: 10 }}>InBody scans · TeamBuildr</div>

            <svg width="100%" height="70" viewBox="0 0 200 70" preserveAspectRatio="none">
              <polyline points="20,55 110,38 190,20" stroke="#B20000" strokeWidth="2" fill="none" strokeLinejoin="round" />
              <circle cx="20"  cy="55" r="3" fill="#B20000" />
              <circle cx="110" cy="38" r="3" fill="#B20000" />
              <circle cx="190" cy="20" r="3" fill="#B20000" />
            </svg>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2, marginBottom: 10 }}>
              {['Baseline', 'Oct', 'Nov'].map(l => (
                <span key={l} style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted }}>{l}</span>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {[
                { val: '+3.4',   lbl: 'Lean mass lb', color: '#16A34A' },
                { val: '-1.2%',  lbl: 'Body fat',     color: C.sub },
                { val: '+2.5"',  lbl: 'Vertical',     color: '#16A34A' },
              ].map(({ val, lbl, color }) => (
                <div key={lbl} style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 24, color }}>{val}</div>
                  <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, marginTop: 2 }}>{lbl}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Classroom */}
          <div style={{ flex: 1, background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 16 }}>
            <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 14, color: C.brand, textTransform: 'uppercase' }}>CLASSROOM</div>
            <div style={{ fontSize: 10, color: C.muted, marginBottom: 10 }}>OnCampus · Friday grade checks</div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <span style={{ background: '#111827', color: '#fff', fontFamily: HDG_FONT, fontWeight: 700, fontSize: 9, textTransform: 'uppercase', padding: '3px 8px', borderRadius: 2 }}>
                START-ELIGIBLE
              </span>
              <span style={{ fontSize: 11, color: C.sub }}>Lowest grade 81</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {courses.map(c => (
                <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: `1px solid #F3F4F6` }}>
                  <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 12, color: C.text }}>{c.name}</span>
                  <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: gradeColor(c.grade) }}>{c.grade}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Fall Evaluation Goals */}
        <div style={{ background: C.phaseBg, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 20px', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            <div style={{ flexShrink: 0 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>
                FALL EVALUATION GOALS
              </div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 32, color: C.brand, textTransform: 'uppercase' }}>
                ON TRACK: 4 OF 5
              </div>
            </div>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', flex: 1 }}>
              {goals.map(g => (
                <div key={g.text} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: 13, color: g.met ? '#16A34A' : '#D97706', fontWeight: 700 }}>
                    {g.met ? '✓' : '○'}
                  </span>
                  <span style={{ fontSize: 11, color: g.met ? C.text : '#D97706' }}>{g.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ paddingTop: 12, borderTop: `1px solid ${C.border}`, textAlign: 'center' }}>
          <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            SAMPLE DATA · COMMIT TO THE PROCESS · EMBRACE CHALLENGES · CREATE LEGACY
          </span>
        </div>
      </div>
    </div>
  )
}
