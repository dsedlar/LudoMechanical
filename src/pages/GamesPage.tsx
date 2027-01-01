import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { usePlayerDashboard } from '../hooks/usePlayerDashboard'
import PlayerGames from '../components/PlayerGames'
import { useGCalendar, type GCalEvent } from '../hooks/useGCalendar'
import GameBreakdown, { TeamComparison } from '../components/GameBreakdown'
import { useMemo, useState } from 'react'
import { useGameReports, statsForGame, type GameEntry } from '../hooks/useGameReports'
import { GAME_REPORTS_URL } from '../lib/gameReports'
import type { GameStat, Player } from '../types'

// ─── Design constants ─────────────────────────────────────────────────────────
const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  phaseBg: '#EDE8DB', text: '#111827', sub: '#6B7280', muted: '#9CA3AF', dark: '#181818',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt2(n: number) { return isFinite(n) ? n.toFixed(2) : '—' }
function fmt1(n: number) { return isFinite(n) ? n.toFixed(1) : '—' }
function pct(n: number)  { return isFinite(n) ? `${Math.round(n * 100)}%` : '—' }

function shortDate(s: string) {
  if (!s) return ''
  const d = new Date(s + 'T12:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function longDate(s: string) {
  if (!s) return ''
  const d = new Date(s + 'T12:00:00')
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

// Calendar titles read "Home Game vs Name (Varsity)" or "Away Game at Name (Varsity)"
const opponentOf = (e: GCalEvent) => e.summary.replace(/\s*\([^)]*\)\s*$/, '').replace(/^.*?\b(?:vs\.?|at|@)\s+/i, '')
const isAway = (e: GCalEvent) => /away/i.test(e.site) || /^away/i.test(e.summary)
const tipOff = (time: string | null) => {
  if (!time) return 'Time TBD'
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

// ─── Hunt Kills SVG Bar Chart ─────────────────────────────────────────────────
function HuntKillsChart({ gameData }: { gameData: { kills: number; label: string }[] }) {
  const W = 220, H = 100, padL = 4, padR = 4, padT = 8, padB = 24
  const goalLine = 7
  const maxKills = Math.max(...gameData.map(g => g.kills), goalLine + 2)
  const chartH = H - padT - padB
  const chartW = W - padL - padR
  const barW = gameData.length > 0 ? Math.max(4, chartW / gameData.length - 3) : 10

  function yOf(v: number) {
    return padT + chartH - (v / maxKills) * chartH
  }

  const goalY = yOf(goalLine)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
      {/* Goal dashed line */}
      <line x1={padL} y1={goalY} x2={W - padR} y2={goalY}
            stroke="#374151" strokeWidth={1} strokeDasharray="3 2" />
      <text x={W - padR + 2} y={goalY + 3.5} fontSize={7} fill={C.muted} fontFamily={HDG_FONT}>7</text>

      {/* Bars */}
      {gameData.map((g, i) => {
        const x = padL + i * (chartW / gameData.length) + (chartW / gameData.length - barW) / 2
        const barH = (g.kills / maxKills) * chartH
        const y = padT + chartH - barH
        const fill = g.kills >= goalLine ? C.brand : C.phaseBg
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={Math.max(barH, 1)} fill={fill} rx={1} />
            {/* value label on bars meeting goal */}
            {g.kills >= goalLine && (
              <text x={x + barW / 2} y={y - 2} textAnchor="middle" fontSize={7}
                    fill={C.brand} fontFamily={NUM_FONT} fontWeight={700}>
                {g.kills}
              </text>
            )}
          </g>
        )
      })}

      {/* X-axis labels — every other game to avoid crowding */}
      {gameData.map((g, i) => {
        if (gameData.length > 6 && i % 2 !== 0) return null
        const x = padL + i * (chartW / gameData.length) + (chartW / gameData.length) / 2
        return (
          <text key={i} x={x} y={H - 4} textAnchor="middle" fontSize={6}
                fill={C.muted} fontFamily={HDG_FONT}>
            {g.label}
          </text>
        )
      })}
    </svg>
  )
}

