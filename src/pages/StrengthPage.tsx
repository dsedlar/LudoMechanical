import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import AddBaselineTestModal from '../components/AddBaselineTestModal'

const TEAM_ID = 'ves-basketball'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000',
  border: '#E8E3D8', phaseBg: '#EDE8DB',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF', dark: '#181818',
} as const
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

const SAMPLE_PLAYERS = [
  { name: 'Player 03', group: 'Explode', weight: 178, leanMass: '+2.6', bodyFat: '-1.0%', vertical: '+2.0 in', trapBar: '+15 lb', attendance: 91 },
  { name: 'Player 11', group: 'Strong',  weight: 192, leanMass: '+1.8', bodyFat: '-0.4%', vertical: '+0.5 in', trapBar: '+30 lb', attendance: 92 },
  { name: 'Player 05', group: 'Build',   weight: 201, leanMass: '+4.1', bodyFat: '-0.8%', vertical: '+1.0 in', trapBar: '+25 lb', attendance: 95 },
  { name: 'Player 23', group: 'Explode', weight: 171, leanMass: '+3.4', bodyFat: '-1.2%', vertical: '+2.5 in', trapBar: '+20 lb', attendance: 98 },
  { name: 'Player 14', group: 'Build',   weight: 158, leanMass: '+3.9', bodyFat: '+0.2%', vertical: '+1.5 in', trapBar: '+35 lb', attendance: 88 },
  { name: 'Player 01', group: 'Strong',  weight: 185, leanMass: '+1.1', bodyFat: '-0.6%', vertical: '+1.0 in', trapBar: '+20 lb', attendance: 90 },
]

const SESSION_LEVELS = [3, 4, 3, 3, 4, 3, 4, 4, 3, 4, 4, 4, 4, 3]

const DAYS = [
  { label: 'MON', value: '48/50', type: 'done' },
  { label: 'TUE', value: '47/50', type: 'done' },
  { label: 'WED', value: '50/50', type: 'done' },
  { label: 'THU', value: 'Game',  type: 'special' },
  { label: 'FRI', value: 'Next',  type: 'active' },
  { label: 'SAT', value: '-',     type: 'off' },
  { label: 'SUN', value: 'Off',   type: 'off' },
]

const TEST_MILESTONES = [
  { label: 'Baseline + InBody', month: 'Sep', done: true },
  { label: 'InBody scan 2',     month: 'Oct', done: true },
  { label: 'InBody scan 3',     month: 'Dec 15', done: false },
  { label: 'Baseline retest',   month: 'Aug', done: false },
]

const LEVEL_LABELS: Record<number, string> = { 5: 'Elite', 4: 'Strong', 3: 'Average', 2: 'Below Std', 1: 'Unacceptable' }

type GroupFilter = 'ALL' | 'BUILD' | 'EXPLODE' | 'STRONG'

function changeColor(val: string): string {
  if (val.startsWith('+')) return '#34D399'
  if (val.startsWith('-')) return '#EF4444'
  return C.text
}

function LevelChart() {
  const W = 480, H = 160
  const PAD_L = 28, PAD_R = 16, PAD_T = 16, PAD_B = 20
  const chartW = W - PAD_L - PAD_R
  const chartH = H - PAD_T - PAD_B
  const n = SESSION_LEVELS.length

  function xOf(i: number) { return PAD_L + (i / (n - 1)) * chartW }
  function yOf(lvl: number) { return PAD_T + ((5 - lvl) / 4) * chartH }

  const pts = SESSION_LEVELS.map((l, i) => `${xOf(i)},${yOf(l)}`).join(' ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
      {/* Y-axis grid lines + labels */}
      {[5, 4, 3, 2, 1].map(lvl => {
        const y = yOf(lvl)
        return (
          <g key={lvl}>
            <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke={C.border} strokeWidth={0.75} />
            <text x={PAD_L - 5} y={y + 3} textAnchor="end"
                  fontFamily={HDG_FONT} fontSize={9} fill={C.muted}>{lvl}</text>
          </g>
        )
      })}
      {/* Polyline */}
      <polyline points={pts} fill="none" stroke={C.brand} strokeWidth={2} strokeLinejoin="round" />
      {/* Data points */}
      {SESSION_LEVELS.map((l, i) => (
        <rect key={i}
              x={xOf(i) - 3.5} y={yOf(l) - 3.5}
              width={7} height={7} fill={C.brand} />
      ))}
    </svg>
  )
}

