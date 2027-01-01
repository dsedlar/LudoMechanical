import { useMemo, useState } from 'react'
import type { useTeamPractice } from '../hooks/useTeamPractice'
import { buildSeason, type PlayerSeason, type HistoryPoint } from '../lib/ludolytics/seasonData'
import { compute, type RawTally } from '../lib/ludolytics/stats'
import { CASPER_VALUES } from '../lib/ludolytics/config'
import { daysBefore, shortDay } from '../lib/strength'
import { C, NUM, HDG, card, title, small, RangeBars, zoneStyle } from './PlayerOverview'
import TrendChart from './TrendChart'

const div = (a: number, b: number) => (b ? a / b : null)
const mean = (xs: number[]) => div(xs.reduce((a, b) => a + b, 0), xs.length)
const num = (v: number | null, d = 1) => (v == null ? '—' : v.toFixed(d))
const pc = (v: number | null) => (v == null ? '—' : `${Math.round(v * 100)}%`)

const shot = (t: RawTally) => compute(t)
const fga = (t: RawTally) => t.atrA + t.nonatr2A + t.fg3A
const tsOf = (t: RawTally) => (fga(t) || t.ftA ? shot(t).ts : null)
const efgOf = (t: RawTally) => (fga(t) ? shot(t).efg : null)

/** Measures compared with teammates. `low` means a smaller number is better. */
const COMPARE: { label: string; value: (p: PlayerSeason) => number | null; show: (v: number) => string; low?: boolean }[] = [
  { label: 'Casper points', value: p => p.cpPerG, show: v => v.toFixed(1) },
  { label: 'PER', value: p => p.perAvg, show: v => v.toFixed(1) },
  { label: 'Points', value: p => p.ptsPerG, show: v => v.toFixed(1) },
  { label: 'Rebounds', value: p => (p.tally.or + p.tally.dr) / p.gp, show: v => v.toFixed(1) },
  { label: 'Assists', value: p => p.tally.ast / p.gp, show: v => v.toFixed(1) },
  { label: 'Turnovers', value: p => p.toTotal / p.gp, show: v => v.toFixed(1), low: true },
  { label: 'Steals', value: p => p.tally.stl / p.gp, show: v => v.toFixed(1) },
  { label: 'Deflections', value: p => p.tally.def / p.gp, show: v => v.toFixed(1) },
  { label: 'eFG%', value: p => efgOf(p.tally), show: v => `${Math.round(v * 100)}%` },
  { label: 'TS%', value: p => tsOf(p.tally), show: v => `${Math.round(v * 100)}%` },
  { label: 'Free throw %', value: p => div(p.tally.ftM, p.tally.ftA), show: v => `${Math.round(v * 100)}%` },
  { label: 'Practices won', value: p => div(p.record.w, p.record.w + p.record.l), show: v => `${Math.round(v * 100)}%` },
]

const HUSTLE: [keyof typeof CASPER_VALUES & keyof RawTally, string][] = [
  ['or', 'Offensive rebounds'], ['dr', 'Defensive rebounds'], ['tip', 'Tips'], ['dive', 'Dives'], ['chg', 'Charges taken'],
  ['stl', 'Steals'], ['blk', 'Blocks'], ['def', 'Deflections'], ['gs', 'Good screens'], ['ta', 'Throw-ahead passes'], ['misc', "Coach's call"],
]

const transPct = (h: HistoryPoint) => div(h.trans.m, h.trans.a)
const thesPct = (h: HistoryPoint) => div(h.thes.m, h.thes.a)
const TRENDS: { label: string; digits: number; value: (h: HistoryPoint) => number | null }[] = [
  { label: 'Casper', digits: 1, value: h => h.cp },
  { label: 'PER', digits: 1, value: h => h.per },
  { label: 'Points', digits: 0, value: h => h.pts },
  { label: 'TS%', digits: 0, value: h => (tsOf(h.tally) == null ? null : tsOf(h.tally)! * 100) },
  { label: 'Turnovers', digits: 0, value: h => h.toCount },
  { label: 'Baylor', digits: 0, value: h => h.drills.baylor },
  { label: '90-sec', digits: 0, value: h => h.drills.ninety },
  { label: 'FT drill', digits: 0, value: h => h.drills.ft },
  { label: 'Thespian %', digits: 0, value: h => (thesPct(h) == null ? null : thesPct(h)! * 100) },
  { label: 'Transition %', digits: 0, value: h => (transPct(h) == null ? null : transPct(h)! * 100) },
]

