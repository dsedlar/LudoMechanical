import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useStrength } from '../hooks/useStrength'
import type { useTeamPractice } from '../hooks/useTeamPractice'
import type { GradeRecord } from '../hooks/useTeamGrades'
import { buildSeason } from '../lib/ludolytics/seasonData'
import { compute, emptyTally } from '../lib/ludolytics/stats'
import { teamCompletion, daysBefore, shortDay } from '../lib/strength'
import type { ShootingWorkout } from '../types'
import TrendChart from './TrendChart'

export const C = { card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8', phaseBg: '#F3EBD3', text: '#111827', sub: '#6B7280', muted: '#9CA3AF', deep: '#3C0019', green: '#059669' } as const
export const NUM = "'Barlow Condensed', 'Oswald', sans-serif"
export const HDG = "'Oswald', sans-serif"
export const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 18px', minWidth: 0 }
export const title: React.CSSProperties = { fontFamily: HDG, fontSize: 16, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.04em' }
export const small: React.CSSProperties = { fontSize: 11, color: C.sub }

// Elite starts at the program target; the lower steps are still to be confirmed
export const RANGES = [
  { key: 'pps', label: 'PPS',  steps: [0.7, 1.1, 1.3, 1.5, 1.7, 1.9],   target: 1.7,  show: (v: number) => v.toFixed(2) },
  { key: 'ts',  label: 'TS%',  steps: [0.35, 0.5, 0.55, 0.6, 0.65, 0.8], target: 0.65, show: (v: number) => `${Math.round(v * 100)}%` },
  { key: 'ato', label: 'A/TO', steps: [0, 1.0, 1.5, 1.75, 2.0, 3.0],     target: 2.0,  show: (v: number) => v.toFixed(1) },
] as const
const TIERS = ['Below', 'Average', 'Above', 'High-level', 'Elite']
const TIER_COLORS = ['#F0E8D8', '#E3D9C0', '#F5EDD6', '#D97070', C.brand]

/** Position along five equal-width bands. */
function place(v: number, steps: readonly number[]) {
  let i = 0
  while (i < 4 && v >= steps[i + 1]) i++
  const within = Math.min(1, Math.max(0, (v - steps[i]) / (steps[i + 1] - steps[i])))
  return { tier: TIERS[i], pct: (i + within) * 20 }
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const one = (v: number | null) => (v == null ? '—' : v.toFixed(1))

function makesAttempts(w: ShootingWorkout) {
  if (w.workoutType === 'Baylor') return w.baylorMakes ?? 0
  if (w.workoutType === 'Free Throws') return w.ftMakes ?? 0
  return (w.hcFg2Made ?? 0) + (w.hcFg3Made ?? 0)
}

export function zoneStyle(pct: number | null): React.CSSProperties {
  if (pct == null) return { background: '#F3F4F6', color: C.muted }
  if (pct >= 45) return { background: C.brand, color: '#fff' }
  if (pct >= 38) return { background: '#D97070', color: C.text }
  return { background: '#F5EDD6', color: C.text }
}

export function RangeBars({ values }: { values: Record<(typeof RANGES)[number]['key'], number | null> }) {
  return (
    <>
      {RANGES.map(r => {
        const v = values[r.key]
        const at = v == null ? null : place(v, r.steps)
        return (
          <div key={r.key} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <strong>{r.label}</strong>
              <span>{v == null ? 'No data' : `${r.show(v)} · ${at!.tier}`} · target {r.show(r.target)}</span>
            </div>
            <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 2 }}>
              {TIER_COLORS.map(c => <div key={c} style={{ height: 14, background: c }} />)}
              {at && <div style={{ position: 'absolute', top: -3, height: 20, width: 3, background: '#000', left: `calc(${at.pct}% - 1.5px)` }} />}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 2, fontSize: 9, color: C.sub, marginTop: 3 }}>
              {TIERS.map(t => <span key={t}>{t}</span>)}
            </div>
          </div>
        )
      })}
    </>
  )
}

