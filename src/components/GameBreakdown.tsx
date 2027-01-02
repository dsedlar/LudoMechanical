import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { toLudoStats, statsForGame, type GameEntry } from '../hooks/useGameReports'
import TrendChart from './TrendChart'
import type { GameStat, Player } from '../types'

const HDG = "'Oswald', sans-serif", NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const BRAND = '#B20000', BORDER = '#E8E3D8', MUTED = '#9CA3AF', TEXT = '#111827', SUB = '#6B7280', GREEN = '#16A34A', RED = '#DC2626'
const card: React.CSSProperties = { background: '#fff', border: `1px solid ${BORDER}`, borderRadius: 5, padding: '14px 16px', minWidth: 0 }
const title: React.CSSProperties = { fontFamily: HDG, fontSize: 15, fontWeight: 700, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }
const label: React.CSSProperties = { fontFamily: HDG, fontSize: 9, letterSpacing: '0.1em', color: MUTED, textTransform: 'uppercase' }
const head: React.CSSProperties = { ...label, fontWeight: 400, padding: '0 0 6px 10px', borderBottom: `2px solid ${BORDER}`, textAlign: 'right', whiteSpace: 'nowrap' }
const cell: React.CSSProperties = { fontSize: 13, color: TEXT, padding: '8px 0 8px 10px', borderBottom: `1px solid ${BORDER}`, textAlign: 'right', whiteSpace: 'nowrap' }

type Value = (g: GameEntry) => number | null | undefined
interface Metric { name: string; of: Value; digits: number; unit?: string; goal?: number; low?: boolean }

const margin: Value = g => g.teamScore - g.oppScore
const POINTS: Metric = { name: 'Points', of: g => g.teamScore, digits: 1 }
const ALLOWED: Metric = { name: 'Points allowed', of: g => g.oppScore, digits: 1, low: true }
const HEADLINES: Metric[] = [
  POINTS, ALLOWED,
  { name: 'Margin', of: margin, digits: 1, goal: 0 },
  { name: 'Points per possession', of: g => (g.team.possessions ? g.team.pts / g.team.possessions : null), digits: 2, goal: 1.1 },
  { name: 'Rebounds', of: g => g.team.reb, digits: 1 },
  { name: 'Assists', of: g => g.team.ast, digits: 1 },
  { name: 'Casper points', of: g => g.team.cp, digits: 1, goal: 70 },
  { name: 'Kills', of: g => g.kills, digits: 1, goal: 6 },
]
const OFFENSE: Metric[] = [
  { name: 'eFG%', of: g => g.team.efgPct, digits: 0, unit: '%', goal: 50 },
  { name: 'Turnovers', of: g => g.team.to, digits: 1, goal: 15, low: true },
  { name: 'Off. rebound %', of: g => g.team.orebPct, digits: 0, unit: '%', goal: 33 },
  { name: 'FT rate', of: g => g.team.ftRate, digits: 2, goal: 0.35 },
]
const DEFENSE: Metric[] = [
  { name: 'Opp. eFG%', of: g => g.def?.oppEfg, digits: 0, unit: '%', goal: 42, low: true },
  { name: 'Turnovers forced', of: g => g.def?.forcedTo, digits: 1, goal: 17 },
  { name: 'Def. rebound %', of: g => g.def?.drebPct, digits: 0, unit: '%', goal: 70 },
  { name: 'Opp. FT rate', of: g => g.opp?.ftRate, digits: 2, goal: 0.35, low: true },
  { name: 'Deflections', of: g => g.def?.defl, digits: 1, goal: 14 },
]
const ALL_METRICS = [...HEADLINES, ...OFFENSE, ...DEFENSE]

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const values = (games: GameEntry[], of: Value) => games.map(of).filter((v): v is number => typeof v === 'number')
const show = (v: number | null, m: Metric) => (v == null ? '—' : `${m === HEADLINES[2] && v > 0 ? '+' : ''}${v.toFixed(m.digits)}${m.unit ?? ''}`)
const color = (v: number | null, m: Metric) => (v == null ? MUTED : m.goal == null ? TEXT : (m.low ? v <= m.goal : v >= m.goal) ? GREEN : RED)
const short = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** Season average; the arrow is the last game against the average of the games before it. */
function Tile({ metric, games, onClick, active }: { metric: Metric; games: GameEntry[]; onClick: () => void; active: boolean }) {
  const all = values(games, metric.of)
  const avg = mean(all), before = mean(all.slice(0, -1))
  const change = before == null ? 0 : all.at(-1)! - before
  const flat = Math.abs(change) < 0.5 * 10 ** -metric.digits
  return (
    <button type="button" onClick={onClick} aria-pressed={active} style={{ ...card, padding: '8px 9px', textAlign: 'left', cursor: 'pointer', borderColor: active ? BRAND : BORDER }}>
      <div style={label}>{metric.name}</div>
      <div style={{ fontFamily: NUM, fontWeight: 900, fontSize: 30, lineHeight: 1.15, color: color(avg, metric) }}>
        {show(avg, metric)}
        {!flat && <span title={`Last game ${show(all.at(-1)!, metric)} · before ${show(before, metric)}`} style={{ fontSize: 12, marginLeft: 4, color: change > 0 !== !!metric.low ? GREEN : RED }}>{change > 0 ? '▲' : '▼'}</span>}
      </div>
      <div style={{ fontSize: 10, color: MUTED }}>{metric.goal == null || metric === HEADLINES[2] ? 'Per game' : `Goal ${metric.low ? '≤ ' : ''}${metric.goal}${metric.unit ?? ''}${metric.low ? '' : '+'}`}</div>
    </button>
  )
}

