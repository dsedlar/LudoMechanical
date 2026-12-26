export interface TrendPoint { label: string; value: number; note?: string }

/** A small line chart with the value written above each point. */
export default function TrendChart({ points, digits, height = 130 }: { points: TrendPoint[]; digits: number; height?: number }) {
  const W = Math.max(300, points.length * 56), H = height, L = 24, R = 24, T = 20, B = 30
  const values = points.map(p => p.value)
  const spread = Math.max(...values) - Math.min(...values) || Math.abs(values[0]) * 0.1 || 1
  const low = Math.min(...values) - spread * 0.25, high = Math.max(...values) + spread * 0.25
  const x = (i: number) => (points.length === 1 ? W / 2 : L + i / (points.length - 1) * (W - L - R))
  const y = (v: number) => T + (high - v) / (high - low) * (H - T - B)
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: points.length * 40, maxHeight: H * 1.4, display: 'block' }}>
        <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" stroke="#B20000" strokeWidth={2} />
        {points.map((p, i) => (
          <g key={p.label + i}>
            <circle cx={x(i)} cy={y(p.value)} r={3.5} fill="#B20000" />
            <text x={x(i)} y={y(p.value) - 8} textAnchor="middle" fontSize={10} fontWeight={700} fill="#111827">{p.value.toFixed(digits)}</text>
            <text x={x(i)} y={H - 16} textAnchor="middle" fontSize={9} fill="#6B7280">{p.label}</text>
            {p.note && <text x={x(i)} y={H - 5} textAnchor="middle" fontSize={8} fill="#9CA3AF">{p.note}</text>}
          </g>
        ))}
      </svg>
    </div>
  )
}
