import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import TrendChart from '../components/TrendChart'
import TeamTrend from '../components/TeamTrend'
import { Rate } from '../components/Metric'
import StrengthTable from '../components/StrengthTable'
import PlayerStrength from '../components/PlayerStrength'
import { TESTS, teamCompletion, daysBefore } from '../lib/strength'
import { useStrength, type LiftGrade } from '../hooks/useStrength'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8', phaseBg: '#EDE8DB',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF', green: '#059669',
} as const
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"
const GROUPS = ['Build', 'Explode', 'Strong']
const LEVELS: Record<number, string> = { 5: 'Elite', 4: 'Strong', 3: 'Average', 2: 'Below Std', 1: 'Unacceptable' }
const RANGES = [{ label: 'Last 7 days', days: 7 }, { label: 'Last 28 days', days: 28 }, { label: 'Season', days: 0 }]
const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px', marginBottom: 12 }
const title: React.CSSProperties = { fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }
const th: React.CSSProperties = { fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.08em', color: C.muted, fontWeight: 400, padding: '0 12px 6px 0', textAlign: 'left', borderBottom: `2px solid ${C.border}`, whiteSpace: 'nowrap' }
const td: React.CSSProperties = { padding: '9px 12px 9px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.text, whiteSpace: 'nowrap' }

const day = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const pounds = (n: number) => Math.round(n).toLocaleString('en-US')
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

function LevelChart({ grades }: { grades: LiftGrade[] }) {
  const W = 560, H = 160, L = 24, R = 12, T = 12, B = 22
  const x = (i: number) => L + (grades.length === 1 ? 0.5 : i / (grades.length - 1)) * (W - L - R)
  const y = (g: number) => T + ((5 - g) / 4) * (H - T - B)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
      {[5, 4, 3, 2, 1].map(g => (
        <g key={g}>
          <line x1={L} y1={y(g)} x2={W - R} y2={y(g)} stroke={C.border} strokeWidth={0.75} />
          <text x={L - 6} y={y(g) + 3} textAnchor="end" fontSize={9} fill={C.muted}>{g}</text>
        </g>
      ))}
      <polyline points={grades.map((g, i) => `${x(i)},${y(g.grade)}`).join(' ')} fill="none" stroke={C.brand} strokeWidth={2} />
      {grades.map((g, i) => (
        <rect key={g.date + i} x={x(i) - 3} y={y(g.grade) - 3} width={6} height={6} fill={C.brand}>
          <title>{`${day(g.date)}: ${g.grade}`}</title>
        </rect>
      ))}
      {[0, grades.length - 1].map(i => (
        <text key={i} x={x(i)} y={H - 6} textAnchor={i ? 'end' : 'start'} fontSize={9} fill={C.muted}>{day(grades[i].date)}</text>
      ))}
    </svg>
  )
}

export default function StrengthPage() {
  const { currentUser } = useAuth()
  const isCoach = currentUser?.role === 'admin' || currentUser?.role === 'coach'
  // Players see their own numbers here; the database only returns their rows
  const ownId = currentUser?.role === 'player' ? currentUser.linkedPlayerId : undefined
  const { players, lifts, tests, inbody, grades, isLoading, error, importFile } = useStrength(currentUser?.teamId ?? '')

  const [group, setGroup] = useState('All')
  const [range, setRange] = useState(28)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function upload(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setMessage(`Reading ${file.name}…`)
    try { setMessage(await importFile(file)) }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Could not read that file') }
    setBusy(false)
  }

  const lastLift = lifts.reduce((max, l) => (l.date > max ? l.date : max), '')
  const from = range && lastLift ? daysBefore(lastLift, range - 1) : ''
  const inRange = useMemo(() => lifts.filter(l => l.date >= from), [lifts, from])

  const completion = useMemo(() => teamCompletion(lifts, range), [lifts, range])
  const rateFor = completion.rateFor

  const members = players.filter(p => group === 'All' || p.group === group)
  const shown = new Set(members.map(p => p.id))

  // Weight moved by the whole team, by week (weeks start Monday)
  const weeks = useMemo(() => {
    const byWeek = new Map<string, number>()
    for (const l of lifts) {
      const monday = daysBefore(l.date, (new Date(l.date + 'T12:00:00Z').getUTCDay() + 6) % 7)
      byWeek.set(monday, (byWeek.get(monday) ?? 0) + Number(l.volume_load))
    }
    return [...byWeek].sort(([a], [b]) => a.localeCompare(b)).slice(-10)
  }, [lifts])
  const biggestWeek = Math.max(1, ...weeks.map(w => w[1]))

  const lastGrade = grades.at(-1)

  // Season completion for the chosen group, overall and week by week (weeks start Monday).
  // Worked out like the Dashboard's Brody card, so the two agree.
  const season = useMemo(() => teamCompletion(lifts), [lifts])
  const monday = (date: string) => daysBefore(date, (new Date(date + 'T12:00:00').getDay() + 6) % 7)
  const overall = season.sessions.length ? members.flatMap(m => season.rateFor(m.id)?.pct ?? []) : []
  const weekly = [...new Set(season.sessions.map(s => monday(s.date)))].map(week => {
    const days = season.sessions.filter(s => monday(s.date) === week)
    const rates = members.filter(m => season.athletes.has(m.id)).map(m => days.filter(s => s.who.has(m.id)).length / days.length * 100)
    return { week, workouts: days.length, pct: rates.length ? Math.round(mean(rates)) : null }
  })

  return (
    <div style={{ background: C.cream, padding: '0 20px 32px', fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: '12px 0 16px', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(40px, 5vw, 60px)', color: C.brand, margin: 0, lineHeight: 1 }}>STRENGTH</h1>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {isCoach && ['All', ...GROUPS].map(g => (
            <button key={g} onClick={() => setGroup(g)}
                    style={{ borderRadius: 3, padding: '5px 14px', fontSize: 11, fontFamily: HDG_FONT, letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer',
                             border: `1px solid ${group === g ? C.brand : C.border}`, background: group === g ? C.brand : C.card, color: group === g ? '#fff' : C.sub }}>
              {g}
            </button>
          ))}
          {isCoach && (
            <label style={{ background: C.brand, color: '#fff', borderRadius: 3, padding: '7px 16px', fontFamily: HDG_FONT, fontSize: 11, letterSpacing: '0.08em', cursor: busy ? 'wait' : 'pointer' }}>
              UPLOAD TEAMBUILDR, TESTING OR INBODY
              <input type="file" accept=".csv,.xlsx" hidden disabled={busy}
                     onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          )}
        </div>
      </div>

      {(message || error) && <div style={{ ...card, fontSize: 13, color: C.text }}>{message || error}</div>}

      <div style={card}>
        <div style={title}>Strength level</div>
        {!lastGrade ? <p style={{ fontSize: 12, color: C.sub }}>No lift grades yet. Set them on the Coach screen of the Practice app.</p> : (
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <div style={{ flex: '3 1 420px', minWidth: 0 }}><LevelChart grades={grades} /></div>
            <div style={{ flex: '1 1 160px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { label: `LAST LIFT · ${day(lastGrade.date)}`, value: `${lastGrade.grade} · ${LEVELS[Math.round(lastGrade.grade)] ?? ''}` },
                { label: 'SEASON AVERAGE', value: mean(grades.map(g => g.grade)).toFixed(1) },
                { label: 'SESSIONS AT 4 OR BETTER', value: `${grades.filter(g => g.grade >= 4).length} of ${grades.length}` },
              ].map(s => (
                <div key={s.label}>
                  <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em' }}>{s.label}</div>
                  <div style={{ fontFamily: NUM_FONT, fontSize: 28, fontWeight: 700, color: C.text, lineHeight: 1.1 }}>{s.value}</div>
                </div>
              ))}
            </div>
            {isCoach && overall.length > 0 && (
              <div style={{ flex: '1.4 1 240px' }}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em' }}>
                  LIFT COMPLETION · {group === 'All' ? 'TEAM' : group.toUpperCase()}
                </div>
                <div style={{ fontFamily: NUM_FONT, fontSize: 40, fontWeight: 700, color: C.text, lineHeight: 1.1, marginBottom: 6 }}>{Math.round(mean(overall))}%</div>
                {weekly.map((w, i) => ({ ...w, change: w.pct == null || weekly[i - 1]?.pct == null ? null : w.pct - weekly[i - 1].pct! }))
                  .slice(-6).reverse().map(w => (
                    <div key={w.week} title={`${w.workouts} team workout${w.workouts === 1 ? '' : 's'}`}
                         style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0', fontSize: 11, color: C.sub }}>
                      <span style={{ width: 90, whiteSpace: 'nowrap' }}>Week of {day(w.week)}</span>
                      <span style={{ flex: 1, height: 6, background: C.phaseBg, borderRadius: 3, overflow: 'hidden' }}>
                        <span style={{ display: 'block', height: '100%', width: `${w.pct ?? 0}%`, background: C.brand }} />
                      </span>
                      <span style={{ width: 34, textAlign: 'right', fontFamily: NUM_FONT, fontSize: 15, fontWeight: 700, color: C.text }}>{w.pct == null ? '—' : `${w.pct}%`}</span>
                      {/* Within 2 points of the week before counts as the same */}
                      <span style={{ width: 12, textAlign: 'center', color: w.change == null || Math.abs(w.change) <= 2 ? C.muted : w.change > 0 ? C.green : C.brand }}>
                        {w.change == null ? '' : Math.abs(w.change) <= 2 ? '—' : w.change > 0 ? '▲' : '▼'}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>

      {isLoading ? <p style={{ fontSize: 13, color: C.sub }}>Loading…</p> : ownId ? (
        <PlayerStrength teamId={currentUser?.teamId ?? ''} playerId={ownId} own />
      ) : !isCoach ? (
        <div style={{ ...card, fontSize: 13, color: C.sub }}>Individual lifting and testing numbers are visible to coaches.</div>
      ) : (
        <>
          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
              <div style={title}>Strength &amp; body</div>
              <select value={range} onChange={e => setRange(Number(e.target.value))} aria-label="Lifting range"
                      style={{ border: `1px solid ${C.border}`, borderRadius: 3, padding: '3px 8px', fontSize: 11, color: C.text, background: C.card }}>
                {RANGES.map(r => <option key={r.days} value={r.days}>Lifting: {r.label}</option>)}
              </select>
            </div>
            <StrengthTable players={members} lifts={lifts} tests={tests} inbody={inbody} range={range} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {GROUPS.map(g => {
              const members = players.filter(p => p.group === g)
              const work = members.map(p => inRange.filter(l => l.player_id === p.id))
              return (
                <div key={g} style={card}>
                  <div style={{ fontFamily: HDG_FONT, fontSize: 28, fontWeight: 700, color: C.text, textTransform: 'uppercase' }}>{g}</div>
                  {[
                    ['Athletes', String(members.length)],
                    ['Completion rate', completion.sessions.length ? `${Math.round(mean(members.flatMap(m => rateFor(m.id)?.pct ?? [])))}%` : '—'],
                    ['Avg days lifted', mean(work.map(w => w.length)).toFixed(1)],
                    ['Avg pounds moved', pounds(mean(work.map(w => w.reduce((a, l) => a + Number(l.volume_load), 0))))],
                  ].map(([label, value]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                      <span style={{ fontSize: 11, color: C.sub }}>{label}</span>
                      <span style={{ fontFamily: NUM_FONT, fontSize: 15, fontWeight: 700, color: C.text }}>{value}</span>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>

          {weeks.length > 0 && (
            <div style={card}>
              <div style={title}>Team pounds moved by week</div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', height: 150 }}>
                {weeks.map(([monday, total]) => (
                  <div key={monday} style={{ flex: 1, maxWidth: 80, textAlign: 'center' }} title={`Week of ${day(monday)}: ${pounds(total)} lb`}>
                    <div style={{ fontFamily: NUM_FONT, fontSize: 12, fontWeight: 700, color: C.text }}>{Math.round(total / 1000)}k</div>
                    <div style={{ height: (total / biggestWeek) * 110, background: C.brand, borderRadius: 2 }} />
                    <div style={{ fontSize: 9, color: C.muted, marginTop: 4 }}>{day(monday)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ ...card, overflowX: 'auto' }}>
            <div style={title}>Completion trend (%)</div>
            {completion.sessions.length === 0 ? (
              <p style={{ fontSize: 12, color: C.sub }}>{lifts.length ? 'Upload your TeamBuildr report again to calculate completion.' : 'No lifting data yet.'}</p>
            ) : (
              <>
                <p style={{ fontSize: 11, color: C.muted, margin: '0 0 8px' }}>
                  Players who logged each assigned workout, out of the {completion.athletes.size} on TeamBuildr. Workouts logged by fewer than 3 players are left out.
                </p>
                <div style={{ marginBottom: 12 }}>
                  <TrendChart digits={0} height={150} points={completion.sessions.map(s => ({
                    label: day(s.date), value: s.who.size / completion.athletes.size * 100,
                  }))} />
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr>{['WORKOUT DAY', 'COMPLETION', 'PLAYERS', 'MISSING'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {[...completion.sessions].reverse().map(s => (
                      <tr key={s.date}>
                        <td style={{ ...td, fontWeight: 700 }}>{new Date(s.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</td>
                        <td style={td}><Rate pct={Math.round(s.who.size / completion.athletes.size * 100)} /></td>
                        <td style={td}>{s.who.size} of {completion.athletes.size}</td>
                        <td style={{ ...td, whiteSpace: 'normal', color: C.sub }}>
                          {players.filter(p => completion.athletes.has(p.id) && !s.who.has(p.id)).map(p => p.name).join(', ') || 'No one'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>

          <div style={card}>
            <div style={title}>Testing trends · {group === 'All' ? 'team' : group} average</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 }}>
              {TESTS.map(t => (
                <TeamTrend key={t.key} title={t.label} unit={t.unit} digits={t.digits} lowerIsBetter={t.lowerIsBetter}
                           readings={tests.filter(r => shown.has(r.player_id) && r[t.key] != null)
                             .map(r => ({ player_id: r.player_id, date: r.date, value: Number(r[t.key]) }))} />
              ))}
            </div>
          </div>

          <div style={card}>
            <div style={title}>InBody trends · {group === 'All' ? 'team' : group} average</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 }}>
              {([['weight', 'Weight', 'lb', false, true], ['lean_body_mass', 'Lean mass', 'lb', false, false], ['pbf', 'Body fat', '%', true, false]] as const).map(
                ([key, label, unit, lowerIsBetter, neutral]) => (
                  <TeamTrend key={key} title={label} unit={unit} digits={1} windowDays={14} lowerIsBetter={lowerIsBetter} neutral={neutral}
                             readings={inbody.filter(r => shown.has(r.player_id) && r[key] != null)
                               .map(r => ({ player_id: r.player_id, date: r.date, value: Number(r[key]) }))} />
                ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
