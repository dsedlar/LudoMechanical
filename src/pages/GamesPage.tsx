import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTeamGames, statsForGame } from '../hooks/useTeamGames'
import { isStaff } from '../types'
import AddGameModal from '../components/AddGameModal'
import type { GameStat, Player } from '../types'
import type { GameEntry } from '../hooks/useTeamGames'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt1(n: number) { return n.toFixed(1) }
function pct(n: number)  { return `${Math.round(n * 100)}%` }
function fmtDate(s: string) {
  if (!s) return ''
  const d = new Date(s)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
}
function locationIcon(loc: string) {
  const l = loc.toLowerCase()
  if (l === 'home')    return '🏠'
  if (l === 'away')    return '🚌'
  return '📍'
}

function teamTotals(stats: GameStat[]) {
  const sum = (fn: (s: GameStat) => number) => stats.reduce((a, s) => a + fn(s), 0)
  const pts = sum(s => s.pts), reb = sum(s => s.oreb + s.dreb)
  const oreb = sum(s => s.oreb), ast = sum(s => s.ast)
  const stl  = sum(s => s.stl), blk = sum(s => s.blk), to = sum(s => s.to)
  const fgm  = sum(s => s.fgm), fga = sum(s => s.fga)
  const fgm2 = sum(s => s.fgm2), fga2 = sum(s => s.fga2)
  const fgm3 = sum(s => s.fgm3), fga3 = sum(s => s.fga3)
  const ftm  = sum(s => s.ftm),  fta  = sum(s => s.fta)
  const fgPct  = fga  > 0 ? fgm  / fga  : 0
  const fg2Pct = fga2 > 0 ? fgm2 / fga2 : 0
  const fg3Pct = fga3 > 0 ? fgm3 / fga3 : 0
  const ftPct  = fta  > 0 ? ftm  / fta  : 0
  const efgPct = fga  > 0 ? (fgm + 0.5 * fgm3) / fga : 0
  const tsDenom = 2 * fga + 0.44 * fta
  const tsPct  = tsDenom > 0 ? pts / tsDenom : 0
  const ppsPct = fga    > 0 ? pts / fga : 0
  const ato    = to > 0 ? ast / to : ast
  return { pts, reb, oreb, ast, stl, blk, to, fgm, fga, fgm2, fga2, fgm3, fga3, ftm, fta,
           fgPct, fg2Pct, fg3Pct, ftPct, efgPct, tsPct, ppsPct, ato }
}

function effColor(val: number, t1: number, t2: number) {
  if (val >= t1) return '#34D399'
  if (val >= t2) return '#F59E0B'
  return '#EF4444'
}

