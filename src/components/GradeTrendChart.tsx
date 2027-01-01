export type Point = { label: string; value: number }
export interface Series { name: string; color: string; dotted?: boolean; points: Point[] }

const day = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** 1–5 grades on one date axis. Dotted lines sit on top, so the solid line shows where two match. */
export default function GradeTrendChart({ series }: { series: Series[] }) {
  const W = 580, H = 175
  const PAD = { t: 10, b: 16, l: 22, r: 28 }
  const iW = W - PAD.l - PAD.r
  const iH = H - PAD.t - PAD.b
  const dates = [...new Set(series.flatMap(s => s.points.map(p => p.label)))].sort()

  if (!dates.length) {
    return <div style={{ height: 130, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9CA3AF', fontSize: 11 }}>No grades yet</div>
  }

  const toX = (date: string) => (dates.length === 1 ? PAD.l + iW / 2 : PAD.l + (dates.indexOf(date) / (dates.length - 1)) * iW)
  const toY = (v: number) => PAD.t + iH - ((v - 1) / 4) * iH

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', overflow: 'visible' }} role="img" aria-label="Practice and strength grades over time">
        {[1, 2, 3, 4, 5].map(g => (
          <g key={g}>
            <line x1={PAD.l} x2={PAD.l + iW} y1={toY(g)} y2={toY(g)} stroke="#E5E7EB" strokeWidth="1" />
            <text x={PAD.l - 6} y={toY(g)} fontSize="9" fill="#9CA3AF" textAnchor="end" dominantBaseline="middle" fontFamily="'Oswald', sans-serif">{g}</text>
          </g>
        ))}
        {series.map(s => (
          <g key={s.name}>
            <path d={s.points.map((p, i) => `${i ? 'L' : 'M'}${toX(p.label).toFixed(1)},${toY(p.value).toFixed(1)}`).join(' ')}
              fill="none" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dotted ? '0.1 5' : undefined} strokeLinejoin="round" strokeLinecap="round" />
            {s.points.map(p => (
              <circle key={p.label} cx={toX(p.label)} cy={toY(p.value)} r={s.dotted ? 4.5 : 3} fill={s.dotted ? 'transparent' : s.color} stroke={s.color} strokeWidth="1.5">
                <title>{`${day(p.label)} · ${s.name} ${p.value.toFixed(1)}`}</title>
              </circle>
            ))}
          </g>
        ))}
        {[...new Set([dates[0], dates[dates.length - 1]])].map((d, i) => (
          <text key={d} x={toX(d)} y={H - 2} textAnchor={dates.length === 1 ? 'middle' : i ? 'end' : 'start'} fontSize="9" fill="#9CA3AF">{day(d)}</text>
        ))}
      </svg>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8, fontSize: 11, color: '#6B7280' }}>
        {series.map(s => (
          <span key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 18, height: 4, borderRadius: 2, background: s.dotted ? `repeating-linear-gradient(90deg, ${s.color} 0 4px, transparent 4px 7px)` : s.color }} />
            {s.name}{s.points.length > 0 && ` · last ${s.points.at(-1)!.value.toFixed(1)}`}
          </span>
        ))}
      </div>
    </>
  )
}