type Column = { label: string; of: (h: HistoryPoint) => string; over: (hs: HistoryPoint[]) => string }
function count(label: string, f: (h: HistoryPoint) => number): Column {
  return { label, of: h => String(Math.round(f(h) * 10) / 10), over: hs => num(mean(hs.map(f))) }
}
function made(label: string, m: (h: HistoryPoint) => number, a: (h: HistoryPoint) => number): Column {
  return {
    label, of: h => (a(h) ? `${m(h)}-${a(h)}` : '—'),
    over: hs => { const x = hs.reduce((s, h) => s + m(h), 0), y = hs.reduce((s, h) => s + a(h), 0); return y ? `${x}-${y}` : '—' },
  }
}
function drill(label: string, f: (h: HistoryPoint) => number | null): Column {
  return { label, of: h => (f(h) == null ? '—' : String(f(h))), over: hs => num(mean(hs.flatMap(h => (f(h) == null ? [] : [f(h)!])))) }
}
const total = (hs: HistoryPoint[]) => {
  const out = {} as RawTally
  for (const h of hs) for (const k of Object.keys(h.tally) as (keyof RawTally)[]) out[k] = (out[k] ?? 0) + h.tally[k]
  return out
}

const COLUMNS: Column[] = [
  count('PTS', h => h.pts),
  made('FG', h => h.tally.atrM + h.tally.nonatr2M + h.tally.fg3M, h => fga(h.tally)),
  made('RIM', h => h.tally.atrM, h => h.tally.atrA), made('MID', h => h.tally.nonatr2M, h => h.tally.nonatr2A),
  made('3PT', h => h.tally.fg3M, h => h.tally.fg3A), made('FT', h => h.tally.ftM, h => h.tally.ftA),
  { label: 'eFG%', of: h => pc(efgOf(h.tally)), over: hs => pc(efgOf(total(hs))) },
  { label: 'TS%', of: h => pc(tsOf(h.tally)), over: hs => pc(tsOf(total(hs))) },
  count('OREB', h => h.tally.or), count('DREB', h => h.tally.dr), count('AST', h => h.tally.ast), count('TO', h => h.toCount),
  count('STL', h => h.tally.stl), count('BLK', h => h.tally.blk), count('DEFL', h => h.tally.def), count('CHG', h => h.tally.chg),
  count('DIVE', h => h.tally.dive), count('TIP', h => h.tally.tip), count('SCR', h => h.tally.gs), count('FOUL', h => h.tally.foul),
  count('CASPER', h => h.cp),
  { label: 'PER', of: h => h.per.toFixed(1), over: hs => num(mean(hs.map(h => h.per))) },
  drill('BAYLOR', h => h.drills.baylor), drill('90-SEC', h => h.drills.ninety), drill('FT DRILL', h => h.drills.ft),
  made('THESP 3', h => h.thes.m, h => h.thes.a),
  made('TRANS', h => h.trans.m, h => h.trans.a),
]

const cell: React.CSSProperties = { padding: '7px 9px', textAlign: 'right', whiteSpace: 'nowrap' }
const stick: React.CSSProperties = { ...cell, textAlign: 'left', position: 'sticky', left: 0, background: C.card, borderRight: `1px solid ${C.border}` }
const head: React.CSSProperties = { ...cell, fontSize: 9, letterSpacing: '0.08em', color: C.sub, borderBottom: `1px solid ${C.brand}` }
const pill = (on: boolean): React.CSSProperties => ({
  fontFamily: HDG, fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', padding: '6px 10px', cursor: 'pointer',
  border: `1px solid ${on ? C.deep : C.border}`, background: on ? C.deep : C.card, color: on ? '#fff' : C.sub, borderRadius: 3,
})

// One number per tile, worked out the same way for the player, teammates and recent practices
type Agg = (hs: HistoryPoint[]) => number | null
const perPractice = (f: (h: HistoryPoint) => number): Agg => hs => mean(hs.map(f))
const recorded = (f: (h: HistoryPoint) => number | null): Agg => hs => mean(hs.flatMap(h => (f(h) == null ? [] : [f(h)!])))
const pct = (v: number) => `${Math.round(v * 100)}%`
const one = (v: number) => v.toFixed(1)
const two = (v: number) => v.toFixed(2) // rare plays need the extra digit

