import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { useTeamPractice, PRACTICE_LEVEL_INFO, PRACTICE_TYPE_COLOR } from '../hooks/useTeamPractice'
import AddPracticeSessionModal from '../components/AddPracticeSessionModal'
import type { PracticeSession, PracticeStat, Player } from '../types'

const TEAM_ID = 'ves-basketball'

function fmt(n: number, dec = 0) { return n.toFixed(dec) }
function pct(n: number) { return `${(n * 100).toFixed(1)}%` }
function shortDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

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
  if (per >= 15) return '#15803D'
  if (per >= 10) return '#D97706'
  if (per >= 0)  return 'var(--text-muted)'
  return '#DC2626'
}

function gradePct(val: number, good: number, ok: number): string {
  if (val >= good) return '#16A34A'
  if (val >= ok)   return '#D97706'
  return '#DC2626'
}

const CARD_STYLE = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border)',
  boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
}

function LevelBadge({ level }: { level: number | null }) {
  if (!level) return null
  const info = PRACTICE_LEVEL_INFO[level]
  if (!info) return null
  return (
    <span className="text-xs font-bold px-2 py-0.5 rounded-full"
          style={{ background: info.color + '18', color: info.color }}>
      {level} · {info.label}
    </span>
  )
}

function TypeBadge({ type }: { type: string }) {
  const color = PRACTICE_TYPE_COLOR[type as keyof typeof PRACTICE_TYPE_COLOR] ?? 'var(--text-dim)'
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: color + '18', color }}>
      {type}
    </span>
  )
}

