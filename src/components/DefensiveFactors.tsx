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

export default function DefensiveFactors({ games }: { games: GameEntry[] }) {
  const played = games.filter(g => g.def).sort((a, b) => a.date.localeCompare(b.date))
  return (
    <div style={{ marginTop: 6, containerType: 'inline-size' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4 }}>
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
            <div key={f.label} style={{ border: '1px solid #E8E3D8', borderRadius: 4, padding: '3px 4px', minWidth: 0 }}>
              <div style={{ fontSize: 'min(9px, 2.7cqw)', letterSpacing: '0.03em', color: '#6B7280', fontFamily: "'Oswald', sans-serif", whiteSpace: 'nowrap' }}>{f.label}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <span style={{ fontFamily: "'Barlow Condensed', 'Oswald', sans-serif", fontWeight: 900, fontSize: 'min(28px, 7.6cqw)', lineHeight: 1.05, color }}>{avg == null ? '—' : show(avg)}</span>
                {before != null && (flat
                  ? <span title="No change" style={{ width: 12, height: 3, background: FLAT, borderRadius: 2 }} />
                  : <span title={`Last game ${show(last!)} · before ${show(before)}`} style={{ color: better ? GOOD : BAD, fontSize: 'min(12px, 3.4cqw)' }}>{change > 0 ? '▲' : '▼'}</span>)}
              </div>
              <div style={{ fontSize: 'min(9px, 2.7cqw)', color: '#6B7280', whiteSpace: 'nowrap' }}>
                Goal {f.low ? '≤ ' : ''}{show(f.goal)}{f.low ? '' : '+'}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