// ─── Game Detail Modal (preserved from original) ─────────────────────────────
function GameDetailModal({ game, stats, players, onClose }: {
  game: GameEntry; stats: GameStat[]; players: Player[]; onClose: () => void
}) {
  const isWin    = game.result === 'W'
  const margin   = game.teamScore - game.oppScore
  const playerMap = Object.fromEntries(players.map(p => [p.id, p]))
  const sorted   = [...stats].sort((a, b) => b.pts - a.pts)

  const team     = game.team
  const share    = (v: number | null) => (v == null ? '—' : `${Math.round(v)}%`)

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4"
         style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
         onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="w-full md:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-xl md:rounded"
           style={{ background: C.cream }}>
        <div className="flex justify-center pt-3 pb-1 md:hidden">
          <div className="w-10 h-1 rounded-full" style={{ background: C.muted }} />
        </div>

        <div className="px-4 pb-8 space-y-4 pt-2 md:pt-4">
          {/* Score Header */}
          <div className="rounded overflow-hidden" style={{ background: C.card }}>
            <div className="flex items-center px-5 pt-5 pb-4">
              <div className="w-14 h-14 rounded flex items-center justify-center font-black text-2xl shrink-0"
                   style={{ background: isWin ? '#10B98120' : '#EF444420', color: isWin ? '#10B981' : '#EF4444', fontFamily: NUM_FONT }}>
                {game.result}
              </div>
              <div className="flex-1 flex justify-center items-baseline gap-3">
                <div className="text-center">
                  <div className="text-5xl font-black" style={{ color: C.text, fontFamily: NUM_FONT }}>{game.teamScore}</div>
                  <div className="text-xs font-bold tracking-widest" style={{ color: C.brand, fontFamily: HDG_FONT }}>VES</div>
                </div>
                <div className="text-3xl font-black" style={{ color: C.muted, fontFamily: NUM_FONT }}>–</div>
                <div className="text-center">
                  <div className="text-5xl font-black" style={{ color: C.muted, fontFamily: NUM_FONT }}>{game.oppScore}</div>
                  <div className="text-xs font-bold tracking-widest truncate max-w-20"
                       style={{ color: C.muted, fontFamily: HDG_FONT }}>
                    {game.opponent.split(' ')[0].toUpperCase()}
                  </div>
                </div>
              </div>
              <div className="w-14 text-center shrink-0">
                <div className="text-xl font-black" style={{ color: margin >= 0 ? '#34D399' : '#EF4444', fontFamily: NUM_FONT }}>
                  {margin === 0 ? 'TIE' : (margin > 0 ? `+${margin}` : margin)}
                </div>
                <div className="text-xs font-bold tracking-wider" style={{ color: C.muted, fontFamily: HDG_FONT }}>PTS</div>
              </div>
            </div>

            {/* Meta */}
            <div className="border-t px-5 py-3 flex gap-4" style={{ borderColor: C.border }}>
              <span style={{ fontFamily: HDG_FONT, fontSize: 11, color: C.sub }}>{longDate(game.date)}</span>
              {game.gameType && <span style={{ fontFamily: HDG_FONT, fontSize: 11, color: C.sub }}>{game.gameType}</span>}
            </div>

            {/* Efficiency strip */}
            <div className="border-t flex" style={{ borderColor: C.border, background: C.phaseBg }}>
              {[
                { label: 'TS%',  value: share(team.tsPct) },
                { label: 'EFG%', value: share(team.efgPct) },
                { label: 'FG%',  value: share(team.fgPct) },
                { label: '3PT%', value: share(team.tpPct) },
                { label: 'FT%',  value: share(team.ftPct) },
                { label: 'A/TO', value: fmt2(team.ato ?? NaN) },
              ].map((c, i) => (
                <div key={c.label} className="flex-1 text-center py-3 relative">
                  {i > 0 && <div className="absolute left-0 top-2 bottom-2 w-px" style={{ background: C.border }} />}
                  <div style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 15, color: C.text }}>{c.value}</div>
                  <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.08em', color: C.muted, textTransform: 'uppercase' }}>{c.label}</div>
                </div>
              ))}
            </div>
          </div>

          <TeamComparison game={game} />

          {/* Player Box Score */}
          <div className="rounded overflow-hidden" style={{ background: C.card, border: `1px solid ${C.border}` }}>
            <div className="px-4 pt-3 pb-2">
              <span style={{ fontFamily: HDG_FONT, fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.muted }}>PLAYER BOX SCORE</span>
            </div>
            <div className="overflow-x-auto border-t" style={{ borderColor: C.border }}>
              <table className="w-full" style={{ minWidth: 560, fontSize: 12, borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: C.phaseBg }}>
                    {['PLAYER','PTS','REB','AST','STL','BLK','TO','FG','3PT','FT','+/-','CP','PER'].map(h => (
                      <th key={h} style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.08em', color: C.muted,
                                          fontWeight: 400, textTransform: 'uppercase', padding: '6px 8px 6px 0',
                                          borderBottom: `1px solid ${C.border}`, textAlign: h === 'PLAYER' ? 'left' : 'center' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map(s => {
                    const p = playerMap[s.playerId]
                    const name = p ? p.name.split(' ').slice(-1)[0] : s.playerId.slice(0, 6)
                    const num  = p?.number ?? ''
                    return (
                      <tr key={s.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                        <td style={{ padding: '7px 8px 7px 0', color: C.text }}>
                          <div className="flex items-center gap-1.5">
                            {num && <span style={{ color: C.brand, fontFamily: NUM_FONT, fontWeight: 700, fontSize: 12 }}>#{num}</span>}
                            <span style={{ fontWeight: 600 }}>{name}</span>
                          </div>
                        </td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: C.text }}>{s.pts}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', color: C.sub }}>{s.oreb + s.dreb}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', color: C.sub }}>{s.ast}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', color: C.sub }}>{s.stl}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', color: C.sub }}>{s.blk}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', color: '#EF4444' }}>{s.to}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', color: C.sub, whiteSpace: 'nowrap' }}>{s.fgm}/{s.fga}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', color: C.sub, whiteSpace: 'nowrap' }}>{s.fgm3}/{s.fga3}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', color: C.sub, whiteSpace: 'nowrap' }}>{s.ftm}/{s.fta}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0',
                                     color: s.plusMinus > 0 ? '#34D399' : s.plusMinus < 0 ? '#EF4444' : C.muted,
                                     fontWeight: 600 }}>
                          {s.plusMinus > 0 ? `+${s.plusMinus}` : s.plusMinus}
                        </td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', fontFamily: NUM_FONT, fontWeight: 700, color: C.text }}>{s.cp}</td>
                        <td style={{ textAlign: 'center', padding: '7px 8px 7px 0', fontFamily: NUM_FONT, fontWeight: 700, color: C.text }}>{s.per}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <a href={`${GAME_REPORTS_URL}/games/${game.id}`} target="_blank" rel="noreferrer"
             className="block w-full py-3 rounded font-bold text-sm text-center"
             style={{ background: C.brand, color: '#fff', fontFamily: HDG_FONT }}>
            Open full report in Game Reports
          </a>
          <button onClick={onClose}
                  className="w-full py-3 rounded font-bold text-sm"
                  style={{ background: C.card, border: `1px solid ${C.border}`, color: C.muted, fontFamily: HDG_FONT }}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function GamesPage() {
  const { currentUser } = useAuth()
  return currentUser && !isStaff(currentUser.role) ? <OwnGames playerId={currentUser.linkedPlayerId ?? ''} /> : <TeamGames />
}

