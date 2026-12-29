import type { GameEntry } from '../hooks/useGameReports'

const GOOD = '#059669', BAD = '#B20000', FLAT = '#9CA3AF'

type Factor = { label: string; of: (d: NonNullable<GameEntry['def']>) => number; goal: number; low?: boolean; pct?: boolean }

const FACTORS: Factor[] = [
  { label: 'OPP eFG%', of: d => d.oppEfg, goal: 42, low: true, pct: true },
  { label: 'FORCED TO', of: d => d.forcedTo, goal: 17 },
  { label: 'DREB%', of: d => d.drebPct, goal: 70, pct: true },
  { label: 'DEFLECTIONS', of: d => d.defl, goal: 14 },
]

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/** One line per game, oldest to newest, with the goal dashed across it. */
function Spark({ values, goal, color }: { values: number[]; goal: number; color: string }) {
  const W = 100, H = 26
  const lo = Math.min(goal, ...values), hi = Math.max(goal, ...values)
  const x = (i: number) => 3 + (i / (values.length - 1)) * (W - 6)
  const y = (v: number) => H - 3 - ((v - lo) / (hi - lo || 1)) * (H - 6)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', margin: '4px 0 2px' }}>
      <line x1={0} x2={W} y1={y(goal)} y2={y(goal)} stroke="#9CA3AF" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={color} strokeWidth={1.8} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function DefensiveFactors({ games }: { games: GameEntry[] }) {
  const played = games.filter(g => g.def).sort((a, b) => a.date.localeCompare(b.date))
  return (
    <div style={{ marginTop: 12, borderTop: '1px solid #E8E3D8', paddingTop: 10 }}>
      <div style={{ fontFamily: "'Oswald', sans-serif", fontSize: 11, letterSpacing: '0.14em', color: '#111827', fontWeight: 700, marginBottom: 6 }}>FOUR DEFENSIVE FACTORS</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {FACTORS.map(f => {
          const values = played.map(g => f.of(g.def!))
          const avg = values.length ? Math.round(mean(values)) : null
          const color = avg == null ? FLAT : (f.low ? avg <= f.goal : avg >= f.goal) ? GOOD : BAD
          // the arrow is the last game against the average of the games before it
          const last = values.at(-1), before = values.length > 1 ? mean(values.slice(0, -1)) : null
          const change = last != null && before != null ? last - before : 0
          const flat = Math.abs(change) < 1
          const better = f.low ? change < 0 : change > 0
          const show = (v: number) => `${Math.round(v)}${f.pct ? '%' : ''}`
          return (
            <div key={f.label} style={{ border: '1px solid #E8E3D8', borderRadius: 4, padding: '7px 9px', minWidth: 0 }}>
              <div style={{ fontSize: 9, letterSpacing: '0.1em', color: '#6B7280', fontFamily: "'Oswald', sans-serif" }}>{f.label}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontFamily: "'Barlow Condensed', 'Oswald', sans-serif", fontWeight: 900, fontSize: 32, lineHeight: 1.05, color }}>{avg == null ? '—' : show(avg)}</span>
                {before != null && (flat
                  ? <span title="No change" style={{ width: 12, height: 3, background: FLAT, borderRadius: 2 }} />
                  : <span title={`Last game ${show(last!)} · before ${show(before)}`} style={{ color: better ? GOOD : BAD, fontSize: 13 }}>{change > 0 ? '▲' : '▼'}</span>)}
              </div>
              {values.length > 1 && <Spark values={values} goal={f.goal} color={color} />}
              <div style={{ fontSize: 10, color: '#6B7280' }}>
                Goal {f.low ? '≤ ' : ''}{show(f.goal)}{f.low ? '' : '+'}{last != null && ` · last ${show(last)}`}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
