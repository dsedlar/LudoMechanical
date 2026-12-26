import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useStrength } from '../hooks/useStrength'
import { TESTS, teamCompletion, daysBefore, shortDay } from '../lib/strength'
import TrendChart from './TrendChart'
import { Change, Rate } from './Metric'

const head: React.CSSProperties = { fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700, color: '#B20000', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }
const sub: React.CSSProperties = { fontFamily: "'Oswald', sans-serif", fontSize: 11, letterSpacing: '0.08em', color: '#6B7280' }
const card: React.CSSProperties = { background: '#fff', border: '1px solid #E8E3D8', borderRadius: 5, padding: '14px 16px' }
const box: React.CSSProperties = { border: '1px solid #E8E3D8', borderRadius: 5, padding: '10px 12px', minWidth: 0 }
const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 }
const th: React.CSSProperties = { ...sub, fontSize: 9, fontWeight: 400, padding: '0 12px 6px 0', textAlign: 'left', borderBottom: '2px solid #E8E3D8', whiteSpace: 'nowrap' }
const td: React.CSSProperties = { padding: '7px 12px 7px 0', borderBottom: '1px solid #E8E3D8', fontSize: 12, color: '#111827', whiteSpace: 'nowrap' }

const BODY = [
  { key: 'weight',               label: 'Weight',        unit: 'lb', neutral: true,  lowerIsBetter: false },
  { key: 'lean_body_mass',       label: 'Lean mass',     unit: 'lb', neutral: false, lowerIsBetter: false },
  { key: 'skeletal_muscle_mass', label: 'Muscle (SMM)',  unit: 'lb', neutral: false, lowerIsBetter: false },
  { key: 'pbf',                  label: 'Body fat',      unit: '%',  neutral: false, lowerIsBetter: true },
] as const

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const when = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
const monday = (d: string) => daysBefore(d, (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)

/** A player's lifting, testing and InBody history, for coaches and for the player (`own`). */
export default function PlayerStrength({ teamId, playerId, own }: { teamId: string; playerId: string; own: boolean }) {
  const { players, lifts, tests, inbody, isLoading, error } = useStrength(teamId)
  // Players can't read teammates' lifts, so the database tells them which workouts they did
  const [mySessions, setMySessions] = useState<{ date: string; done: boolean }[]>([])
  useEffect(() => {
    if (own) supabase.rpc('my_lift_sessions').then(({ data }) => setMySessions(data ?? []))
  }, [own])
  if (isLoading) return <p style={{ fontSize: 12, color: '#6B7280' }}>Loading strength data…</p>
  if (error) return <p style={{ fontSize: 12, color: '#B20000' }}>{error}</p>

  const completion = teamCompletion(lifts)
  const sessions = own ? mySessions : completion.sessions.map(s => ({ date: s.date, done: s.who.has(playerId) }))
  const done = sessions.filter(s => s.done).length
  const rate = own
    ? (sessions.length ? { done, of: sessions.length, pct: Math.round(done / sessions.length * 100) } : null)
    : completion.rateFor(playerId)
  const myLifts = lifts.filter(l => l.player_id === playerId)
  const myTests = tests.filter(t => t.player_id === playerId)
  const myScans = inbody.filter(s => s.player_id === playerId)
  const roster = new Set(players.map(p => p.id))

  const weeks = new Map<string, number>()
  for (const l of myLifts) weeks.set(monday(l.date), (weeks.get(monday(l.date)) ?? 0) + Number(l.volume_load))

  /** Average of each current player's latest result. */
  const teamAverage = (key: typeof TESTS[number]['key']) => {
    const latest = new Map<string, number>()
    for (const t of tests) if (roster.has(t.player_id) && t[key] != null) latest.set(t.player_id, Number(t[key]))
    return latest.size ? mean([...latest.values()]) : null
  }

  return (
    <>
      <div style={card}>
        <div style={head}>Lifting</div>
        {myLifts.length === 0 ? <p style={{ fontSize: 12, color: '#6B7280' }}>No TeamBuildr data.</p> : (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, marginBottom: 12 }}>
              {[
                ['COMPLETION', rate ? <><Rate pct={rate.pct} /> <span style={{ fontSize: 11, color: '#9CA3AF' }}>{rate.done} of {rate.of}</span></> : '—'],
                ['DAYS LIFTED', String(myLifts.length)],
                ['POUNDS MOVED', Math.round(myLifts.reduce((a, l) => a + Number(l.volume_load), 0)).toLocaleString('en-US')],
                ['LAST LIFT', shortDay(myLifts[myLifts.length - 1].date)],
              ].map(([label, value]) => (
                <div key={label as string}>
                  <div style={sub}>{label}</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>{value}</div>
                </div>
              ))}
            </div>
            <div style={sub}>POUNDS MOVED BY WEEK</div>
            <TrendChart digits={0} points={[...weeks].sort(([a], [b]) => a.localeCompare(b)).map(([week, v]) => ({ label: shortDay(week), value: v }))} />
            {sessions.length > 0 && (
              <>
                <div style={{ ...sub, margin: '10px 0 6px' }}>TEAM WORKOUTS</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {sessions.map(s => (
                    <span key={s.date} style={{ fontSize: 11, borderRadius: 3, padding: '3px 7px', border: `1px solid ${s.done ? '#A7F3D0' : '#FECACA'}`, background: s.done ? '#ECFDF5' : '#FEF2F2', color: s.done ? '#059669' : '#B20000' }}>
                      {s.done ? '✓' : '✗'} {shortDay(s.date)}
                    </span>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <div style={card}>
        <div style={head}>Testing</div>
        {myTests.length === 0 ? <p style={{ fontSize: 12, color: '#6B7280' }}>No test results.</p> : (
          <div style={grid}>
            {TESTS.map(t => {
              const results = myTests.filter(r => r[t.key] != null)
              const now = results.length ? Number(results[results.length - 1][t.key]) : null
              const first = results.length > 1 ? Number(results[0][t.key]) : null
              const average = own ? null : teamAverage(t.key)
              return (
                <div key={t.key} style={box}>
                  <div style={sub}>{t.label} · {t.unit}</div>
                  {now == null ? <p style={{ fontSize: 12, color: '#9CA3AF' }}>No results yet.</p> : (
                    <>
                      <TrendChart digits={t.digits} points={results.map(r => ({ label: shortDay(r.date), value: Number(r[t.key]) }))} />
                      <div style={{ fontSize: 11, color: '#6B7280' }}>
                        Since first test:{first == null ? ' —' : <Change value={now - first} digits={t.digits} lowerIsBetter={t.lowerIsBetter} />}
                        {average != null && <> · Team avg {average.toFixed(t.digits)}</>}
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div style={card}>
        <div style={head}>InBody</div>
        {myScans.length === 0 ? <p style={{ fontSize: 12, color: '#6B7280' }}>No InBody scans.</p> : (
          <>
            <div style={grid}>
              {BODY.map(b => {
                const scans = myScans.filter(s => s[b.key] != null)
                if (scans.length === 0) return null
                return (
                  <div key={b.key} style={box}>
                    <div style={sub}>{b.label.toUpperCase()} · {b.unit}</div>
                    <TrendChart digits={1} points={scans.map(s => ({ label: when(s.date), value: Number(s[b.key]) }))} />
                  </div>
                )
              })}
            </div>
            <div style={{ overflowX: 'auto', marginTop: 12 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr>{['SCAN', ...BODY.map(b => b.label.toUpperCase())].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {[...myScans].reverse().map((s, i, all) => (
                    <tr key={s.date}>
                      <td style={{ ...td, fontWeight: 700 }}>{when(s.date)}</td>
                      {BODY.map(b => {
                        const before = all[i + 1]?.[b.key]
                        return (
                          <td key={b.key} style={td}>
                            {s[b.key] == null ? '—' : Number(s[b.key]).toFixed(1)}
                            {s[b.key] != null && before != null && <Change value={Number(s[b.key]) - Number(before)} digits={1} neutral={b.neutral} lowerIsBetter={b.lowerIsBetter} />}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  )
}