function OwnGames({ playerId }: { playerId: string }) {
  const { gameStats, reportGames, isLoading, error } = usePlayerDashboard(playerId)
  return (
    <div style={{ background: C.cream, minHeight: '100vh', padding: 16 }}>
      {isLoading ? <p>Loading games…</p> : error ? <p>Could not load games: {error}</p> : <PlayerGames stats={gameStats} games={reportGames} />}
    </div>
  )
}

function TeamGames() {
  const { allStats, games, players, season: activeSeason, signedIn, isLoading, error, signIn, reload } = useGameReports()
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [signInError, setSignInError] = useState<string | null>(null)

  // ── All state hooks ──────────────────────────────────────────────────────────
  const [scheduleTab, setScheduleTab] = useState<'all' | 'results' | 'upcoming'>('all')
  const [selectedGame, setSelectedGame] = useState<GameEntry | null>(null)

  // ── All derived data (before early returns) ──────────────────────────────────
  // Future games come from the team's Google Calendar; results come from Game Reports
  const calendar = useGCalendar()
  const today = new Date().toLocaleDateString('en-CA')
  const played = new Set(games.map(g => g.date))
  const upcoming = calendar.events
    .filter(e => e.type === 'Game' && /varsity/i.test(e.team) && e.date >= today && !played.has(e.date))
    .sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`))
  const next = upcoming[0]
  const calendarNote = calendar.isLoading ? 'Loading the schedule…' : calendar.error ? 'Could not load the calendar' : 'No upcoming Varsity games on the calendar'
  const seasonGames = games
  const seasonStats = allStats
  const wins   = seasonGames.filter(g => g.result === 'W').length
  const losses = seasonGames.filter(g => g.result === 'L').length

  // BRAC record
  const bracGames = seasonGames.filter(g => g.gameType === 'BRAC Conference')
  const bracW = bracGames.filter(g => g.result === 'W').length
  const bracL = bracGames.filter(g => g.result === 'L').length

  // Last game
  const lastGame = seasonGames[0] ?? null

  // Per-game kills data for chart (oldest to newest)
  const killsData = useMemo(() =>
    [...seasonGames].reverse().map(g => ({
      kills: g.kills ?? 0,
      label: shortDate(g.date),
    })),
    [seasonGames]
  )

  const killsAtGoal = killsData.filter(d => d.kills >= 7).length
  const killsAvg = killsData.length > 0
    ? killsData.reduce((a, d) => a + d.kills, 0) / killsData.length
    : 0

  // Season leaders
  const leaderData = useMemo(() => {
    const byPlayer = new Map<string, GameStat[]>()
    for (const s of seasonStats) {
      const arr = byPlayer.get(s.playerId) ?? []
      arr.push(s)
      byPlayer.set(s.playerId, arr)
    }
    const playerMap = new Map(players.map(p => [p.id, p]))

    const rows = Array.from(byPlayer.entries()).map(([id, pStats]) => {
      const gp = pStats.length
      const sum = (fn: (s: GameStat) => number) => pStats.reduce((a, s) => a + fn(s), 0)
      const pts = sum(s => s.pts), fga = sum(s => s.fga)
      const ast = sum(s => s.ast), to  = sum(s => s.to)
      const charges = sum(s => s.charges)
      const cp = sum(s => s.cp ?? 0)
      return {
        id, gp,
        name: playerMap.get(id)?.name ?? id.slice(0, 6),
        ppg: gp > 0 ? pts / gp : 0,
        pps: fga > 0 ? pts / fga : 0,
        ato: to > 0 ? ast / to : (ast > 0 ? ast : 0),
        casperPG: gp > 0 ? cp / gp : 0,
        chargesTotal: charges,
      }
    })

    const sortBy = (key: keyof typeof rows[0]) =>
      [...rows].sort((a, b) => (b[key] as number) - (a[key] as number))[0]

    const atoLeader = [...rows].filter(r => r.gp >= 3).sort((a, b) => b.ato - a.ato)[0] ?? null

    return {
      ppg:     sortBy('ppg'),
      pps:     sortBy('pps'),
      ato:     atoLeader,
      casper:  sortBy('casperPG'),
      charges: sortBy('chargesTotal'),
    }
  }, [seasonStats, players])

  // Per-game stats for the schedule table
  const gameRows = useMemo(() =>
    seasonGames.map(g => ({ game: g, kills: g.kills, pps: g.team.pps ?? NaN })),
    [seasonGames]
  )

  // Last game hero stats
  const lastPPS    = lastGame?.team.pps ?? NaN
  const lastTS     = lastGame?.team.tsPct != null ? lastGame.team.tsPct / 100 : NaN
  const lastATO    = lastGame?.team.ato ?? NaN
  const lastKills  = lastGame?.kills ?? '—'
  const lastCasper = lastGame?.team.cp ?? NaN
  const lastOreb   = lastGame?.team.oreb ?? '—'

  // Filtered schedule rows
  const filteredRows = useMemo(() => {
    if (scheduleTab === 'upcoming') return []
    if (scheduleTab === 'results')  return gameRows.filter(r => r.game.result === 'W' || r.game.result === 'L')
    return gameRows
  }, [gameRows, scheduleTab])

  // ── Early returns ────────────────────────────────────────────────────────────
  if (isLoading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 384, background: C.cream }}>
      <div style={{ width: 32, height: 32, borderRadius: '50%', border: `2px solid ${C.brand}`,
                    borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
    </div>
  )

  if (error) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  minHeight: 384, gap: 12, background: C.cream, padding: '0 20px' }}>
      <p style={{ fontFamily: HDG_FONT, fontSize: 18, color: C.text }}>Could not load games</p>
      <p style={{ fontSize: 13, color: C.sub }}>{error}</p>
      <button onClick={reload} style={{ padding: '8px 20px', borderRadius: 5, background: `${C.brand}22`, color: C.brand,
                                        fontFamily: HDG_FONT, fontSize: 13, border: 'none', cursor: 'pointer' }}>
        Retry
      </button>
    </div>
  )

  if (!signedIn) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', minHeight: '100vh', background: C.cream, padding: '64px 20px' }}>
      <form onSubmit={async e => { e.preventDefault(); setSignInError(await signIn(email, password)) }}
            style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: 24, width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 18, color: C.brand, textTransform: 'uppercase' }}>Connect Game Reports</div>
        <div style={{ fontSize: 12, color: C.sub }}>Sign in once with your Game Reports account. Games then load here automatically.</div>
        {[
          { type: 'email',    value: email,    set: setEmail,    label: 'Email',    auto: 'username' },
          { type: 'password', value: password, set: setPassword, label: 'Password', auto: 'current-password' },
        ].map(f => (
          <input key={f.type} type={f.type} value={f.value} placeholder={f.label} aria-label={f.label} autoComplete={f.auto} required
                 onChange={e => f.set(e.target.value)}
                 style={{ border: `1px solid ${C.border}`, borderRadius: 4, padding: '8px 10px', fontSize: 14, color: C.text }} />
        ))}
        {signInError && <div style={{ fontSize: 12, color: '#DC2626' }}>{signInError}</div>}
        <button type="submit" style={{ background: C.brand, color: '#fff', border: 'none', borderRadius: 5, padding: 10, fontFamily: HDG_FONT, fontWeight: 700, cursor: 'pointer' }}>Connect</button>
      </form>
    </div>
  )

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div style={{ background: C.cream, minHeight: '100vh', padding: '0 20px 40px', fontFamily: "'Instrument Sans', sans-serif" }}>

      {/* ── SECTION 1: Page Header ─────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: '14px 0 10px', gap: 12 }}>
        {/* Left: breadcrumb + title */}
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.muted, marginBottom: 2 }}>
            {activeSeason} VARSITY · HUDL · ANOVA · LUDOLYTICS GAME REPORTS
          </div>
          <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(40px, 5vw, 60px)', fontWeight: 900,
                       color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 0.9, letterSpacing: '0.02em' }}>
            GAMES
          </h1>
        </div>

        {/* Right: record boxes */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'stretch', flexShrink: 0 }}>
          {/* OVERALL — garnet bg */}
          <div style={{ background: C.brand, borderRadius: 5, padding: '10px 16px', minWidth: 72, textAlign: 'center' }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)', marginBottom: 2 }}>OVERALL</div>
            <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 36, color: '#fff', lineHeight: 1 }}>{wins}-{losses}</div>
          </div>
          {/* BRAC */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderLeft: `3px solid ${C.brand}`, borderRadius: 5, padding: '10px 16px', minWidth: 72, textAlign: 'center' }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.muted, marginBottom: 2 }}>BRAC</div>
            <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 36, color: C.text, lineHeight: 1 }}>{bracW}-{bracL}</div>
          </div>
          {/* VISAA RANK */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '10px 16px', minWidth: 90, textAlign: 'center' }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.muted, marginBottom: 2 }}>VISAA RANK</div>
            <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 36, color: C.text, lineHeight: 1 }}>—</div>
          </div>

          <a href={`${GAME_REPORTS_URL}/upload`} target="_blank" rel="noreferrer"
             style={{ background: C.brand, color: '#fff', borderRadius: 5, padding: '10px 14px', fontFamily: HDG_FONT, fontSize: 13,
                      fontWeight: 700, letterSpacing: '0.05em', alignSelf: 'flex-end', textDecoration: 'none' }}>
            + ADD GAME
          </a>
        </div>
      </div>

      {/* ── SECTION 2: Last Game Hero Card ───────────────────────────────────── */}
      {lastGame && (
        <div style={{ background: C.dark, borderRadius: 5, padding: '20px 24px', marginBottom: 14,
                      display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
          {/* Left: score + meta */}
          <div style={{ minWidth: 220 }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.muted, marginBottom: 8 }}>
              LAST GAME · {longDate(lastGame.date)}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
              <span style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(48px, 7vw, 72px)', color: '#fff', lineHeight: 1 }}>
                {lastGame.teamScore}
              </span>
              <span style={{ fontFamily: NUM_FONT, fontSize: 24, color: C.muted, lineHeight: 1 }}>vs</span>
              <span style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(48px, 7vw, 72px)', color: '#fff', lineHeight: 1 }}>
                {lastGame.oppScore}
              </span>
            </div>
            <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 15, color: '#fff', marginBottom: 8 }}>
              {lastGame.result} · VES VS {lastGame.opponent.toUpperCase()}
            </div>
            <button onClick={() => setSelectedGame(lastGame)}
                    style={{ background: 'none', border: 'none', padding: 0, fontFamily: HDG_FONT, fontSize: 12,
                             color: C.brand, cursor: 'pointer', letterSpacing: '0.05em' }}>
              Open full Game Report →
            </button>
          </div>

          {/* Right: two rows of stat tiles */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(76px, 1fr))', gap: '18px 20px', flex: '0 1 556px', minWidth: 0 }}>
            {[
              { label: 'PPS',        value: fmt2(lastPPS),               sub: 'Team' },
              { label: 'TS%',        value: pct(lastTS),                  sub: 'Team' },
              { label: 'A/TO',       value: fmt1(lastATO),                sub: 'Team' },
              { label: 'HUNT KILLS', value: String(lastKills),            sub: 'Goal 7' },
              { label: 'CASPER PTS', value: fmt1(lastCasper),             sub: 'Team' },
              { label: 'OFF REB',    value: String(lastOreb),             sub: 'Team' },
              { label: 'EFG%',       value: lastGame.team.efgPct == null ? '—' : `${Math.round(lastGame.team.efgPct)}%`, sub: 'Goal 50%' },
              { label: 'TURNOVERS',  value: String(lastGame.team.to ?? '—'), sub: 'Goal ≤ 15' },
              { label: 'TO FORCED',  value: String(lastGame.def?.forcedTo ?? '—'), sub: 'Goal 17' },
              { label: 'OPP EFG%',   value: lastGame.def ? `${Math.round(lastGame.def.oppEfg)}%` : '—', sub: 'Goal ≤ 42%' },
              { label: 'DEF REB%',   value: lastGame.def ? `${Math.round(lastGame.def.drebPct)}%` : '—', sub: 'Goal 70%' },
              { label: 'DEFLECTIONS', value: String(lastGame.def?.defl ?? '—'), sub: 'Goal 14' },
            ].map(tile => (
              <div key={tile.label} style={{ textAlign: 'center', minWidth: 0 }}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 8, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.muted, marginBottom: 4 }}>{tile.label}</div>
                <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 28, color: '#fff', lineHeight: 1 }}>{tile.value}</div>
                <div style={{ fontSize: 10, color: C.sub, marginTop: 2 }}>{tile.sub}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <GameBreakdown games={seasonGames} allStats={seasonStats} reportPlayers={players} />

      {/* ── SECTION 3: Two-column ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginBottom: 14 }}>

        {/* Left: Schedule + Results (72%) */}
        <div style={{ flex: '0 0 72%', background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, overflow: 'hidden' }}>
          {/* Card header with tabs */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px 10px' }}>
            <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 15, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              SCHEDULE + RESULTS
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['all', 'results', 'upcoming'] as const).map(tab => (
                <button key={tab} onClick={() => setScheduleTab(tab)}
                        style={{
                          padding: '4px 10px', borderRadius: 4, fontSize: 11,
                          fontFamily: HDG_FONT, fontWeight: 700, letterSpacing: '0.06em',
                          textTransform: 'uppercase', cursor: 'pointer',
                          background: scheduleTab === tab ? C.brand : 'transparent',
                          color: scheduleTab === tab ? '#fff' : C.sub,
                          border: scheduleTab === tab ? 'none' : `1px solid ${C.border}`,
                        }}>
                  {tab.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          {scheduleTab === 'upcoming' ? (
            upcoming.length === 0 ? (
              <div style={{ padding: '24px 14px', textAlign: 'center', borderTop: `1px solid ${C.border}` }}>
                <span style={{ fontFamily: HDG_FONT, fontSize: 13, color: C.muted }}>{calendarNote}</span>
              </div>
            ) : (
              <div style={{ overflowX: 'auto', borderTop: `1px solid ${C.border}` }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 440 }}>
                  <thead>
                    <tr>
                      {['DATE', 'OPPONENT', 'TIP-OFF', 'SITE'].map(h => (
                        <th key={h} style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.08em', color: C.muted, fontWeight: 400,
                          padding: '6px 12px 6px 0', paddingLeft: h === 'DATE' ? 14 : 0, textAlign: 'left', borderBottom: `2px solid ${C.border}` }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {upcoming.map(e => (
                      <tr key={e.id + e.date} style={{ borderBottom: `1px solid ${C.border}` }}>
                        <td style={{ padding: '10px 12px 10px 14px', fontFamily: HDG_FONT, fontSize: 11, color: C.sub, whiteSpace: 'nowrap' }}>{shortDate(e.date)}</td>
                        <td style={{ padding: '10px 12px 10px 0', fontSize: 12, color: C.text, fontWeight: 600 }}>{opponentOf(e)}</td>
                        <td style={{ padding: '10px 12px 10px 0', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: C.text, whiteSpace: 'nowrap' }}>{tipOff(e.time)}</td>
                        <td style={{ padding: '10px 12px 10px 0', fontFamily: HDG_FONT, fontSize: 11, color: isAway(e) ? C.sub : C.brand }}>{isAway(e) ? 'AWAY' : 'HOME'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredRows.length === 0 ? (
            <div style={{ padding: '24px 14px', textAlign: 'center', borderTop: `1px solid ${C.border}` }}>
              <span style={{ fontFamily: HDG_FONT, fontSize: 13, color: C.muted }}>No games to display</span>
            </div>
          ) : (
            <div style={{ overflowX: 'auto', borderTop: `1px solid ${C.border}` }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 440 }}>
                <thead>
                  <tr>
                    {['DATE', 'OPPONENT', 'RESULT', 'PPS', 'KILLS', 'REPORT'].map(h => (
                      <th key={h} style={{
                        fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.08em', color: C.muted,
                        fontWeight: 400, textTransform: 'uppercase', padding: '0 12px 6px 0',
                        textAlign: 'left', borderBottom: `2px solid ${C.border}`, paddingLeft: h === 'DATE' ? 14 : 0,
                      }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map(({ game, kills, pps }) => {
                    const isBrac = game.gameType === 'BRAC Conference'
                    const isW    = game.result === 'W'
                    return (
                      <tr key={game.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                        <td style={{ padding: '10px 12px 10px 14px', fontFamily: HDG_FONT, fontSize: 11, color: C.sub, whiteSpace: 'nowrap' }}>
                          {shortDate(game.date)}
                        </td>
                        <td style={{ padding: '10px 12px 10px 0', fontSize: 12, color: C.text, fontWeight: 600 }}>
                          {game.opponent}
                          {isBrac && <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, marginLeft: 4 }}>(BRAC)</span>}
                        </td>
                        <td style={{ padding: '10px 12px 10px 0' }}>
                          <span style={{
                            display: 'inline-block',
                            background: isW ? C.brand : 'transparent',
                            color: isW ? '#fff' : '#DC2626',
                            border: isW ? 'none' : '1px solid #DC2626',
                            borderRadius: 3, padding: '3px 8px',
                            fontFamily: HDG_FONT, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap',
                          }}>
                            {game.result} {game.teamScore}-{game.oppScore}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px 10px 0', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: C.text }}>
                          {fmt2(pps)}
                        </td>
                        <td style={{ padding: '10px 12px 10px 0', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13,
                                     color: (kills ?? 0) >= 7 ? C.brand : C.sub }}>
                          {kills ?? '—'}
                        </td>
                        <td style={{ padding: '10px 12px 10px 0' }}>
                          <button onClick={() => setSelectedGame(game)}
                                  style={{ background: 'none', border: 'none', padding: 0,
                                           fontFamily: HDG_FONT, fontSize: 11, color: C.brand, cursor: 'pointer' }}>
                            Game Report
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right column (28%) */}
        <div style={{ flex: '0 0 calc(28% - 7px)', display: 'flex', flexDirection: 'column', gap: 10 }}>

          {/* Hunt Kills Chart Card */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
            <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 14, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 2 }}>
              HUNT KILLS BY GAME
            </div>
            <div style={{ fontSize: 10, color: C.sub, marginBottom: 8 }}>Goal line at 7</div>
            {killsData.length > 0 ? (
              <>
                <HuntKillsChart gameData={killsData} />
                <div style={{ fontSize: 10, color: C.sub, marginTop: 6 }}>
                  {killsAtGoal} of {killsData.length} games at goal · avg {fmt1(killsAvg)}
                </div>
              </>
            ) : (
              <div style={{ fontSize: 12, color: C.muted, padding: '12px 0' }}>No game data yet</div>
            )}
          </div>

          {/* Next Game Card */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.muted, marginBottom: 6 }}>NEXT GAME</div>
            <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 18, color: C.text, marginBottom: 4 }}>
              {next ? `${isAway(next) ? 'at' : 'vs'} ${opponentOf(next)}` : 'Schedule TBD'}
            </div>
            <div style={{ fontSize: 11, color: next ? C.sub : C.muted, marginBottom: 6 }}>
              {next ? [longDate(next.date), tipOff(next.time), next.location].filter(Boolean).join(' · ') : calendarNote}
            </div>
            <div style={{ fontFamily: HDG_FONT, fontSize: 11, color: C.brand }}>Scout pending</div>
          </div>
        </div>
      </div>

      {/* ── SECTION 4: Season Leaders ─────────────────────────────────────────── */}
      {seasonGames.length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px', marginBottom: 14 }}>
          <div style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 15, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 12 }}>
            SEASON LEADERS
          </div>
          <div style={{ display: 'flex', gap: 0 }}>
            {[
              {
                label: 'POINTS PER GAME',
                value: leaderData.ppg ? fmt1(leaderData.ppg.ppg) : '—',
                name:  leaderData.ppg?.name ?? '',
              },
              {
                label: 'PPS',
                value: leaderData.pps ? fmt2(leaderData.pps.pps) : '—',
                name:  leaderData.pps?.name ?? '',
              },
              {
                label: 'A/TO RATIO',
                value: leaderData.ato ? fmt1(leaderData.ato.ato) : '—',
                name:  leaderData.ato?.name ?? 'Min 3 games',
              },
              {
                label: 'CASPER PTS / GAME',
                value: leaderData.casper ? fmt1(leaderData.casper.casperPG) : '—',
                name:  leaderData.casper?.name ?? '',
              },
              {
                label: 'CHARGES TAKEN',
                value: leaderData.charges ? String(leaderData.charges.chargesTotal) : '—',
                name:  leaderData.charges?.name ?? '',
              },
            ].map((tile, i) => (
              <div key={tile.label} style={{
                flex: 1, textAlign: 'center', padding: '0 8px',
                borderLeft: i > 0 ? `1px solid ${C.border}` : 'none',
                borderTop: `2px solid ${i === 0 ? C.brand : C.border}`,
                paddingTop: 10,
              }}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.muted, marginBottom: 4 }}>
                  {tile.label}
                </div>
                <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 36, color: C.text, lineHeight: 1, marginBottom: 4 }}>
                  {tile.value}
                </div>
                <div style={{ fontSize: 11, color: C.sub }}>
                  {tile.name ? tile.name.split(' ').slice(-1)[0] : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Modals ────────────────────────────────────────────────────────────── */}
      {selectedGame && (
        <GameDetailModal
          game={selectedGame}
          stats={statsForGame(allStats, selectedGame)}
          players={players}
          onClose={() => setSelectedGame(null)}
        />
      )}

    </div>
  )
}