function StatTile({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded p-3" style={{ background: 'var(--bg-raised)' }}>
      <div className="text-xs font-bold tracking-wider mb-1" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif", letterSpacing: '0.08em', textTransform: 'uppercase' }}>{label}</div>
      <div className="text-lg font-black" style={{ color: color ?? 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{value}</div>
    </div>
  )
}

// ─── Team Season Averages ─────────────────────────────────────────────────────
function TeamSeasonCard({ sessions }: { sessions: PracticeSession[] }) {
  const allStats = sessions.flatMap(s => s.rawStats)
  const sessCount = sessions.length

  const totFGM  = allStats.reduce((a, s) => a + (s.fgm  ?? 0), 0)
  const totFGA  = allStats.reduce((a, s) => a + (s.fga  ?? 0), 0)
  const totFGM3 = allStats.reduce((a, s) => a + (s.fgm3 ?? 0), 0)
  const totFGA3 = allStats.reduce((a, s) => a + (s.fga3 ?? 0), 0)
  const totFTM  = allStats.reduce((a, s) => a + (s.ftm  ?? 0), 0)
  const totFTA  = allStats.reduce((a, s) => a + (s.fta  ?? 0), 0)
  const totTO   = allStats.reduce((a, s) => a + (s.to   ?? 0), 0)
  const totPts  = allStats.reduce((a, s) => a + (s.pts  ?? 0), 0)
  const totReb  = allStats.reduce((a, s) => a + (s.oreb ?? 0) + (s.dreb ?? 0), 0)
  const totAst  = allStats.reduce((a, s) => a + (s.ast  ?? 0), 0)
  const totStl  = allStats.reduce((a, s) => a + (s.stl  ?? 0), 0)

  const fgPct     = totFGA  > 0 ? totFGM  / totFGA  : 0
  const fg3Pct    = totFGA3 > 0 ? totFGM3 / totFGA3 : 0
  const ftPct     = totFTA  > 0 ? totFTM  / totFTA  : 0
  const toPerSess = sessCount > 0 ? totTO / sessCount : 0
  const ptsPerSess = sessCount > 0 ? totPts / sessCount : 0
  const rebPerSess = sessCount > 0 ? totReb / sessCount : 0
  const astPerSess = sessCount > 0 ? totAst / sessCount : 0
  const stlPerSess = sessCount > 0 ? totStl / sessCount : 0

  const perVals   = allStats.map(s => computePER(s))
  const avgPER    = perVals.length > 0 ? perVals.reduce((a, b) => a + b, 0) / perVals.length : 0
  const effortVals = allStats.map(s => s.effortRating).filter((x): x is number => x != null)
  const avgEffort  = effortVals.length > 0 ? effortVals.reduce((a, b) => a + b, 0) / effortVals.length : null
  const recentLevel = sessions.find(s => s.practiceLevel != null)?.practiceLevel ?? null
  const levelInfo   = recentLevel ? PRACTICE_LEVEL_INFO[recentLevel] : null
  const totTSDen  = allStats.reduce((a, s) => a + 2 * (s.fga ?? 0) + 0.44 * (s.fta ?? 0), 0)
  const tsVal     = totTSDen > 0 ? totPts / totTSDen : 0
  const efgVal    = totFGA   > 0 ? (totFGM + 0.5 * totFGM3) / totFGA : 0

  return (
    <div className="rounded overflow-hidden mb-4" style={CARD_STYLE}>
      <div className="px-4 py-3 border-b flex items-center justify-between"
           style={{ borderColor: 'var(--border)' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-muted)', fontFamily: "'Oswald', sans-serif" }}>
          SEASON AVERAGES
        </span>
        <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
          {sessCount} sessions
          {avgEffort != null && ` · Effort ${fmt(avgEffort, 1)}/10`}
        </span>
      </div>

      {levelInfo && (
        <div className="px-4 py-2 border-b flex items-center gap-2"
             style={{ borderColor: 'var(--border)', background: levelInfo.color + '0D' }}>
          <div className="w-2 h-2 rounded-full shrink-0" style={{ background: levelInfo.color }} />
          <span className="text-xs font-bold tracking-widest" style={{ color: levelInfo.color }}>
            LEVEL {recentLevel} — {levelInfo.label}
          </span>
          <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{levelInfo.standard}</span>
        </div>
      )}

      <div className="grid grid-cols-4 gap-2 p-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <StatTile label="FG%"     value={totFGA  > 0 ? pct(fgPct)  : '—'} color={totFGA  > 0 ? gradePct(fgPct,  0.50, 0.40) : undefined} />
        <StatTile label="3FG%"    value={totFGA3 > 0 ? pct(fg3Pct) : '—'} color={totFGA3 > 0 ? gradePct(fg3Pct, 0.35, 0.28) : undefined} />
        <StatTile label="FT%"     value={totFTA  > 0 ? pct(ftPct)  : '—'} color={totFTA  > 0 ? gradePct(ftPct,  0.70, 0.55) : undefined} />
        <StatTile label="TO/SESS" value={sessCount > 0 ? fmt(toPerSess, 1) : '—'}
                  color={sessCount > 0 ? (toPerSess <= 10 ? '#16A34A' : toPerSess <= 14 ? '#D97706' : '#DC2626') : undefined} />
      </div>

      <div className="grid grid-cols-4 gap-2 p-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <StatTile label="PTS/SESS" value={sessCount > 0 ? fmt(ptsPerSess, 1) : '—'} />
        <StatTile label="REB/SESS" value={sessCount > 0 ? fmt(rebPerSess, 1) : '—'} />
        <StatTile label="AST/SESS" value={sessCount > 0 ? fmt(astPerSess, 1) : '—'} />
        <StatTile label="STL/SESS" value={sessCount > 0 ? fmt(stlPerSess, 1) : '—'} color="#16A34A" />
      </div>

      <div className="grid grid-cols-3 gap-2 p-3">
        <StatTile label="TS%"     value={tsVal  > 0 ? pct(tsVal)  : '—'} color={tsVal  > 0 ? gradePct(tsVal,  0.60, 0.50) : undefined} />
        <StatTile label="EFG%"    value={efgVal > 0 ? pct(efgVal) : '—'} color={efgVal > 0 ? gradePct(efgVal, 0.55, 0.45) : undefined} />
        <StatTile label="AVG PER" value={perVals.length > 0 ? fmt(avgPER, 1) : '—'} color={perVals.length > 0 ? perColor(avgPER) : undefined} />
      </div>
    </div>
  )
}

// ─── Player Rankings Card ─────────────────────────────────────────────────────
interface PlayerRanking {
  playerId: string
  sessionCount: number
  wins: number
  losses: number
  toPerSess: number
  avgPer: number
}

function PlayerRankingsCard({ sessions, players }: { sessions: PracticeSession[]; players: Map<string, Player> }) {
  const rankings = useMemo<PlayerRanking[]>(() => {
    const byPlayer = new Map<string, PracticeStat[]>()
    for (const sess of sessions) {
      for (const stat of sess.rawStats) {
        const arr = byPlayer.get(stat.playerId) ?? []
        arr.push(stat)
        byPlayer.set(stat.playerId, arr)
      }
    }
    const result: PlayerRanking[] = []
    byPlayer.forEach((pStats, playerId) => {
      const wins   = pStats.reduce((a, s) => a + (s.w ?? 0), 0)
      const losses = pStats.reduce((a, s) => a + (s.l ?? 0), 0)
      const totTO  = pStats.reduce((a, s) => a + (s.to ?? 0), 0)
      const sessKeys = new Set(pStats.map(s => `${s.sessionName}|${s.date.slice(0, 10)}`))
      const sessCount = Math.max(sessKeys.size, 1)
      const avgPer = pStats.length > 0
        ? pStats.map(s => computePER(s)).reduce((a, b) => a + b, 0) / pStats.length
        : 0
      result.push({ playerId, sessionCount: sessCount, wins, losses, toPerSess: totTO / sessCount, avgPer })
    })
    return result.sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins
      if (Math.abs(b.avgPer - a.avgPer) > 0.1) return b.avgPer - a.avgPer
      return a.toPerSess - b.toPerSess
    })
  }, [sessions])

  if (rankings.length === 0) return null

  function playerName(id: string) { return players.get(id)?.name ?? id.slice(0, 8) }
  function playerNum(id: string)  { return players.get(id)?.number ?? '' }

  return (
    <div className="rounded overflow-hidden mb-4" style={CARD_STYLE}>
      <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-muted)', fontFamily: "'Oswald', sans-serif" }}>PLAYER RANKINGS</span>
      </div>

      <div className="grid px-4 py-2 text-xs font-bold tracking-wider border-b"
           style={{ gridTemplateColumns: '1fr 2.5rem 2.5rem 2.5rem 3rem 3rem', borderColor: 'var(--border)', color: 'var(--text-dim)' }}>
        <span>PLAYER</span>
        <span className="text-center">SESS</span>
        <span className="text-center">W</span>
        <span className="text-center">L</span>
        <span className="text-center">TO/S</span>
        <span className="text-center">PER</span>
      </div>

      {rankings.map((r, i) => (
        <div key={r.playerId}
             className="grid items-center px-4 py-2.5 border-b transition-colors"
             style={{ gridTemplateColumns: '1fr 2.5rem 2.5rem 2.5rem 3rem 3rem', borderColor: 'var(--border)' }}
             onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-raised)')}
             onMouseLeave={e => (e.currentTarget.style.background = '')}>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs w-4 font-bold" style={{ color: 'var(--text-dim)' }}>{i + 1}</span>
            <span className="text-xs w-5 text-center font-mono shrink-0" style={{ color: 'var(--text-dim)' }}>
              {playerNum(r.playerId)}
            </span>
            <span className="text-sm font-semibold truncate" style={{ color: 'var(--brand)' }}>
              {playerName(r.playerId)}
            </span>
          </div>
          <span className="text-center text-sm" style={{ color: 'var(--text)' }}>{r.sessionCount}</span>
          <span className="text-center text-sm font-bold" style={{ color: '#16A34A' }}>{r.wins}</span>
          <span className="text-center text-sm" style={{ color: '#DC2626' }}>{r.losses}</span>
          <span className="text-center text-sm font-semibold"
                style={{ color: r.toPerSess <= 2 ? '#16A34A' : r.toPerSess <= 4 ? '#D97706' : '#DC2626' }}>
            {fmt(r.toPerSess, 1)}
          </span>
          <span className="text-center text-sm font-bold" style={{ color: perColor(r.avgPer) }}>
            {fmt(r.avgPer, 1)}
          </span>
        </div>
      ))}
    </div>
  )
}

