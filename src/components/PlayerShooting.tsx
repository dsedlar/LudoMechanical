import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { rowToWorkout } from '../hooks/usePlayerDashboard'
import { TIERS, weekOf } from '../lib/arc'
import { daysBefore, shortDay } from '../lib/strength'
import type { Player, ShootingWorkout } from '../types'
import { C, HDG, card, title, small } from './PlayerOverview'
import { Tile, Table, tiles, pill } from './PlayerStrength'
import TrendChart from './TrendChart'
import LogShootingModal from './LogShootingModal'
import Shootarounds from './Shootarounds'

interface Week { week_start: string; attempts: number; makes: number; minutes: number; workouts: number; days: number; fg2: number | null; fg3: number | null; streak: number }
interface Cam { workout_date: string; drill: string | null; makes: number; attempts: number }

const RATING = { good: '#059669', close: '#D97706', off: '#B20000' }
const rate = (v: number | null, goal: number) => (v == null ? C.muted : v >= goal ? RATING.good : v >= goal * 0.85 ? RATING.close : RATING.off)
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0)
const div = (a: number, b: number) => (b ? a / b : null)
const mean = (xs: number[]) => div(sum(xs, x => x), xs.length)
const pc = (v: number | null) => (v == null ? '—' : `${Math.round(v * 100)}%`)
const n = (v: number) => v.toLocaleString('en-US')

/** Makes and attempts in one logged workout; null where nothing was recorded. */
function result(w: ShootingWorkout) {
  const add = (...v: (number | null | undefined)[]) => (v.every(x => x == null) ? null : sum(v, x => x ?? 0))
  if (w.workoutType === 'Baylor') return { m: add(w.baylorMakes), a: add(w.baylorAttempts) }
  if (w.workoutType === 'Free Throws') return { m: add(w.ftMakes), a: add(w.ftAttempts) }
  return { m: add(w.hcFg2Made, w.hcFg3Made), a: add(w.hcFg2Att, w.hcFg3Att) }
}

const RANGES = ['Season', 'Last 30 days', 'Last 90 days', 'All time']

/** Green arrow when the last three beat the ones before them; `values` is newest first. */
function Arrow({ values, low }: { values: number[]; low?: boolean }) {
  const now = mean(values.slice(0, 3)), before = mean(values.slice(3))
  if (now == null || before == null || Math.abs(now - before) <= Math.abs(before) * 0.02) {
    return <span title="No real change" style={{ display: 'inline-block', width: 12, height: 3, background: C.muted, borderRadius: 2 }} />
  }
  const up = now > before
  return <span style={{ fontSize: 13, color: up !== !!low ? RATING.good : RATING.off }}>{up ? '▲' : '▼'}</span>
}

