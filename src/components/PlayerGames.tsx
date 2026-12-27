import { useState } from 'react'
import { gamePer, type GameEntry } from '../hooks/useGameReports'
import type { GameStat } from '../types'
import { shortDay } from '../lib/strength'
import { C, NUM, HDG, card, title, small, RangeBars } from './PlayerOverview'
import TrendChart from './TrendChart'

const sum = (g: GameStat[], f: (s: GameStat) => number) => g.reduce((a, s) => a + f(s), 0)
const div = (a: number, b: number) => (b ? a / b : null)
const avg = (g: GameStat[], f: (s: GameStat) => number) => div(sum(g, f), g.length)
const num = (v: number | null, d = 1) => (v == null ? '—' : v.toFixed(d))
const pc = (v: number | null) => (v == null ? '—' : `${Math.round(v * 100)}%`)
const signed = (v: number | null, d = 0) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(d)}`)

/** Shooting and ball-care rates from totals, so big games weigh what they should. */
function rates(g: GameStat[]) {
  const pts = sum(g, s => s.pts), fga = sum(g, s => s.fga), fta = sum(g, s => s.fta)
  return {
    fg: div(sum(g, s => s.fgm), fga), two: div(sum(g, s => s.fgm2), sum(g, s => s.fga2)),
    three: div(sum(g, s => s.fgm3), sum(g, s => s.fga3)), ft: div(sum(g, s => s.ftm), fta),
    efg: div(sum(g, s => s.fgm) + 0.5 * sum(g, s => s.fgm3), fga),
    ts: div(pts, 2 * (fga + 0.44 * fta)), pps: div(pts, fga),
    ato: div(sum(g, s => s.ast), sum(g, s => s.to)),
  }
}

const TRENDS = [
  { label: 'Points', digits: 0, value: (s: GameStat) => s.pts },
  { label: 'PER', digits: 1, value: gamePer },
  { label: 'TS%', digits: 0, value: (s: GameStat) => (rates([s]).ts ?? 0) * 100 },
  { label: 'Rebounds', digits: 0, value: (s: GameStat) => s.oreb + s.dreb },
  { label: 'Assists', digits: 0, value: (s: GameStat) => s.ast },
  { label: 'Turnovers', digits: 0, value: (s: GameStat) => s.to },
  { label: '+/-', digits: 0, value: (s: GameStat) => s.plusMinus ?? 0 },
  { label: 'Minutes', digits: 0, value: (s: GameStat) => s.minutes ?? 0 },
]

/** One column of the game log. `of` reads a single game; `over` summarizes several. */
const COLUMNS: { label: string; of: (s: GameStat) => string; over: (g: GameStat[]) => string }[] = [
  count('MIN', s => s.minutes ?? 0), count('PTS', s => s.pts),
  made('FG', s => s.fgm, s => s.fga), made('2PT', s => s.fgm2, s => s.fga2),
  made('3PT', s => s.fgm3, s => s.fga3), made('FT', s => s.ftm, s => s.fta),
  { label: 'eFG%', of: s => pc(rates([s]).efg), over: g => pc(rates(g).efg) },
  { label: 'TS%', of: s => pc(rates([s]).ts), over: g => pc(rates(g).ts) },
  { label: 'PPS', of: s => num(rates([s]).pps, 2), over: g => num(rates(g).pps, 2) },
  count('OREB', s => s.oreb), count('DREB', s => s.dreb), count('REB', s => s.oreb + s.dreb),
  count('AST', s => s.ast), count('TO', s => s.to),
  { label: 'A/TO', of: s => num(rates([s]).ato), over: g => num(rates(g).ato) },
  count('STL', s => s.stl), count('BLK', s => s.blk), count('DEFL', s => s.deflections ?? 0),
  count('CHG', s => s.charges ?? 0), count('PF', s => s.fouls ?? 0),
  { label: '+/-', of: s => signed(s.plusMinus ?? 0), over: g => signed(avg(g, s => s.plusMinus ?? 0), 1) },
  count('CP', s => s.cp ?? 0),
  { label: 'PER', of: s => gamePer(s).toFixed(1), over: g => num(avg(g, gamePer)) },
]

function count(label: string, f: (s: GameStat) => number) {
  return { label, of: (s: GameStat) => String(f(s)), over: (g: GameStat[]) => num(avg(g, f)) }
}
function made(label: string, m: (s: GameStat) => number, a: (s: GameStat) => number) {
  return {
    label, of: (s: GameStat) => `${m(s)}-${a(s)}`,
    over: (g: GameStat[]) => `${num(avg(g, m))}-${num(avg(g, a))}`,
  }
}

const cell: React.CSSProperties = { padding: '7px 9px', textAlign: 'right', whiteSpace: 'nowrap' }
const stick: React.CSSProperties = { ...cell, textAlign: 'left', position: 'sticky', left: 0, background: C.card, borderRight: `1px solid ${C.border}` }
const head: React.CSSProperties = { ...cell, fontSize: 9, letterSpacing: '0.08em', color: C.sub, borderBottom: `1px solid ${C.brand}` }

export default function PlayerGames({ stats, games }: { stats: GameStat[]; games: GameEntry[] }) {
  const [filter, setFilter] = useState('All games')
  const [trend, setTrend] = useState('Points')

  const all = [...stats].sort((a, b) => b.date.localeCompare(a.date))
  const sets: Record<string, GameStat[]> = {
    'All games': all,
    'Last 5': all.slice(0, 5),
    'Wins': all.filter(s => s.result === 'W'),
    'Losses': all.filter(s => s.result === 'L'),
    'Conference': all.filter(s => s.gameType === 'BRAC Conference'),
    'Non-conference': all.filter(s => s.gameType !== 'BRAC Conference'),
  }
  if (!all.length) return <div style={card}><p style={small}>No game stats this season.</p></div>

  const shown = sets[filter]
  const r = rates(shown)
  const oldest = [...shown].reverse()
  const wins = shown.filter(s => s.result === 'W').length
  const minutes = sum(shown, s => s.minutes ?? 0)
  const per32 = (f: (s: GameStat) => number) => num(minutes ? sum(shown, f) / minutes * 32 : null)

  const perNow = avg(shown, gamePer)
  const perStart = filter === 'All games' && shown.length >= 6 ? avg(oldest.slice(0, 3), gamePer) : null
  const kpis = [
    { label: 'POINTS / GAME', value: num(avg(shown, s => s.pts)), sub: `High ${Math.max(0, ...shown.map(s => s.pts))}` },
    { label: 'REBOUNDS / GAME', value: num(avg(shown, s => s.oreb + s.dreb)), sub: `${num(avg(shown, s => s.oreb))} off · ${num(avg(shown, s => s.dreb))} def` },
    { label: 'ASSISTS / GAME', value: num(avg(shown, s => s.ast)), sub: `${num(avg(shown, s => s.to))} turnovers` },
    { label: 'PER', value: num(perNow), sub: perStart != null && perNow != null ? `${signed(perNow - perStart, 1)} since the first three` : `${num(avg(shown, s => s.minutes ?? 0))} minutes a game` },
  ]

  // Share of the team's totals, only for games that have a team line
  const byId = new Map(games.map(g => [g.id, g]))
  const paired = shown.flatMap(s => { const g = byId.get(s.id.split(':')[0]); return g ? [{ s, t: g.team }] : [] })
  const share = (mine: (s: GameStat) => number, team: (t: GameEntry['team']) => number) =>
    div(paired.reduce((a, p) => a + mine(p.s), 0), paired.reduce((a, p) => a + (team(p.t) ?? 0), 0))
  const shares = [
    ['Points', share(s => s.pts, t => t.pts)],
    ['Shots taken', share(s => s.fga, t => t.fga)],
    ['Rebounds', share(s => s.oreb + s.dreb, t => t.reb)],
    ['Assists', share(s => s.ast, t => t.ast)],
    ['Turnovers', share(s => s.to, t => t.to)],
    ['Deflections', share(s => s.deflections ?? 0, t => t.defl)],
  ] as const

  const highs = ([
    ['Points', (s: GameStat) => s.pts], ['Rebounds', (s: GameStat) => s.oreb + s.dreb], ['Assists', (s: GameStat) => s.ast],
    ['Steals', (s: GameStat) => s.stl], ['Threes made', (s: GameStat) => s.fgm3], ['PER', gamePer],
  ] as const).map(([label, f]) => {
    const best = shown.reduce<GameStat | null>((b, s) => (!b || f(s) > f(b) ? s : b), null)
    return { label, value: best ? (label === 'PER' ? f(best).toFixed(1) : String(f(best))) : '—', game: best }
  })

  const metric = TRENDS.find(t => t.label === trend)!
  const splits = [shots('2-point', s => s.fgm2, s => s.fga2), shots('3-point', s => s.fgm3, s => s.fga3), shots('Free throws', s => s.ftm, s => s.fta)]
  function shots(label: string, m: (s: GameStat) => number, a: (s: GameStat) => number) {
    return { label, m: sum(shown, m), a: sum(shown, a) }
  }

  const pill = (on: boolean): React.CSSProperties => ({
    fontFamily: HDG, fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', padding: '6px 10px', cursor: 'pointer',
    border: `1px solid ${on ? C.deep : C.border}`, background: on ? C.deep : C.card, color: on ? '#fff' : C.sub, borderRadius: 3,
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ borderBottom: `1px solid ${C.brand}`, paddingBottom: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: '0.18em', color: C.sub }}>{filter.toUpperCase()} · {shown.length} GAME{shown.length === 1 ? '' : 'S'}</div>
            <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 'clamp(30px, 4.5vw, 46px)', color: C.brand, lineHeight: 1.1 }}>GAME PERFORMANCE</div>
          </div>
          <div style={small}>Team {wins}–{shown.length - wins} in these games</div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {Object.keys(sets).map(k => <button key={k} onClick={() => setFilter(k)} style={pill(filter === k)}>{k}</button>)}
        </div>
      </div>

      {!shown.length ? <div style={card}><p style={small}>No games in this group yet.</p></div> : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            {kpis.map(k => (
              <div key={k.label} style={card}>
                <div style={{ fontSize: 10, letterSpacing: '0.12em', color: C.sub }}>{k.label}</div>
                <div style={{ marginTop: 6, fontFamily: HDG, fontSize: 34, fontWeight: 600, color: C.brand }}>{k.value}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.deep }}>{k.sub}</div>
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={{ ...title, marginBottom: 10 }}>Efficiency vs program ranges</div>
            <RangeBars values={{ pps: r.pps, ts: r.ts, ato: r.ato }} />
          </div>

          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <div style={title}>Game-by-game trend</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {TRENDS.map(t => <button key={t.label} onClick={() => setTrend(t.label)} style={pill(trend === t.label)}>{t.label}</button>)}
              </div>
            </div>
            <TrendChart digits={metric.digits} height={170} points={oldest.map(s => ({ label: shortDay(s.date), value: metric.value(s), note: s.result }))} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))', gap: 12 }}>
            <div style={card}>
              <div style={title}>Shooting</div>
              <div style={{ ...small, marginBottom: 10 }}>Made and attempted</div>
              {splits.map(s => (
                <div key={s.label} style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                    <span>{s.label}</span><strong>{s.m}-{s.a} · {pc(div(s.m, s.a))}</strong>
                  </div>
                  <div style={{ height: 7, background: C.border }}><div style={{ height: '100%', width: `${s.a ? s.m / s.a * 100 : 0}%`, background: C.brand }} /></div>
                </div>
              ))}
              <div style={{ fontSize: 12 }}>FG {pc(r.fg)} · eFG {pc(r.efg)}</div>
              <div style={{ ...small, marginTop: 10 }}>Per 32 minutes: {per32(s => s.pts)} pts · {per32(s => s.oreb + s.dreb)} reb · {per32(s => s.ast)} ast</div>
            </div>

            <div style={card}>
              <div style={title}>Share of the team</div>
              <div style={{ ...small, marginBottom: 10 }}>Portion of team totals in games played</div>
              {shares.map(([label, v]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '4px 0', borderBottom: `1px solid ${C.border}` }}>
                  <span>{label}</span><strong>{pc(v)}</strong>
                </div>
              ))}
            </div>

            <div style={card}>
              <div style={title}>Season highs</div>
              <div style={{ ...small, marginBottom: 10 }}>{filter}</div>
              {highs.map(h => (
                <div key={h.label} style={{ display: 'flex', alignItems: 'baseline', gap: 8, padding: '3px 0' }}>
                  <span style={{ fontFamily: NUM, fontSize: 20, fontWeight: 700, color: C.brand, minWidth: 38 }}>{h.value}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12 }}>{h.label}</div>
                    <div style={{ fontSize: 10, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.game ? `${shortDay(h.game.date)} · ${h.game.opponent}` : ''}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={card}>
            <div style={{ ...title, marginBottom: 10 }}>Full game log</div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', fontSize: 12, width: '100%' }}>
                <thead>
                  <tr><th style={{ ...stick, ...head, textAlign: 'left' }}>GAME</th>{COLUMNS.map(c => <th key={c.label} style={head}>{c.label}</th>)}</tr>
                </thead>
                <tbody>
                  {shown.map(s => (
                    <tr key={s.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                      <td style={stick}>
                        <strong style={{ color: s.result === 'W' ? C.green : C.brand, marginRight: 6 }}>{s.result}</strong>
                        <span title={s.opponent} style={{ display: 'inline-block', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'bottom' }}>{s.opponent}</span>
                        <div style={{ fontSize: 10, color: C.muted }}>{shortDay(s.date)}{s.teamScore || s.oppScore ? ` · ${s.teamScore}–${s.oppScore}` : ''}</div>
                      </td>
                      {COLUMNS.map(c => <td key={c.label} style={cell}>{c.of(s)}</td>)}
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 700, background: C.phaseBg }}>
                    <td style={{ ...stick, background: C.phaseBg }}>Average</td>
                    {COLUMNS.map(c => <td key={c.label} style={cell}>{c.over(shown)}</td>)}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div style={card}>
            <div style={{ ...title, marginBottom: 10 }}>Splits</div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', fontSize: 12, width: '100%' }}>
                <thead>
                  <tr>{['SPLIT', 'G', 'MIN', 'PTS', 'REB', 'AST', 'TO', 'FG%', '3PT%', 'FT%', 'TS%', '+/-', 'PER'].map((h, i) => <th key={h} style={{ ...head, textAlign: i ? 'right' : 'left' }}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {Object.entries(sets).map(([name, g]) => {
                    const x = rates(g)
                    const row = [String(g.length), num(avg(g, s => s.minutes ?? 0)), num(avg(g, s => s.pts)), num(avg(g, s => s.oreb + s.dreb)), num(avg(g, s => s.ast)),
                      num(avg(g, s => s.to)), pc(x.fg), pc(x.three), pc(x.ft), pc(x.ts), signed(avg(g, s => s.plusMinus ?? 0), 1), num(avg(g, gamePer))]
                    return (
                      <tr key={name} style={{ borderBottom: `1px solid ${C.border}` }}>
                        <td style={{ ...cell, textAlign: 'left' }}>{name}</td>
                        {row.map((v, i) => <td key={i} style={cell}>{v}</td>)}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
