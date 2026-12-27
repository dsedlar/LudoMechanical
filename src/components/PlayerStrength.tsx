import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useStrength } from '../hooks/useStrength'
import { TESTS, teamCompletion, daysBefore, shortDay } from '../lib/strength'
import { C, HDG, card, title, small } from './PlayerOverview'
import TrendChart from './TrendChart'
import { Change } from './Metric'

const BODY = [
  { key: 'weight',               label: 'Weight',           unit: 'lb', color: false, low: false },
  { key: 'lean_body_mass',       label: 'Lean mass',        unit: 'lb', color: true,  low: false },
  { key: 'skeletal_muscle_mass', label: 'Skeletal muscle',  unit: 'lb', color: true,  low: false },
  { key: 'body_fat_mass',        label: 'Fat mass',         unit: 'lb', color: true,  low: true },
  { key: 'pbf',                  label: 'Body fat',         unit: '%',  color: true,  low: true },
]
const MORE: [string, string, number][] = [
  ['bmi', 'BMI', 1], ['smi', 'Muscle index (SMI)', 1], ['total_body_water', 'Body water (lb)', 1],
  ['ecw_tbw_ratio', 'ECW/TBW ratio', 3], ['basal_metabolic_rate', 'Resting calories (BMR)', 0], ['visceral_fat_level', 'Visceral fat level', 0],
]
const SEGMENTS = [['right_arm', 'Right arm'], ['left_arm', 'Left arm'], ['trunk', 'Trunk'], ['right_leg', 'Right leg'], ['left_leg', 'Left leg']]

const RATING = { good: '#059669', close: '#D97706', off: '#B20000' }
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const lbs = (v: number) => Math.round(v).toLocaleString('en-US')
const when = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
const monday = (d: string) => daysBefore(d, (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)

/** Green: better than the team average. Yellow: within 3% of it. Red: further behind. */
function rate(v: number, team: number | undefined, low?: boolean) {
  if (team == null || !team) return C.text
  const better = (low ? team - v : v - team) / team
  return better >= 0 ? RATING.good : better >= -0.03 ? RATING.close : RATING.off
}

/** Against the previous result: green arrow for better, red for worse, grey line for no change. */
export function Arrow({ now, before, low, neutral }: { now: number; before: number | undefined; low?: boolean; neutral?: boolean }) {
  if (before == null || Math.abs(now - before) <= Math.abs(before) * 0.005) {
    return <span title={before == null ? 'Only one result' : 'No change'} style={{ display: 'inline-block', width: 12, height: 3, background: C.muted, borderRadius: 2 }} />
  }
  const up = now > before
  return <span title={`Before: ${before}`} style={{ fontSize: 13, color: neutral ? C.muted : up !== !!low ? RATING.good : RATING.off }}>{up ? '▲' : '▼'}</span>
}

export function Tile({ label, value, color, arrow, note }: { label: string; value: string; color?: string; arrow?: React.ReactNode; note?: string }) {
  return (
    <div style={{ ...card, padding: '10px 12px' }}>
      <div style={{ fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.sub }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontFamily: HDG, fontSize: 28, fontWeight: 600, color: color ?? C.text }}>{value}</span>
        {arrow}
      </div>
      <div style={{ fontSize: 10, color: C.sub }}>{note}</div>
    </div>
  )
}

export const tiles: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8 }
const cell: React.CSSProperties = { padding: '7px 9px', textAlign: 'right', whiteSpace: 'nowrap' }
const head: React.CSSProperties = { ...cell, fontSize: 9, letterSpacing: '0.08em', color: C.sub, borderBottom: `1px solid ${C.brand}`, textTransform: 'uppercase' }
export const pill = (on: boolean): React.CSSProperties => ({
  fontFamily: HDG, fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', padding: '6px 10px', cursor: 'pointer',
  border: `1px solid ${on ? C.deep : C.border}`, background: on ? C.deep : C.card, color: on ? '#fff' : C.sub, borderRadius: 3,
})

