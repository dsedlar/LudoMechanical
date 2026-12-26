import { useStrength } from '../hooks/useStrength'
import { teamCompletion, shortDay } from '../lib/strength'

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

/** Headline lifting and InBody numbers for the dashboard. Coaches only. */
export default function BrodySummary({ teamId }: { teamId: string }) {
  const { players, lifts, inbody } = useStrength(teamId)
  const completion = teamCompletion(lifts)

  const rate = (ids: string[]) => mean(ids.flatMap(id => completion.rateFor(id)?.pct ?? []))
  const percent = (v: number | null) => (v == null ? '—' : `${Math.round(v)}%`)

  // Each current player's latest scan (rows are oldest first)
  const roster = new Set(players.map(p => p.id))
  const latest = new Map(inbody.filter(s => roster.has(s.player_id)).map(s => [s.player_id, s]))
  const lean = mean([...latest.values()].flatMap(s => (s.lean_body_mass == null ? [] : [Number(s.lean_body_mass)])))
  const lastScan = inbody.at(-1)?.date

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5, marginBottom: 10 }}>
        {['Build', 'Explode', 'Strong'].map(group => (
          <div key={group} style={{ background: '#F5F0E8', border: '1px solid #E8E3D8', borderRadius: 4, padding: '8px 6px', textAlign: 'center' }}>
            <p style={{ fontFamily: "'Barlow Condensed', 'Oswald', sans-serif", fontSize: 28, fontWeight: 900, color: '#111827', margin: '0 0 2px', lineHeight: 1 }}>
              {percent(rate(players.filter(p => p.group === group).map(p => p.id)))}
            </p>
            <p style={{ fontSize: 9, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', margin: 0 }}>{group} completion</p>
          </div>
        ))}
      </div>
      {[
        ['Lift completion (TeamBuildr)', percent(rate(players.map(p => p.id)))],
        ['Avg lean mass (InBody)', lean == null ? '—' : `${lean.toFixed(1)} lbs`],
        ['Last InBody scan', lastScan ? shortDay(lastScan) : '—'],
      ].map(([label, value], i) => (
        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 0', borderBottom: i < 2 ? '1px solid #E8E3D8' : 'none' }}>
          <p style={{ fontSize: 11, color: '#374151', margin: 0 }}>{label}</p>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: 0 }}>{value}</p>
        </div>
      ))}
    </>
  )
}