const FILTERS: [string, (g: GameEntry) => boolean][] = [
  ['All games', () => true],
  ['BRAC', g => g.gameType === 'BRAC Conference'],
  ['Non-conference', g => g.gameType !== 'BRAC Conference'],
  ['Wins', g => g.result === 'W'],
  ['Losses', g => g.result === 'L'],
  ['Last 5', () => true],
]

const total = (ls: GameStat[], f: (s: GameStat) => number) => ls.reduce((a, s) => a + (f(s) || 0), 0)
const ratio = (m: number, a: number) => (a ? m / a * 100 : null)

interface Column { name: string; value: (ls: GameStat[], per: number) => number | null; digits: number; unit?: string }
const count = (name: string, f: (s: GameStat) => number, digits = 1): Column => ({ name, value: (ls, per) => total(ls, f) / per, digits })
const pct = (name: string, m: (s: GameStat) => number, a: (s: GameStat) => number): Column => ({ name, value: ls => ratio(total(ls, m), total(ls, a)), digits: 0, unit: '%' })
const COLUMNS: Column[] = [
  { name: 'G', value: ls => ls.length, digits: 0 },
  count('MIN', s => s.minutes), count('PTS', s => s.pts), count('REB', s => s.oreb + s.dreb), count('AST', s => s.ast),
  count('STL', s => s.stl), count('BLK', s => s.blk), count('TO', s => s.to), count('DEFL', s => s.deflections), count('CHG', s => s.charges),
  pct('FG%', s => s.fgm, s => s.fga), pct('3P%', s => s.fgm3, s => s.fga3), pct('FT%', s => s.ftm, s => s.fta),
  { name: 'TS%', value: ls => ratio(total(ls, s => s.pts), 2 * (total(ls, s => s.fga) + 0.44 * total(ls, s => s.fta))), digits: 0, unit: '%' },
  count('+/-', s => s.plusMinus), count('CASPER', s => s.cp ?? 0),
  { name: 'PER', value: ls => total(ls, s => s.per ?? 0) / ls.length, digits: 1 },
]