export default function PlayerShooting({ player, teamId, canLog }: { player: Player; teamId: string; canLog: boolean }) {
  const [workouts, setWorkouts] = useState<ShootingWorkout[]>([])
  const [weeks, setWeeks] = useState<Week[]>([])
  const [cam, setCam] = useState<Cam[]>([])
  const [goal, setGoal] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [range, setRange] = useState('Season')
  const [trend, setTrend] = useState('Weekly makes')
  const [logging, setLogging] = useState(false)

  const load = useCallback(async () => {
    const [sw, wk, sc, gl] = await Promise.all([
      supabase.from('shooting_workouts').select('*').eq('player_id', player.id).order('date', { ascending: false }),
      supabase.from('arc_weeks').select('*').eq('player_id', player.id).order('week_start', { ascending: false }),
      supabase.from('shot_cam_sessions').select('workout_date,drill,makes,attempts').eq('player_id', player.id).order('workout_date', { ascending: false }),
      supabase.from('arc_goals').select('player_id,weekly_makes'),
    ])
    setError([sw, wk, sc, gl].find(r => r.error)?.error?.message ?? '')
    setWorkouts((sw.data ?? []).map(rowToWorkout))
    setWeeks((wk.data ?? []) as Week[])
    setCam((sc.data ?? []) as Cam[])
    // the player's own goal, otherwise the program minimum
    const goals = gl.data ?? []
    setGoal((goals.find(g => g.player_id === player.id) ?? goals.find(g => !g.player_id))?.weekly_makes ?? null)
    setLoading(false)
  }, [player.id])
  useEffect(() => { load() }, [load])

  if (loading) return <p style={small}>Loading shooting data…</p>
  if (error) return <p style={{ ...small, color: C.brand }}>{error}</p>

  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const season = `${now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1}-07-01`
  const from = range === 'Season' ? season : range === 'All time' ? '' : daysBefore(today, range === 'Last 30 days' ? 29 : 89)

  const logged = workouts.filter(w => w.date >= from)
  const hc = weeks.filter(w => w.week_start >= (from && weekOf(from)))
  const camera = cam.filter(s => s.workout_date >= from)

  // Every make from the three sources, by week (Sunday start)
  const byWeek = new Map<string, number>()
  const add = (date: string, makes: number) => byWeek.set(weekOf(date), (byWeek.get(weekOf(date)) ?? 0) + makes)
  logged.forEach(w => add(w.date, result(w).m ?? 0))
  hc.forEach(w => add(w.week_start, w.makes))
  camera.forEach(s => add(s.workout_date, s.makes))
  const weekList = [...byWeek].sort(([a], [b]) => a.localeCompare(b))
  const totalMakes = sum(weekList, w => w[1])
  const thisWeek = byWeek.get(weekOf(today)) ?? 0

  // Arc Club counts HomeCourt+ and Shot Cam makes over the season, as on the Arc Club page
  const arc = sum(weeks.filter(w => w.week_start >= weekOf(season)), w => w.makes) + sum(cam.filter(s => s.workout_date >= season), s => s.makes)
  const nextTier = TIERS.find(t => arc < t)

  const ft = logged.filter(w => w.workoutType === 'Free Throws' && w.ftAttempts)
  const ftPct = div(sum(ft, w => w.ftMakes ?? 0), sum(ft, w => w.ftAttempts ?? 0))
  const baylor = logged.filter(w => w.workoutType === 'Baylor' && w.baylorMakes != null)
  const baylorGoal = baylor[0]?.baylorDuration === '10min' ? 100 : 75
  const baylorAvg = mean(baylor.map(w => w.baylorMakes!))
  const threes = logged.filter(w => w.hcFg3Att)
  const twos = logged.filter(w => w.hcFg2Att)
  // HomeCourt+ weeks give a percentage for each week; manual entries give makes and attempts
  const three = mean([...hc.flatMap(w => (w.fg3 == null ? [] : [w.fg3 / 100])), ...threes.map(w => (w.hcFg3Made ?? 0) / w.hcFg3Att!)])
  const two = mean([...hc.flatMap(w => (w.fg2 == null ? [] : [w.fg2 / 100])), ...twos.map(w => (w.hcFg2Made ?? 0) / w.hcFg2Att!)])
  const release = logged.filter(w => w.releaseSec != null)
  const empty = logged.filter(w => result(w).m == null).length

  const series: Record<string, { label: string; value: number }[]> = {
    'Weekly makes': weekList.map(([w, v]) => ({ label: shortDay(w), value: v })),
    'Free throw %': [...ft].reverse().map(w => ({ label: shortDay(w.date), value: (w.ftMakes ?? 0) / w.ftAttempts! * 100 })),
    'Baylor': [...baylor].reverse().map(w => ({ label: shortDay(w.date), value: w.baylorMakes! })),
    '3PT %': [...hc].reverse().flatMap(w => (w.fg3 == null ? [] : [{ label: shortDay(w.week_start), value: w.fg3 }])),
    'Release (s)': [...release].reverse().map(w => ({ label: shortDay(w.date), value: w.releaseSec! })),
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ borderBottom: `1px solid ${C.brand}`, paddingBottom: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: '0.18em', color: C.sub }}>{range.toUpperCase()} · LOGGED, HOMECOURT+ AND SHOT CAM</div>
            <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 'clamp(30px, 4.5vw, 46px)', color: C.brand, lineHeight: 1.1 }}>SHOOTING</div>
          </div>
          {canLog && (
            <button onClick={() => setLogging(true)} style={{ ...pill(false), background: C.brand, color: '#fff', border: `1px solid ${C.brand}`, padding: '9px 14px' }}>+ Log workout</button>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {RANGES.map(r => <button key={r} onClick={() => setRange(r)} style={pill(range === r)}>{r}</button>)}
        </div>
      </div>

      <div>
        <div style={tiles}>
          <Tile label="Makes" value={n(totalMakes)} note="All sources" arrow={<Arrow values={[...weekList].reverse().map(w => w[1])} />} />
          <Tile label="This week" value={n(thisWeek)} color={goal ? rate(thisWeek, goal) : C.text} note={goal ? `Goal ${n(goal)} makes` : 'No weekly goal set'} />
          <Tile label="Workouts" value={String(logged.length + sum(hc, w => w.workouts) + camera.length)} note={`${logged.length} logged · ${sum(hc, w => w.workouts)} HC+ · ${camera.length} cam`} />
          <Tile label="Free throw %" value={pc(ftPct)} color={rate(ftPct, 0.8)} note={ft.length ? `Goal 80% · ${sum(ft, w => w.ftMakes ?? 0)}-${sum(ft, w => w.ftAttempts ?? 0)}` : 'Goal 80%'}
            arrow={ft.length > 0 && <Arrow values={ft.map(w => (w.ftMakes ?? 0) / w.ftAttempts!)} />} />
          <Tile label="Baylor average" value={baylorAvg == null ? '—' : baylorAvg.toFixed(1)} color={rate(baylorAvg, baylorGoal)} note={`Goal ${baylorGoal}`}
            arrow={baylor.length > 0 && <Arrow values={baylor.map(w => w.baylorMakes!)} />} />
          <Tile label="3PT %" value={pc(three)} color={rate(three, 0.33)} note="Goal 33%" />
          <Tile label="2PT %" value={pc(two)} />
          <Tile label="Release" value={release.length ? `${mean(release.map(w => w.releaseSec!))!.toFixed(2)}s` : '—'} note="Lower is quicker"
            arrow={release.length > 0 && <Arrow values={release.map(w => w.releaseSec!)} low />} />
          <Tile label="Best streak" value={hc.length ? String(Math.max(...hc.map(w => w.streak))) : '—'} note="Days in a row, HomeCourt+" />
        </div>
        <div style={{ ...small, marginTop: 6 }}>
          Color: <span style={{ color: RATING.good, fontWeight: 700 }}>at goal</span> · <span style={{ color: RATING.close, fontWeight: 700 }}>close</span> · <span style={{ color: RATING.off, fontWeight: 700 }}>short</span>. Arrow: last 3 against earlier ones.
          {empty > 0 && ` ${empty} logged workout${empty === 1 ? ' has' : 's have'} no makes recorded.`}
        </div>
      </div>

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
          <div style={title}>Arc Club</div>
          <div style={small}>{n(arc)} season makes · {nextTier ? `${n(nextTier - arc)} to ${n(nextTier)}` : 'Top tier reached'}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${TIERS.length}, 1fr)`, gap: 8 }}>
          {TIERS.map(t => (
            <div key={t}>
              <div style={{ height: 9, background: C.border }}><div style={{ height: '100%', width: `${Math.min(100, arc / t * 100)}%`, background: arc >= t ? RATING.good : C.brand }} /></div>
              <div style={{ ...small, marginTop: 3 }}>{arc >= t ? '✓ ' : ''}{n(t)}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <div style={title}>Trend</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{Object.keys(series).map(k => <button key={k} onClick={() => setTrend(k)} style={pill(trend === k)}>{k}</button>)}</div>
        </div>
        {series[trend].length ? <TrendChart digits={trend === 'Release (s)' ? 2 : 0} height={170} points={series[trend]} /> : <p style={small}>Nothing recorded in this range.</p>}
      </div>

      <div style={card}>
        <div style={{ ...title, marginBottom: 10 }}>Workout log</div>
        {!logged.length ? <p style={small}>No workouts logged in this range.</p> : (
          <div style={{ maxHeight: 360, overflowY: 'auto' }}>
            <Table heads={['Date', 'Workout', 'Made', 'Attempts', 'Pct', 'Release']} rows={logged.map(w => {
              const { m, a } = result(w)
              return [shortDay(w.date), w.workoutType + (w.baylorDuration ? ` (${w.baylorDuration})` : ''), m ?? 'not recorded', a ?? '—', m != null && a ? pc(m / a) : '—', w.releaseSec != null ? `${w.releaseSec}s` : '—']
            })} />
          </div>
        )}
      </div>

      <div style={card}>
        <Shootarounds playerId={player.id} />
      </div>

      {hc.length > 0 && (
        <div style={card}>
          <div style={{ ...title, marginBottom: 10 }}>HomeCourt+ weeks</div>
          <Table heads={['Week of', 'Makes', 'Attempts', 'FG%', '2PT%', '3PT%', 'Minutes', 'Workouts', 'Days']} rows={hc.map(w => [
            shortDay(w.week_start), n(w.makes), n(w.attempts), pc(div(w.makes, w.attempts)), w.fg2 == null ? '—' : `${w.fg2}%`, w.fg3 == null ? '—' : `${w.fg3}%`, w.minutes, w.workouts, w.days,
          ])} />
        </div>
      )}

      {camera.length > 0 && (
        <div style={card}>
          <div style={{ ...title, marginBottom: 10 }}>Shot Cam sessions</div>
          <Table heads={['Date', 'Drill', 'Made', 'Attempts', 'Pct']} rows={camera.map(s => [shortDay(s.workout_date), s.drill ?? '—', s.makes, s.attempts, pc(div(s.makes, s.attempts))])} />
        </div>
      )}

      {logging && (
        <LogShootingModal teamId={teamId} players={[player]} defaultPlayerId={player.id}
          onSaved={() => { setLogging(false); load() }} onClose={() => setLogging(false)} />
      )}
    </div>
  )
}