export function Table({ heads, rows }: { heads: string[]; rows: React.ReactNode[][] }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead><tr>{heads.map((h, i) => <th key={h} style={{ ...head, textAlign: i ? 'right' : 'left' }}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ borderBottom: `1px solid ${C.border}` }}>
              {r.map((v, j) => <td key={j} style={{ ...cell, textAlign: j ? 'right' : 'left' }}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A player's lifting, testing and InBody history, for coaches and for the player (`own`). */
export default function PlayerStrength({ teamId, playerId, own }: { teamId: string; playerId: string; own: boolean }) {
  const { lifts, tests, inbody, isLoading, error } = useStrength(teamId)
  const [range, setRange] = useState(0) // days; 0 = season
  const [weekly, setWeekly] = useState('Pounds')
  const [measure, setMeasure] = useState('weight')
  // Players can't read teammates' results, so the database sends their own workouts and team averages
  const [mySessions, setMySessions] = useState<{ date: string; done: boolean }[]>([])
  const [team, setTeam] = useState<Record<string, number>>({})
  const [scans, setScans] = useState<Record<string, any>[]>([])
  useEffect(() => {
    if (own) supabase.rpc('my_lift_sessions').then(({ data }) => setMySessions(data ?? []))
  }, [own])
  useEffect(() => {
    supabase.rpc('team_strength_averages').then(({ data }) =>
      setTeam(Object.fromEntries((data ?? []).map((r: any) => [r.metric, Number(r.average)]))))
    supabase.from('inbody_tests').select('*').eq('player_id', playerId).order('date').then(({ data }) => setScans(data ?? []))
  }, [playerId, inbody])

  if (isLoading) return <p style={small}>Loading strength data…</p>
  if (error) return <p style={{ ...small, color: C.brand }}>{error}</p>

  const completion = teamCompletion(lifts)
  const allSessions = own ? mySessions : completion.sessions.map(s => ({ date: s.date, done: s.who.has(playerId) }))
  const mine = lifts.filter(l => l.player_id === playerId)
  const from = range ? daysBefore(new Date().toISOString().slice(0, 10), range - 1) : ''
  const myLifts = mine.filter(l => l.date >= from)
  const sessions = allSessions.filter(s => s.date >= from)
  const done = sessions.filter(s => s.done).length
  const onTeamBuildr = mine.length > 0
  const rateNow = onTeamBuildr && sessions.length ? Math.round(done / sessions.length * 100) : null

  const byWeek = new Map<string, typeof mine>()
  for (const l of myLifts) byWeek.set(monday(l.date), [...(byWeek.get(monday(l.date)) ?? []), l])
  const weeks = [...byWeek].sort(([a], [b]) => a.localeCompare(b))
  const WEEKLY: Record<string, (ls: typeof mine) => number> = {
    Pounds: ls => sum(ls.map(l => Number(l.volume_load))), Sets: ls => sum(ls.map(l => l.sets)), Days: ls => ls.length,
  }
  // Lifting arrows: the last four weeks logged against the four before
  const recent = weeks.slice(-4).flatMap(w => w[1]), earlier = weeks.slice(-8, -4).flatMap(w => w[1])
  const per = (ls: typeof mine, f: (ls: typeof mine) => number) => (ls.length ? f(ls) / ls.length : undefined)
  const liftArrow = (f: (ls: typeof mine) => number) => {
    const now = per(recent, f)
    return now == null ? undefined : <Arrow now={now} before={per(earlier, f)} />
  }
  const last4 = sessions.slice(-12), prior = sessions.slice(-24, -12)
  const pctOf = (s: typeof sessions) => (s.length ? Math.round(s.filter(x => x.done).length / s.length * 100) : undefined)

  const myTests = tests.filter(t => t.player_id === playerId)
  const metric = BODY.find(b => b.key === measure)!
  const has = (key: string) => scans.filter(s => s[key] != null)
  const latest = scans[scans.length - 1], previous = scans[scans.length - 2]
  const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 }

  const section = (name: string, detail: string) => (
    <div style={{ borderBottom: `1px solid ${C.brand}`, paddingBottom: 6, marginTop: 6 }}>
      <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 24, color: C.brand, textTransform: 'uppercase' }}>{name}</div>
      <div style={small}>{detail}</div>
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <div style={{ fontSize: 10, letterSpacing: '0.18em', color: C.sub }}>LIFTING · TESTING · BODY COMPOSITION</div>
        <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 'clamp(30px, 4.5vw, 46px)', color: C.brand, lineHeight: 1.1 }}>STRENGTH &amp; BODY</div>
        <div style={{ ...small, marginTop: 4 }}>
          Tests and body numbers: <span style={{ color: RATING.good, fontWeight: 700 }}>above team average</span> · <span style={{ color: RATING.close, fontWeight: 700 }}>within 3%</span> · <span style={{ color: RATING.off, fontWeight: 700 }}>behind</span>. Arrows show the change since the previous result.
        </div>
      </div>

      {section('Lifting', onTeamBuildr ? `From TeamBuildr · last lift ${shortDay(mine[mine.length - 1].date)}` : 'From TeamBuildr')}
      {!onTeamBuildr ? <div style={card}><p style={small}>No TeamBuildr data.</p></div> : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[[0, 'Season'], [90, 'Last 90 days'], [30, 'Last 30 days']].map(([d, label]) => <button key={d} onClick={() => setRange(d as number)} style={pill(range === d)}>{label}</button>)}
          </div>
          <div style={tiles}>
            <Tile label="Completion" value={rateNow == null ? '—' : `${rateNow}%`} note={`${done} of ${sessions.length} team workouts · goal 80%`}
              color={rateNow == null ? C.muted : rateNow >= 80 ? RATING.good : rateNow >= 60 ? RATING.close : RATING.off}
              arrow={pctOf(last4) != null && <Arrow now={pctOf(last4)!} before={pctOf(prior)} />} />
            <Tile label="Days lifted" value={String(myLifts.length)} note={`${(weeks.length ? myLifts.length / weeks.length : 0).toFixed(1)} a week`} arrow={weeks.length > 4 && <Arrow now={recent.length} before={earlier.length || undefined} />} />
            <Tile label="Pounds moved" value={lbs(WEEKLY.Pounds(myLifts))} note="Total" arrow={weeks.length > 4 && <Arrow now={WEEKLY.Pounds(recent)} before={earlier.length ? WEEKLY.Pounds(earlier) : undefined} />} />
            <Tile label="Pounds per day" value={myLifts.length ? lbs(WEEKLY.Pounds(myLifts) / myLifts.length) : '—'} note="Average session" arrow={liftArrow(WEEKLY.Pounds)} />
            <Tile label="Sets per day" value={myLifts.length ? (WEEKLY.Sets(myLifts) / myLifts.length).toFixed(1) : '—'} note={`${WEEKLY.Sets(myLifts)} total`} arrow={liftArrow(WEEKLY.Sets)} />
            <Tile label="Exercises per day" value={myLifts.length ? (sum(myLifts.map(l => l.exercises)) / myLifts.length).toFixed(1) : '—'} note="Average session" arrow={liftArrow(ls => sum(ls.map(l => l.exercises)))} />
          </div>

          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <div style={title}>Week by week</div>
              <div style={{ display: 'flex', gap: 4 }}>{Object.keys(WEEKLY).map(k => <button key={k} onClick={() => setWeekly(k)} style={pill(weekly === k)}>{k}</button>)}</div>
            </div>
            {weeks.length ? <TrendChart digits={0} height={170} points={weeks.map(([w, ls]) => ({ label: shortDay(w), value: WEEKLY[weekly](ls) }))} /> : <p style={small}>No lifts in this range.</p>}
          </div>

          <div style={grid}>
            <div style={card}>
              <div style={{ ...title, marginBottom: 10 }}>Team workouts</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 260, overflowY: 'auto' }}>
                {[...sessions].reverse().map(s => (
                  <span key={s.date} style={{ fontSize: 11, borderRadius: 3, padding: '3px 7px', border: `1px solid ${s.done ? '#A7F3D0' : '#FECACA'}`, background: s.done ? '#ECFDF5' : '#FEF2F2', color: s.done ? RATING.good : RATING.off }}>
                    {s.done ? '✓' : '✗'} {shortDay(s.date)}
                  </span>
                ))}
              </div>
            </div>
            <div style={card}>
              <div style={{ ...title, marginBottom: 10 }}>Lifting log</div>
              <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                <Table heads={['Date', 'Exercises', 'Sets', 'Pounds']} rows={[...myLifts].reverse().map(l => [shortDay(l.date), l.exercises, l.sets, lbs(Number(l.volume_load))])} />
              </div>
            </div>
          </div>
        </>
      )}

      {section('Testing', 'Movement and strength tests')}
      {myTests.length === 0 ? <div style={card}><p style={small}>No test results.</p></div> : (
        <>
          <div style={grid}>
            {TESTS.map(t => {
              const results = myTests.filter(r => r[t.key] != null)
              const values = results.map(r => Number(r[t.key]))
              const now = values[values.length - 1]
              const best = values.length ? (t.lowerIsBetter ? Math.min(...values) : Math.max(...values)) : null
              return (
                <div key={t.key} style={card}>
                  <div style={{ fontSize: 10, letterSpacing: '0.12em', color: C.sub }}>{t.label} · {t.unit}</div>
                  {now == null ? <p style={small}>No results yet.</p> : (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontFamily: HDG, fontSize: 34, fontWeight: 600, color: rate(now, team[t.key], t.lowerIsBetter) }}>{now.toFixed(t.digits)}</span>
                        <Arrow now={now} before={values[values.length - 2]} low={t.lowerIsBetter} />
                      </div>
                      <div style={{ ...small, marginBottom: 6 }}>
                        Best {best!.toFixed(t.digits)}{team[t.key] != null && ` · team ${team[t.key].toFixed(t.digits)}`}
                        {values.length > 1 && <> · since first<Change value={now - values[0]} digits={t.digits} lowerIsBetter={t.lowerIsBetter} /></>}
                      </div>
                      <TrendChart digits={t.digits} points={results.map(r => ({ label: shortDay(r.date), value: Number(r[t.key]) }))} />
                    </>
                  )}
                </div>
              )
            })}
          </div>
          <div style={card}>
            <div style={{ ...title, marginBottom: 10 }}>Test history</div>
            <Table heads={['Date', ...TESTS.map(t => `${t.label} (${t.unit})`)]}
              rows={[...myTests].reverse().map(r => [when(r.date), ...TESTS.map(t => (r[t.key] == null ? '—' : Number(r[t.key]).toFixed(t.digits)))])} />
          </div>
        </>
      )}

      {section('Body composition', latest ? `InBody · last scan ${when(latest.date)} · ${scans.length} scan${scans.length === 1 ? '' : 's'}` : 'InBody')}
      {!latest ? <div style={card}><p style={small}>No InBody scans.</p></div> : (
        <>
          <div style={tiles}>
            {BODY.map(b => {
              const values = has(b.key).map(s => Number(s[b.key]))
              const now = values[values.length - 1]
              return <Tile key={b.key} label={`${b.label} (${b.unit})`} value={now == null ? '—' : now.toFixed(1)}
                color={now != null && b.color ? rate(now, team[b.key], b.low) : C.text}
                arrow={now != null && <Arrow now={now} before={values[values.length - 2]} low={b.low} neutral={!b.color} />}
                note={team[b.key] != null ? `Team ${team[b.key].toFixed(1)}` : ''} />
            })}
          </div>

          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <div style={title}>Body trend</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{BODY.map(b => <button key={b.key} onClick={() => setMeasure(b.key)} style={pill(measure === b.key)}>{b.label}</button>)}</div>
            </div>
            {has(metric.key).length ? <TrendChart digits={1} height={170} points={has(metric.key).map(s => ({ label: when(s.date), value: Number(s[metric.key]) }))} /> : <p style={small}>Not measured.</p>}
          </div>

          <div style={grid}>
            <div style={card}>
              <div style={title}>Muscle by body part</div>
              <div style={{ ...small, marginBottom: 10 }}>Lean mass, and percent of normal for body size</div>
              <Table heads={['Part', 'Lb', 'Change', '% of normal']} rows={SEGMENTS.map(([key, label]) => {
                const now = latest[`${key}_mass`], pct = latest[`${key}_pct`], before = previous?.[`${key}_mass`]
                return [label, now == null ? '—' : Number(now).toFixed(1),
                  now != null && before != null ? <Change value={Number(now) - Number(before)} digits={1} /> : '—',
                  pct == null ? '—' : <strong style={{ color: Number(pct) >= 100 ? RATING.good : Number(pct) >= 90 ? RATING.close : RATING.off }}>{Number(pct).toFixed(0)}%</strong>]
              })} />
              <div style={{ ...small, marginTop: 8 }}>
                {[['arm', 'Arms'], ['leg', 'Legs']].map(([k, label]) => {
                  const r = Number(latest[`right_${k}_mass`]), l = Number(latest[`left_${k}_mass`])
                  if (!r || !l) return null
                  const gap = Math.abs(r - l) / Math.max(r, l) * 100
                  return <span key={k} style={{ marginRight: 14 }}>{label}: {gap < 1 ? 'balanced' : `${r > l ? 'right' : 'left'} side ${gap.toFixed(1)}% bigger`}</span>
                })}
              </div>
            </div>
            <div style={card}>
              <div style={{ ...title, marginBottom: 10 }}>More from the scan</div>
              <Table heads={['Measure', 'Latest', 'Previous']} rows={MORE.map(([key, label, digits]) => [label,
                latest[key] == null ? '—' : Number(latest[key]).toFixed(digits),
                previous?.[key] == null ? '—' : Number(previous[key]).toFixed(digits)])} />
            </div>
          </div>

          <div style={card}>
            <div style={{ ...title, marginBottom: 10 }}>Scan history</div>
            <Table heads={['Scan', ...BODY.map(b => `${b.label} (${b.unit})`)]} rows={[...scans].reverse().map((s, i, all) => [when(s.date), ...BODY.map(b => (
              s[b.key] == null ? '—' : <>{Number(s[b.key]).toFixed(1)}{all[i + 1]?.[b.key] != null && <Change value={Number(s[b.key]) - Number(all[i + 1][b.key])} digits={1} neutral={!b.color} lowerIsBetter={b.low} />}</>
            ))])} />
          </div>
        </>
      )}
    </div>
  )
}
