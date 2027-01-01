import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useStrength } from '../hooks/useStrength'
import { useTeamGrades } from '../hooks/useTeamGrades'
import { useTeamPractice } from '../hooks/useTeamPractice'
import { teamCompletion, daysBefore } from '../lib/strength'
import { weekOf } from '../lib/arc'
import { nameKey } from '../lib/gradebook'

const HDG = "'Oswald', sans-serif"
const NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const GREEN = '#16A34A', YELLOW = '#EAB308', RED = '#DC2626', TEXT = '#111827', MUTED = '#9CA3AF', BRAND = '#B20000', BORDER = '#E8E3D8'

const Arrow = ({ change, low = 0, neutral }: { change: number | null; low?: number; neutral?: boolean }) =>
  change == null || Math.abs(change) <= low ? null
    : <span style={{ fontSize: 11, marginLeft: 3, color: neutral ? MUTED : change > 0 ? GREEN : RED }}>{change > 0 ? '▲' : '▼'}</span>

function Stat({ label, value, color = TEXT, note, arrow }: { label: string; value: string; color?: string; note?: string; arrow?: React.ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: HDG, fontSize: 9, letterSpacing: '0.1em', color: MUTED, textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontFamily: NUM, fontWeight: 900, fontSize: 24, lineHeight: 1.15, color: value === '—' ? MUTED : color }}>{value}{arrow}</div>
      {note && <div style={{ fontSize: 10, color: MUTED }}>{note}</div>}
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

/** A mentor's players at a glance, with whoever needs attention first. */
export default function MyGroup({ teamId, playerIds }: { teamId: string; playerIds: string[] }) {
  const navigate = useNavigate()
  const strength = useStrength(teamId)
  const grades = useTeamGrades(teamId)
  const practice = useTeamPractice(teamId)
  const thisWeek = weekOf(new Date().toISOString().slice(0, 10))
  const lastWeek = daysBefore(thisWeek, 7)
  const shooting = useGroupShooting(playerIds, lastWeek)

  if (strength.isLoading || grades.isLoading || practice.isLoading) return <p style={{ fontSize: 12, color: MUTED, padding: '0 20px' }}>Loading your group…</p>

  const season = teamCompletion(strength.lifts)
  const recent = teamCompletion(strength.lifts, 28)

  const cards = strength.players.filter(p => playerIds.includes(p.id)).map(p => {
    const checks = grades.records.filter(r => r.playerId === p.id || nameKey(r.playerName) === nameKey(p.name))
    const grade = checks.at(-1), before = checks.at(-2)
    const low = (grade?.courses ?? []).filter(c => c.grade < 75).sort((a, b) => a.grade - b.grade)
    const done = season.rateFor(p.id), lately = recent.rateFor(p.id)
    const scans = strength.inbody.filter(r => r.player_id === p.id && r.weight != null)
    const scan = scans.at(-1), prior = scans.at(-2)
    const pr = practice.season?.players.find(x => x.playerId === p.id)
    const cpRecent = pr ? pr.history.slice(-3).reduce((a, h) => a + h.cp, 0) / Math.min(3, pr.history.length) : 0
    const cp = pr ? pr.total.casper / pr.gp : null
    const makes = shooting.week.get(`${p.id}|${thisWeek}`) ?? 0
    const previous = shooting.week.get(`${p.id}|${lastWeek}`) ?? 0
    const goal = shooting.goal.get(p.id) ?? shooting.teamGoal
    const flags = [
      ...low.map(c => `${c.course} ${c.grade}`),
      ...(done && done.pct < 60 ? [`Lifting ${done.pct}%`] : []),
      ...(goal && previous < goal * 0.85 ? [`Shot ${previous} of ${goal} last week`] : []),
    ]
    return { p, grade, before, done, lately, scan, prior, pr, cp, cpRecent, makes, previous, goal, flags }
  }).sort((a, b) => b.flags.length - a.flags.length || a.p.name.localeCompare(b.p.name))

  if (!cards.length) return <p style={{ fontSize: 12, color: MUTED, padding: '0 20px' }}>No active players in this group.</p>

  return (
    <div style={{ padding: '0 20px 32px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 420px), 1fr))', gap: 12 }}>
      {cards.map(({ p, grade, before, done, lately, scan, prior, pr, cp, cpRecent, makes, previous, goal, flags }) => (
        <button key={p.id} type="button" onClick={() => navigate(`/player/${p.id}`)}
          style={{ textAlign: 'left', cursor: 'pointer', background: '#fff', border: `1px solid ${BORDER}`, borderTop: `3px solid ${flags.length ? RED : GREEN}`, borderRadius: 5, padding: '12px 16px' }}>
          <div style={{ fontFamily: HDG, fontSize: 18, fontWeight: 700, textTransform: 'uppercase', color: TEXT }}>
            {p.jersey && <span style={{ color: BRAND }}>#{p.jersey} </span>}{p.name}
          </div>
          {flags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
              {flags.map(f => <span key={f} style={{ fontSize: 11, fontWeight: 600, color: RED, background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 3, padding: '2px 7px' }}>{f}</span>)}
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 10 }}>
            <Stat label="Grade average" value={grade ? grade.gradePct.toFixed(2) : '—'}
              color={!grade ? MUTED : grade.gradePct >= 90 ? GREEN : grade.gradePct >= 85 ? YELLOW : RED}
              arrow={<Arrow change={grade && before ? grade.gradePct - before.gradePct : null} low={0.25} />} />
            <Stat label="Lift completion" value={done ? `${done.pct}%` : '—'}
              color={!done ? MUTED : done.pct >= 80 ? GREEN : done.pct >= 60 ? YELLOW : RED}
              note={done ? `${done.done} of ${done.of} workouts` : undefined}
              arrow={<Arrow change={done && lately ? lately.pct - done.pct : null} low={2} />} />
            <Stat label="Weight" value={scan ? `${Number(scan.weight).toFixed(1)}` : '—'}
              note={scan?.lean_body_mass != null ? `Lean ${Number(scan.lean_body_mass).toFixed(1)}` : undefined}
              arrow={<Arrow change={scan && prior ? Number(scan.weight) - Number(prior.weight) : null} low={0.5} neutral />} />
            <Stat label="Practice record" value={pr ? `${pr.record.w}-${pr.record.l}` : '—'}
              color={!pr || pr.record.w === pr.record.l ? TEXT : pr.record.w > pr.record.l ? GREEN : RED} />
            <Stat label="Casper / practice" value={cp == null ? '—' : cp.toFixed(1)}
              arrow={<Arrow change={cp == null ? null : cpRecent - cp} low={0.3} />} />
            <Stat label="Makes this week" value={makes.toLocaleString('en-US')}
              color={!goal ? TEXT : makes >= goal ? GREEN : makes >= goal * 0.85 ? YELLOW : RED}
              note={`${goal ? `Goal ${goal} · ` : ''}last week ${previous}`} />
          </div>
        </button>
      ))}
    </div>
  )
}