export default function PlayerOverview({ playerId, teamId, own, showPrivate, practice, shooting, grades, days }: {
  playerId: string; teamId: string; own: boolean
  showPrivate: boolean // lifting, body and grades: coaches and the player only
  practice: ReturnType<typeof useTeamPractice>
  shooting: ShootingWorkout[]
  grades: GradeRecord[]
  days: number // 0 = season to date
}) {
  const { lifts, tests, inbody } = useStrength(teamId)
  const [mySessions, setMySessions] = useState<{ date: string; done: boolean }[]>([])
  useEffect(() => {
    if (own) supabase.rpc('my_lift_sessions').then(({ data }) => setMySessions(data ?? []))
  }, [own])

  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const seasonStart = `${now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1}-07-01`
  const from = days ? daysBefore(today, days - 1) : seasonStart

  // Same calculations as the Practice page, narrowed to the chosen dates
  const me = useMemo(() => {
    const input = practice.input
    if (!input) return null
    const ids = new Set(input.practices.filter(p => p.practice_date >= from).map(p => p.id))
    const result = buildSeason({
      practices: input.practices.filter(p => ids.has(p.id)),
      roster: input.roster.filter(r => ids.has(r.practice_id)),
      squads: input.squads.filter(s => ids.has(s.practice_id)),
      events: input.events.filter(e => ids.has(e.practice_id)),
      drills: input.drills.filter(d => ids.has(d.practice_id)),
    })
    return result.players.find(p => p.playerId === playerId) ?? null
  }, [practice.input, playerId, from])

  const history = me?.history ?? []
  const gradeOf = new Map((practice.input?.practices ?? []).map(p => [p.id, p.grade]))
  const practiceGrades = history.flatMap(h => (gradeOf.get(h.practiceId) == null ? [] : [Number(gradeOf.get(h.practiceId))]))
  const casper = history.map(h => h.cp)
  // "Baseline" is the first three practices of the season
  const growth = (xs: number[]) => {
    if (days || xs.length < 6) return { from: '', sub: `${xs.length} practice${xs.length === 1 ? '' : 's'}` }
    const base = mean(xs.slice(0, 3))!, all = mean(xs)!
    return { from: `from ${base.toFixed(1)}`, sub: `${all >= base ? '+' : ''}${(all - base).toFixed(1)} since the first three` }
  }

  const workouts = shooting.filter(w => w.date >= from)
  const makes = workouts.reduce((a, w) => a + makesAttempts(w), 0)
  const seasonMakes = shooting.filter(w => w.date >= seasonStart).reduce((a, w) => a + makesAttempts(w), 0)

  const completion = teamCompletion(lifts, days)
  const mine = own ? mySessions.filter(s => s.date >= from) : null
  const rate = mine
    ? (mine.length ? { done: mine.filter(s => s.done).length, of: mine.length } : null)
    : completion.rateFor(playerId)

  const kpis = [
    { label: 'PRACTICE GRADE AVG', value: one(mean(practiceGrades)), ...growth(practiceGrades) },
    { label: 'CASPER POINTS / PRACTICE', value: one(mean(casper)), ...growth(casper) },
    { label: 'SHOOTING WORKOUT MAKES', value: makes.toLocaleString('en-US'), from: '', sub: `${workouts.length} workout${workouts.length === 1 ? '' : 's'}` },
    ...(showPrivate ? [{ label: 'LIFT COMPLETION', value: rate ? `${Math.round(rate.done / rate.of * 100)}%` : '—', from: '', sub: rate ? `${rate.done} of ${rate.of} team workouts` : 'No TeamBuildr data' }] : []),
  ]

  const tally = me?.tally ?? emptyTally()
  const computed = compute(tally)
  const hasShots = computed.fga > 0 || tally.ftA > 0
  const values = { pps: hasShots ? computed.pps : null, ts: hasShots ? computed.ts : null, ato: tally.ast || tally.to ? computed.ato : null }

  const zone = (...keys: (keyof NonNullable<typeof me>['zones'])[]) => {
    const m = keys.reduce((a, k) => a + (me?.zones[k].m ?? 0), 0)
    const a = keys.reduce((s, k) => s + (me?.zones[k].a ?? 0), 0)
    return { m, a }
  }
  const top = [
    { label: 'L Corner 3', ...zone('cornerLeft') }, { label: 'L Wing 3', ...zone('wingLeft') }, { label: 'Top 3', ...zone('top') },
    { label: 'R Wing 3', ...zone('wingRight') }, { label: 'R Corner 3', ...zone('cornerRight') },
  ]
  const bottom = [
    { label: 'Mid-range', span: 2, ...zone('paint', 'midLeft', 'midRight') },
    { label: 'Rim', span: 1, ...zone('rim') },
    { label: 'Free throws', span: 2, m: tally.ftM, a: tally.ftA },
  ]
  const zoneCell = (z: { label: string; m: number; a: number; span?: number }) => {
    const pct = z.a ? Math.round(z.m / z.a * 100) : null
    return (
      <div key={z.label} title={`${z.m} of ${z.a}`} style={{ ...zoneStyle(pct), gridColumn: `span ${z.span ?? 1}`, padding: '10px 2px', textAlign: 'center' }}>
        <div style={{ fontFamily: NUM, fontWeight: 700, fontSize: 21 }}>{pct == null ? '—' : `${pct}%`}</div>
        <div style={{ fontSize: 9 }}>{z.label}</div>
      </div>
    )
  }

  // Body and testing since the start of the season
  const scans = inbody.filter(s => s.player_id === playerId && s.date >= seasonStart)
  const verticals = tests.filter(t => t.player_id === playerId && t.date >= seasonStart && t.cmj != null).map(t => Number(t.cmj))
  const delta = (xs: number[]) => (xs.length > 1 ? xs[xs.length - 1] - xs[0] : null)
  const leanValues = scans.flatMap(s => (s.lean_body_mass == null ? [] : [Number(s.lean_body_mass)]))
  const lean = delta(leanValues)
  const fat = delta(scans.flatMap(s => (s.pbf == null ? [] : [Number(s.pbf)])))
  const vert = delta(verticals)
  const signed = (v: number | null, unit = '') => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}${unit}`)

  const grade = grades[grades.length - 1]
  const status = !grade ? null : grade.gradePct >= 75 ? { label: 'START-ELIGIBLE', color: C.deep }
    : grade.gradePct >= 70 ? { label: 'PLAY ONLY', color: '#D97706' } : { label: 'INELIGIBLE', color: C.brand }

  const ft = tally.ftA ? tally.ftM / tally.ftA : null
  const goals = [
    { text: 'Live FT% 70 or better', met: ft == null ? null : ft >= 0.7 },
    { text: 'TS% above 60', met: values.ts == null ? null : values.ts > 0.6 },
    { text: 'A/TO above 2.0', met: values.ato == null ? null : values.ato > 2 },
    ...(showPrivate ? [{ text: 'Lean mass +3 lb', met: lean == null ? null : lean >= 3 }] : []),
  ]
  const measured = goals.filter(g => g.met != null)

  const last = history[history.length - 1]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 8, borderBottom: `1px solid ${C.brand}`, paddingBottom: 8 }}>
        <div>
          <div style={{ fontSize: 10, letterSpacing: '0.18em', color: C.sub }}>{days ? `LAST ${days} DAYS` : `GROWTH SINCE BASELINE · ${shortDay(seasonStart).toUpperCase()} TO TODAY`}</div>
          <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 'clamp(30px, 4.5vw, 46px)', color: C.brand, lineHeight: 1.1 }}>RELENTLESS GROWTH</div>
        </div>
        <div style={small}>{last ? `Last practice ${shortDay(last.date)} · ${history.length} practices` : 'No practices in this range'}</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        {kpis.map(k => (
          <div key={k.label} style={card}>
            <div style={{ fontSize: 10, letterSpacing: '0.12em', color: C.sub }}>{k.label}</div>
            <div style={{ marginTop: 6 }}>
              <span style={{ fontFamily: HDG, fontSize: 34, fontWeight: 600, color: C.brand }}>{k.value}</span>
              {k.from && <span style={{ ...small, marginLeft: 8 }}>{k.from}</span>}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.deep }}>{k.sub}</div>
          </div>
        ))}
      </div>

      <div style={card}>
        <div style={{ ...title, marginBottom: 10 }}>Efficiency vs program ranges</div>
        <RangeBars values={values} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))', gap: 12 }}>
        <div style={card}>
          <div style={title}>Shooting zones</div>
          <div style={{ ...small, marginBottom: 10 }}>Live play in practice</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4, marginBottom: 4 }}>{top.map(zoneCell)}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>{bottom.map(zoneCell)}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, margin: '12px 0 4px' }}>
            <span>5K Shooting Club</span><strong>{seasonMakes.toLocaleString('en-US')} / 5,000</strong>
          </div>
          <div style={{ height: 7, background: C.border }}>
            <div style={{ height: '100%', width: `${Math.min(100, seasonMakes / 50)}%`, background: C.brand }} />
          </div>
        </div>

        {showPrivate && (
          <div style={card}>
            <div style={title}>Body &amp; strength</div>
            <div style={{ ...small, marginBottom: 10 }}>Lean mass (lb) · InBody scans</div>
            {leanValues.length ? (
              <TrendChart digits={1} points={scans.filter(s => s.lean_body_mass != null).map(s => ({ label: shortDay(s.date), value: Number(s.lean_body_mass) }))} />
            ) : <p style={small}>No scans this season.</p>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 10 }}>
              {[[signed(lean), 'Lean mass lb'], [signed(fat, '%'), 'Body fat'], [signed(vert, '"'), 'Vertical']].map(([v, l]) => (
                <div key={l}>
                  <div style={{ fontFamily: HDG, fontSize: 20, color: C.brand }}>{v}</div>
                  <div style={{ fontSize: 11 }}>{l}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {showPrivate && (
          <div style={card}>
            <div style={title}>Classroom</div>
            <div style={{ ...small, marginBottom: 10 }}>{grade ? `Grade check ${shortDay(grade.importDate)}` : 'Grade checks'}</div>
            {!grade ? <p style={small}>No grades uploaded.</p> : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <span style={{ background: status!.color, color: '#fff', fontSize: 10, fontWeight: 700, padding: '5px 9px' }}>{status!.label}</span>
                  <span style={{ fontSize: 12 }}>Average {grade.gradePct.toFixed(1)}</span>
                </div>
                {grade.courses.map(c => (
                  <div key={c.course} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12, padding: '3px 0' }}>
                    <span>{c.course}</span><strong style={{ color: c.grade < 70 ? C.brand : C.text }}>{c.grade}</strong>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      <div style={{ background: C.phaseBg, borderRadius: 5, padding: '14px 18px', display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 10, letterSpacing: '0.14em', color: C.sub }}>EVALUATION GOALS</div>
          <div style={{ fontFamily: HDG, fontSize: 22, color: C.brand }}>
            {measured.length ? `ON TRACK: ${measured.filter(g => g.met).length} OF ${measured.length}` : 'NO DATA YET'}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 12 }}>
          {goals.map(g => (
            <span key={g.text} style={{ color: g.met === false ? C.brand : g.met ? C.text : C.muted, fontWeight: g.met === false ? 700 : 400 }}>
              {g.met == null ? '–' : g.met ? '✓' : '○'} {g.text}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
