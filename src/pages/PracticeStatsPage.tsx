import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { useTeamPractice, PRACTICE_LEVEL_INFO } from '../hooks/useTeamPractice'
import AddPracticeSessionModal from '../components/AddPracticeSessionModal'
import type { PracticeSession, PracticeStat, Player } from '../types'

const TEAM_ID = 'ves-basketball'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000',
  border: '#E8E3D8', phaseBg: '#EDE8DB',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

function fmt(n: number, dec = 0) { return n.toFixed(dec) }
function pct(n: number) { return `${(n * 100).toFixed(1)}%` }

function computePER(s: PracticeStat): number {
  return (
    (s.pts ?? 0)
    + 0.4  * (s.fgm ?? 0)
    - 0.6  * (s.fga ?? 0)
    - 0.4  * ((s.fta ?? 0) - (s.ftm ?? 0))
    + 0.7  * (s.oreb ?? 0)
    + 0.3  * (s.dreb ?? 0)
    + (s.stl ?? 0)
    + (s.ast ?? 0)
    + 0.7  * (s.blk ?? 0)
    - 1.2  * (s.to ?? 0)
  )
}

function perColor(per: number): string {
  if (per >= 20) return '#16A34A'
  if (per >= 10) return '#D97706'
  if (per >= 0)  return C.sub
  return '#DC2626'
}

function typeColor(type: string): string {
  if (type === 'Full Contact')  return '#DC2626'
  if (type === 'Some Contact')  return '#D97706'
  if (type === 'Non-Contact')   return '#16A34A'
  return '#374151'
}

function niceDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

const CARD: React.CSSProperties = {
  background: C.card, border: `1px solid ${C.border}`, borderRadius: 5,
}

// ─── Basketball Half-Court SVG ────────────────────────────────────────────────
function CourtSVG({ zones }: {
  zones: { x: number; y: number; made: number; att: number }[]
}) {
  // viewBox: 400 wide x 230 tall (half court, basket at bottom)
  // Key dimensions (scaled):
  //   Lane: 95 wide, 130 tall, centered (x: 152.5–247.5, y: 100–230)
  //   FT circle: r=47.5, center (200, 100)
  //   3pt arc: r=165, center (200, 230), clipped by corners (corners at y≈130)
  //   Basket: (200, 210), r=4
  //   Backboard: x 185–215, y 220

  function zoneColor(eff: number): string {
    if (eff <= 0) return C.phaseBg
    if (eff >= 0.6) return C.brand
    if (eff >= 0.45) return '#F87171'
    return '#FECACA'
  }

  const hasData = zones.some(z => z.att > 0)
  const maxAtt  = Math.max(...zones.map(z => z.att), 1)

  return (
    <svg viewBox="0 0 400 230" width="100%" style={{ display: 'block' }}>
      {/* Court background */}
      <rect x="0" y="0" width="400" height="230" fill={C.card} />

      {/* Outer boundary */}
      <rect x="1" y="1" width="398" height="228" fill="none" stroke="#D1D5DB" strokeWidth="1.5" />

      {/* Lane / key */}
      <rect x="152" y="100" width="96" height="130" fill="none" stroke="#D1D5DB" strokeWidth="1" />

      {/* Free-throw circle (top half) */}
      <path d="M152,100 A48,48 0 0,1 248,100" fill="none" stroke="#D1D5DB" strokeWidth="1" />
      <path d="M152,100 A48,48 0 0,0 248,100" fill="none" stroke="#D1D5DB" strokeWidth="1" strokeDasharray="4 3" />

      {/* 3-point arc: radius ~165 from basket center (200,230) */}
      {/* corners: at x=0 and x=400 → corner 3 lines from y≈137 */}
      <line x1="0"   y1="137" x2="0"   y2="230" stroke="#D1D5DB" strokeWidth="1" />
      <line x1="400" y1="137" x2="400" y2="230" stroke="#D1D5DB" strokeWidth="1" />
      <path d="M0,137 A200,200 0 0,1 400,137" fill="none" stroke="#D1D5DB" strokeWidth="1" />

      {/* Backboard */}
      <line x1="183" y1="220" x2="217" y2="220" stroke="#374151" strokeWidth="2" />

      {/* Basket */}
      <circle cx="200" cy="210" r="8" fill="none" stroke="#374151" strokeWidth="1.5" />

      {/* Shot zone dots */}
      {hasData && zones.map((z, i) => {
        if (z.att === 0) return null
        const r = Math.max(8, Math.min(32, 8 + (z.att / maxAtt) * 24))
        const eff = z.made / z.att
        return (
          <circle key={i} cx={z.x} cy={z.y} r={r}
                  fill={zoneColor(eff)} fillOpacity={0.75}
                  stroke={C.brand} strokeWidth={eff >= 0.5 ? 1.5 : 0} />
        )
      })}

      {/* No data label */}
      {!hasData && (
        <text x="200" y="118" textAnchor="middle"
              style={{ fontFamily: HDG_FONT, fontSize: 10, fill: C.muted, letterSpacing: '0.08em' }}>
          TRACK SHOT ZONES TO UNLOCK
        </text>
      )}
    </svg>
  )
}