interface Tile {
  label: string; value: Agg; show: (v: number) => string
  low?: boolean // smaller is better
  goal?: number // without a goal the color compares with the team average
  has?: (h: HistoryPoint) => boolean // practices where this was recorded
  sub?: (hs: HistoryPoint[]) => string
}
const totalSub = (f: (h: HistoryPoint) => number) => (hs: HistoryPoint[]) => `${hs.reduce((a, h) => a + f(h), 0)} total`

const TILES: Tile[] = [
  { label: 'Win %', value: hs => div(hs.filter(h => h.won === true).length, hs.filter(h => h.won != null).length), show: pct, has: h => h.won != null,
    sub: hs => `${hs.filter(h => h.won === true).length}-${hs.filter(h => h.won === false).length}` },
  { label: 'Points', value: perPractice(h => h.pts), show: one },
  { label: 'Rebounds', value: perPractice(h => h.tally.or + h.tally.dr), show: one },
  { label: 'Assists', value: perPractice(h => h.tally.ast), show: one },
  { label: 'Turnovers', value: perPractice(h => h.toCount), show: one, low: true },
  { label: 'eFG%', value: hs => efgOf(total(hs)), show: pct, goal: 0.55, has: h => fga(h.tally) > 0 },
  { label: 'TS%', value: hs => tsOf(total(hs)), show: pct, goal: 0.65, has: h => tsOf(h.tally) != null },
  { label: 'FT%', value: hs => div(total(hs).ftM ?? 0, total(hs).ftA ?? 0), show: pct, goal: 0.7, has: h => h.tally.ftA > 0 },
  { label: 'PER', value: perPractice(h => h.per), show: one },
  { label: 'Casper', value: perPractice(h => h.cp), show: one, sub: totalSub(h => h.cp) },
  { label: 'Baylor', value: recorded(h => h.drills.baylor), show: one, goal: 75, has: h => h.drills.baylor != null },
  { label: '90-second', value: recorded(h => h.drills.ninety), show: one, goal: 20, has: h => h.drills.ninety != null },
  { label: 'FT drill', value: recorded(h => h.drills.ft), show: one, goal: 16, has: h => h.drills.ft != null },
  { label: 'Thespian 3s', value: hs => div(hs.reduce((a, h) => a + h.thes.m, 0), hs.reduce((a, h) => a + h.thes.a, 0)), show: pct, goal: 0.33, has: h => h.thes.a > 0,
    sub: hs => `${hs.reduce((a, h) => a + h.thes.m, 0)}-${hs.reduce((a, h) => a + h.thes.a, 0)}` },
  { label: 'Transition 3s', value: hs => div(hs.reduce((a, h) => a + h.trans.m, 0), hs.reduce((a, h) => a + h.trans.a, 0)), show: pct, goal: 0.33, has: h => h.trans.a > 0,
    sub: hs => `${hs.reduce((a, h) => a + h.trans.m, 0)}-${hs.reduce((a, h) => a + h.trans.a, 0)}` },
  { label: 'Charges', value: perPractice(h => h.tally.chg), show: two, sub: totalSub(h => h.tally.chg) },
  { label: 'Steals', value: perPractice(h => h.tally.stl), show: one, sub: totalSub(h => h.tally.stl) },
  { label: 'Blocks', value: perPractice(h => h.tally.blk), show: two, sub: totalSub(h => h.tally.blk) },
  { label: 'Off. rebounds', value: perPractice(h => h.tally.or), show: two, sub: totalSub(h => h.tally.or) },
]

const RATING = { good: '#059669', close: '#D97706', off: '#B20000' }

/** Green: at the goal (or clearly above the team). Yellow: close. Red: well short. */
function rate(v: number, t: Tile, team: number | null) {
  if (t.goal != null) return v >= t.goal ? RATING.good : v >= t.goal * 0.85 ? RATING.close : RATING.off
  if (team == null) return C.text
  if (!team) return v ? (t.low ? RATING.off : RATING.good) : RATING.close
  const better = (t.low ? team - v : v - team) / Math.abs(team)
  return better >= 0.1 ? RATING.good : better >= -0.1 ? RATING.close : RATING.off
}

