import { useNavigate } from 'react-router-dom'
import { useStrength } from '../hooks/useStrength'
import { TESTS, teamCompletion, shortDay } from '../lib/strength'
import { Change, Rate } from './Metric'

const th: React.CSSProperties = { fontFamily: "'Oswald', sans-serif", fontSize: 9, letterSpacing: '0.08em', color: '#9CA3AF', fontWeight: 400, padding: '0 12px 6px 0', textAlign: 'left', borderBottom: '2px solid #E8E3D8', whiteSpace: 'nowrap' }
const td: React.CSSProperties = { padding: '8px 12px 8px 0', borderBottom: '1px solid #E8E3D8', fontSize: 12, color: '#111827', whiteSpace: 'nowrap' }

const BODY = [
  { key: 'weight',         label: 'WEIGHT',    lowerIsBetter: false, neutral: true },
  { key: 'lean_body_mass', label: 'LEAN MASS', lowerIsBetter: false, neutral: false },
  { key: 'pbf',            label: 'BODY FAT %', lowerIsBetter: true, neutral: false },
] as const

/** Latest value and change from the one before it. `rows` are oldest first. */
function latest<T>(rows: T[], pick: (r: T) => number | null) {
  const values = rows.map(pick).filter((v): v is number => v != null).map(Number)
  const now = values.at(-1)
  return now == null ? null : { now, change: values.length > 1 ? now - values[values.length - 2] : null }
}

/** One row per player: lifting, testing and InBody together. Coaches only. */
export default function TeamStrengthBoard({ teamId }: { teamId: string }) {
  const navigate = useNavigate()
  const { players, lifts, tests, inbody, isLoading, error } = useStrength(teamId)
  const completion = teamCompletion(lifts)

  const rows = players.map(p => ({
    ...p,
    rate: completion.rateFor(p.id),
    days: lifts.filter(l => l.player_id === p.id).length,
    tests: TESTS.map(t => latest(tests.filter(r => r.player_id === p.id), r => r[t.key])),
    body: BODY.map(b => latest(inbody.filter(r => r.player_id === p.id), r => r[b.key])),
  }))
    .filter(r => r.days || r.tests.some(Boolean) || r.body.some(Boolean))
    .sort((a, b) => (b.rate?.pct ?? -1) - (a.rate?.pct ?? -1) || a.name.localeCompare(b.name))

  if (isLoading) return <p style={{ fontSize: 12, color: '#6B7280' }}>Loading strength data…</p>
  if (error) return <p style={{ fontSize: 12, color: '#B20000' }}>{error}</p>
  if (rows.length === 0) return <p style={{ fontSize: 12, color: '#6B7280' }}>No strength data yet. Upload it on the Strength page.</p>

  const through = lifts.at(-1)?.date
  return (
    <>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['PLAYER', 'COMPLETION', 'DAYS LIFTED', ...TESTS.map(t => `${t.label} (${t.unit})`), ...BODY.map(b => b.label)]
                .map(h => <th key={h} style={th}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} onClick={() => navigate(`/player/${r.id}`)} style={{ cursor: 'pointer' }}>
                <td style={{ ...td, fontWeight: 700 }}>{r.name} <span style={{ color: '#9CA3AF' }}>›</span></td>
                <td style={td}>{r.rate ? <Rate pct={r.rate.pct} /> : '—'}</td>
                <td style={td}>{r.days || '—'}</td>
                {TESTS.map((t, i) => (
                  <td key={t.key} style={td}>
                    {r.tests[i] ? <>{r.tests[i]!.now.toFixed(t.digits)}<Change value={r.tests[i]!.change} digits={t.digits} lowerIsBetter={t.lowerIsBetter} /></> : '—'}
                  </td>
                ))}
                {BODY.map((b, i) => (
                  <td key={b.key} style={td}>
                    {r.body[i] ? <>{r.body[i]!.now.toFixed(1)}<Change value={r.body[i]!.change} digits={1} lowerIsBetter={b.lowerIsBetter} neutral={b.neutral} /></> : '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 10, color: '#9CA3AF', margin: '8px 0 0' }}>
        Latest result, with the change from the one before. Lifting is season to date{through ? `, through ${shortDay(through)}` : ''}. Click a player for trends.
      </p>
    </>
  )
}
