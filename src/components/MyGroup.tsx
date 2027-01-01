import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useStrength } from '../hooks/useStrength'
import { useTeamGrades } from '../hooks/useTeamGrades'
import { useTeamPractice } from '../hooks/useTeamPractice'
import { useGameReports, toLudoStats } from '../hooks/useGameReports'
import { teamCompletion, daysBefore, shortDay, TESTS } from '../lib/strength'
import { weekOf } from '../lib/arc'
import { nameKey } from '../lib/gradebook'
import TrendChart from './TrendChart'
import type { HistoryPoint } from '../lib/ludolytics/seasonData'
import type { Player } from '../types'

const HDG = "'Oswald', sans-serif"
const NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const GREEN = '#16A34A', YELLOW = '#EAB308', RED = '#DC2626', TEXT = '#111827', SUB = '#6B7280', MUTED = '#9CA3AF', BRAND = '#B20000', BORDER = '#E8E3D8'
const card: React.CSSProperties = { background: '#fff', border: `1px solid ${BORDER}`, borderRadius: 5, padding: '12px 16px', minWidth: 0 }
const heading: React.CSSProperties = { fontFamily: HDG, fontSize: 13, fontWeight: 700, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }
const small: React.CSSProperties = { fontSize: 10, color: MUTED }
const WEEKS = 8

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0)
const show = (v: number | null | undefined, digits = 1) => (v == null ? '—' : v.toFixed(digits))
const share = (m: number, a: number) => (a ? `${Math.round(m / a * 100)}%` : '—')
const gradeColor = (v: number) => (v >= 90 ? GREEN : v >= 85 ? YELLOW : RED)
const courseColor = (v: number) => (v >= 85 ? TEXT : v >= 75 ? '#B45309' : RED)

const Arrow = ({ change, low = 0, neutral, lowerIsBetter }: { change: number | null; low?: number; neutral?: boolean; lowerIsBetter?: boolean }) =>
  change == null || Math.abs(change) <= low ? null
    : <span style={{ fontSize: 11, marginLeft: 3, color: neutral ? MUTED : change > 0 !== !!lowerIsBetter ? GREEN : RED }}>{change > 0 ? '▲' : '▼'}</span>

function Stat({ label, value, color = TEXT, note, arrow }: { label: string; value: string; color?: string; note?: string; arrow?: React.ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: HDG, fontSize: 9, letterSpacing: '0.1em', color: MUTED, textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontFamily: NUM, fontWeight: 900, fontSize: 24, lineHeight: 1.15, color: value === '—' ? MUTED : color }}>{value}{arrow}</div>
      {note && <div style={small}>{note}</div>}
    </div>
  )
}

const stats: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 10 }

function Chart({ title, points, digits }: { title: string; points: { label: string; value: number }[]; digits: number }) {
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ ...small, marginBottom: 2 }}>{title}</div>
      {points.length > 1 ? <TrendChart points={points} digits={digits} height={110} /> : <div style={small}>Needs two entries to show a trend.</div>}
    </div>
  )
}

interface Shooting { week: Map<string, number>; goal: Map<string, number>; teamGoal: number | null }

/** Makes by player and week (Sunday start) from logged workouts, HomeCourt+ and Shot Cam, as on the Shooting tab. */
function useGroupShooting(ids: string[], since: string): Shooting {
  const [data, setData] = useState<Shooting>({ week: new Map(), goal: new Map(), teamGoal: null })
  const key = ids.join()
  useEffect(() => {
    if (!ids.length) return
    Promise.all([
      supabase.from('shooting_workouts').select('player_id,date,workout_type,baylor_makes,ft_makes,hc_fg2_made,hc_fg3_made').in('player_id', ids).gte('date', since),
      supabase.from('arc_weeks').select('player_id,week_start,makes').in('player_id', ids).gte('week_start', since),
      supabase.from('shot_cam_sessions').select('player_id,workout_date,makes').in('player_id', ids).gte('workout_date', since),
      supabase.from('arc_goals').select('player_id,weekly_makes'),
    ]).then(([sw, wk, cam, goals]) => {
      const week = new Map<string, number>()
      const add = (id: string, date: string, makes: number) => week.set(`${id}|${weekOf(date)}`, (week.get(`${id}|${weekOf(date)}`) ?? 0) + makes)
      for (const w of sw.data ?? []) {
        add(w.player_id, w.date.slice(0, 10), w.workout_type === 'Baylor' ? w.baylor_makes ?? 0
          : w.workout_type === 'Free Throws' ? w.ft_makes ?? 0 : (w.hc_fg2_made ?? 0) + (w.hc_fg3_made ?? 0))
      }
      for (const w of wk.data ?? []) add(w.player_id, w.week_start, w.makes)
      for (const s of cam.data ?? []) add(s.player_id, s.workout_date, s.makes)
      const rows = goals.data ?? []
      setData({
        week,
        goal: new Map(rows.filter(g => g.player_id).map(g => [g.player_id, g.weekly_makes])),
        teamGoal: rows.find(g => !g.player_id)?.weekly_makes ?? null,
      })
    })
  }, [key, since])
  return data
}