// ─── Session Row ──────────────────────────────────────────────────────────────
function SessionRow({ session, onClick }: { session: PracticeSession; onClick: () => void }) {
  return (
    <button onClick={onClick}
            className="w-full text-left px-4 py-3 flex items-center gap-3 transition-colors border-b"
            style={{ borderColor: 'var(--border)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-raised)')}
            onMouseLeave={e => (e.currentTarget.style.background = '')}>
      <div className="w-12 shrink-0 text-center">
        <div className="text-sm font-black" style={{ color: 'var(--text)' }}>{shortDate(session.date).split(' ')[1]}</div>
        <div className="text-xs font-medium" style={{ color: 'var(--text-dim)' }}>{shortDate(session.date).split(' ')[0]}</div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{session.sessionName}</span>
          {session.practiceLevel && <LevelBadge level={session.practiceLevel} />}
        </div>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <TypeBadge type={session.practiceType} />
          <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{session.playerCount} players</span>
          {session.teamFGPct > 0 && (
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>FG {pct(session.teamFGPct)}</span>
          )}
          {session.avgEffort != null && (
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>Effort {fmt(session.avgEffort, 1)}/10</span>
          )}
        </div>
      </div>

      <span className="text-lg shrink-0" style={{ color: 'var(--text-dim)' }}>›</span>
    </button>
  )
}