// ─── Practice Level SVG Chart ─────────────────────────────────────────────────
function LevelChart({ sessions }: { sessions: PracticeSession[] }) {
  const pts = useMemo(() => {
    return [...sessions]
      .filter(s => s.practiceLevel != null)
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [sessions])

  if (pts.length === 0) {
    return (
      <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 11, color: C.muted, letterSpacing: '0.08em' }}>
          NO PRACTICE LEVEL DATA YET
        </span>
      </div>
    )
  }

  const W = 480, H = 160
  const PAD = { l: 28, r: 12, t: 10, b: 24 }
  const chartW = W - PAD.l - PAD.r
  const chartH = H - PAD.t - PAD.b

  function xPos(i: number) { return PAD.l + (pts.length === 1 ? chartW / 2 : (i / (pts.length - 1)) * chartW) }
  function yPos(level: number) { return PAD.t + ((5 - level) / 4) * chartH }

  const polyline = pts.map((s, i) => `${xPos(i)},${yPos(s.practiceLevel!)}`).join(' ')

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  function xLabel(iso: string) {
    const d = new Date(iso)
    return `${months[d.getMonth()]} ${d.getDate()}`
  }

  // show every Nth label to avoid crowding
  const step = Math.max(1, Math.ceil(pts.length / 8))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
      {/* Y-axis grid + labels */}
      {[1, 2, 3, 4, 5].map(level => (
        <g key={level}>
          <line x1={PAD.l} x2={W - PAD.r} y1={yPos(level)} y2={yPos(level)}
                stroke={C.border} strokeWidth={1} />
          <text x={PAD.l - 5} y={yPos(level) + 4} textAnchor="end"
                style={{ fontFamily: HDG_FONT, fontSize: 9, fill: C.muted }}>{level}</text>
        </g>
      ))}

      {/* Line */}
      {pts.length > 1 && (
        <polyline points={polyline} fill="none" stroke={C.brand} strokeWidth={2} strokeLinejoin="round" />
      )}

      {/* Points */}
      {pts.map((s, i) => (
        <rect key={i}
              x={xPos(i) - 3} y={yPos(s.practiceLevel!) - 3}
              width={6} height={6}
              fill={C.brand} />
      ))}

      {/* X-axis labels */}
      {pts.map((s, i) => {
        if (i % step !== 0 && i !== pts.length - 1) return null
        return (
          <text key={i} x={xPos(i)} y={H - 4} textAnchor="middle"
                style={{ fontFamily: HDG_FONT, fontSize: 8, fill: C.muted }}>
            {xLabel(s.date)}
          </text>
        )
      })}
    </svg>
  )
}