/** A mentor's players in detail, with whoever needs attention first. */
export default function MyGroup({ teamId, playerIds }: { teamId: string; playerIds: string[] }) {
  const navigate = useNavigate()
  const strength = useStrength(teamId)
  const grades = useTeamGrades(teamId)
  const practice = useTeamPractice(teamId)
  const games = useGameReports()
  const [focus, setFocus] = useState('')
  const thisWeek = weekOf(new Date().toISOString().slice(0, 10))
  const lastWeek = daysBefore(thisWeek, 7)
  const weeks = Array.from({ length: WEEKS }, (_, i) => daysBefore(thisWeek, (WEEKS - 1 - i) * 7))
  const shooting = useGroupShooting(playerIds, weeks[0])

  if (strength.isLoading || grades.isLoading || practice.isLoading || games.isLoading) return <p style={{ fontSize: 12, color: MUTED, padding: '0 20px' }}>Loading your group…</p>

  const season = teamCompletion(strength.lifts)
  const recent = teamCompletion(strength.lifts, 28)
  const gameStats = toLudoStats(games.allStats, games.players, strength.players.map(p => ({ id: p.id, name: p.name, number: p.jersey, isActive: true, isAlumni: false }) as Player))

  const people = strength.players.filter(p => playerIds.includes(p.id)).map(p => {
    const checks = grades.records.filter(r => r.playerId === p.id || nameKey(r.playerName) === nameKey(p.name))
    const grade = checks.at(-1), before = checks.at(-2)
    const courses = [...(grade?.courses ?? [])].sort((a, b) => a.grade - b.grade)
    const done = season.rateFor(p.id), lately = recent.rateFor(p.id)
    const lifts = strength.lifts.filter(l => l.player_id === p.id)
    const scans = strength.inbody.filter(r => r.player_id === p.id)
    const tests = strength.tests.filter(r => r.player_id === p.id)
    const pr = practice.season?.players.find(x => x.playerId === p.id)
    const history = pr?.history ?? []
    const played = gameStats.filter(g => g.playerId === p.id).sort((a, b) => String(a.date).localeCompare(String(b.date)))
    const byWeek = weeks.map(w => ({ week: w, makes: shooting.week.get(`${p.id}|${w}`) ?? 0 }))
    const makes = shooting.week.get(`${p.id}|${thisWeek}`) ?? 0
    const previous = shooting.week.get(`${p.id}|${lastWeek}`) ?? 0
    const goal = shooting.goal.get(p.id) ?? shooting.teamGoal
    const flags = [
      ...courses.filter(c => c.grade < 75).map(c => `${c.course} ${c.grade}`),
      ...(done && done.pct < 60 ? [`Lifting ${done.pct}%`] : []),
      ...(goal && previous < goal * 0.85 ? [`Shot ${previous} of ${goal} last week`] : []),
    ]
    return { p, checks, grade, before, courses, done, lately, lifts, scans, tests, pr, history, played, byWeek, makes, previous, goal, flags }
  }).sort((a, b) => b.flags.length - a.flags.length || a.p.name.localeCompare(b.p.name))

  if (!people.length) return <p style={{ fontSize: 12, color: MUTED, padding: '0 20px' }}>No active players in this group.</p>

  // ── Group totals ──
  const avgGrade = mean(people.flatMap(x => (x.grade ? [x.grade.gradePct] : [])))
  const avgBefore = mean(people.flatMap(x => (x.before ? [x.before.gradePct] : [])))
  const avgLift = mean(people.flatMap(x => (x.done ? [x.done.pct] : [])))
  const avgLately = mean(people.flatMap(x => (x.lately ? [x.lately.pct] : [])))
  const wins = sum(people, x => x.pr?.record.w ?? 0), losses = sum(people, x => x.pr?.record.l ?? 0)
  const avgCp = mean(people.flatMap(x => (x.pr ? [x.pr.total.casper / x.pr.gp] : [])))
  const attention = people.filter(x => x.flags.length).length

  const shown = focus ? people.filter(x => x.p.id === focus) : people

  return (
    <div style={{ padding: '0 20px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ ...card, ...stats, gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
        <Stat label="Players" value={String(people.length)} note={attention ? `${attention} need${attention === 1 ? 's' : ''} attention` : 'All on track'} />
        <Stat label="Group grade average" value={show(avgGrade, 2)} color={avgGrade == null ? MUTED : gradeColor(avgGrade)}
          arrow={<Arrow change={avgGrade != null && avgBefore != null ? avgGrade - avgBefore : null} low={0.25} />} />
        <Stat label="Lift completion" value={avgLift == null ? '—' : `${Math.round(avgLift)}%`} color={avgLift == null ? MUTED : avgLift >= 80 ? GREEN : avgLift >= 60 ? YELLOW : RED}
          arrow={<Arrow change={avgLift != null && avgLately != null ? avgLately - avgLift : null} low={2} />} />
        <Stat label="Practice record" value={`${wins}-${losses}`} color={wins === losses ? TEXT : wins > losses ? GREEN : RED} note="Combined" />
        <Stat label="Casper / practice" value={show(avgCp)} />
        <Stat label="Makes this week" value={sum(people, x => x.makes).toLocaleString('en-US')} note={`Last week ${sum(people, x => x.previous).toLocaleString('en-US')}`} />
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {[{ id: '', name: 'Whole group' }, ...people.map(x => x.p)].map(p => (
          <button key={p.id} type="button" onClick={() => setFocus(p.id)} aria-pressed={focus === p.id}
            style={{ fontFamily: HDG, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '5px 12px', borderRadius: 3, cursor: 'pointer',
              border: `1px solid ${focus === p.id ? BRAND : BORDER}`, background: focus === p.id ? BRAND : '#fff', color: focus === p.id ? '#fff' : SUB }}>
            {p.name}
          </button>
        ))}
      </div>

      {shown.map(({ p, checks, grade, before, courses, done, lately, lifts, scans, tests, pr, history, played, byWeek, makes, previous, goal, flags }) => {
        const recentOf = (f: (h: HistoryPoint) => number) => {
          const all = mean(history.map(f)), last = mean(history.slice(-3).map(f))
          return all == null || last == null ? null : last - all
        }
        const t = pr?.tally
        const weighed = scans.filter(s => s.weight != null)
        const scan = scans.at(-1), prior = scans.at(-2)
        const last28 = lifts.filter(l => l.date >= daysBefore(new Date().toISOString().slice(0, 10), 27))
        const ppg = mean(played.map(g => g.pts))
        const trM = sum(history, h => h.trans.m), trA = sum(history, h => h.trans.a)
        const thM = sum(history, h => h.thes.m), thA = sum(history, h => h.thes.a)
        return (
          <section key={p.id} style={{ border: `1px solid ${BORDER}`, borderTop: `4px solid ${flags.length ? RED : GREEN}`, borderRadius: 6, padding: 12, background: '#EDE8DB' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <div style={{ fontFamily: HDG, fontSize: 26, fontWeight: 700, textTransform: 'uppercase', color: TEXT }}>
                {p.jersey && <span style={{ color: BRAND }}>#{p.jersey} </span>}{p.name}
              </div>
              <button type="button" onClick={() => navigate(`/player/${p.id}`)} style={{ fontFamily: HDG, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', color: BRAND, background: 'none', border: 'none', cursor: 'pointer' }}>Full profile ›</button>
            </div>
            {flags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
                {flags.map(f => <span key={f} style={{ fontSize: 11, fontWeight: 600, color: RED, background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 3, padding: '2px 7px' }}>{f}</span>)}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))', gap: 10 }}>
              <div style={card}>
                <div style={heading}>Grades</div>
                <div style={stats}>
                  <Stat label="Average" value={show(grade?.gradePct, 2)} color={grade ? gradeColor(grade.gradePct) : MUTED}
                    arrow={<Arrow change={grade && before ? grade.gradePct - before.gradePct : null} low={0.25} />} />
                  <Stat label="GPA" value={show(grade?.gpa, 2)} />
                  <Stat label="Start" value={!grade ? '—' : grade.gradePct >= 75 ? 'Yes' : grade.gradePct >= 70 ? 'Play only' : 'No'}
                    color={!grade ? MUTED : grade.gradePct >= 75 ? GREEN : grade.gradePct >= 70 ? YELLOW : RED} />
                </div>
                {courses.map(c => {
                  const was = before?.courses.find(x => x.course === c.course)
                  return (
                    <div key={c.course} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, padding: '4px 0', borderBottom: `1px solid ${BORDER}` }}>
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.course}</span>
                      <span style={{ fontWeight: 700, color: courseColor(c.grade), whiteSpace: 'nowrap' }}>{c.grade}<Arrow change={was ? c.grade - was.grade : null} low={0.5} /></span>
                    </div>
                  )
                })}
                <Chart title="Average by grade check" digits={1} points={checks.slice(-8).map(r => ({ label: shortDay(r.importDate), value: r.gradePct }))} />
              </div>

              <div style={card}>
                <div style={heading}>Practice</div>
                {!pr ? <div style={small}>No practice stats yet.</div> : (
                  <>
                    <div style={stats}>
                      <Stat label="Record" value={`${pr.record.w}-${pr.record.l}`} color={pr.record.w === pr.record.l ? TEXT : pr.record.w > pr.record.l ? GREEN : RED} note={`${pr.gp} practices`} />
                      <Stat label="Casper" value={show(pr.total.casper / pr.gp)} arrow={<Arrow change={recentOf(h => h.cp)} low={0.3} />} />
                      <Stat label="PER" value={show(pr.perAvg)} arrow={<Arrow change={recentOf(h => h.per)} low={0.5} />} />
                      <Stat label="Points" value={show(pr.ptsPerG)} arrow={<Arrow change={recentOf(h => h.pts)} low={0.3} />} />
                      <Stat label="Rebounds" value={show(t ? (t.or + t.dr) / pr.gp : null)} arrow={<Arrow change={recentOf(h => h.tally.or + h.tally.dr)} low={0.2} />} />
                      <Stat label="Assists" value={show(t ? t.ast / pr.gp : null)} arrow={<Arrow change={recentOf(h => h.tally.ast)} low={0.2} />} />
                      <Stat label="Turnovers" value={show(pr.toTotal / pr.gp)} arrow={<Arrow change={recentOf(h => h.toCount)} low={0.2} lowerIsBetter />} />
                      <Stat label="FG" value={t ? share(t.atrM + t.nonatr2M + t.fg3M, t.atrA + t.nonatr2A + t.fg3A) : '—'} />
                      <Stat label="3FG" value={t ? share(t.fg3M, t.fg3A) : '—'} note={t ? `${t.fg3M}-${t.fg3A}` : undefined} />
                      <Stat label="Live FT" value={t ? share(t.ftM, t.ftA) : '—'} note={t ? `${t.ftM}-${t.ftA}` : undefined} />
                      <Stat label="Transition 3s" value={share(trM, trA)} note={`${trM}-${trA}`} />
                      <Stat label="Thespian 3s" value={share(thM, thA)} note={`${thM}-${thA}`} />
                      <Stat label="Baylor" value={show(pr.drills.baylorAvg || null)} note="of 75" />
                      <Stat label="90-Second" value={show(pr.drills.ninetyAvg || null)} note="of 20" />
                      <Stat label="FT drill" value={show(pr.drills.ftAvg || null)} note="of 20" />
                    </div>
                    <Chart title="Casper points, last 8 practices" digits={1} points={history.slice(-8).map(h => ({ label: shortDay(h.date), value: h.cp }))} />
                  </>
                )}
              </div>

              <div style={card}>
                <div style={heading}>Strength &amp; body</div>
                <div style={stats}>
                  <Stat label="Lift completion" value={done ? `${done.pct}%` : '—'} color={!done ? MUTED : done.pct >= 80 ? GREEN : done.pct >= 60 ? YELLOW : RED}
                    note={done ? `${done.done} of ${done.of}` : undefined} arrow={<Arrow change={done && lately ? lately.pct - done.pct : null} low={2} />} />
                  <Stat label="Days lifted" value={String(last28.length)} note="Last 28 days" />
                  <Stat label="Pounds moved" value={Math.round(sum(last28, l => Number(l.volume_load))).toLocaleString('en-US')} note="Last 28 days" />
                  {([['weight', 'Weight', true, false], ['lean_body_mass', 'Lean mass', false, false], ['pbf', 'Body fat %', false, true]] as const).map(([key, label, neutral, lowerIsBetter]) => (
                    <Stat key={key} label={label} value={show(scan?.[key] == null ? null : Number(scan[key]))}
                      arrow={<Arrow change={scan?.[key] != null && prior?.[key] != null ? Number(scan[key]) - Number(prior[key]) : null} low={0.2} neutral={neutral} lowerIsBetter={lowerIsBetter} />} />
                  ))}
                  {TESTS.map(test => {
                    const values = tests.filter(r => r[test.key] != null).map(r => Number(r[test.key]))
                    return <Stat key={test.key} label={test.label} value={show(values.at(-1), test.digits)} note={test.unit}
                      arrow={<Arrow change={values.length > 1 ? values.at(-1)! - values.at(-2)! : null} lowerIsBetter={test.lowerIsBetter} />} />
                  })}
                </div>
                <Chart title="Weight (lb)" digits={1} points={weighed.slice(-8).map(s => ({ label: shortDay(s.date), value: Number(s.weight) }))} />
              </div>

              <div style={card}>
                <div style={heading}>Shooting on their own</div>
                <div style={stats}>
                  <Stat label="This week" value={makes.toLocaleString('en-US')} color={!goal ? TEXT : makes >= goal ? GREEN : makes >= goal * 0.85 ? YELLOW : RED} note={goal ? `Goal ${goal}` : 'No weekly goal set'} />
                  <Stat label="Last week" value={previous.toLocaleString('en-US')} />
                  <Stat label={`Last ${WEEKS} weeks`} value={sum(byWeek, w => w.makes).toLocaleString('en-US')} />
                </div>
                <Chart title="Makes by week" digits={0} points={byWeek.some(w => w.makes) ? byWeek.map(w => ({ label: shortDay(w.week), value: w.makes })) : []} />

                <div style={{ ...heading, marginTop: 16 }}>Games</div>
                {!played.length ? <div style={small}>No games yet.</div> : (
                  <>
                    <div style={stats}>
                      <Stat label="Games" value={String(played.length)} />
                      <Stat label="Points" value={show(ppg)} />
                      <Stat label="Rebounds" value={show(mean(played.map(g => g.oreb + g.dreb)))} />
                      <Stat label="Assists" value={show(mean(played.map(g => g.ast)))} />
                      <Stat label="Turnovers" value={show(mean(played.map(g => g.to)))} />
                      <Stat label="FG" value={share(sum(played, g => g.fgm), sum(played, g => g.fga))} />
                      <Stat label="3FG" value={share(sum(played, g => g.fgm3), sum(played, g => g.fga3))} />
                      <Stat label="FT" value={share(sum(played, g => g.ftm), sum(played, g => g.fta))} />
                    </div>
                    <Chart title="Points, last 8 games" digits={0} points={played.slice(-8).map(g => ({ label: g.date ? shortDay(String(g.date).slice(0, 10)) : '', value: g.pts }))} />
                  </>
                )}
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
