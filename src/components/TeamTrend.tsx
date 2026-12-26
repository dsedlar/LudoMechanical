import TrendChart from './TrendChart'

export interface Reading { player_id: string; date: string; value: number }

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000
const label = (d: string, byMonth: boolean) => new Date(d + 'T12:00:00')
  .toLocaleDateString('en-US', byMonth ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' })

/**
 * Team average per test. Dates within `windowDays` of each other count as one test
 * (make-up days). Because turnout varies, the change is also given for only the
 * players who did both of the last two tests.
 */
export default function TeamTrend({ title, unit, digits, readings, lowerIsBetter, neutral, windowDays = 0 }: {
  title: string; unit: string; digits: number; readings: Reading[]
  lowerIsBetter?: boolean; neutral?: boolean; windowDays?: number
}) {
  const tests: { date: string; values: Map<string, number> }[] = []
  for (const r of [...readings].sort((a, b) => a.date.localeCompare(b.date))) {
    const current = tests.at(-1)
    if (current && daysBetween(current.date, r.date) <= windowDays) current.values.set(r.player_id, r.value)
    else tests.push({ date: r.date, values: new Map([[r.player_id, r.value]]) })
  }
  const [before, now] = [tests.at(-2), tests.at(-1)]
  const both = before && now ? [...now.values.keys()].filter(id => before.values.has(id)) : []
  const change = both.length ? mean(both.map(id => now!.values.get(id)! - before!.values.get(id)!)) : null
  const better = change != null && (lowerIsBetter ? change < 0 : change > 0)
  const flat = change == null || Math.abs(change) < 10 ** -digits / 2

  return (
    <div style={{ border: '1px solid #E8E3D8', borderRadius: 5, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ fontFamily: "'Oswald', sans-serif", fontSize: 11, letterSpacing: '0.08em', color: '#6B7280' }}>
        {title.toUpperCase()} · {unit}
      </div>
      {tests.length === 0 ? <p style={{ fontSize: 12, color: '#9CA3AF' }}>No results yet.</p> : (
        <>
          <TrendChart digits={digits} points={tests.map(t => ({
            label: label(t.date, windowDays > 0), value: mean([...t.values.values()]), note: `${t.values.size} players`,
          }))} />
          <div style={{ fontSize: 11, color: flat || neutral ? '#6B7280' : better ? '#059669' : '#B20000' }}>
            {change == null ? (tests.length === 1 ? 'One test so far.' : 'No player did both of the last two tests.')
              : `${change > 0 ? '+' : ''}${change.toFixed(digits)} ${unit} since the last test (same ${both.length} players)`}
          </div>
        </>
      )}
    </div>
  )
}