export default function GameBreakdown({ games, allStats, reportPlayers }: { games: GameEntry[]; allStats: GameStat[]; reportPlayers: Player[] }) {
  const navigate = useNavigate()
  const [filter, setFilter] = useState(FILTERS[0][0])
  const [metric, setMetric] = useState<Metric>(POINTS)
  const [totals, setTotals] = useState(false)
  const [sort, setSort] = useState('PTS')
  const [roster, setRoster] = useState<Player[]>([])

  useEffect(() => {
    supabase.from('players').select('id,name,jersey,is_active,is_alumni').then(({ data }) =>
      setRoster((data ?? []).map(p => ({ id: p.id, name: p.name, number: p.jersey, isActive: p.is_active, isAlumni: p.is_alumni }) as Player)))
  }, [])

  const dated = [...games].sort((a, b) => a.date.localeCompare(b.date))
  const shown = filter === 'Last 5' ? dated.slice(-5) : dated.filter(FILTERS.find(f => f[0] === filter)![1])
  const stats = shown.flatMap(g => statsForGame(allStats, g))
  const wins = shown.filter(g => g.result === 'W'), losses = shown.filter(g => g.result === 'L')

  const linked = toLudoStats(stats, reportPlayers, roster)
  const rows = [...new Set(stats.map(s => s.playerId))].map(jersey => {
    const mine = stats.filter(s => s.playerId === jersey)
    const id = linked[stats.indexOf(mine[0])]?.playerId
    return { jersey, id: id?.startsWith('jersey-') ? null : id, mine, name: reportPlayers.find(p => p.id === jersey)?.name ?? `#${jersey}` }
  })
  // Percentages, G and PER read the same either way; only counting columns change with Totals
  const valueOf = (c: Column, ls: GameStat[]) => c.value(ls, totals ? 1 : ls.length)
  const column = COLUMNS.find(c => c.name === sort)!
  rows.sort((a, b) => (valueOf(column, b.mine) ?? -Infinity) - (valueOf(column, a.mine) ?? -Infinity))

  const sumTeam = (f: (s: GameStat) => number) => total(stats, f)
  const per = shown.length || 1
  const shooting = [
    { name: '2-pointers', m: sumTeam(s => s.fgm2), a: sumTeam(s => s.fga2) },
    { name: '3-pointers', m: sumTeam(s => s.fgm3), a: sumTeam(s => s.fga3) },
    { name: 'Free throws', m: sumTeam(s => s.ftm), a: sumTeam(s => s.fta) },
  ]
  const scoring: [string, Value][] = [['Paint points', g => g.team.ptsInPaint], ['Transition points', g => g.team.transitionPts], ['Second-chance points', g => g.team.secondChancePts]]

  // How often each goal is met, and what happens to the result when it is
  const goals = ALL_METRICS.filter(m => m.goal != null && m.name !== 'Margin').map(m => {
    const known = shown.filter(g => typeof m.of(g) === 'number')
    const met = (g: GameEntry) => (m.low ? m.of(g)! <= m.goal! : m.of(g)! >= m.goal!)
    return { name: m.name, target: `${m.low ? '≤ ' : ''}${m.goal}${m.unit ?? ''}${m.low ? '' : '+'}`, hit: known.filter(met), missed: known.filter(g => !met(g)) }
  }).filter(g => g.hit.length + g.missed.length)
  const record = (set: GameEntry[]) => (set.length ? `${set.filter(g => g.result === 'W').length}-${set.filter(g => g.result === 'L').length}` : '—')
  const recordColor = (set: GameEntry[]) => {
    const diff = set.filter(g => g.result === 'W').length * 2 - set.length
    return !set.length ? MUTED : diff > 0 ? GREEN : diff < 0 ? RED : TEXT
  }

  const each = (f: (s: GameStat) => number) => (sumTeam(f) / per).toFixed(1)
  const fga = sumTeam(s => s.fga), turnovers = sumTeam(s => s.to)
  const extras: [string, string][] = [
    ['True shooting', fga ? `${Math.round(sumTeam(s => s.pts) / (2 * (fga + 0.44 * sumTeam(s => s.fta))) * 100)}%` : '—'],
    ['Points per shot', fga ? (sumTeam(s => s.pts) / fga).toFixed(2) : '—'],
    ['3-point share', fga ? `${Math.round(sumTeam(s => s.fga3) / fga * 100)}%` : '—'],
    ['Assist / TO', turnovers ? (sumTeam(s => s.ast) / turnovers).toFixed(2) : '—'],
    ['Steals', each(s => s.stl)], ['Blocks', each(s => s.blk)], ['Charges', each(s => s.charges)], ['Fouls', each(s => s.fouls)],
    ['Off. rebounds', each(s => s.oreb)], ['Possessions', mean(values(shown, g => g.team.possessions || null))?.toFixed(1) ?? '—'],
  ]

  const highs = ([['Points', s => s.pts], ['Rebounds', s => s.oreb + s.dreb], ['Assists', s => s.ast], ['Steals', s => s.stl], ['3s made', s => s.fgm3], ['Casper', s => s.cp ?? 0]] as [string, (s: GameStat) => number][])
    .flatMap(([name, of]) => {
      const best = stats.reduce<GameStat | null>((top, s) => (!top || of(s) > of(top) ? s : top), null)
      if (!best || !of(best)) return []
      const game = shown.find(g => best.id.startsWith(`${g.id}:`))!
      return [{ name, value: of(best), player: reportPlayers.find(p => p.id === best.playerId)?.name ?? `#${best.playerId}`, game: `${short(game.date)} · ${game.opponent}` }]
    })

  const pill = (on: boolean): React.CSSProperties => ({ fontFamily: HDG, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '5px 12px', borderRadius: 3, cursor: 'pointer',
    border: `1px solid ${on ? BRAND : BORDER}`, background: on ? BRAND : '#fff', color: on ? '#fff' : SUB })
  const tiles = (list: Metric[]) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))', gap: 6 }}>
      {list.map(m => <Tile key={m.name} metric={m} games={shown} active={metric === m} onClick={() => setMetric(m)} />)}
    </div>
  )
  const points = shown.flatMap(g => { const v = metric.of(g); return typeof v === 'number' ? [{ label: short(g.date), value: v, note: g.result }] : [] })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {FILTERS.map(([name]) => <button key={name} type="button" onClick={() => setFilter(name)} aria-pressed={filter === name} style={pill(filter === name)}>{name}</button>)}
        <span style={{ fontSize: 11, color: SUB, marginLeft: 6 }}>{shown.length} games · {wins.length}-{losses.length}</span>
      </div>

      {!shown.length ? <div style={{ ...card, fontSize: 13, color: MUTED }}>No games match.</div> : (
        <>
          {tiles(HEADLINES)}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ flex: '4 1 410px', minWidth: 0 }}><div style={title}>Offense · four factors</div>{tiles(OFFENSE)}</div>
            <div style={{ flex: '5 1 510px', minWidth: 0 }}><div style={title}>Defense</div>{tiles(DEFENSE)}</div>
          </div>

          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={title}>Game-by-game · {metric.name}</div>
              <select value={metric.name} onChange={e => setMetric(ALL_METRICS.find(m => m.name === e.target.value)!)} aria-label="Stat to chart"
                style={{ border: `1px solid ${BORDER}`, borderRadius: 4, padding: '5px 8px', fontSize: 12, background: '#fff', color: TEXT }}>
                {ALL_METRICS.map(m => <option key={m.name}>{m.name}</option>)}
              </select>
            </div>
            {points.length ? <TrendChart digits={metric.digits === 2 ? 2 : 0} height={170} points={points} /> : <div style={{ fontSize: 12, color: MUTED }}>Not recorded for these games.</div>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))', gap: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <div style={card}>
              <div style={title}>Wins vs losses</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={{ ...head, textAlign: 'left', paddingLeft: 0 }}>Per game</th><th style={head}>In {wins.length} wins</th><th style={head}>In {losses.length} losses</th></tr></thead>
                <tbody>
                  {ALL_METRICS.map(m => (
                    <tr key={m.name}>
                      <td style={{ ...cell, textAlign: 'left', paddingLeft: 0 }}>{m.name}</td>
                      {[wins, losses].map((set, i) => { const v = mean(values(set, m.of)); return <td key={i} style={{ ...cell, fontFamily: NUM, fontSize: 16, fontWeight: 700 }}>{show(v, m)}</td> })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={card}>
              <div style={title}>Best single games</div>
              {highs.map(h => (
                <div key={h.name} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '5px 0', borderBottom: `1px solid ${BORDER}`, fontSize: 13 }}>
                  <span style={{ width: 78, ...label }}>{h.name}</span>
                  <span style={{ width: 44, fontFamily: NUM, fontSize: 20, fontWeight: 900, color: BRAND }}>{h.value}</span>
                  <span style={{ fontWeight: 700 }}>{h.player}</span>
                  <span style={{ marginLeft: 'auto', color: SUB, fontSize: 11, textAlign: 'right' }}>{h.game}</span>
                </div>
              ))}
            </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <div style={card}>
              <div style={title}>Shooting &amp; scoring</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={{ ...head, textAlign: 'left', paddingLeft: 0 }}>Shot</th><th style={head}>Made-att</th><th style={head}>Att / game</th><th style={head}>Make %</th></tr></thead>
                <tbody>
                  {shooting.map(s => (
                    <tr key={s.name}>
                      <td style={{ ...cell, textAlign: 'left', paddingLeft: 0 }}>{s.name}</td>
                      <td style={{ ...cell, color: SUB }}>{s.m}-{s.a}</td>
                      <td style={cell}>{(s.a / per).toFixed(1)}</td>
                      <td style={{ ...cell, fontFamily: NUM, fontSize: 18, fontWeight: 900 }}>{s.a ? `${Math.round(s.m / s.a * 100)}%` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 14 }}>
                {scoring.map(([name, of]) => (
                  <div key={name}>
                    <div style={label}>{name}</div>
                    <div style={{ fontFamily: NUM, fontSize: 28, fontWeight: 900, color: TEXT }}>{mean(values(shown, of))?.toFixed(1) ?? '—'}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={card}>
              <div style={title}>Our record when we hit the goal</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={{ ...head, textAlign: 'left', paddingLeft: 0 }}>Goal</th><th style={head}>Games hit</th><th style={head}>Record when hit</th><th style={head}>When missed</th></tr></thead>
                <tbody>
                  {goals.map(g => (
                    <tr key={g.name}>
                      <td style={{ ...cell, textAlign: 'left', paddingLeft: 0 }}>{g.name} <span style={{ color: MUTED, fontSize: 11 }}>{g.target}</span></td>
                      <td style={{ ...cell, color: SUB }}>{g.hit.length} of {g.hit.length + g.missed.length}</td>
                      <td style={{ ...cell, fontFamily: NUM, fontSize: 17, fontWeight: 900, color: recordColor(g.hit) }}>{record(g.hit)}</td>
                      <td style={{ ...cell, fontFamily: NUM, fontSize: 17, fontWeight: 900, color: recordColor(g.missed) }}>{record(g.missed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={card}>
              <div style={title}>More team numbers</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(90px, calc((100% - 40px) / 5)), 1fr))', gap: 10 }}>
                {extras.map(([name, value]) => (
                  <div key={name}>
                    <div style={label}>{name}</div>
                    <div style={{ fontFamily: NUM, fontSize: 26, fontWeight: 400, color: TEXT }}>{value}</div>
                  </div>
                ))}
              </div>
            </div>

            </div>
          </div>

          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={title}>Player stats</div>
              <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
                {[false, true].map(t => <button key={String(t)} type="button" onClick={() => setTotals(t)} aria-pressed={totals === t} style={pill(totals === t)}>{t ? 'Totals' : 'Per game'}</button>)}
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ ...head, textAlign: 'left', paddingLeft: 0 }}>Player</th>
                    {COLUMNS.map(c => (
                      <th key={c.name} style={{ ...head, cursor: 'pointer', color: sort === c.name ? BRAND : MUTED }} onClick={() => setSort(c.name)}
                        aria-sort={sort === c.name ? 'descending' : undefined}>{c.name}{sort === c.name && ' ▾'}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.jersey} onClick={() => r.id && navigate(`/player/${r.id}`)} style={{ cursor: r.id ? 'pointer' : 'default' }}>
                      <td style={{ ...cell, textAlign: 'left', paddingLeft: 0, fontWeight: 700 }}>{r.name}</td>
                      {COLUMNS.map(c => {
                        const v = valueOf(c, r.mine)
                        const whole = c.name === 'G' || (totals && !c.unit && c.name !== 'PER' && c.name !== 'CASPER')
                        return <td key={c.name} style={{ ...cell, fontWeight: sort === c.name ? 700 : 400 }}>{v == null ? '—' : `${v.toFixed(whole ? 0 : c.digits)}${c.unit ?? ''}`}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: 10, color: MUTED, margin: '8px 0 0' }}>Click a column to sort, or a player to open their profile.</p>
          </div>
        </>
      )}
    </div>
  )
}

/** One game, side by side. */
export function TeamComparison({ game }: { game: GameEntry }) {
  const them = game.opp
  if (!them) return null
  const us = game.team
  const n = (v: number | null | undefined, d = 0, unit = '') => (v == null ? '—' : `${v.toFixed(d)}${unit}`)
  // [name, our number, their number, lower is better]
  const rows: [string, number | null | undefined, number | null | undefined, number, string, boolean?][] = [
    ['eFG%', us.efgPct, them.efgPct, 0, '%'], ['FG%', us.fgPct, them.fgPct, 0, '%'], ['3P%', us.tpPct, them.tpPct, 0, '%'], ['FT%', us.ftPct, them.ftPct, 0, '%'],
    ['Points per possession', us.possessions ? us.pts / us.possessions : null, them.possessions ? them.pts / them.possessions : null, 2, ''],
    ['Rebounds', us.reb, them.reb, 0, ''], ['Off. rebounds', us.oreb, them.oreb, 0, ''], ['Assists', us.ast, them.ast, 0, ''],
    ['Turnovers', us.to, them.to, 0, '', true], ['Paint points', us.ptsInPaint, them.ptsInPaint, 0, ''],
    ['Transition points', us.transitionPts, them.transitionPts, 0, ''], ['Second-chance points', us.secondChancePts, them.secondChancePts, 0, ''],
  ]
  const side = (v: number | null | undefined, other: number | null | undefined, low?: boolean): React.CSSProperties => ({
    fontFamily: NUM, fontSize: 18, fontWeight: 900, width: 80,
    color: v != null && other != null && v !== other && (v > other) !== !!low ? GREEN : TEXT,
  })
  return (
    <div style={card}>
      <div style={title}>Team comparison</div>
      {rows.map(([name, a, b, d, unit, low]) => (
        <div key={name} style={{ display: 'flex', alignItems: 'center', padding: '4px 0', borderBottom: `1px solid ${BORDER}` }}>
          <span style={side(a, b, low)}>{n(a, d, unit)}</span>
          <span style={{ ...label, flex: 1, textAlign: 'center' }}>{name}</span>
          <span style={{ ...side(b, a, low), textAlign: 'right' }}>{n(b, d, unit)}</span>
        </div>
      ))}
      <div style={{ display: 'flex', justifyContent: 'space-between', ...label, paddingTop: 6 }}><span>VES</span><span>{game.opponent}</span></div>
    </div>
  )
}