/** The last three practices against the ones before them. `hs` is newest first. */
function Trend({ hs, t }: { hs: HistoryPoint[]; t: Tile }) {
  const used = t.has ? hs.filter(t.has) : hs
  const now = t.value(used.slice(0, 3)), before = used.length > 3 ? t.value(used.slice(3)) : null
  if (now == null || before == null || Math.abs(now - before) <= Math.abs(before) * 0.05) {
    return <span title="No real change" style={{ display: 'inline-block', width: 12, height: 3, background: C.muted, borderRadius: 2 }} />
  }
  const up = now > before
  const good = t.low ? !up : up
  return (
    <span title={`Last 3: ${t.show(now)} · before: ${t.show(before)}`} style={{ fontSize: 13, color: good ? RATING.good : RATING.off }}>
      {up ? '▲' : '▼'}
    </span>
  )
}

const FILTERS = ['All practices', 'Last 5', 'Last 10', 'Last 30 days', 'Wins', 'Losses']

export default function PlayerPractice({ playerId, practice }: { playerId: string; practice: ReturnType<typeof useTeamPractice> }) {
  const [filter, setFilter] = useState('All practices')
  const [trend, setTrend] = useState('Casper')
  const input = practice.input

  const season = useMemo(() => (input ? buildSeason(input).players.find(p => p.playerId === playerId) : undefined), [input, playerId])

  // The same calculations, narrowed to the practices in the chosen group
  const view = useMemo(() => {
    if (!input || !season) return null
    const newest = [...season.history].reverse()
    const from = daysBefore(new Date().toISOString().slice(0, 10), 29)
    const chosen = filter === 'Last 5' ? newest.slice(0, 5) : filter === 'Last 10' ? newest.slice(0, 10)
      : filter === 'Last 30 days' ? newest.filter(h => h.date >= from)
      : filter === 'Wins' ? newest.filter(h => h.won === true) : filter === 'Losses' ? newest.filter(h => h.won === false) : newest
    const ids = new Set(chosen.map(h => h.practiceId))
    const result = buildSeason({
      practices: input.practices.filter(p => ids.has(p.id)),
      roster: input.roster.filter(r => ids.has(r.practice_id)),
      squads: input.squads.filter(s => ids.has(s.practice_id)),
      events: input.events.filter(e => ids.has(e.practice_id)),
      drills: input.drills.filter(d => ids.has(d.practice_id)),
    })
    return { players: result.players, me: result.players.find(p => p.playerId === playerId) }
  }, [input, season, filter, playerId])

  if (!season) return <div style={card}><p style={small}>No practice stats yet.</p></div>

  const me = view?.me
  const header = (
    <div style={{ borderBottom: `1px solid ${C.brand}`, paddingBottom: 8 }}>
      <div style={{ fontSize: 10, letterSpacing: '0.18em', color: C.sub }}>{filter.toUpperCase()} · {me?.gp ?? 0} PRACTICE{me?.gp === 1 ? '' : 'S'}</div>
      <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 'clamp(30px, 4.5vw, 46px)', color: C.brand, lineHeight: 1.1 }}>PRACTICE PERFORMANCE</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {FILTERS.map(f => <button key={f} onClick={() => setFilter(f)} style={pill(filter === f)}>{f}</button>)}
      </div>
    </div>
  )
  if (!me || !view) return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{header}<div style={card}><p style={small}>No practices in this group.</p></div></div>

  const history = me.history
  const newest = [...history].reverse()
  const t = me.tally
  // Teammates need a few practices in the group before they are ranked
  const peers = view.players.filter(p => p.gp >= Math.min(3, me.gp))
  const compare = COMPARE.map(m => {
    const mine = m.value(me)
    const values = peers.flatMap(p => { const v = m.value(p); return v == null ? [] : [v] })
    const rank = mine == null ? null : values.filter(v => (m.low ? v < mine : v > mine)).length + 1
    return { ...m, mine, team: mean(values), rank, of: values.length }
  })
  const zone = (...keys: (keyof PlayerSeason['zones'])[]) => ({
    m: keys.reduce((a, k) => a + me.zones[k].m, 0), a: keys.reduce((s, k) => s + me.zones[k].a, 0),
  })
  const top = [
    { label: 'L Corner 3', ...zone('cornerLeft') }, { label: 'L Wing 3', ...zone('wingLeft') }, { label: 'Top 3', ...zone('top') },
    { label: 'R Wing 3', ...zone('wingRight') }, { label: 'R Corner 3', ...zone('cornerRight') },
  ]
  const bottom = [
    { label: 'Mid-range', span: 2, ...zone('paint', 'midLeft', 'midRight') },
    { label: 'Rim', span: 1, ...zone('rim') },
    { label: 'Free throws', span: 2, m: t.ftM, a: t.ftA },
  ]
  const zoneCell = (z: { label: string; m: number; a: number; span?: number }) => (
    <div key={z.label} style={{ ...zoneStyle(z.a ? Math.round(z.m / z.a * 100) : null), gridColumn: `span ${z.span ?? 1}`, padding: '10px 2px', textAlign: 'center' }}>
      <div style={{ fontFamily: NUM, fontWeight: 700, fontSize: 21 }}>{pc(div(z.m, z.a))}</div>
      <div style={{ fontSize: 9 }}>{z.label}</div>
      <div style={{ fontSize: 9, opacity: 0.8 }}>{z.m}-{z.a}</div>
    </div>
  )

  const drills = ([
    ['Baylor', (h: HistoryPoint) => h.drills.baylor, 75], ['90-second', (h: HistoryPoint) => h.drills.ninety, 20], ['Free throws', (h: HistoryPoint) => h.drills.ft, 20],
  ] as const).map(([label, f, of]) => {
    const values = newest.flatMap(h => (f(h) == null ? [] : [f(h)!]))
    return { label, of, avg: mean(values), best: values.length ? Math.max(...values) : null, last: values[0] ?? null, times: values.length }
  })

  const metric = TRENDS.find(m => m.label === trend)!
  const points = history.flatMap(h => { const v = metric.value(h); return v == null ? [] : [{ label: shortDay(h.date), value: v }] })
  const hustle = HUSTLE.map(([key, label]) => ({ label, n: t[key], pts: t[key] * CASPER_VALUES[key] }))
  const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 12 }
  const row: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12, padding: '4px 0', borderBottom: `1px solid ${C.border}` }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {header}

      <div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 8 }}>
          {TILES.map(tile => {
            const v = tile.value(newest)
            const team = mean(peers.flatMap(p => { const x = tile.value(p.history); return x == null ? [] : [x] }))
            const note = tile.goal != null ? `Goal ${tile.show(tile.goal)}` : team != null ? `Team ${tile.show(team)}` : ''
            return (
              <div key={tile.label} style={{ ...card, padding: '10px 12px' }}>
                <div style={{ fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.sub }}>{tile.label}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontFamily: HDG, fontSize: 28, fontWeight: 600, color: v == null ? C.muted : rate(v, tile, team) }}>{v == null ? '—' : tile.show(v)}</span>
                  {v != null && <Trend hs={newest} t={tile} />}
                </div>
                <div style={{ fontSize: 10, color: C.sub }}>{[note, tile.sub?.(newest)].filter(Boolean).join(' · ')}</div>
              </div>
            )
          })}
        </div>
        <div style={{ ...small, marginTop: 6 }}>
          Color: <span style={{ color: RATING.good, fontWeight: 700 }}>at goal</span> · <span style={{ color: RATING.close, fontWeight: 700 }}>close</span> · <span style={{ color: RATING.off, fontWeight: 700 }}>short</span> (no goal: compared with the team). Arrow: last 3 practices against earlier ones.
        </div>
      </div>

      <div style={card}>
        <div style={{ ...title, marginBottom: 10 }}>Efficiency vs program ranges</div>
        <RangeBars values={{ pps: fga(t) ? shot(t).pps : null, ts: tsOf(t), ato: t.ast || t.to ? shot(t).ato : null }} />
      </div>

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <div style={title}>Practice-by-practice trend</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {TRENDS.map(m => <button key={m.label} onClick={() => setTrend(m.label)} style={pill(trend === m.label)}>{m.label}</button>)}
          </div>
        </div>
        {points.length ? <TrendChart digits={metric.digits} height={170} points={points} /> : <p style={small}>Nothing recorded for this one.</p>}
      </div>

      <div style={grid}>
        <div style={card}>
          <div style={title}>Against the team</div>
          <div style={{ ...small, marginBottom: 10 }}>Per practice, ranked among teammates</div>
          <div style={{ ...row, fontSize: 9, color: C.sub }}><span style={{ flex: 1 }}></span><span style={{ width: 48, textAlign: 'right' }}>PLAYER</span><span style={{ width: 48, textAlign: 'right' }}>TEAM</span><span style={{ width: 52, textAlign: 'right' }}>RANK</span></div>
          {compare.map(c => (
            <div key={c.label} style={row}>
              <span style={{ flex: 1 }}>{c.label}</span>
              <strong style={{ width: 48, textAlign: 'right' }}>{c.mine == null ? '—' : c.show(c.mine)}</strong>
              <span style={{ width: 48, textAlign: 'right', color: C.sub }}>{c.team == null ? '—' : c.show(c.team)}</span>
              <span style={{ width: 52, textAlign: 'right', fontWeight: 700, color: c.rank != null && c.rank <= 3 ? C.brand : C.sub }}>{c.rank == null ? '—' : `${c.rank}/${c.of}`}</span>
            </div>
          ))}
        </div>

        <div style={card}>
          <div style={title}>Casper points</div>
          <div style={{ ...small, marginBottom: 10 }}>Where the {num(hustle.reduce((a, h) => a + h.pts, 0))} points came from</div>
          {hustle.map(h => (
            <div key={h.label} style={row}>
              <span style={{ flex: 1 }}>{h.label}</span>
              <span style={{ color: C.sub }}>{h.n}</span>
              <strong style={{ width: 48, textAlign: 'right' }}>{num(h.pts)}</strong>
            </div>
          ))}
          <div style={{ ...small, marginTop: 8 }}>Also: {t.foul} fouls · {t.sld} straight-line drives allowed</div>
        </div>
      </div>

      <div style={grid}>
        <div style={card}>
          <div style={title}>Shooting zones</div>
          <div style={{ ...small, marginBottom: 10 }}>Live play · made and attempted</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4, marginBottom: 4 }}>{top.map(zoneCell)}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>{bottom.map(zoneCell)}</div>
          <div style={{ fontSize: 12, marginTop: 10 }}>Clutch free throws: {me.clutch.a ? `${me.clutch.m}-${me.clutch.a} · ${pc(me.clutch.pct)}` : 'none taken'}</div>
        </div>

        <div style={card}>
          <div style={title}>Shooting drills</div>
          <div style={{ ...small, marginBottom: 10 }}>Average, best and most recent</div>
          {drills.map(d => (
            <div key={d.label} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                <span>{d.label} <span style={{ color: C.muted }}>of {d.of}</span></span>
                <strong>{d.times ? `${num(d.avg)} avg · ${d.best} best · ${d.last} last` : 'Not recorded'}</strong>
              </div>
              <div style={{ height: 7, background: C.border }}><div style={{ height: '100%', width: `${Math.min(100, (d.avg ?? 0) / d.of * 100)}%`, background: C.brand }} /></div>
            </div>
          ))}
          <div style={{ fontSize: 12, marginBottom: 4 }}>Thespian 3s (5-on-0): {history.some(h => h.thes.a) ? (() => {
            const m = history.reduce((a, h) => a + h.thes.m, 0), a = history.reduce((s, h) => s + h.thes.a, 0)
            return `${m}-${a} · ${pc(m / a)}`
          })() : 'none'}</div>
          <div style={{ fontSize: 12 }}>Transition 3s: {me.drills.transA ? `${me.drills.transM}-${me.drills.transA} · ${pc(me.drills.transPct)}` : 'none'}</div>
        </div>
      </div>

      <div style={card}>
        <div style={{ ...title, marginBottom: 10 }}>Full practice log</div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 12, width: '100%' }}>
            <thead>
              <tr><th style={{ ...stick, ...head, textAlign: 'left' }}>DATE</th>{COLUMNS.map(c => <th key={c.label} style={head}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {newest.map(h => (
                <tr key={h.practiceId} style={{ borderBottom: `1px solid ${C.border}` }}>
                  <td style={stick}>
                    <strong style={{ color: h.won ? C.green : h.won === false ? C.brand : C.muted, marginRight: 6 }}>{h.won ? 'W' : h.won === false ? 'L' : '–'}</strong>
                    {shortDay(h.date)}
                  </td>
                  {COLUMNS.map(c => <td key={c.label} style={cell}>{c.of(h)}</td>)}
                </tr>
              ))}
              <tr style={{ fontWeight: 700, background: C.phaseBg }}>
                <td style={{ ...stick, background: C.phaseBg }}>Average</td>
                {COLUMNS.map(c => <td key={c.label} style={cell}>{c.over(newest)}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
        <div style={{ ...small, marginTop: 8 }}>In the average row, shooting columns show totals (made-attempted) for the practices listed.</div>
      </div>
    </div>
  )
}