export default function StrengthPage() {
  const { currentUser } = useAuth()
  const teamId = currentUser?.teamId ?? TEAM_ID
  const canEdit = currentUser ? isStaff(currentUser.role) : false

  const [groupFilter, setGroupFilter] = useState<GroupFilter>('ALL')
  const [showAdd, setShowAdd] = useState(false)

  const buildPlayers = SAMPLE_PLAYERS.filter(p => p.group === 'Build')
  const explodePlayers = SAMPLE_PLAYERS.filter(p => p.group === 'Explode')
  const strongPlayers = SAMPLE_PLAYERS.filter(p => p.group === 'Strong')

  const avgLeanMass = (buildPlayers.reduce((s, p) => s + parseFloat(p.leanMass), 0) / buildPlayers.length).toFixed(1)
  const avgVertical = (explodePlayers.reduce((s, p) => s + parseFloat(p.vertical), 0) / explodePlayers.length).toFixed(1)
  const avgTrapBar = (strongPlayers.reduce((s, p) => s + parseFloat(p.trapBar), 0) / strongPlayers.length).toFixed(0)

  const filteredPlayers = groupFilter === 'ALL'
    ? SAMPLE_PLAYERS
    : SAMPLE_PLAYERS.filter(p => p.group.toUpperCase() === groupFilter)

  const lastLevel = SESSION_LEVELS[SESSION_LEVELS.length - 1]
  const sessionsAt4Plus = SESSION_LEVELS.filter(l => l >= 4).length
  const avgLevel = (SESSION_LEVELS.reduce((s, l) => s + l, 0) / SESSION_LEVELS.length).toFixed(1)

  const FILTERS: GroupFilter[] = ['ALL', 'BUILD', 'EXPLODE', 'STRONG']

  function dayStyle(type: string): React.CSSProperties {
    switch (type) {
      case 'done':    return { background: C.dark, color: '#FFFFFF', borderRadius: 3, padding: '8px 10px', textAlign: 'center', minWidth: 60 }
      case 'active':  return { background: 'transparent', border: `2px solid ${C.brand}`, color: C.brand, borderRadius: 3, padding: '8px 10px', textAlign: 'center', minWidth: 60 }
      case 'special': return { background: C.phaseBg, color: C.sub, borderRadius: 3, padding: '8px 10px', textAlign: 'center', minWidth: 60 }
      default:        return { background: C.cream, color: C.muted, borderRadius: 3, padding: '8px 10px', textAlign: 'center', minWidth: 60 }
    }
  }

  const CARD: React.CSSProperties = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px' }

  return (
    <div style={{ background: C.cream, padding: '0 20px 32px', fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: '12px 0 16px', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.muted, marginBottom: 2 }}>
            BRODY PERFORMANCE CENTER · COACH HOLLERAN · IN-SEASON MICRODOSING
          </div>
          <h1 style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(40px, 5vw, 60px)', color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 1 }}>
            STRENGTH
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {FILTERS.map(f => (
            <button key={f} onClick={() => setGroupFilter(f)}
                    style={{
                      borderRadius: 3, padding: '5px 14px', fontSize: 11,
                      fontFamily: HDG_FONT, letterSpacing: '0.08em', textTransform: 'uppercase',
                      cursor: 'pointer', border: groupFilter === f ? 'none' : `1px solid ${C.border}`,
                      background: groupFilter === f ? C.brand : C.card,
                      color: groupFilter === f ? '#fff' : C.sub,
                    }}>
              {f}
            </button>
          ))}
          {canEdit && (
            <button onClick={() => setShowAdd(true)}
                    style={{ borderRadius: 3, padding: '5px 14px', fontSize: 11, fontFamily: HDG_FONT, letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer', background: C.phaseBg, color: C.sub, border: `1px solid ${C.border}` }}>
              + Add Test
            </button>
          )}
        </div>
      </div>

      {/* ── Group Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 12 }}>
        {[
          { key: 'BUILD',   title: 'BUILD',   desc: 'Adding lean mass and base strength', stat1: { label: 'Athletes', val: String(buildPlayers.length) }, stat2: { label: 'Avg lean mass change', val: `+${avgLeanMass} lb` } },
          { key: 'EXPLODE', title: 'EXPLODE', desc: 'Power, speed and vertical',           stat1: { label: 'Athletes', val: String(explodePlayers.length) }, stat2: { label: 'Avg vertical change', val: `+${avgVertical} in` } },
          { key: 'STRONG',  title: 'STRONG',  desc: 'Maximal strength and durability',     stat1: { label: 'Athletes', val: String(strongPlayers.length) }, stat2: { label: 'Avg trap bar change', val: `+${avgTrapBar} lb` } },
        ].map(card => (
          <div key={card.key} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 18px' }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 2 }}>GROUP</div>
            <div style={{ fontFamily: HDG_FONT, fontSize: 32, fontWeight: 700, color: C.text, textTransform: 'uppercase', marginBottom: 2 }}>{card.title}</div>
            <div style={{ fontSize: 12, color: C.sub, marginBottom: 12 }}>{card.desc}</div>
            {[card.stat1, card.stat2].map(s => (
              <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                <span style={{ fontSize: 11, color: C.sub }}>{s.label}</span>
                <span style={{ fontFamily: NUM_FONT, fontSize: 14, fontWeight: 700, color: '#34D399' }}>{s.val}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* ── Strength Level Chart ── */}
      <div style={{ ...CARD, marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12, flexWrap: 'wrap', gap: 6 }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em' }}>STRENGTH LEVEL</div>
          <div style={{ fontSize: 10, color: C.muted }}>Overall grade for each lift session · same 1 to 5 scale as practice</div>
        </div>
        <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
          <div style={{ flex: '0 0 70%', minWidth: 0 }}>
            <LevelChart />
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 2 }}>LAST SESSION</div>
              <div style={{ fontFamily: NUM_FONT, fontSize: 36, fontWeight: 700, color: C.brand, lineHeight: 1 }}>{lastLevel} · {LEVEL_LABELS[lastLevel]}</div>
            </div>
            <div>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 2 }}>SEASON AVERAGE</div>
              <div style={{ fontFamily: NUM_FONT, fontSize: 28, fontWeight: 700, color: C.text, lineHeight: 1 }}>{avgLevel}</div>
            </div>
            <div>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 2 }}>SESSIONS AT 4 OR BETTER</div>
              <div style={{ fontFamily: NUM_FONT, fontSize: 24, fontWeight: 700, color: C.text, lineHeight: 1 }}>{sessionsAt4Plus} of {SESSION_LEVELS.length}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── This Week + Testing Calendar ── */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 12, alignItems: 'stretch' }}>
        {/* Left: This Week */}
        <div style={{ ...CARD, flex: '0 0 68%', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em' }}>THIS WEEK · TEAMBUILDR</div>
            <div style={{ fontSize: 10, color: C.muted }}>Completed sessions / scheduled</div>
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
            {DAYS.map(d => (
              <div key={d.label} style={dayStyle(d.type)}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 8, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 4 }}>{d.label}</div>
                <div style={{ fontFamily: NUM_FONT, fontSize: 15, fontWeight: 700 }}>{d.value}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 32 }}>
            {[
              { label: 'SEASON ATTENDANCE', val: '94%', color: C.brand },
              { label: 'SESSIONS LOGGED',   val: '1,032', color: C.text },
              { label: 'MISSED THIS WEEK',  val: '5', color: C.text },
            ].map(s => (
              <div key={s.label}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>{s.label}</div>
                <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 32, color: s.color, lineHeight: 1 }}>{s.val}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Testing Calendar */}
        <div style={{ flex: 1, background: '#1A0A0A', border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px', minWidth: 0 }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 4 }}>TESTING CALENDAR</div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 20, fontWeight: 700, color: '#FFFFFF', marginBottom: 16 }}>BASELINE + INBODY</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {TEST_MILESTONES.map(m => (
              <div key={m.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 12, color: C.muted }}>{m.label}</span>
                <span style={{ fontSize: 12, fontFamily: HDG_FONT, color: m.done ? '#34D399' : (m.month === 'Aug' ? C.muted : '#FFFFFF') }}>
                  {m.month}{m.done ? ' · Done' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── InBody + Testing Table ── */}
      <div style={{ ...CARD, marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            INBODY + TESTING · CHANGE SINCE BASELINE
          </div>
          {canEdit && (
            <div style={{ fontSize: 10, color: C.muted }}>Staff and player view only</div>
          )}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['PLAYER','GROUP','WEIGHT','LEAN MASS','BODY FAT','VERTICAL','TRAP BAR','LIFT ATTENDANCE'].map(col => (
                  <th key={col} style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.08em', color: C.muted, fontWeight: 400, textTransform: 'uppercase', padding: '0 10px 6px 0', textAlign: 'left', borderBottom: `2px solid ${C.border}`, whiteSpace: 'nowrap' }}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredPlayers.map((p, i) => (
                <tr key={i}>
                  <td style={{ padding: '10px 10px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, fontWeight: 700, color: C.text, whiteSpace: 'nowrap' }}>{p.name}</td>
                  <td style={{ padding: '10px 10px 10px 0', borderBottom: `1px solid ${C.border}` }}>
                    <span style={{ borderRadius: 3, padding: '2px 8px', fontSize: 10, fontFamily: HDG_FONT, background: C.phaseBg, color: C.sub }}>{p.group}</span>
                  </td>
                  <td style={{ padding: '10px 10px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.text }}>{p.weight} lb</td>
                  <td style={{ padding: '10px 10px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, fontFamily: NUM_FONT, fontWeight: 700, color: changeColor(p.leanMass) }}>{p.leanMass} lb</td>
                  <td style={{ padding: '10px 10px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: changeColor(p.bodyFat) }}>{p.bodyFat}</td>
                  <td style={{ padding: '10px 10px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: changeColor(p.vertical) }}>{p.vertical}</td>
                  <td style={{ padding: '10px 10px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: changeColor(p.trapBar) }}>{p.trapBar}</td>
                  <td style={{ padding: '10px 10px 10px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, minWidth: 120 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ flex: 1, background: C.phaseBg, borderRadius: 2, height: 4 }}>
                        <div style={{ width: `${p.attendance}%`, height: 4, background: C.brand, borderRadius: 2 }} />
                      </div>
                      <span style={{ color: C.text, minWidth: 32 }}>{p.attendance}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Footer ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 20, flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          STRENGTH NEVER STOPS · THE VOLUME CHANGES, THE HABIT DOES NOT
        </span>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          SAMPLE DATA · TEAMBUILDR · INBODY
        </span>
      </div>

      {/* ── Add Test Modal ── */}
      {showAdd && (
        <AddBaselineTestModal
          teamId={teamId}
          players={[]}
          onSaved={() => setShowAdd(false)}
          onClose={() => setShowAdd(false)}
        />
      )}
    </div>
  )
}