// ─── Session Detail Modal ─────────────────────────────────────────────────────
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
    return playerName(a.playerId).localeCompare(playerName(b.playerId))
  })

  function playerName(id: string) { return players.get(id)?.name ?? id.slice(0, 8) }
  function playerNum(id: string)  { return players.get(id)?.number ?? '' }

  const potdId     = session.playerOfDayId
  const potdPlayer = potdId ? players.get(potdId) : null
  const potdStat   = potdId ? session.rawStats.find(s => s.playerId === potdId) : null
  const hasBay     = session.rawStats.some(s => (s.bay ?? 0) > 0)

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.6)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-xl sm:rounded overflow-hidden"
           style={CARD_STYLE}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between gap-4"
             style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-black" style={{ color: 'var(--text)', fontFamily: 'var(--font-compressed)' }}>
                {session.sessionName.toUpperCase()}
              </h2>
              <LevelBadge level={session.practiceLevel} />
            </div>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span className="text-sm" style={{ color: 'var(--text-dim)' }}>
                {new Date(session.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
              <TypeBadge type={session.practiceType} />
              <span className="text-sm" style={{ color: 'var(--text-dim)' }}>{session.playerCount} players</span>
            </div>
          </div>
          <button onClick={onClose} className="text-2xl leading-none shrink-0" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        {/* Team summary strip */}
        <div className="px-5 py-3 grid grid-cols-3 gap-3 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
          <div className="text-center">
            <div className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>TEAM FG%</div>
            <div className="text-base font-black" style={{ color: 'var(--text)' }}>{pct(session.teamFGPct)}</div>
          </div>
          <div className="text-center">
            <div className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>TEAM FT%</div>
            <div className="text-base font-black" style={{ color: 'var(--text)' }}>{pct(session.teamFTPct)}</div>
          </div>
          <div className="text-center">
            <div className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>AVG EFFORT</div>
            <div className="text-base font-black" style={{ color: 'var(--text)' }}>
              {session.avgEffort != null ? `${fmt(session.avgEffort, 1)}/10` : '—'}
            </div>
          </div>
        </div>

        {/* POTD highlight */}
        {potdPlayer && potdStat && (
          <div className="mx-5 my-3 rounded-xl p-3 flex items-center gap-3"
               style={{ background: '#B2000010', border: '1px solid #B2000030' }}>
            <div className="text-xl">🏆</div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold tracking-widest" style={{ color: '#B20000' }}>PLAYER OF THE DAY</span>
              <div className="flex items-center gap-3 mt-0.5">
                <span className="text-sm font-black" style={{ color: 'var(--text)' }}>{potdPlayer.name}</span>
                <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
                  {potdStat.pts ?? 0} pts · {(potdStat.oreb ?? 0) + (potdStat.dreb ?? 0)} reb ·{' '}
                  {potdStat.ast ?? 0} ast
                  {potdStat.effortRating != null && ` · Effort ${potdStat.effortRating}/10`}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Player table */}
        <div className="overflow-auto flex-1">
          <table className="w-full text-sm" style={{ minWidth: hasBay ? '700px' : '600px' }}>
            <thead>
              <tr style={{ background: 'var(--bg-raised)', borderBottom: '1px solid var(--border)' }}>
                <th className="text-left px-4 py-2.5 text-xs font-bold tracking-wider sticky left-0"
                    style={{ color: 'var(--text-dim)', background: 'var(--bg-raised)' }}>PLAYER</th>
                {['PTS','REB','AST','STL','TO','FG','FT','3PT','PER'].map(h => (
                  <th key={h} className="text-center px-2 py-2.5 text-xs font-bold tracking-wider"
                      style={{ color: 'var(--text-dim)' }}>{h}</th>
                ))}
                {hasBay && (
                  <th className="text-center px-2 py-2.5 text-xs font-bold tracking-wider"
                      style={{ color: 'var(--text-dim)' }}>BAY</th>
                )}
                <th className="text-center px-2 py-2.5 text-xs font-bold tracking-wider"
                    style={{ color: 'var(--text-dim)' }}>EFT</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(stat => {
                const fgPct  = stat.fga  > 0 ? stat.fgm  / stat.fga  : 0
                const ftPct  = stat.fta  > 0 ? stat.ftm  / stat.fta  : 0
                const fg3Pct = stat.fga3 > 0 ? stat.fgm3 / stat.fga3 : 0
                const per    = computePER(stat)
                const isPoTD = stat.isPlayerOfDay
                const bayPct = (stat.bay ?? 0) > 0 ? (stat.bay! / 75) : null
                return (
                  <tr key={stat.id}
                      style={{ borderTop: '1px solid var(--border)', background: isPoTD ? '#B200000A' : undefined }}
                      onMouseEnter={e => { if (!isPoTD) e.currentTarget.style.background = 'var(--bg-raised)' }}
                      onMouseLeave={e => { e.currentTarget.style.background = isPoTD ? '#B200000A' : '' }}>
                    <td className="px-4 py-2.5 sticky left-0"
                        style={{ background: isPoTD ? '#B200000A' : 'var(--bg-card)' }}>
                      <div className="flex items-center gap-2">
                        <span className="text-xs w-5 text-center font-mono" style={{ color: 'var(--text-dim)' }}>
                          {playerNum(stat.playerId)}
                        </span>
                        <span className="font-semibold text-sm truncate max-w-[110px]" style={{ color: 'var(--brand)' }}>
                          {playerName(stat.playerId)}
                        </span>
                        {isPoTD && (
                          <span className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                                style={{ background: '#B2000018', color: '#B20000' }}>POTD</span>
                        )}
                      </div>
                    </td>
                    <td className="text-center px-2 py-2.5 font-bold" style={{ color: 'var(--text)' }}>{stat.pts ?? 0}</td>
                    <td className="text-center px-2 py-2.5" style={{ color: 'var(--text)' }}>{(stat.oreb ?? 0) + (stat.dreb ?? 0)}</td>
                    <td className="text-center px-2 py-2.5" style={{ color: 'var(--text)' }}>{stat.ast ?? 0}</td>
                    <td className="text-center px-2 py-2.5" style={{ color: 'var(--text)' }}>{stat.stl ?? 0}</td>
                    <td className="text-center px-2 py-2.5 font-semibold" style={{ color: '#DC2626' }}>{stat.to ?? 0}</td>
                    <td className="text-center px-2 py-2.5 text-xs" style={{ color: 'var(--text)' }}>
                      {stat.fga > 0 ? `${stat.fgm}/${stat.fga}` : '—'}
                      {stat.fga > 0 && <div style={{ color: 'var(--text-dim)' }}>{pct(fgPct)}</div>}
                    </td>
                    <td className="text-center px-2 py-2.5 text-xs" style={{ color: 'var(--text)' }}>
                      {stat.fta > 0 ? `${stat.ftm}/${stat.fta}` : '—'}
                      {stat.fta > 0 && <div style={{ color: 'var(--text-dim)' }}>{pct(ftPct)}</div>}
                    </td>
                    <td className="text-center px-2 py-2.5 text-xs" style={{ color: 'var(--text)' }}>
                      {stat.fga3 > 0 ? `${stat.fgm3}/${stat.fga3}` : '—'}
                      {stat.fga3 > 0 && <div style={{ color: 'var(--text-dim)' }}>{pct(fg3Pct)}</div>}
                    </td>
                    <td className="text-center px-2 py-2.5 font-bold text-xs"
                        style={{ color: perColor(per) }}>{fmt(per, 1)}</td>
                    {hasBay && (
                      <td className="text-center px-2 py-2.5 text-xs font-semibold"
                          style={{ color: bayPct != null ? gradePct(bayPct, 0.80, 0.60) : 'var(--text-dim)' }}>
                        {bayPct != null ? pct(bayPct) : '—'}
                      </td>
                    )}
                    <td className="text-center px-2 py-2.5" style={{ color: 'var(--text)' }}>
                      {stat.effortRating != null ? stat.effortRating : '—'}
                    </td>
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
  const teamId = currentUser?.teamId ?? TEAM_ID
  const canEdit = currentUser ? isStaff(currentUser.role) : false

  const { sessions, players, isLoading, error, reload } = useTeamPractice(teamId)
  const [selected, setSelected] = useState<PracticeSession | null>(null)
  const [showAdd, setShowAdd]   = useState(false)
  const [tab, setTab]           = useState<'practice' | 'shootaround'>('practice')
  const [season, setSeason]     = useState<string>('')

  if (isLoading) return <PageLoading />

  if (error) return (
    <div className="flex flex-col items-center justify-center min-h-96 gap-4">
      <span className="text-4xl">⚠️</span>
      <p className="font-bold" style={{ color: 'var(--text)' }}>Could not load practice stats</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>{error}</p>
      <button onClick={reload} className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
              style={{ background: 'var(--brand)' }}>Retry</button>
    </div>
  )

  // Derive available seasons sorted newest-first
  const allSeasons = Array.from(new Set(sessions.map(s => {
    const stat = s.rawStats[0]
    return stat?.season ?? ''
  }).filter(Boolean))).sort((a, b) => b.localeCompare(a))

  // Default to most recent season
  const activeSeason = season || allSeasons[0] || ''
  const seasonSessions = activeSeason ? sessions.filter(s => (s.rawStats[0]?.season ?? '') === activeSeason) : sessions

  const practices    = seasonSessions.filter(s => s.sessionName.toLowerCase().startsWith('practice'))
  const shootarounds = seasonSessions.filter(s => s.sessionName.toLowerCase().startsWith('shootaround'))
  const activeSessions = tab === 'practice' ? practices : shootarounds

  return (
    <div className="max-w-4xl mx-auto" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      <div className="flex items-center justify-between" style={{ padding: '12px 0 8px' }}>
        <div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0 }}>
            PRACTICE STATS
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>
            {practices.length} practices · {shootarounds.length} shootarounds
          </p>
        </div>
        <div className="flex items-center gap-2">
          {allSeasons.length > 1 && (
            <select value={activeSeason} onChange={e => setSeason(e.target.value)}
                    className="px-3 py-2 rounded-lg text-sm font-semibold outline-none"
                    style={{ background: 'var(--bg-raised)', color: 'var(--text)', border: '1px solid var(--border)' }}>
              {allSeasons.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}
          {allSeasons.length === 1 && (
            <span className="text-sm font-bold px-3 py-2 rounded-lg"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>
              {activeSeason}
            </span>
          )}
          {canEdit && (
            <button onClick={() => setShowAdd(true)}
                    className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
                    style={{ background: 'var(--brand)' }}>
              + Enter Practice
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 p-1 rounded" style={{ background: 'var(--bg-raised)', width: 'fit-content' }}>
        {(['practice', 'shootaround'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
                  className="px-4 py-1.5 rounded text-sm font-semibold transition-colors capitalize"
                  style={{
                    background: tab === t ? 'var(--bg-card)' : 'transparent',
                    color: tab === t ? 'var(--brand)' : 'var(--text-dim)',
                    boxShadow: tab === t ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  }}>
            {t === 'practice' ? `Practices (${practices.length})` : `Shootarounds (${shootarounds.length})`}
          </button>
        ))}
      </div>

      {activeSessions.length === 0 ? (
        <EmptyState onAdd={canEdit ? () => setShowAdd(true) : undefined} />
      ) : (
        <>
          <TeamSeasonCard sessions={activeSessions} />
          <PlayerRankingsCard sessions={activeSessions} players={players} />

          <div className="rounded overflow-hidden" style={CARD_STYLE}>
            <div className="px-4 py-3 border-b flex items-center justify-between"
                 style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
              <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-muted)', fontFamily: "'Oswald', sans-serif" }}>SESSION LOG</span>
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{activeSessions.length} sessions</span>
            </div>
            {activeSessions.map(s => (
              <SessionRow key={s.id} session={s} onClick={() => setSelected(s)} />
            ))}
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
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <span className="text-5xl" style={{ color: 'var(--text-dim)' }}>📋</span>
      <p className="text-lg font-bold" style={{ color: 'var(--text)' }}>No practice stats yet</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>Enter a practice session to get started</p>
      {onAdd && (
        <button onClick={onAdd} className="mt-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white"
                style={{ background: 'var(--brand)' }}>
          + Enter Practice
        </button>
      )}
    </div>
  )
}

function PageLoading() {
  return (
    <div className="flex items-center justify-center min-h-96">
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
           style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }} />
    </div>
  )
}
