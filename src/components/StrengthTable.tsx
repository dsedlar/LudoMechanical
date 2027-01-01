import { useNavigate } from 'react-router-dom'
import type { RosterPlayer, LiftRow, TestRow, InBodyRow } from '../hooks/useStrength'
import { TESTS, teamCompletion, daysBefore, shortDay } from '../lib/strength'
import { Change, Rate } from './Metric'

const th: React.CSSProperties = { fontFamily: "'Oswald', sans-serif", fontSize: 9, letterSpacing: '0.08em', color: '#9CA3AF', fontWeight: 400, padding: '0 10px 6px 0', textAlign: 'left', borderBottom: '2px solid #E8E3D8', whiteSpace: 'nowrap' }
const td: React.CSSProperties = { padding: '8px 10px 8px 0', borderBottom: '1px solid #E8E3D8', fontSize: 12, color: '#111827', whiteSpace: 'nowrap' }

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

/** One row per player: lifting, testing and InBody together. */
export default function StrengthTable({ players, lifts, tests, inbody, range }: {
  players: RosterPlayer[] // already filtered by group
  lifts: LiftRow[]; tests: TestRow[]; inbody: InBodyRow[]
  range: number // days of lifting to count; 0 means the season
}) {
  const navigate = useNavigate()
  const completion = teamCompletion(lifts, range)
  const through = lifts.reduce((max, l) => (l.date > max ? l.date : max), '')
  const from = range && through ? daysBefore(through, range - 1) : ''

  const rows = players.map(p => {
    const all = lifts.filter(l => l.player_id === p.id)
    const mine = all.filter(l => l.date >= from)
    return {
      ...p,
      rate: completion.rateFor(p.id),
      days: mine.length,
      exercises: mine.reduce((a, l) => a + l.exercises, 0),
      volume: mine.reduce((a, l) => a + Number(l.volume_load), 0),
      last: all.at(-1)?.date ?? '',
      tests: TESTS.map(t => latest(tests.filter(r => r.player_id === p.id), r => r[t.key])),
      body: BODY.map(b => latest(inbody.filter(r => r.player_id === p.id), r => r[b.key])),
    }
  }).sort((a, b) => (b.rate?.pct ?? -1) - (a.rate?.pct ?? -1) || b.volume - a.volume || a.name.localeCompare(b.name))

  return (
    <>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['PLAYER', 'GROUP', 'COMPLETION', 'DAYS LIFTED', 'EXERCISES', 'POUNDS MOVED', 'LAST LIFT', ...TESTS.map(t => `${t.label} (${t.unit})`), ...BODY.map(b => b.label)]
                .map(h => <th key={h} style={th}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} onClick={() => navigate(`/strength/${r.id}`)} style={{ cursor: 'pointer' }}>
                <td style={{ ...td, fontWeight: 700 }}>{r.name} <span style={{ color: '#9CA3AF' }}>›</span></td>
                <td style={{ ...td, color: '#6B7280' }}>{r.group ?? '—'}</td>
                <td style={td} title={r.rate ? `${r.rate.done} of ${r.rate.of} team workouts` : ''}>{r.rate ? <Rate pct={r.rate.pct} /> : '—'}</td>
                <td style={{ ...td, fontWeight: 700, color: r.days ? '#111827' : '#B20000' }}>{r.days}</td>
                <td style={td}>{r.exercises}</td>
                <td style={td}>{Math.round(r.volume).toLocaleString('en-US')}</td>
                <td style={{ ...td, color: '#6B7280' }}>{r.last ? shortDay(r.last) : '—'}</td>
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
        Lifting counts completed work{through ? ` through ${shortDay(through)}` : ''}. Testing and InBody show the latest result, with the change from the one before. Click a player for trends.
      </p>
    </>
  )
}