// ─── Session Detail Modal (preserved) ────────────────────────────────────────
function SessionDetailModal({ session, players, onClose }: {
  session: PracticeSession
  players: Map<string, Player>
  onClose: () => void
}) {
  const sorted = [...session.rawStats].sort((a, b) => {
    if (a.isPlayerOfDay !== b.isPlayerOfDay) return a.isPlayerOfDay ? -1 : 1
    const ea = a.effortRating ?? 0
    const eb = b.effortRating ?? 0
    if (ea !== eb) return eb - ea
    return pName(a.playerId).localeCompare(pName(b.playerId))
  })

  function pName(id: string) { return players.get(id)?.name ?? id.slice(0, 8) }
  function pNum(id: string)  { return players.get(id)?.number ?? '' }

  const potdId     = session.playerOfDayId
  const potdPlayer = potdId ? players.get(potdId) : null
  const potdStat   = potdId ? session.rawStats.find(s => s.playerId === potdId) : null
  const hasBay     = session.rawStats.some(s => (s.bay ?? 0) > 0)

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.6)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-xl sm:rounded overflow-hidden"
           style={{ background: C.card, border: `1px solid ${C.border}` }}>

        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between gap-4"
             style={{ borderColor: C.border }}>
          <div>
            <h2 className="text-lg font-black"
                style={{ color: C.text, fontFamily: HDG_FONT, margin: 0 }}>
              {session.sessionName.toUpperCase()}
            </h2>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span style={{ fontSize: 13, color: C.muted }}>
                {niceDate(session.date)}
              </span>
              <span style={{ fontSize: 11, fontFamily: HDG_FONT, fontWeight: 700,
                             color: typeColor(session.practiceType), letterSpacing: '0.06em' }}>
                {session.practiceType.toUpperCase()}
              </span>
              <span style={{ fontSize: 13, color: C.muted }}>{session.playerCount} players</span>
            </div>
          </div>
          <button onClick={onClose} style={{ fontSize: 24, lineHeight: 1, color: C.muted, background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
        </div>

        <div className="px-5 py-3 grid grid-cols-3 gap-3 border-b"
             style={{ borderColor: C.border, background: C.phaseBg }}>
          {[
            { label: 'TEAM FG%', value: pct(session.teamFGPct) },
            { label: 'TEAM FT%', value: pct(session.teamFTPct) },
            { label: 'AVG EFFORT', value: session.avgEffort != null ? `${fmt(session.avgEffort, 1)}/10` : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="text-center">
              <div style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted, textTransform: 'uppercase' }}>{label}</div>
              <div style={{ fontSize: 18, fontFamily: NUM_FONT, fontWeight: 900, color: C.text }}>{value}</div>
            </div>
          ))}
        </div>

        {potdPlayer && potdStat && (
          <div className="mx-5 my-3 p-3 flex items-center gap-3"
               style={{ background: '#B2000010', border: '1px solid #B2000030', borderRadius: 5 }}>
            <div style={{ fontSize: 20 }}>🏆</div>
            <div>
              <div style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.1em', color: C.brand, textTransform: 'uppercase' }}>
                PLAYER OF THE DAY
              </div>
              <div className="flex items-center gap-3 mt-0.5">
                <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{potdPlayer.name}</span>
                <span style={{ fontSize: 11, color: C.muted }}>
                  {potdStat.pts ?? 0} pts · {(potdStat.oreb ?? 0) + (potdStat.dreb ?? 0)} reb · {potdStat.ast ?? 0} ast
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="overflow-auto flex-1">
          <table className="w-full" style={{ minWidth: hasBay ? '700px' : '600px' }}>
            <thead>
              <tr style={{ background: C.phaseBg, borderBottom: `1px solid ${C.border}` }}>
                <th className="text-left px-4 py-2 sticky left-0"
                    style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted,
                             textTransform: 'uppercase', background: C.phaseBg }}>PLAYER</th>
                {['PTS','REB','AST','STL','TO','FG','FT','3PT','PER'].map(h => (
                  <th key={h} className="text-center px-2 py-2"
                      style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted, textTransform: 'uppercase' }}>{h}</th>
                ))}
                {hasBay && <th className="text-center px-2 py-2" style={{ fontSize: 9, fontFamily: HDG_FONT, color: C.muted }}>BAY</th>}
                <th className="text-center px-2 py-2" style={{ fontSize: 9, fontFamily: HDG_FONT, color: C.muted }}>EFT</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(stat => {
                const fgPct  = stat.fga  > 0 ? stat.fgm  / stat.fga  : 0
                const ftPct  = stat.fta  > 0 ? stat.ftm  / stat.fta  : 0
                const fg3Pct = stat.fga3 > 0 ? stat.fgm3 / stat.fga3 : 0
                const per    = computePER(stat)
                const isPoTD = stat.isPlayerOfDay
                const bayPct = (stat.bay ?? 0) > 0 ? stat.bay! / 75 : null
                const tdStyle: React.CSSProperties = {
                  fontSize: 12, color: C.text, padding: '7px 8px',
                  borderBottom: `1px solid ${C.border}`, textAlign: 'center',
                }
                return (
                  <tr key={stat.id}
                      style={{ background: isPoTD ? '#B200000A' : undefined }}
                      onMouseEnter={e => { if (!isPoTD) e.currentTarget.style.background = C.phaseBg }}
                      onMouseLeave={e => { e.currentTarget.style.background = isPoTD ? '#B200000A' : '' }}>
                    <td className="px-4 sticky left-0"
                        style={{ ...tdStyle, textAlign: 'left', background: isPoTD ? '#B200000A' : C.card }}>
                      <div className="flex items-center gap-2">
                        <span style={{ fontSize: 11, color: C.muted, minWidth: 20, textAlign: 'center' }}>{pNum(stat.playerId)}</span>
                        <span style={{ fontWeight: 700, color: C.brand }}>{pName(stat.playerId)}</span>
                        {isPoTD && <span style={{ fontSize: 9, fontFamily: HDG_FONT, background: '#B2000018', color: C.brand, padding: '1px 5px', borderRadius: 3 }}>POTD</span>}
                      </div>
                    </td>
                    <td style={{ ...tdStyle, fontFamily: NUM_FONT, fontWeight: 700 }}>{stat.pts ?? 0}</td>
                    <td style={tdStyle}>{(stat.oreb ?? 0) + (stat.dreb ?? 0)}</td>
                    <td style={tdStyle}>{stat.ast ?? 0}</td>
                    <td style={tdStyle}>{stat.stl ?? 0}</td>
                    <td style={{ ...tdStyle, color: '#DC2626', fontWeight: 700 }}>{stat.to ?? 0}</td>
                    <td style={{ ...tdStyle, fontSize: 11 }}>
                      {stat.fga > 0 ? <>{stat.fgm}/{stat.fga}<br/><span style={{ color: C.muted, fontSize: 10 }}>{pct(fgPct)}</span></> : '—'}
                    </td>
                    <td style={{ ...tdStyle, fontSize: 11 }}>
                      {stat.fta > 0 ? <>{stat.ftm}/{stat.fta}<br/><span style={{ color: C.muted, fontSize: 10 }}>{pct(ftPct)}</span></> : '—'}
                    </td>
                    <td style={{ ...tdStyle, fontSize: 11 }}>
                      {stat.fga3 > 0 ? <>{stat.fgm3}/{stat.fga3}<br/><span style={{ color: C.muted, fontSize: 10 }}>{pct(fg3Pct)}</span></> : '—'}
                    </td>
                    <td style={{ ...tdStyle, fontFamily: NUM_FONT, fontWeight: 700, color: perColor(per) }}>{fmt(per, 1)}</td>
                    {hasBay && (
                      <td style={{ ...tdStyle, fontSize: 11 }}>
                        {bayPct != null ? pct(bayPct) : '—'}
                      </td>
                    )}
                    <td style={tdStyle}>{stat.effortRating ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PracticeStatsPage() {
  const { currentUser } = useAuth()
  const teamId  = currentUser?.teamId ?? TEAM_ID
  const canEdit = currentUser ? isStaff(currentUser.role) : false

  const { sessions, players, isLoading, error, reload } = useTeamPractice(teamId)
  const [selected, setSelected] = useState<PracticeSession | null>(null)
  const [showAdd, setShowAdd]   = useState(false)
  const [level, setLevel]       = useState<'varsity' | 'jv'>('varsity')
  const [sortCol, setSortCol]   = useState('cp')
  const [sortAsc, setSortAsc]   = useState(false)

  // Season: use most recent (computed unconditionally so hooks below are always called)
  const allSeasons = Array.from(new Set(
    sessions.flatMap(s => s.rawStats.map(r => r.season ?? '')).filter(Boolean)
  )).sort((a, b) => b.localeCompare(a))
  const activeSeason = allSeasons[0] ?? ''

  // Filter to current season's practices (unconditional — returns empty array while loading)
  const practiceSessions = sessions.filter(s => {
    const season = s.rawStats[0]?.season ?? ''
    if (season !== activeSeason) return false
    return ['Full Contact', 'Some Contact', 'Non-Contact'].includes(s.practiceType)
  })

  // Most recent first; for calendar we want chronological
  const chronoPractices = [...practiceSessions].sort((a, b) => a.date.localeCompare(b.date))
  const count = practiceSessions.length

  // ── KPI Computations ──────────────────────────────────────────────────────
  const lastSession  = practiceSessions[0] ?? null
  const lastGrade    = lastSession?.practiceLevel ?? null
  const lastGradeInfo = lastGrade ? PRACTICE_LEVEL_INFO[lastGrade] : null

  const allStats = practiceSessions.flatMap(s => s.rawStats)

  const sumFGM  = allStats.reduce((a, s) => a + (s.fgm  ?? 0), 0)
  const sumFGA  = allStats.reduce((a, s) => a + (s.fga  ?? 0), 0)
  const sumFGM3 = allStats.reduce((a, s) => a + (s.fgm3 ?? 0), 0)
  const sumFGA3 = allStats.reduce((a, s) => a + (s.fga3 ?? 0), 0)
  const sumFTM  = allStats.reduce((a, s) => a + (s.ftm  ?? 0), 0)
  const sumFTA  = allStats.reduce((a, s) => a + (s.fta  ?? 0), 0)
  const sumPts  = allStats.reduce((a, s) => a + (s.pts  ?? 0), 0)
  const sumTO   = allStats.reduce((a, s) => a + (s.to   ?? 0), 0)

  const efgSeason = sumFGA > 0 ? (sumFGM + 0.5 * sumFGM3) / sumFGA : 0
  const fg3Season = sumFGA3 > 0 ? sumFGM3 / sumFGA3 : 0
  const toPerPractice = count > 0 ? sumTO / count : 0
  const ppsDenom = sumFGA + 0.44 * sumFTA
  const ppsAvg   = ppsDenom > 0 ? sumPts / ppsDenom : 0

  // Last 5 sessions (most recent)
  const last5 = practiceSessions.slice(0, 5)
  const l5Stats = last5.flatMap(s => s.rawStats)
  const l5FGM  = l5Stats.reduce((a, s) => a + (s.fgm  ?? 0), 0)
  const l5FGA  = l5Stats.reduce((a, s) => a + (s.fga  ?? 0), 0)
  const l5FGM3 = l5Stats.reduce((a, s) => a + (s.fgm3 ?? 0), 0)
  const l5FGA3 = l5Stats.reduce((a, s) => a + (s.fga3 ?? 0), 0)
  const l5TO   = l5Stats.reduce((a, s) => a + (s.to   ?? 0), 0)
  const efgLast5  = l5FGA > 0  ? (l5FGM + 0.5 * l5FGM3) / l5FGA  : 0
  const fg3Last5  = l5FGA3 > 0 ? l5FGM3 / l5FGA3 : 0
  const toLast5   = last5.length > 0 ? l5TO / last5.length : 0

  const efgTrend = efgLast5 - efgSeason   // positive = improving
  const fg3Trend = fg3Last5 - fg3Season
  const toTrend  = toLast5 - toPerPractice // positive = more TOs (bad)

  // Casper Points per session
  const cpPerSession = practiceSessions.map(s =>
    s.rawStats.reduce((a, r) => a + (r.charges ?? 0) * 4 + (r.stl ?? 0) * 2 + (r.oreb ?? 0) * 1.5, 0)
  )
  const cpAvg = cpPerSession.length > 0 ? cpPerSession.reduce((a, b) => a + b, 0) / cpPerSession.length : 0

  // ── Team Records ──────────────────────────────────────────────────────────
  const totalW = allStats.reduce((a, s) => a + (s.w ?? 0), 0)
  const totalL = allStats.reduce((a, s) => a + (s.l ?? 0), 0)

  // Simple streak: check last N sessions in order
  let streakN = 0
  let streakIsW = true
  for (const sess of practiceSessions) {
    const sessW = sess.rawStats.reduce((a, s) => a + (s.w ?? 0), 0)
    const sessL = sess.rawStats.reduce((a, s) => a + (s.l ?? 0), 0)
    if (streakN === 0) {
      streakIsW = sessW >= sessL
      streakN = 1
    } else {
      const isW = sessW >= sessL
      if (isW === streakIsW) streakN++
      else break
    }
  }

  // ── Shot Zones ───────────────────────────────────────────────────────────
  // Map stats to approximate court zones
  const layupMade = allStats.reduce((a, s) => a + (s.layupsMade ?? 0), 0)
  const layupAtt  = allStats.reduce((a, s) => a + (s.layupsAtt  ?? 0), 0)
  const fg2Made   = sumFGM - sumFGM3 - layupMade
  const fg2Att    = sumFGA - sumFGA3 - layupAtt
  const t3Made    = allStats.reduce((a, s) => a + (s.t3fgm ?? 0), 0)
  const t3Att     = allStats.reduce((a, s) => a + (s.t3fga ?? 0), 0)
  const wing3Made = sumFGM3 - t3Made
  const wing3Att  = sumFGA3 - t3Att

  // SVG coords (viewBox 400×230, basket at 200,210)
  const shotZones = [
    { x: 200, y: 195, made: layupMade, att: layupAtt },        // paint / layups
    { x: 200, y: 145, made: Math.max(0, fg2Made), att: Math.max(0, fg2Att) }, // mid-range
    { x:  38, y: 160, made: Math.round(t3Made / 2), att: Math.round(t3Att / 2) }, // corner 3 L
    { x: 362, y: 160, made: Math.round(t3Made / 2), att: Math.round(t3Att / 2) }, // corner 3 R
    { x: 120, y: 100, made: Math.round(wing3Made / 2), att: Math.round(wing3Att / 2) }, // wing 3 L
    { x: 280, y: 100, made: Math.round(wing3Made / 2), att: Math.round(wing3Att / 2) }, // wing 3 R
    { x: 200, y:  70, made: Math.round(wing3Made / 4), att: Math.round(wing3Att / 4) }, // top 3
  ]

  // ── Player Season Aggregates ──────────────────────────────────────────────
  interface PlayerRow {
    id: string; name: string; number: string
    wins: number; losses: number; sessCount: number
    fgm: number; fga: number; fgm3: number; fga3: number; ftm: number; fta: number
    pts: number; oreb: number; dreb: number; ast: number; stl: number; blk: number; to: number
    charges: number; nftm: number
  }

  const playerRows = useMemo<PlayerRow[]>(() => {
    const map = new Map<string, PlayerRow>()
    for (const sess of practiceSessions) {
      const sessKey = sess.id
      void sessKey
      for (const s of sess.rawStats) {
        const existing = map.get(s.playerId)
        const player   = players.get(s.playerId)
        if (!existing) {
          map.set(s.playerId, {
            id: s.playerId, name: player?.name ?? s.playerId.slice(0, 8), number: player?.number ?? '',
            wins: s.w ?? 0, losses: s.l ?? 0, sessCount: 1,
            fgm: s.fgm ?? 0, fga: s.fga ?? 0, fgm3: s.fgm3 ?? 0, fga3: s.fga3 ?? 0,
            ftm: s.ftm ?? 0, fta: s.fta ?? 0,
            pts: s.pts ?? 0, oreb: s.oreb ?? 0, dreb: s.dreb ?? 0,
            ast: s.ast ?? 0, stl: s.stl ?? 0, blk: s.blk ?? 0, to: s.to ?? 0,
            charges: s.charges ?? 0, nftm: s.nftm ?? 0,
          })
        } else {
          existing.wins    += s.w ?? 0
          existing.losses  += s.l ?? 0
          existing.sessCount++
          existing.fgm  += s.fgm  ?? 0; existing.fga  += s.fga  ?? 0
          existing.fgm3 += s.fgm3 ?? 0; existing.fga3 += s.fga3 ?? 0
          existing.ftm  += s.ftm  ?? 0; existing.fta  += s.fta  ?? 0
          existing.pts  += s.pts  ?? 0; existing.oreb += s.oreb ?? 0
          existing.dreb += s.dreb ?? 0; existing.ast  += s.ast  ?? 0
          existing.stl  += s.stl  ?? 0; existing.blk  += s.blk  ?? 0
          existing.to   += s.to   ?? 0; existing.charges += s.charges ?? 0
          existing.nftm += s.nftm ?? 0
        }
      }
    }
    return Array.from(map.values())
  }, [practiceSessions, players])

  function rowEfg(r: PlayerRow)  { return r.fga  > 0 ? (r.fgm + 0.5 * r.fgm3) / r.fga  : -1 }
  function rowFg3(r: PlayerRow)  { return r.fga3 > 0 ? r.fgm3 / r.fga3 : -1 }
  function rowFt(r: PlayerRow)   { return r.fta  > 0 ? r.ftm / r.fta : -1 }
  function rowTs(r: PlayerRow) {
    const d = 2 * r.fga + 0.44 * r.fta
    return d > 0 ? r.pts / d : -1
  }
  function rowPps(r: PlayerRow) {
    const d = r.fga + 0.44 * r.fta
    return d > 0 ? r.pts / d : -1
  }
  function rowPer(r: PlayerRow) {
    return r.pts + 0.4*r.fgm - 0.6*r.fga - 0.4*(r.fta-r.ftm) + 0.7*r.oreb + 0.3*r.dreb + r.stl + r.ast + 0.7*r.blk - 1.2*r.to
  }
  function rowCp(r: PlayerRow)  { return r.charges * 4 + r.stl * 2 + r.oreb * 1.5 }
  function rowTop(r: PlayerRow) { return r.sessCount > 0 ? r.to / r.sessCount : 0 }
  function rowRep(r: PlayerRow) { return r.sessCount > 0 ? (r.oreb + r.dreb) / r.sessCount : 0 }

  const colGetters: Record<string, (r: PlayerRow) => number> = {
    num: r => Number(r.number), name: r => 0, wl: r => r.wins - r.losses,
    efg: rowEfg, fg3: rowFg3, ft: rowFt, ts: rowTs, pps: rowPps,
    top: rowTop, rep: rowRep, nftm: r => r.nftm, per: rowPer, cp: rowCp,
  }

  const sortedRows = useMemo(() => {
    const getter = colGetters[sortCol] ?? rowCp
    return [...playerRows].sort((a, b) => {
      const diff = getter(b) - getter(a)
      return sortAsc ? -diff : diff
    })
  }, [playerRows, sortCol, sortAsc])

  // Early returns AFTER all hooks and memos
  if (isLoading) return <PageLoading />
  if (error) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 300, gap: 12, background: C.cream }}>
      <p style={{ fontWeight: 700, color: C.text }}>Could not load practice stats</p>
      <p style={{ fontSize: 13, color: C.muted }}>{error}</p>
      <button onClick={reload} style={{ padding: '8px 16px', borderRadius: 5, background: C.brand, color: '#fff', border: 'none', cursor: 'pointer', fontFamily: HDG_FONT, fontWeight: 700 }}>Retry</button>
    </div>
  )

  function handleSort(col: string) {
    if (sortCol === col) setSortAsc(a => !a)
    else { setSortCol(col); setSortAsc(false) }
  }

  function SortTH({ col, label, right }: { col: string; label: string; right?: boolean }) {
    const active = sortCol === col
    return (
      <th onClick={() => handleSort(col)}
          style={{
            fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.08em',
            color: active ? C.brand : C.muted, fontWeight: active ? 700 : 400,
            textTransform: 'uppercase', padding: '0 10px 6px 0',
            textAlign: (right ? 'right' : 'left') as any,
            borderBottom: `2px solid ${C.border}`,
            cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
          }}>
        {label} {active ? (sortAsc ? '▲' : '▼') : ''}
      </th>
    )
  }

  function fmtPct(v: number) { return v < 0 ? '—' : pct(v) }

  // Calendar breakdown
  const calendarCounts = {
    red:    chronoPractices.filter(s => s.practiceType === 'Full Contact').length,
    yellow: chronoPractices.filter(s => s.practiceType === 'Some Contact').length,
    green:  chronoPractices.filter(s => s.practiceType === 'Non-Contact').length,
    dark:   chronoPractices.filter(s => !['Full Contact','Some Contact','Non-Contact'].includes(s.practiceType)).length,
  }

  const firstDate = chronoPractices[0]?.date
  const sinceLabel = firstDate ? new Date(firstDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'

  const ppsLabel = ppsAvg >= 1.2 ? 'Above avg' : ppsAvg >= 1.0 ? 'Average range' : ppsAvg > 0 ? 'Below avg' : '—'

  return (
    <div style={{ background: C.cream, minHeight: '100vh', padding: '0 20px 32px', fontFamily: "'Instrument Sans', sans-serif" }}>

      {/* ── Header ── */}
      <div style={{ padding: '12px 0 6px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, letterSpacing: '0.15em', color: C.muted, textTransform: 'uppercase', marginBottom: 2 }}>
            Season Dashboard · {activeSeason || '—'} · Every practice, totaled for the season
          </div>
          <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(40px, 5vw, 60px)', fontWeight: 900, color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 0.95 }}>
            Practice
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10 }}>
          {/* VARSITY / JV toggle */}
          {(['varsity', 'jv'] as const).map(l => (
            <button key={l} onClick={() => setLevel(l)}
                    style={{
                      fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700,
                      letterSpacing: '0.08em', textTransform: 'uppercase',
                      padding: '6px 14px', borderRadius: 4, cursor: 'pointer',
                      border: `1px solid ${C.brand}`,
                      background: level === l ? C.brand : 'transparent',
                      color: level === l ? '#fff' : C.brand,
                    }}>
              {l.toUpperCase()}
            </button>
          ))}
          {canEdit && (
            <button onClick={() => setShowAdd(true)}
                    style={{ marginLeft: 8, fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700,
                             letterSpacing: '0.06em', padding: '6px 14px', borderRadius: 4,
                             background: C.brand, color: '#fff', border: 'none', cursor: 'pointer' }}>
              + ENTER PRACTICE
            </button>
          )}
        </div>
      </div>

      {level === 'jv' ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 200, gap: 8 }}>
          <span style={{ fontFamily: HDG_FONT, fontSize: 13, color: C.muted, letterSpacing: '0.08em' }}>NO JV DATA AVAILABLE</span>
        </div>
      ) : count === 0 ? (
        <EmptyState onAdd={canEdit ? () => setShowAdd(true) : undefined} />
      ) : (
        <>
          {/* ── KPI Row ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8, marginBottom: 12 }}>

            {/* Tile 1: Last Grade (garnet) */}
            <div style={{ background: C.brand, borderRadius: 5, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase' }}>
                Last Practice Grade
              </div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(18px, 2vw, 26px)', color: '#fff', lineHeight: 1.1, margin: '6px 0 4px' }}>
                {lastGrade != null ? `${lastGrade} · ${lastGradeInfo?.label ?? ''}` : '—'}
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)' }}>
                {lastSession ? `${lastSession.sessionName}, ${niceDate(lastSession.date).split(', ').slice(0,1)[0]} ${niceDate(lastSession.date).split(', ').slice(-1)[0]}` : '—'}
              </div>
            </div>

            {/* Tile 2: Casper Points */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>Casper Points</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(26px, 3vw, 40px)', color: C.text, lineHeight: 1 }}>
                {fmt(cpAvg, 1)}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>Season avg {fmt(cpAvg, 1)}</div>
            </div>

            {/* Tile 3: EFG% */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>EFG%</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(22px, 2.5vw, 36px)', color: C.text, lineHeight: 1 }}>
                {efgLast5 > 0 ? pct(efgLast5) : '—'}
                {efgTrend !== 0 && efgLast5 > 0 && (
                  <span style={{ fontSize: 14, marginLeft: 4, color: efgTrend > 0 ? '#16A34A' : '#DC2626' }}>
                    {efgTrend > 0 ? '▲' : '▼'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>vs last 5 practices</div>
            </div>

            {/* Tile 4: 3FG% */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>3FG%</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(22px, 2.5vw, 36px)', color: C.text, lineHeight: 1 }}>
                {fg3Last5 > 0 ? pct(fg3Last5) : '—'}
                {fg3Trend !== 0 && fg3Last5 > 0 && (
                  <span style={{ fontSize: 14, marginLeft: 4, color: fg3Trend > 0 ? '#16A34A' : '#DC2626' }}>
                    {fg3Trend > 0 ? '▲' : '▼'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>vs last 5 practices</div>
            </div>

            {/* Tile 5: TO / Practice */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>TO / Practice</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(22px, 2.5vw, 36px)', color: C.text, lineHeight: 1 }}>
                {fmt(toLast5, 1)}
                {toTrend !== 0 && (
                  <span style={{ fontSize: 14, marginLeft: 4, color: toTrend > 0 ? '#DC2626' : '#16A34A' }}>
                    {toTrend > 0 ? '▲' : '▼'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>Up is bad here</div>
            </div>

            {/* Tile 6: Live Play PPS */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>Live Play PPS</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(22px, 2.5vw, 36px)', color: C.text, lineHeight: 1 }}>
                {ppsAvg > 0 ? fmt(ppsAvg, 2) : '—'}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>{ppsLabel}</div>
            </div>
          </div>

          {/* ── Two-Column Middle ── */}
          <div style={{ display: 'grid', gridTemplateColumns: '58fr 42fr', gap: 12, marginBottom: 12 }}>

            {/* Left: Practice Level */}
            <div style={{ ...CARD, padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                  Practice Level
                </span>
              </div>
              <div style={{ fontSize: 10, color: C.muted, marginBottom: 10, fontFamily: HDG_FONT, letterSpacing: '0.04em' }}>
                Overall practice grade · 1 Reset · 3 Up and Down · 5 Championship standard
              </div>

              <LevelChart sessions={practiceSessions} />

              {/* Team record tiles */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
                {[
                  { label: 'TEAM GARNET', borderColor: C.brand, w: totalW, l: totalL },
                  { label: 'TEAM GREY',   borderColor: C.muted, w: totalL, l: totalW },
                ].map(({ label, borderColor, w, l }) => (
                  <div key={label} style={{ ...CARD, borderLeft: `3px solid ${borderColor}`, padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: borderColor, textTransform: 'uppercase', marginBottom: 2 }}>{label}</div>
                      <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 28, color: C.text, lineHeight: 1 }}>{w}-{l}</div>
                    </div>
                    <div style={{
                      fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700,
                      background: '#1F2937', color: '#fff',
                      padding: '2px 7px', borderRadius: 3, letterSpacing: '0.04em',
                    }}>
                      {streakIsW && label.includes('GARNET') ? `W${streakN}` : !streakIsW && label.includes('GREY') ? `W${streakN}` : 'L1'}
                    </div>
                  </div>
                ))}
              </div>

              {/* Season Calendar */}
              <div style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <span style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.12em', color: C.muted, textTransform: 'uppercase' }}>
                    Season Calendar · Since {sinceLabel}
                  </span>
                  <span style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 16, color: C.brand }}>
                    {count} practices so far
                  </span>
                </div>
                {/* Color bar */}
                <div style={{ display: 'flex', height: 10, borderRadius: 3, overflow: 'hidden', gap: 1 }}>
                  {chronoPractices.map((s, i) => (
                    <div key={i} style={{ flex: 1, background: typeColor(s.practiceType) }} title={s.sessionName} />
                  ))}
                </div>
                {/* Legend */}
                <div style={{ display: 'flex', gap: 16, marginTop: 8, flexWrap: 'wrap' }}>
                  {[
                    { color: '#DC2626', label: 'High intensity', n: calendarCounts.red,    tag: 'RED' },
                    { color: '#D97706', label: 'Moderate',       n: calendarCounts.yellow, tag: 'YELLOW' },
                    { color: '#16A34A', label: 'Off days',       n: calendarCounts.green,  tag: 'GREEN' },
                    { color: '#374151', label: 'Game days',      n: calendarCounts.dark,   tag: 'SHOOTAROUND' },
                  ].map(({ color, label, n, tag }) => n > 0 ? (
                    <div key={tag} style={{ display: 'flex', alignItems: 'flex-start', gap: 5 }}>
                      <div style={{ width: 10, height: 10, background: color, borderRadius: 2, marginTop: 1, flexShrink: 0 }} />
                      <div>
                        <div style={{ fontFamily: HDG_FONT, fontSize: 9, color, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{tag}</div>
                        <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 20, color: C.text, lineHeight: 1 }}>{n}</div>
                        <div style={{ fontSize: 9, color: C.muted }}>{label}</div>
                      </div>
                    </div>
                  ) : null)}
                </div>
              </div>
            </div>

            {/* Right: Shot Chart */}
            <div style={{ ...CARD, padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                  Team Shot Chart
                </span>
                <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: C.sub }}>
                  {sumFGA > 0 ? pct(sumFGM / sumFGA) : '—'} · {sumFGA} FG
                </span>
              </div>

              <CourtSVG zones={shotZones} />

              {/* Legend */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, justifyContent: 'center' }}>
                <span style={{ fontSize: 9, fontFamily: HDG_FONT, color: C.muted }}>Cold</span>
                {['#F5F0E8','#FECACA','#F87171','#EF4444','#B20000'].map((c, i) => (
                  <div key={i} style={{ width: 14, height: 8, background: c, borderRadius: 1 }} />
                ))}
                <span style={{ fontSize: 9, fontFamily: HDG_FONT, color: C.muted }}>Hot · size = volume</span>
              </div>
            </div>
          </div>

          {/* ── Season Player Stats Table ── */}
          <div style={{ ...CARD, padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Season Player Stats
              </span>
              <span style={{ fontSize: 10, color: C.muted }}>
                Click a player to see sessions · tap a column to sort · sorted by {sortCol.toUpperCase()}
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
                <thead>
                  <tr>
                    <th style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase',
                                 padding: '0 10px 6px 0', textAlign: 'left', borderBottom: `2px solid ${C.border}`, letterSpacing: '0.08em' }}>#</th>
                    <SortTH col="name" label="Player" />
                    <SortTH col="wl"   label="W-L" />
                    <SortTH col="efg"  label="EFG%" right />
                    <SortTH col="fg3"  label="3FG%" right />
                    <SortTH col="ft"   label="FT%"  right />
                    <SortTH col="ts"   label="TS%"  right />
                    <SortTH col="pps"  label="PPS"  right />
                    <SortTH col="top"  label="TO/P" right />
                    <SortTH col="rep"  label="REB/P" right />
                    <SortTH col="nftm" label="Clutch FT" right />
                    <SortTH col="per"  label="PER"  right />
                    <SortTH col="cp"   label="CP Total" right />
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map(r => {
                    const efg = rowEfg(r), fg3 = rowFg3(r), ft = rowFt(r), ts = rowTs(r)
                    const pps = rowPps(r), top = rowTop(r), rep = rowRep(r), per = rowPer(r)
                    const cp  = rowCp(r)
                    const tdS: React.CSSProperties = {
                      padding: '7px 10px 7px 0', borderBottom: `1px solid ${C.border}`,
                      fontSize: 12, color: C.text, textAlign: 'right',
                      fontFamily: NUM_FONT, fontWeight: 700,
                    }
                    return (
                      <tr key={r.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            const sess = practiceSessions.find(s => s.rawStats.some(st => st.playerId === r.id))
                            if (sess) setSelected(sess)
                          }}
                          onMouseEnter={e => e.currentTarget.style.background = C.phaseBg}
                          onMouseLeave={e => e.currentTarget.style.background = ''}>
                        <td style={{ ...tdS, textAlign: 'left', fontSize: 11, color: C.muted, fontWeight: 400, fontFamily: 'inherit' }}>{r.number}</td>
                        <td style={{ ...tdS, textAlign: 'left', color: C.brand, fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: 13 }}>{r.name}</td>
                        <td style={{ ...tdS, fontFamily: NUM_FONT }}>{r.wins}-{r.losses}</td>
                        <td style={tdS}>{fmtPct(efg)}</td>
                        <td style={tdS}>{fmtPct(fg3)}</td>
                        <td style={tdS}>{fmtPct(ft)}</td>
                        <td style={tdS}>{fmtPct(ts)}</td>
                        <td style={tdS}>{pps >= 0 ? fmt(pps, 2) : '—'}</td>
                        <td style={tdS}>{fmt(top, 1)}</td>
                        <td style={tdS}>{fmt(rep, 1)}</td>
                        <td style={tdS}>{r.nftm > 0 ? `${r.nftm} made` : '—'}</td>
                        <td style={{ ...tdS, color: perColor(per) }}>{fmt(per, 1)}</td>
                        <td style={{ ...tdS, color: C.brand, fontWeight: 900 }}>{fmt(cp, 1)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {selected && (
        <SessionDetailModal session={selected} players={players} onClose={() => setSelected(null)} />
      )}

      {showAdd && (
        <AddPracticeSessionModal
          teamId={teamId}
          players={[...players.values()].filter(p => p.isActive).sort((a, b) => Number(a.number) - Number(b.number))}
          onSaved={() => { setShowAdd(false); reload() }}
          onClose={() => setShowAdd(false)}
        />
      )}
    </div>
  )
}

function EmptyState({ onAdd }: { onAdd?: () => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 240, gap: 12 }}>
      <span style={{ fontSize: 48, color: C.muted }}>📋</span>
      <p style={{ fontFamily: HDG_FONT, fontSize: 16, fontWeight: 700, color: C.text, margin: 0, letterSpacing: '0.04em' }}>NO PRACTICE STATS YET</p>
      <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>Enter a practice session to get started</p>
      {onAdd && (
        <button onClick={onAdd}
                style={{ marginTop: 8, padding: '10px 20px', borderRadius: 5, background: C.brand,
                         color: '#fff', border: 'none', cursor: 'pointer', fontFamily: HDG_FONT,
                         fontWeight: 700, letterSpacing: '0.06em', fontSize: 12 }}>
          + ENTER PRACTICE
        </button>
      )}
    </div>
  )
}

function PageLoading() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
      <div style={{ width: 32, height: 32, border: `2px solid ${C.brand}`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
    </div>
  )
}
