import { useStrength } from '../hooks/useStrength'
import { teamCompletion, daysBefore, shortDay } from '../lib/strength'

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

/** The Monday that starts a date's week. */
const weekOf = (date: string) => daysBefore(date, (new Date(date + 'T12:00:00').getDay() + 6) % 7)

/** The latest week of team workouts against the week before it. Within 2 points counts as the same. */
function Trend({ now, before }: { now: number | null; before: number | null }) {
  if (now == null || before == null) return null
  const change = Math.round(now) - Math.round(before)
  const title = `Latest week ${Math.round(now)}% · week before ${Math.round(before)}%`
  return Math.abs(change) <= 2
    ? <span role="img" aria-label={`Same. ${title}`} title={title} style={{ display: 'inline-block', width: 12, height: 3, background: '#9CA3AF', borderRadius: 2, verticalAlign: 'middle', marginLeft: 5 }} />
    : <span role="img" aria-label={`${change > 0 ? 'Improving' : 'Getting worse'}. ${title}`} title={title} style={{ fontSize: 12, color: change > 0 ? '#059669' : '#B20000', verticalAlign: 'middle', marginLeft: 5 }}>{change > 0 ? '▲' : '▼'}</span>
}

/** Headline lifting and InBody numbers for the dashboard. Coaches only. */
export default function BrodySummary({ teamId }: { teamId: string }) {
  const { players, lifts, inbody } = useStrength(teamId)
  const completion = teamCompletion(lifts)

  const rate = (ids: string[]) => mean(ids.flatMap(id => completion.rateFor(id)?.pct ?? []))
  // Completion inside one week of team workouts, for the arrows. Weeks without any are skipped.
  const weeks = [...new Set(completion.sessions.map(s => weekOf(s.date)))] // oldest first
  const weekRate = (ids: string[], week: string | undefined) => {
    const days = completion.sessions.filter(s => weekOf(s.date) === week)
    if (!days.length) return null
    return mean(ids.filter(id => completion.athletes.has(id)).map(id => days.filter(s => s.who.has(id)).length / days.length * 100))
  }
  const trend = (ids: string[]) => <Trend now={weekRate(ids, weeks.at(-1))} before={weekRate(ids, weeks.at(-2))} />
  const everyone = players.map(p => p.id)

  const percent = (v: number | null) => (v == null ? '—' : `${Math.round(v)}%`)

  // Each current player's latest scan (rows are oldest first)
  const roster = new Set(players.map(p => p.id))
  const latest = new Map(inbody.filter(s => roster.has(s.player_id)).map(s => [s.player_id, s]))
  const moved = lifts.filter(l => roster.has(l.player_id)).reduce((a, l) => a + Number(l.volume_load), 0)
  const lean = mean([...latest.values()].flatMap(s => (s.lean_body_mass == null ? [] : [Number(s.lean_body_mass)])))
  const lastScan = inbody.at(-1)?.date

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5, marginBottom: 10 }}>
        {['Build', 'Explode', 'Strong'].map(group => (
          <div key={group} style={{ background: '#F5F0E8', border: '1px solid #E8E3D8', borderRadius: 4, padding: '8px 6px', textAlign: 'center' }}>
            <p style={{ fontFamily: "'Barlow Condensed', 'Oswald', sans-serif", fontSize: 28, fontWeight: 900, color: '#111827', margin: '0 0 2px', lineHeight: 1 }}>
              {percent(rate(players.filter(p => p.group === group).map(p => p.id)))}
              {trend(players.filter(p => p.group === group).map(p => p.id))}
            </p>
            <p style={{ fontSize: 9, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9CA3AF', margin: 0 }}>{group} completion</p>
          </div>
        ))}
      </div>
      {[
        ['Lift completion (TeamBuildr)', <>{percent(rate(everyone))}{trend(everyone)}</>],
        ['Total pounds lifted this season', moved ? `${Math.round(moved).toLocaleString()} lbs` : '—'],
        ['Avg lean mass (InBody)', lean == null ? '—' : `${lean.toFixed(1)} lbs`],
        ['Last InBody scan', lastScan ? shortDay(lastScan) : '—'],
      ].map(([label, value], i, rows) => (
        <div key={String(label)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 0', borderBottom: i < rows.length - 1 ? '1px solid #E8E3D8' : 'none' }}>
          <p style={{ fontSize: 11, color: '#374151', margin: 0 }}>{label}</p>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: 0 }}>{value}</p>
        </div>
      ))}
    </>
  )
}