// ─── Season Record Card ───────────────────────────────────────────────────────
function SeasonRecordCard({ games, stats, season }: {
  games: GameEntry[]; stats: GameStat[]; season: string
}) {
  const wins   = games.filter(g => g.result === 'W').length
  const losses = games.filter(g => g.result === 'L').length
  const gp     = games.length
  if (gp === 0) return null
  const totals  = teamTotals(stats)
  const oppPPG  = games.reduce((a, g) => a + g.oppScore, 0) / gp
  const ownPPG  = games.reduce((a, g) => a + g.teamScore, 0) / gp
  const margin  = ownPPG - oppPPG

  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
      {/* W-L Header */}
      <div className="flex items-center gap-4 px-5 py-4"
           style={{ background: 'var(--bg-raised)', borderBottom: '1px solid var(--border)' }}>
        <div className="text-center">
          <div className="text-4xl font-black" style={{ color: 'var(--brand)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{wins}–{losses}</div>
          <div className="text-xs font-semibold tracking-widest mt-0.5" style={{ color: 'var(--text-dim)' }}>
            {season}
          </div>
        </div>
        <div className="w-px h-12 mx-2" style={{ background: 'var(--border)' }} />
        <div className="flex gap-5 flex-1">
          {[
            { label: 'PPG',    value: fmt1(ownPPG) },
            { label: 'OPP',    value: fmt1(oppPPG) },
            { label: 'MARGIN', value: (margin >= 0 ? '+' : '') + fmt1(margin) },
          ].map(t => (
            <div key={t.label} className="text-center">
              <div className="text-xl font-black"
                   style={{ color: t.label === 'MARGIN' ? (margin >= 0 ? '#34D399' : '#EF4444') : '#fff' }}>
                {t.value}
              </div>
              <div className="text-xs font-semibold tracking-widest" style={{ color: 'var(--text-dim)' }}>{t.label}</div>
            </div>
          ))}
        </div>
      </div>
      {/* Efficiency strip */}
      <div className="flex border-t" style={{ borderColor: 'var(--border)' }}>
        {[
          { label: 'TS%',  value: pct(totals.tsPct),              color: effColor(totals.tsPct, 0.60, 0.50) },
          { label: 'EFG%', value: pct(totals.efgPct),             color: effColor(totals.efgPct, 0.52, 0.40) },
          { label: 'FG%',  value: pct(totals.fgPct),              color: 'var(--text-muted)' },
          { label: '3PT%', value: pct(totals.fg3Pct),             color: 'var(--text-muted)' },
          { label: 'FT%',  value: pct(totals.ftPct),              color: 'var(--text-muted)' },
          { label: 'A/TO', value: fmt1(totals.ato),               color: effColor(totals.ato, 2.0, 1.0) },
        ].map((t, i) => (
          <div key={t.label} className="flex-1 text-center py-3 relative">
            {i > 0 && <div className="absolute left-0 top-2 bottom-2 w-px" style={{ background: 'var(--border)' }} />}
            <div className="font-black text-sm" style={{ color: t.color }}>{t.value}</div>
            <div className="text-xs font-semibold tracking-wider mt-0.5" style={{ color: 'var(--text-dim)' }}>{t.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Game Log Row ─────────────────────────────────────────────────────────────
function GameLogRow({ game, onClick }: { game: GameEntry; onClick: () => void }) {
  const isWin = game.result === 'W'
  return (
    <button onClick={onClick}
            className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors">
      {/* W/L Badge */}
      <div className="w-10 h-10 rounded flex items-center justify-center font-black text-lg shrink-0"
           style={{ background: isWin ? '#10B98120' : '#EF444420',
                    color: isWin ? '#10B981' : '#EF4444' }}>
        {game.result}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>vs {game.opponent}</div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{fmtDate(game.date)}</span>
          <span style={{ color: 'var(--text-dim)' }}>·</span>
          <span className="text-xs">{locationIcon(game.location)}</span>
          <span className="text-xs capitalize" style={{ color: 'var(--text-dim)' }}>{game.location.toLowerCase()}</span>
          {game.gameType && (
            <>
              <span style={{ color: 'var(--text-dim)' }}>·</span>
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{game.gameType}</span>
            </>
          )}
        </div>
      </div>

      {/* Score */}
      {(game.teamScore > 0 || game.oppScore > 0) && (
        <div className="flex items-baseline gap-1 shrink-0">
          <span className="text-lg font-black" style={{ color: 'var(--text)' }}>{game.teamScore}</span>
          <span style={{ color: 'var(--text-dim)' }}>–</span>
          <span className="text-lg font-black" style={{ color: 'var(--text-dim)' }}>{game.oppScore}</span>
        </div>
      )}

      <span style={{ color: 'var(--text-dim)', fontSize: 16 }}>›</span>
    </button>
  )
}

// ─── Game Detail Modal ────────────────────────────────────────────────────────
function GameDetailModal({ game, stats, players, onClose }: {
  game: GameEntry; stats: GameStat[]; players: Player[]; onClose: () => void
}) {
  const isWin    = game.result === 'W'
  const margin   = game.teamScore - game.oppScore
  const totals   = teamTotals(stats)
  const playerMap = Object.fromEntries(players.map(p => [p.id, p]))
  const sorted   = [...stats].sort((a, b) => b.pts - a.pts || a.playerId.localeCompare(b.playerId))

  const first = stats[0]
  const hasQ  = first && ((first.q1Team ?? 0) + (first.q2Team ?? 0) + (first.q3Team ?? 0) + (first.q4Team ?? 0)) > 0
  const hasTeamMetrics = first && (
    (first.teamPPP ?? 0) > 0 || (first.transitionPts ?? 0) > 0 ||
    (first.paintPts ?? 0) > 0 || (first.secondChancePts ?? 0) > 0
  )

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4"
         style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
         onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="w-full md:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-xl md:rounded"
           style={{ background: 'var(--bg)' }}>
        {/* Handle bar (mobile) */}
        <div className="flex justify-center pt-3 pb-1 md:hidden">
          <div className="w-10 h-1 rounded-full" style={{ background: 'var(--text-dim)' }} />
        </div>

        <div className="px-4 pb-8 space-y-4 pt-2 md:pt-4">
          {/* Score Header */}
          <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
            <div className="flex items-center px-5 pt-5 pb-4">
              {/* W/L */}
              <div className="w-14 h-14 rounded flex items-center justify-center font-black text-2xl shrink-0"
                   style={{ background: isWin ? '#10B98120' : '#EF444420',
                            color: isWin ? '#10B981' : '#EF4444' }}>
                {game.result}
              </div>
              {/* Score */}
              <div className="flex-1 flex justify-center items-baseline gap-3">
                <div className="text-center">
                  <div className="text-5xl font-black" style={{ color: 'var(--text)' }}>{game.teamScore}</div>
                  <div className="text-xs font-bold tracking-widest" style={{ color: '#B20000' }}>VES</div>
                </div>
                <div className="text-3xl font-black" style={{ color: 'var(--text-dim)' }}>–</div>
                <div className="text-center">
                  <div className="text-5xl font-black" style={{ color: 'var(--text-dim)' }}>{game.oppScore}</div>
                  <div className="text-xs font-bold tracking-widest truncate max-w-20"
                       style={{ color: 'var(--text-dim)' }}>
                    {game.opponent.split(' ')[0].toUpperCase()}
                  </div>
                </div>
              </div>
              {/* Margin */}
              <div className="w-14 text-center shrink-0">
                <div className="text-xl font-black"
                     style={{ color: margin >= 0 ? '#34D399' : '#EF4444' }}>
                  {margin === 0 ? 'TIE' : (margin > 0 ? `+${margin}` : margin)}
                </div>
                <div className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>PTS</div>
              </div>
            </div>

            {/* Quarter scores */}
            {hasQ && first && (
              <div className="border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex py-3">
                  <div className="w-12 pl-4" style={{ color: 'var(--text-dim)' }}>
                    <div className="text-xs font-bold py-1"> </div>
                    <div className="text-xs font-black" style={{ color: '#B20000' }}>VES</div>
                    <div className="text-xs font-black" style={{ color: 'var(--text-dim)' }}>OPP</div>
                  </div>
                  {(['Q1','Q2','Q3','Q4'] as const).map((q, i) => {
                    const team = [first.q1Team ?? 0, first.q2Team ?? 0, first.q3Team ?? 0, first.q4Team ?? 0][i]
                    const opp  = [first.q1Opp  ?? 0, first.q2Opp  ?? 0, first.q3Opp  ?? 0, first.q4Opp  ?? 0][i]
                    return (
                      <div key={q} className="flex-1 text-center space-y-1">
                        <div className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{q}</div>
                        <div className="text-sm font-black" style={{ color: team > opp ? '#34D399' : 'var(--text)' }}>{team}</div>
                        <div className="text-sm font-black" style={{ color: opp > team ? '#EF4444' : 'var(--text-muted)' }}>{opp}</div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Meta pills */}
          <div className="flex flex-wrap gap-2">
            {[
              { text: fmtDate(game.date) },
              { text: `${locationIcon(game.location)} ${game.location}` },
              { text: game.gameType },
              { text: `${stats.length} players` },
            ].filter(p => p.text && p.text.trim()).map(p => (
              <span key={p.text} className="text-xs font-semibold px-3 py-1.5 rounded-full"
                    style={{ background: 'var(--bg-card)', color: 'var(--text-muted)' }}>
                {p.text}
              </span>
            ))}
          </div>

          {/* Team Totals */}
          <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
            <div className="px-4 pt-3 pb-2">
              <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>TEAM BOX SCORE</span>
            </div>
            {/* Efficiency row */}
            <div className="flex border-t" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
              {[
                { label: 'TS%',  value: pct(totals.tsPct),  color: effColor(totals.tsPct, 0.60, 0.50) },
                { label: 'EFG%', value: pct(totals.efgPct), color: effColor(totals.efgPct, 0.52, 0.40) },
                { label: 'PPS',  value: totals.fga > 0 ? (totals.pts / totals.fga).toFixed(2) : '—',
                                 color: effColor(totals.fga > 0 ? totals.pts / totals.fga : 0, 1.2, 0.8) },
                { label: 'A/TO', value: fmt1(totals.ato),   color: effColor(totals.ato, 2.0, 1.0) },
              ].map((c, i) => (
                <div key={c.label} className="flex-1 text-center py-3 relative">
                  {i > 0 && <div className="absolute left-0 top-2 bottom-2 w-px" style={{ background: 'var(--border)' }} />}
                  <div className="font-black" style={{ color: c.color }}>{c.value}</div>
                  <div className="text-xs tracking-wider mt-0.5" style={{ color: 'var(--text-dim)' }}>{c.label}</div>
                </div>
              ))}
            </div>
            {/* Counting stats */}
            <div className="flex border-t" style={{ borderColor: 'var(--border)' }}>
              {[
                { label: 'PTS', value: totals.pts, red: false },
                { label: 'REB', value: totals.reb, red: false },
                { label: 'AST', value: totals.ast, red: false },
                { label: 'STL', value: totals.stl, red: false },
                { label: 'BLK', value: totals.blk, red: false },
                { label: 'TO',  value: totals.to,  red: true  },
              ].map((c, i) => (
                <div key={c.label} className="flex-1 text-center py-3 relative">
                  {i > 0 && <div className="absolute left-0 top-2 bottom-2 w-px" style={{ background: 'var(--border)' }} />}
                  <div className="font-black text-lg" style={{ color: c.red ? '#EF4444' : 'var(--text)' }}>{c.value}</div>
                  <div className="text-xs tracking-wider mt-0.5" style={{ color: 'var(--text-dim)' }}>{c.label}</div>
                </div>
              ))}
            </div>
            {/* Shooting */}
            <div className="flex border-t" style={{ borderColor: 'var(--border)' }}>
              {[
                { label: 'FG%',  value: pct(totals.fgPct),  sub: `${totals.fgm}/${totals.fga}` },
                { label: '2PT%', value: pct(totals.fg2Pct), sub: `${totals.fgm2}/${totals.fga2}` },
                { label: '3PT%', value: pct(totals.fg3Pct), sub: `${totals.fgm3}/${totals.fga3}` },
                { label: 'FT%',  value: pct(totals.ftPct),  sub: `${totals.ftm}/${totals.fta}` },
              ].map((c, i) => (
                <div key={c.label} className="flex-1 text-center py-3 relative">
                  {i > 0 && <div className="absolute left-0 top-2 bottom-2 w-px" style={{ background: 'var(--border)' }} />}
                  <div className="font-semibold" style={{ color: 'var(--text)' }}>{c.value}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{c.label}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{c.sub}</div>
                </div>
              ))}
            </div>
            {/* Team metrics if available */}
            {hasTeamMetrics && first && (
              <div className="flex border-t gap-0" style={{ borderColor: 'var(--border)' }}>
                {[
                  first.teamPPP    && { label: 'PPP',      value: (first.teamPPP ?? 0).toFixed(2) },
                  first.paintPts   && { label: 'Paint Pts', value: first.paintPts },
                  first.transitionPts && { label: 'Transition', value: first.transitionPts },
                  first.secondChancePts && { label: '2nd Chance', value: first.secondChancePts },
                ].filter(Boolean).map((c: any, _i) => (
                  <div key={c.label} className="flex-1 text-center py-3 relative">
                    <div className="font-black text-lg" style={{ color: 'var(--text)' }}>{c.value}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{c.label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Player Box Score */}
          <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
            <div className="px-4 pt-3 pb-2">
              <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>PLAYER BOX SCORE</span>
            </div>
            <div className="border-t overflow-x-auto" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full text-xs" style={{ minWidth: 580 }}>
                <thead>
                  <tr style={{ background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>
                    <th className="px-3 py-2 text-left font-semibold">PLAYER</th>
                    {['MIN','PTS','REB','AST','STL','BLK','TO','FG','3PT','FT','+/-'].map(h => (
                      <th key={h} className="px-2 py-2 text-center font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((s) => {
                    const p = playerMap[s.playerId]
                    const name = p ? p.name.split(' ').slice(-1)[0] : s.playerId.slice(0, 6)
                    const num  = p?.number ?? ''
                    return (
                      <tr key={s.id}
                          style={{ borderTopColor: 'var(--border)', borderTopWidth: 1 }}
                          className="border-t">
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {num && (
                              <span className="w-5 text-center font-black text-xs"
                                    style={{ color: '#B20000' }}>#{num}</span>
                            )}
                            <span className="font-semibold" style={{ color: 'var(--text)' }}>{name}</span>
                          </div>
                          {(s.casperAward || s.lockAward) && (
                            <div className="flex gap-1 mt-0.5">
                              {s.casperAward && <span className="text-xs" title="Casper Award">👐</span>}
                              {s.lockAward   && <span className="text-xs" title="Lock Award">🔒</span>}
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-2 text-center" style={{ color: 'var(--text-muted)' }}>{Math.round(s.minutes)}</td>
                        <td className="px-2 py-2 text-center font-bold" style={{ color: 'var(--text)' }}>{s.pts}</td>
                        <td className="px-2 py-2 text-center" style={{ color: 'var(--text-muted)' }}>{s.oreb + s.dreb}</td>
                        <td className="px-2 py-2 text-center" style={{ color: 'var(--text-muted)' }}>{s.ast}</td>
                        <td className="px-2 py-2 text-center" style={{ color: 'var(--text-muted)' }}>{s.stl}</td>
                        <td className="px-2 py-2 text-center" style={{ color: 'var(--text-muted)' }}>{s.blk}</td>
                        <td className="px-2 py-2 text-center" style={{ color: '#EF4444' }}>{s.to}</td>
                        <td className="px-2 py-2 text-center whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{s.fgm}/{s.fga}</td>
                        <td className="px-2 py-2 text-center whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{s.fgm3}/{s.fga3}</td>
                        <td className="px-2 py-2 text-center whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{s.ftm}/{s.fta}</td>
                        <td className="px-2 py-2 text-center font-semibold"
                            style={{ color: s.plusMinus > 0 ? '#34D399' : s.plusMinus < 0 ? '#EF4444' : 'var(--text-dim)' }}>
                          {s.plusMinus > 0 ? `+${s.plusMinus}` : s.plusMinus}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Close button */}
          <button onClick={onClose}
                  className="w-full py-3 rounded font-bold text-sm"
                  style={{ background: 'var(--bg-card)', color: 'var(--text-muted)' }}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── One representative stat row per game ─────────────────────────────────────
function repRowsFor(stats: GameStat[]): GameStat[] {
  const seen = new Map<string, GameStat>()
  for (const s of stats) {
    const key = `${s.date.split('T')[0]}-${s.opponent.toLowerCase().trim()}`
    if (!seen.has(key)) seen.set(key, s)
  }
  return Array.from(seen.values()).sort((a, b) => a.date.localeCompare(b.date))
}

function perScore(s: GameStat): number {
  if (s.minutes === 0) return 0
  const gp = 1
  return (
    s.pts + (s.oreb + s.dreb) + s.ast * 1.5 + s.stl * 2 + s.blk * 2 - s.to * 1.5
  ) / gp
}

// ─── Team Shooting Card ───────────────────────────────────────────────────────
function TeamShootingCard({ stats }: { stats: GameStat[] }) {
  if (stats.length === 0) return null
  const sum = (fn: (s: GameStat) => number) => stats.reduce((a, s) => a + fn(s), 0)
  const fgm = sum(s => s.fgm),  fga = sum(s => s.fga)
  const fgm2 = sum(s => s.fgm2), fga2 = sum(s => s.fga2)
  const fgm3 = sum(s => s.fgm3), fga3 = sum(s => s.fga3)
  const ftm  = sum(s => s.ftm),  fta  = sum(s => s.fta)

  const cells = [
    { label: 'FG%',  made: fgm,  att: fga,  t1: 0.45, t2: 0.38 },
    { label: '2PT%', made: fgm2, att: fga2, t1: 0.48, t2: 0.40 },
    { label: '3PT%', made: fgm3, att: fga3, t1: 0.33, t2: 0.27 },
    { label: 'FT%',  made: ftm,  att: fta,  t1: 0.70, t2: 0.55 },
  ]

  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
      <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
        <span className="text-base">🎯</span>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>TEAM SHOOTING</span>
      </div>
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        {cells.map((c, i) => {
          const val = c.att > 0 ? c.made / c.att : null
          const color = val != null ? effColor(val, c.t1, c.t2) : 'var(--text-dim)'
          return (
            <div key={c.label} className="flex-1 text-center py-4 relative">
              {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
              <div className="text-xl font-black" style={{ color: val != null ? color : 'var(--text-dim)' }}>
                {val != null ? pct(val) : '—'}
              </div>
              <div className="text-xs font-bold tracking-wider mt-0.5" style={{ color: 'var(--text-dim)' }}>{c.label}</div>
              <div className="text-xs mt-1 font-mono" style={{ color: 'var(--text-dim)' }}>
                {c.att > 0 ? `${c.made}/${c.att}` : '—'}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Quarter Averages Card ────────────────────────────────────────────────────
function QuarterAvgsCard({ stats }: { stats: GameStat[] }) {
  const reps = repRowsFor(stats).filter(s =>
    (s.q1Team ?? 0) + (s.q2Team ?? 0) + (s.q3Team ?? 0) + (s.q4Team ?? 0) > 0
  )
  if (reps.length < 2) return null

  const g = reps.length
  const avg = (fn: (s: GameStat) => number) => reps.reduce((a, s) => a + fn(s), 0) / g

  const quarters = [
    { label: 'Q1', team: avg(s => s.q1Team ?? 0), opp: avg(s => s.q1Opp ?? 0) },
    { label: 'Q2', team: avg(s => s.q2Team ?? 0), opp: avg(s => s.q2Opp ?? 0) },
    { label: 'Q3', team: avg(s => s.q3Team ?? 0), opp: avg(s => s.q3Opp ?? 0) },
    { label: 'Q4', team: avg(s => s.q4Team ?? 0), opp: avg(s => s.q4Opp ?? 0) },
  ]

  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
      <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2">
          <span className="text-base">📈</span>
          <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>QUARTER AVERAGES</span>
        </div>
        <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{g} games</span>
      </div>
      <div className="flex">
        <div className="w-12 py-3 pl-4 flex flex-col justify-around gap-3">
          <div className="text-xs font-black" style={{ color: '#B20000' }}>VES</div>
          <div className="text-xs font-black" style={{ color: 'var(--text-dim)' }}>OPP</div>
        </div>
        {quarters.map((q, i) => {
          const ahead = q.team > q.opp
          return (
            <div key={q.label} className="flex-1 text-center py-3 relative">
              {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
              <div className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>{q.label}</div>
              <div className="text-lg font-black"
                   style={{ color: ahead ? '#34D399' : q.team === q.opp ? 'var(--text-muted)' : 'var(--text)' }}>
                {fmt1(q.team)}
              </div>
              <div className="text-lg font-black mt-1"
                   style={{ color: !ahead ? '#EF4444' : 'var(--text-muted)' }}>
                {fmt1(q.opp)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Offensive Breakdown Card ─────────────────────────────────────────────────
function OffensiveBreakdownCard({ stats }: { stats: GameStat[] }) {
  const reps = repRowsFor(stats)
  if (reps.length === 0) return null

  const g = reps.length
  const transPPG  = reps.reduce((a, s) => a + (s.transitionPts   ?? 0), 0) / g
  const paintPPG  = reps.reduce((a, s) => a + (s.paintPts        ?? 0), 0) / g
  const scPPG     = reps.reduce((a, s) => a + (s.secondChancePts ?? 0), 0) / g
  const pppRows   = reps.filter(s => (s.teamPPP ?? 0) > 0)
  const pppAvg    = pppRows.length > 0 ? pppRows.reduce((a, s) => a + (s.teamPPP ?? 0), 0) / pppRows.length : 0

  if (transPPG === 0 && paintPPG === 0 && scPPG === 0 && pppAvg === 0) return null

  const tiles = [
    pppAvg    > 0 && { label: 'AVG PPP',    value: pppAvg.toFixed(2),    color: pppAvg >= 1.00 ? '#34D399' : pppAvg >= 0.90 ? '#F59E0B' : '#EF4444' },
    transPPG  > 0 && { label: 'TRANS/G',    value: fmt1(transPPG),        color: 'var(--text-muted)' },
    paintPPG  > 0 && { label: 'PAINT/G',    value: fmt1(paintPPG),        color: 'var(--text-muted)' },
    scPPG     > 0 && { label: '2ND CH/G',   value: fmt1(scPPG),           color: 'var(--text-muted)' },
  ].filter(Boolean) as { label: string; value: string; color: string }[]

  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
      <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
        <span className="text-base">⚡</span>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-muted)', fontFamily: "'Oswald', sans-serif" }}>OFFENSIVE BREAKDOWN</span>
      </div>
      <div className="flex">
        {tiles.map((t, i) => (
          <div key={t.label} className="flex-1 text-center py-4 relative">
            {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
            <div className="text-xl font-black" style={{ color: t.color }}>{t.value}</div>
            <div className="text-xs font-bold tracking-wider mt-1" style={{ color: 'var(--text-dim)' }}>{t.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Player Efficiency Rankings ───────────────────────────────────────────────
interface PlayerEff {
  playerId: string
  gp: number
  ppg: number
  rpg: number
  apg: number
  efg: number
  per: number
  avgPlusMinus: number
}

function PlayerEfficiencyCard({ stats, players }: { stats: GameStat[]; players: Player[] }) {
  const rankings = useMemo<PlayerEff[]>(() => {
    const byPlayer = new Map<string, GameStat[]>()
    for (const s of stats) {
      const arr = byPlayer.get(s.playerId) ?? []
      arr.push(s)
      byPlayer.set(s.playerId, arr)
    }

    const result: PlayerEff[] = []
    byPlayer.forEach((pStats, playerId) => {
      const gp  = pStats.length
      if (gp === 0) return
      const sum = (fn: (s: GameStat) => number) => pStats.reduce((a, s) => a + fn(s), 0)
      const fgm  = sum(s => s.fgm),  fga  = sum(s => s.fga)
      const fgm3 = sum(s => s.fgm3)
      const efg  = fga > 0 ? (fgm + 0.5 * fgm3) / fga : 0
      const perTotal = pStats.reduce((a, s) => a + perScore(s), 0)
      result.push({
        playerId,
        gp,
        ppg:          sum(s => s.pts) / gp,
        rpg:          sum(s => s.oreb + s.dreb) / gp,
        apg:          sum(s => s.ast) / gp,
        efg,
        per:          perTotal / gp,
        avgPlusMinus: sum(s => s.plusMinus) / gp,
      })
    })

    return result.sort((a, b) => b.per - a.per)
  }, [stats])

  if (rankings.length === 0) return null

  const playerMap = new Map(players.map(p => [p.id, p]))

  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
      <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-muted)', fontFamily: "'Oswald', sans-serif" }}>PLAYER EFFICIENCY</span>
      </div>

      {/* Column headers */}
      <div className="grid px-4 py-2 text-xs font-bold tracking-wider border-b"
           style={{ gridTemplateColumns: '1fr 2rem 2.5rem 2.5rem 2.5rem 3rem 3rem 3rem', borderColor: 'var(--border)', color: 'var(--text-dim)' }}>
        <span>PLAYER</span>
        <span className="text-center">GP</span>
        <span className="text-center">PPG</span>
        <span className="text-center">RPG</span>
        <span className="text-center">APG</span>
        <span className="text-center">EFG%</span>
        <span className="text-center">PER</span>
        <span className="text-center">+/-</span>
      </div>

      {rankings.map((r, i) => {
        const p = playerMap.get(r.playerId)
        const name = p ? p.name.split(' ').slice(-1)[0] : r.playerId.slice(0, 6)
        const num  = p?.number ?? ''
        return (
          <div key={r.playerId}
               className="grid items-center px-4 py-2.5 border-b last:border-0"
               style={{ gridTemplateColumns: '1fr 2rem 2.5rem 2.5rem 2.5rem 3rem 3rem 3rem', borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs w-4 font-bold" style={{ color: 'var(--text-dim)' }}>{i + 1}</span>
              {num && <span className="text-xs font-black shrink-0" style={{ color: '#B20000' }}>#{num}</span>}
              <span className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>{name}</span>
            </div>
            <span className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>{r.gp}</span>
            <span className="text-center text-sm font-bold" style={{ color: 'var(--text)' }}>{fmt1(r.ppg)}</span>
            <span className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>{fmt1(r.rpg)}</span>
            <span className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>{fmt1(r.apg)}</span>
            <span className="text-center text-sm font-semibold"
                  style={{ color: effColor(r.efg, 0.52, 0.40) }}>
              {r.efg > 0 ? pct(r.efg) : '—'}
            </span>
            <span className="text-center text-sm font-bold"
                  style={{ color: r.per >= 15 ? '#34D399' : r.per >= 10 ? '#F59E0B' : 'var(--text-muted)' }}>
              {fmt1(r.per)}
            </span>
            <span className="text-center text-sm font-semibold"
                  style={{ color: r.avgPlusMinus > 0 ? '#34D399' : r.avgPlusMinus < 0 ? '#EF4444' : 'var(--text-dim)' }}>
              {r.avgPlusMinus > 0 ? `+${fmt1(r.avgPlusMinus)}` : fmt1(r.avgPlusMinus)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function GamesPage() {
  const { currentUser } = useAuth()
  const teamId = currentUser?.teamId ?? ''
  const { allStats, games, players, seasons, isLoading, error, reload } = useTeamGames(teamId)

  const [selectedSeason, setSelectedSeason] = useState<string>('')
  const [selectedGame, setSelectedGame]     = useState<GameEntry | null>(null)
  const [showAddGame, setShowAddGame]       = useState(false)

  const activeSeason = selectedSeason || seasons[0] || ''
  const seasonGames  = games.filter(g => !activeSeason || g.season === activeSeason)
  const seasonStats  = allStats.filter(s => !activeSeason || s.season === activeSeason)
  const wins   = seasonGames.filter(g => g.result === 'W').length
  const losses = seasonGames.filter(g => g.result === 'L').length
  const canEdit = currentUser ? isStaff(currentUser.role) : false

  if (isLoading) return (
    <div className="flex items-center justify-center min-h-96">
      <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
           style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
    </div>
  )

  if (error) return (
    <div className="flex flex-col items-center justify-center min-h-96 gap-3">
      <span className="text-4xl">⚠️</span>
      <p className="font-bold" style={{ color: 'var(--text)' }}>Could not load games</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>{error}</p>
      <button onClick={reload}
              className="px-4 py-2 rounded-lg text-sm font-semibold"
              style={{ background: '#B2000022', color: '#B20000' }}>
        Retry
      </button>
    </div>
  )

  return (
    <div className="max-w-2xl mx-auto space-y-4" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      {/* Top bar */}
      <div className="flex items-center justify-between" style={{ padding: '12px 0 8px' }}>
        <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0 }}>GAMES</h1>
        {canEdit && (
          <button onClick={() => setShowAddGame(true)}
                  className="px-3 py-2 rounded text-sm font-semibold text-white"
                  style={{ background: '#3B82F6' }}>
            + Add Game
          </button>
        )}
      </div>

      {/* Season picker */}
      {seasons.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {seasons.map(s => (
            <button key={s} onClick={() => setSelectedSeason(s)}
                    className="shrink-0 px-4 py-1.5 rounded-full text-sm font-semibold"
                    style={activeSeason === s
                      ? { background: '#B20000', color: '#fff' }
                      : { background: 'var(--bg-card)', color: 'var(--text-muted)' }}>
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Season Record */}
      {seasonGames.length > 0 ? (
        <SeasonRecordCard games={seasonGames} stats={seasonStats} season={activeSeason} />
      ) : (
        <div className="rounded flex flex-col items-center justify-center py-16 gap-3"
             style={{ background: 'var(--bg-card)' }}>
          <span className="text-5xl">🏆</span>
          <p className="font-bold" style={{ color: 'var(--text)' }}>No games yet</p>
          {canEdit && (
            <p className="text-sm" style={{ color: 'var(--text-dim)' }}>
              Import Hudl stats or enter games manually
            </p>
          )}
        </div>
      )}

      {/* Additional season cards */}
      {seasonStats.length > 0 && (
        <>
          <TeamShootingCard stats={seasonStats} />
          <QuarterAvgsCard stats={seasonStats} />
          <OffensiveBreakdownCard stats={seasonStats} />
          <PlayerEfficiencyCard stats={seasonStats} players={players} />
        </>
      )}

      {/* Game Log */}
      {seasonGames.length > 0 && (
        <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)' }}>
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b"
               style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs font-bold tracking-widest uppercase"
                  style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>
              {activeSeason} · {wins}W – {losses}L
            </span>
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
              {seasonGames.length} games
            </span>
          </div>

          {/* Rows */}
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {seasonGames.map(game => (
              <div key={game.id} style={{ borderColor: 'var(--border)' }} className="border-b last:border-0">
                <GameLogRow game={game} onClick={() => setSelectedGame(game)} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Game Detail Modal */}
      {selectedGame && (
        <GameDetailModal
          game={selectedGame}
          stats={statsForGame(allStats, selectedGame)}
          players={players}
          onClose={() => setSelectedGame(null)}
        />
      )}

      {/* Add Game Modal */}
      {showAddGame && (
        <AddGameModal
          teamId={teamId}
          players={players}
          onSaved={() => { setShowAddGame(false); reload() }}
          onClose={() => setShowAddGame(false)}
        />
      )}
    </div>
  )
}
