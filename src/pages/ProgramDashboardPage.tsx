import { useGameReports } from '../hooks/useGameReports'
import MyGroup from '../components/MyGroup'
import { useMentors } from '../hooks/useMentors'
import { useTeamPractice } from '../hooks/useTeamPractice'
import { useLibrary } from '../hooks/useLibrary'
import { nameKey } from '../lib/gradebook'
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import BrodySummary from '../components/BrodySummary'
import DailyPrompt from '../components/DailyPrompt'
import DefensiveFactors from '../components/DefensiveFactors'
import GradeTrendChart, { type Point } from '../components/GradeTrendChart'
import JvPlayers from '../components/JvPlayers'
import { useJv } from '../hooks/useJv'
import { useStrength } from '../hooks/useStrength'
import { teamCompletion, daysBefore } from '../lib/strength'
import { supabase } from '../lib/supabase'

// ─── Helpers ─────────────────────────────────────────────────────────────────
function computeCurrentSeason(): string {
  const y = new Date().getFullYear(), m = new Date().getMonth()
  return m >= 7 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`
}
function seasonWeek(): number {
  // Season starts early November; each week is 7 days
  const now = new Date()
  // January to March still belongs to the season that began the November before
  const seasonStart = new Date(now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear(), 10, 1) // Nov 1
  if (now < seasonStart) return 1
  return Math.min(Math.ceil((now.getTime() - seasonStart.getTime()) / (7 * 86400000)) + 1, 20)
}
function currentPhase(): 1 | 2 | 3 | 4 {
  const m = new Date().getMonth()
  if (m >= 7 && m <= 9)  return 1
  if (m >= 10 || m <= 1) return 2
  if (m >= 2 && m <= 4)  return 3
  return 4
}

// ─── Types ───────────────────────────────────────────────────────────────────
interface RawPractice {
  player_id: string; date: string; session_name: string; practice_level: number | null
}
interface RawGrade { player_id: string | null; player_name: string; grade_pct: number; gpa: number; import_date: string; squad: string | null; season: string }
interface RawShoot { date: string; workout_type: string; baylor_makes: number | null; hc_fg2_made: number | null; hc_fg3_made: number | null; ft_makes: number | null }
interface RawPlayer { id: string; name: string; jersey: string; position: string | null; is_active: boolean; is_alumni: boolean }

const DEF_ICONS: Record<string, string> = { Wolf: '🐺', Hawk: '🦅', Bear: '🐻' }
interface RoleRow { player_id: string; season: string; defensive_roles: string[]; shooting_grade: string | null }

// ─── SVG Chart ───────────────────────────────────────────────────────────────

// ─── Segmented Progress Bar (Hunt Mentality) ──────────────────────────────────
function SegmentBar({ value, goal, segments = 10 }: { value: number; goal: number; segments?: number }) {
  const filled = Math.min(Math.floor((value / goal) * segments), segments)
  const partial = ((value / goal) * segments) % 1
  return (
    <div style={{ display: 'flex', gap: 3 }}>
      {Array.from({ length: segments }).map((_, i) => {
        const isFilled = i < filled
        const isPartial = i === filled && partial > 0.1
        return (
          <div key={i} style={{
            flex: 1, height: 14, borderRadius: 2,
            background: isFilled ? '#B20000' : 'transparent',
            border: isFilled ? 'none' : `1.5px ${isPartial ? 'dashed' : 'dashed'} #D1D5DB`,
            opacity: isFilled ? 1 : 0.6,
          }} />
        )
      })}
    </div>
  )
}

// ─── Efficiency Badge ─────────────────────────────────────────────────────────
function EffBadge({ value, type }: { value: number; type: 'pps' | 'ts' | 'ato' }) {
  if (!value || value <= 0) return <span style={{ color: '#9CA3AF', fontSize: 12 }}>—</span>
  let tier = 'avg'
  if (type === 'pps')  { if (value >= 1.5) tier = 'elite'; else if (value >= 1.3) tier = 'high'; else if (value < 1.0) tier = 'below' }
  if (type === 'ts')   { if (value >= 0.65) tier = 'elite'; else if (value >= 0.57) tier = 'high'; else if (value < 0.48) tier = 'below' }
  if (type === 'ato')  { if (value >= 3) tier = 'elite'; else if (value >= 2) tier = 'high'; else if (value < 1.2) tier = 'below' }
  const configs = {
    elite: { bg: '#B20000', color: '#fff', border: 'none', dashed: false },
    high:  { bg: '#1D4ED8', color: '#fff', border: 'none', dashed: false },
    avg:   { bg: 'transparent', color: '#374151', border: '1px solid #D1D5DB', dashed: false },
    below: { bg: 'transparent', color: '#374151', border: '1px dashed #D1D5DB', dashed: true },
  }
  const c = configs[tier as keyof typeof configs]
  const label = type === 'pps' ? value.toFixed(2) : type === 'ts' ? `${Math.round(value * 100)}%` : value.toFixed(1)
  return (
    <span style={{ display: 'inline-block', padding: '2px 7px', borderRadius: 3,
                   background: c.bg, color: c.color, border: c.border,
                   fontSize: 12, fontWeight: 400, fontFamily: "'Oswald', sans-serif",
                   letterSpacing: '0.03em', minWidth: 40, textAlign: 'center' }}>
      {label}
    </span>
  )
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
type TabKey = 'program' | 'varsity' | 'jv' | 'last7'

const C = {
  cream:  '#F5F0E8',
  card:   '#FFFFFF',
  brand:  '#B20000',
  border: '#E8E3D8',
  phaseBg:'#EDE8DB',
  muted:  '#9CA3AF',
  text:   '#111827',
  sub:    '#6B7280',
}
// Number font: Barlow Condensed Black for the heavy compressed look in the reference
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"
const GRADE_GREEN = '#16A34A', GRADE_YELLOW = '#EAB308'
const numCell: React.CSSProperties = { paddingRight: 7, fontFamily: NUM_FONT, fontWeight: 400, fontSize: 14, color: C.text, whiteSpace: 'nowrap' }
const groupHead: React.CSSProperties = { textAlign: 'left', fontSize: 9, letterSpacing: '0.12em', color: C.brand, fontFamily: HDG_FONT, fontWeight: 700, padding: '0 0 4px', whiteSpace: 'nowrap' }

export default function ProgramDashboardPage() {
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const isCoach = currentUser?.role === 'admin' || currentUser?.role === 'coach'
  const season  = computeCurrentSeason()
  const phase   = currentPhase()
  const week    = seasonWeek()
  const [tab, setTab] = useState<TabKey>('program')
  const staff = isCoach || currentUser?.role === 'manager'
  const jv = useJv()
  const strength = useStrength(currentUser?.teamId ?? '')
  // Everyone opens on the entire team; mentors can switch to their own group
  const mentors = useMentors()
  const [picked, setPicked] = useState('')
  const mine = mentors.some(m => m.coach_id === currentUser?.id)
  const group = !isCoach ? 'all' : picked || 'all'
  const groupOptions: [string, string][] = !isCoach || !mentors.length ? []
    : mine ? [['all', 'Entire Team'], [currentUser!.id, 'My Group']]
    : currentUser?.role === 'admin'
      ? [['all', 'Entire Team'], ...[...new Map(mentors.map(m => [m.coach_id, m.coach_name]))].sort((a, b) => a[1].localeCompare(b[1]))]
      : []

  const gameReports = useGameReports()
  const practice = useTeamPractice(currentUser?.teamId ?? '')
  const library = useLibrary(currentUser?.teamId ?? '')
  // The plan for the newest practice date (undated ones only if nothing is dated)
  const latestPlan = library.docs.filter(d => d.category === 'Practice Plans').reverse()
    .sort((a, b) => (b.planDate ?? '').localeCompare(a.planDate ?? ''))[0]
  const [roles, setRoles] = useState(new Map<string, RoleRow>())

  // Only coaches get rows back; the columns stay hidden for everyone else
  useEffect(() => {
    supabase.from('player_roles').select('player_id,season,defensive_roles,shooting_grade').order('season')
      .then(({ data }) => setRoles(new Map((data ?? []).map(r => [r.player_id, r as RoleRow]))))
  }, [])
  const [pracs,    setPracs]    = useState<RawPractice[]>([])
  const [grades,   setGrades]   = useState<RawGrade[]>([])
  const [gradeLog, setGradeLog] = useState<RawGrade[]>([]) // every grade check, managers included
  const [liftGrades, setLiftGrades] = useState<Point[]>([])
  const [shooting, setShooting] = useState<RawShoot[]>([])
  const [players,  setPlayers]  = useState<RawPlayer[]>([])
  const [stateRank,setStateRank] = useState<string | null>(null)
  const [loading,  setLoading]  = useState(true)

  // Show previous season data if current season has no games
  const [displaySeason, setDisplaySeason] = useState(season)

  useEffect(() => {
    async function load() {
      setLoading(true)
      // season = "2026-27"; practice data may be tagged "2026-2027" (long form) — query both
      const seasonLong = season.replace(/^(\d{4})-(\d{2})$/, (_, y) => `${y}-${Number(y)+1}`)
      const [pr, gr, sh, pl, tm, lg] = await Promise.all([
        supabase.from('practice_stats').select('player_id,date,session_name,practice_level').or(`season.eq.${season},season.eq.${seasonLong}`).order('date'),
        supabase.from('team_grades').select('player_id,player_name,grade_pct,gpa,import_date,squad,season').order('import_date', { ascending: false }),
        supabase.from('shooting_workouts').select('player_id,date,workout_type,baylor_makes,hc_fg2_made,hc_fg3_made,ft_makes'),
        supabase.from('players').select('id,name,jersey,position,is_active,is_alumni'),
        supabase.from('teams').select('state_rank').limit(1),
        // The strength-training grade is entered in the Practice app
        supabase.from('practices').select('practice_date,lift_grade').not('lift_grade', 'is', null)
          .gte('practice_date', `${season.slice(0, 4)}-07-01`).order('practice_date'),
      ])

      setDisplaySeason(season)

      const gradeMap = new Map<string, RawGrade>()
      const lastCheck = gr.data?.[0]?.import_date // rows arrive newest first
      for (const e of (gr.data ?? []).filter(g => g.import_date === lastCheck && g.squad !== 'Manager')) {
        if (!gradeMap.has(e.player_name)) gradeMap.set(e.player_name, e as RawGrade)
      }

      setPracs((pr.data ?? []) as RawPractice[])
      setGrades([...gradeMap.values()])
      setLiftGrades((lg.data ?? []).map(r => ({ label: r.practice_date as string, value: Number(r.lift_grade) })))
      setGradeLog((gr.data ?? []) as RawGrade[])
      setShooting((sh.data ?? []) as RawShoot[])
      setPlayers((pl.data ?? []) as RawPlayer[])
      setStateRank(tm.data?.[0]?.state_rank ?? null)
      setLoading(false)
    }
    load()
  }, [season])

  // ── View filter ────────────────────────────────────────────────────────────
  // Varsity is everyone outside JV, plus JV players who practice with Varsity. Both count.
  const practiced = new Set((practice.season?.players ?? []).map(p => p.playerId))
  const isVarsity = (id: string) => !jv.jvIds.has(id) || practiced.has(id)
  const inView = (id: string) => (tab === 'jv' ? jv.jvIds.has(id) : tab === 'varsity' ? isVarsity(id) : true)
  const since = tab === 'last7' ? daysBefore(new Date().toLocaleDateString('en-CA'), 6) : ''
  const recent = <T,>(rows: T[], date: (row: T) => string) => (since ? rows.filter(r => date(r).slice(0, 10) >= since) : rows)
  // Games are Varsity; JV games are entered on the JV page
  const viewGames = tab === 'jv' ? [] : recent(gameReports.games, g => g.date)
  const viewStats = tab === 'jv' ? [] : recent(gameReports.allStats, g => String(g.date))
  const jvPoints = (kind: 'practice' | 'lift') => recent(jv.sessions.filter(x => x.kind === kind), x => x.session_date).map(x => ({ label: x.session_date, value: x.grade }))

  // ── Game KPIs ──────────────────────────────────────────────────────────────
  const gameKpis = useMemo(() => {
    const games = viewGames
    const brac  = games.filter(g => g.gameType === 'BRAC Conference')
    const total = (fn: (g: typeof games[number]) => number) => games.reduce((a, g) => a + fn(g), 0)
    const gc    = games.length
    const pts   = total(g => g.team.pts)
    const fga   = total(g => g.team.fga)
    const tsDen = 2 * (fga + 0.44 * total(g => g.team.fta))
    const casperTotal = total(g => g.team.cp)
    return {
      w: games.filter(g => g.result === 'W').length,
      l: games.filter(g => g.result === 'L').length,
      bw: brac.filter(g => g.result === 'W').length,
      bl: brac.filter(g => g.result === 'L').length,
      teamPPS: fga > 0 ? pts / fga : 0,
      teamTS:  tsDen > 0 ? pts / tsDen : 0,
      casperTotal,
      casperPerGame: gc ? casperTotal / gc : 0,
      oppPPG: gc ? total(g => g.oppScore) / gc : 0,
      gameCount: gc,
    }
  }, [gameReports.games, tab])

  // ── Practice KPIs ──────────────────────────────────────────────────────────
  const pracKpis = useMemo(() => {
    const sessionMap = new Map<string, number[]>()
    for (const p of recent(pracs, x => x.date)) {
      const k = `${p.date}|${p.session_name}`
      if (!sessionMap.has(k)) sessionMap.set(k, [])
      if (p.practice_level != null) sessionMap.get(k)!.push(p.practice_level)
    }
    const avgs: { label: string; value: number }[] = []
    for (const [k, vals] of sessionMap) {
      if (vals.length) {
        const date = k.split('|')[0]
        avgs.push({ label: date, value: vals.reduce((a, b) => a + b, 0) / vals.length })
      }
    }
    avgs.sort((a, b) => a.label.localeCompare(b.label))
    const overall = avgs.length ? avgs.reduce((s, a) => s + a.value, 0) / avgs.length : 0
    const last5 = avgs.slice(-5)
    const last5avg = last5.length ? last5.reduce((s, a) => s + a.value, 0) / last5.length : 0
    return { avgs, overall, last5avg, sessionCount: avgs.length }
  }, [pracs, tab])

  // ── Shooting 5K ───────────────────────────────────────────────────────────
  // This season's makes. The 5K club is 5,000 a year, about 100 per player per week.
  const shootingClub = useMemo(() => {
    const now = new Date()
    const start = `${now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1}-07-01`
    const makes = (rows: RawShoot[]) => rows.reduce((s, w) => {
      if (w.workout_type === 'Baylor') return s + (w.baylor_makes ?? 0)
      if (w.workout_type === 'Ludo Arc' || w.workout_type === 'HomeCourt+') return s + (w.hc_fg2_made ?? 0) + (w.hc_fg3_made ?? 0)
      if (w.workout_type === 'Free Throws') return s + (w.ft_makes ?? 0)
      return s
    }, 0)
    const season = shooting.filter(w => w.date >= start && inView((w as RawShoot & { player_id: string }).player_id))
    const daysAgo = (w: RawShoot) => (now.getTime() - Date.parse(w.date.slice(0, 10) + 'T12:00:00')) / 86400000
    const roster = players.filter(p => p.is_active && !p.is_alumni && inView(p.id)).length
    const weeks = (now.getTime() - Date.parse(start + 'T12:00:00')) / (7 * 86400000)
    return {
      total: makes(season),
      pace: Math.round(roster * 100 * weeks),
      thisWeek: makes(season.filter(w => daysAgo(w) < 7)),
      lastWeek: makes(season.filter(w => daysAgo(w) >= 7 && daysAgo(w) < 14)),
    }
  }, [shooting, players, tab, jv.jvIds, practice.season])

  // ── Eligibility ───────────────────────────────────────────────────────────
  const elig = useMemo(() => {
    const shown    = grades.filter(g => (tab === 'jv' ? g.squad === 'JV' : tab === 'varsity' ? g.squad !== 'JV' : true))
    const start    = shown.filter(g => g.grade_pct >= 75)
    const playOnly = shown.filter(g => g.grade_pct >= 70 && g.grade_pct < 75)
    const inelig   = shown.filter(g => g.grade_pct < 70)
    const watchList = [...inelig, ...playOnly].sort((a, b) => a.grade_pct - b.grade_pct).slice(0, 5)
    return { start: start.length, playOnly: playOnly.length, inelig: inelig.length, watchList, total: shown.length }
  }, [grades, tab])

  // ── Team GPA ─────────────────────────────────────────────────────────────
  // Latest grade check against the one before it, same season only.
  // Managers count toward Varsity and Overall, as on the Grades page.
  const teamGpa = useMemo(() => {
    const season = gradeLog[0]?.season // rows arrive newest first
    const dates = [...new Set(gradeLog.filter(g => g.season === season).map(g => g.import_date))]
    const avg = (date: string | undefined, jv: boolean | null) => {
      const rows = gradeLog.filter(g => g.import_date === date && (jv === null || (g.squad === 'JV') === jv))
      return rows.length ? Number((rows.reduce((a, g) => a + Number(g.grade_pct), 0) / rows.length).toFixed(2)) : null
    }
    return {
      hasEarlier: dates.length > 1,
      rows: ([['VARSITY', false], ['JV', true], ['PROGRAM', null]] as const)
        .map(([label, jv]) => ({ label, now: avg(dates[0], jv), before: avg(dates[1], jv) })),
    }
  }, [gradeLog])

  // ── Efficiency Board ──────────────────────────────────────────────────────
  const board = useMemo(() => {
    const pLookup = new Map(players.filter(p => p.is_active && !p.is_alumni && isVarsity(p.id)).map(p => [p.id, p]))

    // Game reports identify players by jersey; match by name first, then jersey
    const norm = (n: string) => n.toLowerCase().replace(/[^a-z]/g, '')
    const active = [...pLookup.values()]
    const nameByJersey = new Map(gameReports.players.map(p => [p.id, p.name]))
    const idFor = (jersey: string) => {
      const name = norm(nameByJersey.get(jersey) ?? '')
      return (active.find(p => norm(p.name) === name) ?? active.find(p => p.jersey === jersey))?.id
    }

    const gameMap = new Map<string, {
      pts: number; fga: number; fta: number; ftm: number; fgm: number; fgm3: number; fga3: number
      reb: number; ast: number; to: number; cp: number; games: number
    }>()
    for (const g of viewStats) {
      const id = idFor(g.playerId)
      if (!id) continue
      if (!gameMap.has(id)) gameMap.set(id, { pts: 0, fga: 0, fta: 0, ftm: 0, fgm: 0, fgm3: 0, fga3: 0, reb: 0, ast: 0, to: 0, cp: 0, games: 0 })
      const r = gameMap.get(id)!
      r.games++
      r.pts += g.pts; r.fga += g.fga; r.fta += g.fta; r.ftm += g.ftm
      r.fgm += g.fgm; r.fgm3 += g.fgm3; r.fga3 += g.fga3; r.reb += g.oreb + g.dreb
      r.ast += g.ast; r.to += g.to; r.cp += g.cp ?? 0
    }

    // Practice numbers come from live play only
    const practiceMap = new Map((practice.season?.players ?? []).map(p => {
      if (!since) return [p.playerId, p] as const
      const days = p.history.filter(h => h.date.slice(0, 10) >= since)
      const tally = { ...p.tally }
      for (const key of Object.keys(tally) as (keyof typeof tally)[]) tally[key] = days.reduce((a, h) => a + h.tally[key], 0)
      return [p.playerId, {
        ...p, tally, total: { ...p.total, casper: days.reduce((a, h) => a + h.cp, 0) },
        record: { ...p.record, w: days.filter(h => h.won === true).length, l: days.filter(h => h.won === false).length },
      }] as const
    }))
    // Matched on the linked player, then the full name, so nobody shows another player's grade
    const findGrade = (id: string, name: string) =>
      grades.find(g => g.player_id === id) ?? grades.find(g => nameKey(g.player_name) === nameKey(name))
    const share = (made: number, att: number) => ({ value: att > 0 ? made / att : null, made, att })

    // Build a row for EVERY active non-alumni player
    return [...pLookup.entries()].map(([id, p]) => {
      const g = gameMap.get(id)
      const pr = practiceMap.get(id)
      const gc = g?.games ?? 0
      const grade = findGrade(id, p.name)
      const t = pr?.tally
      const liveFga = t ? t.atrA + t.nonatr2A + t.fg3A : 0
      const liveFgm = t ? t.atrM + t.nonatr2M + t.fg3M : 0
      return {
        id,
        name: p.name,
        jersey: p.jersey ?? '—',
        pos: p.position ?? '—',
        gc,
        ppg:         gc > 0 && g ? g.pts / gc : 0,
        pps:         g && g.fga > 0 ? g.pts / g.fga : 0,
        efg:         share((g?.fgm ?? 0) + 0.5 * (g?.fgm3 ?? 0), g?.fga ?? 0),
        three:       share(g?.fgm3 ?? 0, g?.fga3 ?? 0),
        ft:          share(g?.ftm ?? 0, g?.fta ?? 0),
        rpg:         gc > 0 && g ? g.reb / gc : null,
        apg:         gc > 0 && g ? g.ast / gc : null,
        topg:        gc > 0 && g ? g.to / gc : null,
        casperG:     gc > 0 && g ? g.cp / gc : 0,
        casperTotal: g?.cp ?? 0,
        record:      pr ? pr.record : null,
        casperPractice: pr?.total.casper ?? 0,
        pEfg:        share(liveFgm + 0.5 * (t?.fg3M ?? 0), liveFga),
        pThree:      share(t?.fg3M ?? 0, t?.fg3A ?? 0),
        pFt:         share(t?.ftM ?? 0, t?.ftA ?? 0),
        gradePct:    grade ? Number(grade.grade_pct) : null,
      }
    }).sort((a, b) => {
      if (a.gc > 0 && b.gc === 0) return -1
      if (a.gc === 0 && b.gc > 0) return 1
      if (a.gc > 0 && b.gc > 0) return b.ppg - a.ppg
      return a.name.localeCompare(b.name)
    })
  }, [gameReports.allStats, gameReports.players, players, practice.season, grades, tab, jv.jvIds])

  // Only coaches can read everyone's game lines, so others see just the players they have games for
  const casperLeaders = useMemo(() =>
    board.map(r => ({ id: r.id, name: r.name, games: r.casperTotal, practice: r.casperPractice, total: r.casperTotal + r.casperPractice, gc: r.gc }))
      .filter(r => r.total > 0 && (isCoach || r.gc > 0))
      .sort((a, b) => b.total - a.total).slice(0, 5), [board, isCoach])

  // ── Hunt ──────────────────────────────────────────────────────────────────
  const hunt = useMemo(() => {
    const games = viewGames
    const tracked = games.filter(g => g.kills != null)
    const killsG = tracked.length ? tracked.reduce((a, g) => a + g.kills!, 0) / tracked.length : 0
    return { killsG, oppPPG: gameKpis.oppPPG }
  }, [gameReports.games, gameKpis, tab])

  if (loading || gameReports.isLoading) return (
    <div style={{ minHeight: '100vh', background: C.cream, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 28, height: 28, borderRadius: '50%', border: `2px solid ${C.brand}`,
                      borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite', margin: '0 auto 10px' }} />
        <p style={{ fontFamily: "'Oswald', sans-serif", fontSize: 11, color: C.brand, letterSpacing: '0.12em' }}>LOADING DASHBOARD</p>
      </div>
    </div>
  )

  const noGames   = gameKpis.gameCount === 0

  const switcher = groupOptions.length > 0 && (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', padding: '6px 20px 10px' }}>
      {groupOptions.map(([id, label]) => (
        <button key={id} onClick={() => setPicked(id)} aria-pressed={group === id} style={{
          padding: '6px 14px', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', fontFamily: HDG_FONT, textTransform: 'uppercase', cursor: 'pointer',
          borderRadius: 2, background: group === id ? '#3C0019' : '#fff', color: group === id ? '#fff' : C.text, border: `1px solid ${group === id ? '#3C0019' : C.border}`,
        }}>{label}</button>
      ))}
    </div>
  )
  if (group !== 'all') return (
    <div style={{ minHeight: '100vh', background: C.cream, fontFamily: '"Instrument Sans", sans-serif' }}>
      <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(36px, 5.5vw, 64px)', fontWeight: 900, color: C.brand, lineHeight: 0.95, textTransform: 'uppercase', margin: 0, padding: '16px 20px 4px' }}>
        {group === currentUser?.id ? 'My Group' : `${mentors.find(m => m.coach_id === group)?.coach_name}'s Group`}
      </h1>
      {switcher}
      <MyGroup teamId={currentUser?.teamId ?? ''} playerIds={mentors.filter(m => m.coach_id === group).map(m => m.player_id)} />
    </div>
  )
  const f1   = (n: number) => isNaN(n) || !n ? '—' : n.toFixed(1)

  const PHASES = [
    { n: 1 as const, prefix: 'PHASE I',                    name: 'PRE-SEASON · BUILD THE BASE' },
    { n: 2 as const, prefix: `PHASE II · NOW · WEEK ${week}`, name: 'SEASON · COMPETE AND GROW' },
    { n: 3 as const, prefix: 'PHASE III',                   name: 'POST-SEASON (AAU)' },
    { n: 4 as const, prefix: 'PHASE IV',                    name: 'SUMMER · DEVELOP' },
  ]

  return (
    <div style={{ minHeight: '100vh', background: C.cream, fontFamily: '"Instrument Sans", sans-serif' }}>

      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '12px 20px 4px' }}>
        <p style={{ fontSize: 10, color: C.muted, fontFamily: HDG_FONT,
                    letterSpacing: '0.15em', textTransform: 'uppercase' }}>
          LUDOLYTICS · PROGRAM DASHBOARD · {displaySeason}
        </p>
        <div style={{ display: staff ? 'flex' : 'none', gap: 4, flexWrap: 'wrap' }}>
          {(['program','varsity','jv','last7'] as TabKey[]).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '5px 12px', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
              fontFamily: "'Oswald', sans-serif", textTransform: 'uppercase', cursor: 'pointer',
              borderRadius: 2, transition: 'all 0.15s',
              background: tab === t ? C.brand : 'transparent',
              color: tab === t ? '#fff' : C.text,
              border: `1px solid ${tab === t ? C.brand : C.border}`,
            }}>
              {t === 'last7' ? 'LAST 7 DAYS' : t.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <div style={{ padding: '0 20px 6px' }}>
        <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(36px, 5.5vw, 64px)', fontWeight: 900,
                     color: C.brand, letterSpacing: '-0.01em', lineHeight: 0.95,
                     textTransform: 'uppercase', margin: 0 }}>
          VES BOYS BASKETBALL
        </h1>
        <p style={{ fontSize: 11, color: C.sub, fontStyle: 'italic', marginTop: 3 }}>
          Measure the work. Relentless growth.
        </p>
      </div>

      {switcher}

      {/* ── Phase tracker ───────────────────────────────────────────────── */}
      <div style={{ padding: '0 20px 10px', display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 3 }}>
        {PHASES.map(p => {
          const active = p.n === phase
          return (
            <div key={p.n} style={{
              borderRadius: 3, padding: '7px 12px',
              background: active ? C.brand : C.phaseBg,
              border: `1px solid ${active ? C.brand : '#DDD7C9'}`,
            }}>
              <p style={{ fontSize: 9, fontFamily: "'Oswald', sans-serif", fontWeight: 400,
                           letterSpacing: '0.08em', textTransform: 'uppercase', margin: '0 0 2px',
                           color: active ? 'rgba(255,255,255,0.6)' : '#9CA3AF' }}>
                {p.prefix}
              </p>
              <p style={{ fontSize: 13, fontFamily: "'Oswald', sans-serif", fontWeight: 700,
                           letterSpacing: '0.02em', textTransform: 'uppercase', margin: 0,
                           color: active ? '#fff' : '#374151' }}>
                {p.name}
              </p>
            </div>
          )
        })}
      </div>

      {/* ── KPI Cards ───────────────────────────────────────────────────── */}
      <div style={{ padding: '0 20px 10px', display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 8 }}>
        {(() => {
          const played = [...viewGames].sort((a, b) => a.date.localeCompare(b.date))
          const [prevGame, lastGame] = [played.at(-2), played.at(-1)]
          const winPct = (games: typeof played) => (games.length ? (games.filter(g => g.result === 'W').length / games.length) * 100 : null)
          const tracked = played.filter(g => g.kills != null)
          const withPoss = played.filter(g => g.team.possessions)
          const ppp = (games: typeof played) => {
            const poss = games.reduce((a, g) => a + g.team.possessions, 0)
            return poss ? games.reduce((a, g) => a + g.team.pts, 0) / poss : null
          }
          const mean = (rows: Point[]) => (rows.length ? rows.reduce((a, g) => a + g.value, 0) / rows.length : null)
          const liftRows = tab === 'jv' ? jvPoints('lift') : recent(liftGrades, g => g.label)
          const pracRows = tab === 'jv' ? jvPoints('practice') : pracKpis.avgs
          const liftAvg = mean(liftRows)
          const pracAvg = mean(pracRows)
          const jvGames = recent(jv.games, g => g.game_date)
          const jvWins = jvGames.filter(g => g.our_score > g.opp_score).length
          const jvLosses = jvGames.filter(g => g.our_score < g.opp_score).length
          const completion = teamCompletion(strength.lifts, since ? 7 : 0)
          const rates = players.filter(p => p.is_active && !p.is_alumni && jv.jvIds.has(p.id)).flatMap(p => { const r = completion.rateFor(p.id); return r ? [r.pct] : [] })
          const jvLift = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null
          const killsAvg = tracked.length ? tracked.reduce((a, g) => a + g.kills!, 0) / tracked.length : null

          // Green: goal met. Yellow: slightly below. Red: further below. Judged on the number as shown.
          const rate = (v: number | null, digits: number, green: (x: number) => boolean, yellow: number) => {
            if (v == null) return undefined
            const x = Number(v.toFixed(digits))
            return green(x) ? GRADE_GREEN : x >= yellow ? GRADE_YELLOW : C.brand
          }
          const show = (v: number | null, digits: number) => (v == null ? '—' : v.toFixed(digits))
          const record = winPct(played)

          return (
            <>
              {tab === 'jv' ? (
                <KpiCard label="JV RECORD" value={jvGames.length ? `${jvWins}-${jvLosses}` : '—'}
                  color={jvGames.length ? rate(jvWins - jvLosses, 0, x => x > 0, 0) : undefined}
                  sub={jvGames.length ? `${jvGames.length} games` : 'No games entered'} />
              ) : <KpiCard label="RECORD"
                value={noGames ? '—' : `${gameKpis.w}-${gameKpis.l}`}
                color={rate(record, 0, x => x > 50, 50)}
                now={record} before={winPct(played.slice(0, -1))}
                sub={gameReports.signedIn === false ? 'Sign in on the Games page'
                  : record == null ? 'No games yet'
                  : [`${Math.round(record)}% wins`, gameKpis.bw + gameKpis.bl > 0 && `BRAC ${gameKpis.bw}-${gameKpis.bl}`, stateRank && `VISAA #${stateRank}`].filter(Boolean).join(' · ')} />}
              <KpiCard label="AVG PRACTICE GRADE" value={show(pracAvg, 1)}
                color={rate(pracAvg, 1, x => x > 4, 3)}
                now={pracRows.at(-1)?.value} before={pracRows.at(-2)?.value}
                sub={pracAvg == null ? 'No sessions yet' : 'Goal above 4.0'} />
              <KpiCard label="AVG STRENGTH GRADE" value={show(liftAvg, 1)}
                color={rate(liftAvg, 1, x => x > 4, 3)}
                now={liftRows.at(-1)?.value} before={liftRows.at(-2)?.value}
                sub={liftAvg == null ? 'No grades yet' : 'Goal above 4.0'} />
              {tab !== 'jv' && <KpiCard label="CASPER POINTS (GAMES)"
                value={noGames ? '—' : Math.round(gameKpis.casperTotal).toLocaleString()}
                color={noGames ? undefined : rate(gameKpis.casperPerGame, 1, x => x >= 70, 60)}
                now={lastGame?.team.cp} before={prevGame?.team.cp}
                sub={noGames ? '' : `${gameKpis.casperPerGame.toFixed(1)} per game · goal 70+`} />}
              <KpiCard label="5K SHOOTING CLUB"
                value={shootingClub.total.toLocaleString()}
                color={isCoach && shootingClub.pace > 0 ? rate(shootingClub.total, 0, x => x >= shootingClub.pace, shootingClub.pace * 0.85) : undefined}
                now={shootingClub.thisWeek} before={shootingClub.lastWeek}
                sub={isCoach ? `Makes · pace ${shootingClub.pace.toLocaleString()}` : 'Makes this season'} />
              {tab === 'jv' && <KpiCard label="LIFT COMPLETION" value={jvLift == null ? '—' : `${Math.round(jvLift)}%`}
                color={rate(jvLift, 0, x => x >= 80, 60)} sub={jvLift == null ? 'No lifts logged' : 'JV average · goal 80%'} />}
              {tab !== 'jv' && <><KpiCard label="PPP (GAMES)" value={show(ppp(withPoss), 2)}
                color={rate(ppp(withPoss), 2, x => x >= 1.1, 0.95)}
                now={ppp(withPoss.slice(-1))} before={ppp(withPoss.slice(-2, -1))}
                sub="Goal 1.10+" />
              <KpiCard label="KILLS (GAMES)" value={show(killsAvg, 1)}
                color={rate(killsAvg, 1, x => x > 6, 4.5)}
                now={tracked.at(-1)?.kills} before={tracked.at(-2)?.kills}
                sub="Per game · goal above 6" /></>}
            </>
          )
        })()}
      </div>

      {/* ── Ludo Prompt of the Day ──────────────────────────────────────── */}
      <div style={{ padding: '0 20px 10px' }}>
        <DailyPrompt />
      </div>

      {/* ── Ludo Tools ──────────────────────────────────────────────────── */}
      <div style={{ padding: '0 20px 10px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>

          {/* Ludolytics — external practice stats app */}
          <a href="https://ludo-lytics-practice-stats.vercel.app" target="_blank" rel="noopener noreferrer"
             style={{ textDecoration: 'none', display: 'block' }}>
            <div style={{ background: C.brand, border: `1px solid ${C.brand}`, borderRadius: 5,
                          padding: '12px 14px', cursor: 'pointer', height: '100%',
                          boxSizing: 'border-box' }}>
              {/* Logo and LUDOLYTICS */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                <img src="/ludolytics-logo.png" alt="" width={30} height={30}
                     style={{ borderRadius: '22%', boxShadow: '0 0 0 1.5px rgba(255,255,255,0.75)', flexShrink: 0 }} />
                <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 900, color: '#fff',
                               letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  LUDOLYTICS
                </span>
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.8)', fontFamily: HDG_FONT,
                            letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>
                VES BASKETBALL
              </div>
              <div style={{ fontSize: 11, color: '#fff', marginTop: 4 }}>
                Track Practice Data →
              </div>
            </div>
          </a>

          {/* Ludo Whiteboard — external plays app */}
          <a href="https://dsedlar.github.io/ludo-whiteboard/" target="_blank" rel="noopener noreferrer"
             style={{ textDecoration: 'none', display: 'block' }}>
            <div style={{ background: C.brand, border: `1px solid ${C.brand}`, borderRadius: 5,
                          padding: '12px 14px', cursor: 'pointer', height: '100%',
                          boxSizing: 'border-box' }}>
              {/* Logo and WHITEBOARD */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                <img src="/whiteboard-logo.png" alt="" width={30} height={30}
                     style={{ borderRadius: '22%', boxShadow: '0 0 0 1.5px rgba(255,255,255,0.75)', flexShrink: 0 }} />
                <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 900, color: '#fff',
                               letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  WHITEBOARD
                </span>
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.8)', fontFamily: HDG_FONT,
                            letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>
                VES BASKETBALL
              </div>
              <div style={{ fontSize: 11, color: '#fff', marginTop: 4 }}>
                Draw & Present Plays →
              </div>
            </div>
          </a>

          {/* Anova Sports — external scouting */}
          <a href="https://app.anovasports.com/dashboard?v=1794112837371&game=16253" target="_blank" rel="noopener noreferrer"
             style={{ textDecoration: 'none', display: 'block' }}>
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderLeft: '3px solid #2563EB',
                          borderRadius: 5, padding: '12px 14px', cursor: 'pointer', height: '100%', boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                <span style={{ fontSize: 20 }} aria-hidden="true">🔎</span>
                <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 900, color: C.text,
                               letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  ANOVA SPORTS
                </span>
              </div>
              <div style={{ fontSize: 10, color: C.muted, fontFamily: HDG_FONT,
                            letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>
                SCOUTING
              </div>
              <div style={{ fontSize: 11, color: C.sub, marginTop: 4 }}>Open Scouting →</div>
            </div>
          </a>

          {/* Practice Plan — the newest one in Documents */}
          <button type="button" onClick={() => latestPlan && library.open(latestPlan)} disabled={!latestPlan}
                  style={{ background: C.card, border: `1px solid ${C.border}`, borderLeft: `3px solid ${C.brand}`, borderRadius: 5,
                           padding: '12px 14px', cursor: latestPlan ? 'pointer' : 'default', textAlign: 'left', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
              <span style={{ fontSize: 20 }} aria-hidden="true">📋</span>
              <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 900, color: C.brand,
                             letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                PRACTICE PLAN
              </span>
            </div>
            <div style={{ fontSize: 10, color: C.muted, fontFamily: HDG_FONT,
                          letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>
              {latestPlan?.planDate
                ? new Date(latestPlan.planDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
                : 'Latest'}
            </div>
            <div style={{ fontSize: 11, color: C.sub, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {library.error ? library.error : latestPlan ? `${latestPlan.title} →` : 'No plan uploaded yet'}
            </div>
          </button>

        </div>
      </div>

      {/* ── Mid: Grade Trend + Eligibility ──────────────────────────────── */}
      <div style={{ padding: '0 20px 10px', display: 'grid',
                    gridTemplateColumns: '2fr 1fr', gap: 8 }}>

        {/* Practice Grade Trend */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
            <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                          color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0 }}>
              PRACTICE GRADE TREND
            </h2>
            <p style={{ fontSize: 10, color: C.muted, textAlign: 'right', lineHeight: 1.4, margin: 0 }}>
              1 Reset · 3 Up and down · 5 Championship standard
            </p>
          </div>
          <GradeTrendChart series={[
            ...(tab === 'jv' ? [] : [
              { name: 'Practice', color: '#B20000', points: pracKpis.avgs.map(a => ({ ...a, label: a.label.slice(0, 10) })) },
              { name: 'Strength training', color: '#2563EB', dotted: true, points: recent(liftGrades, g => g.label) },
            ]),
            ...(tab === 'varsity' || !staff ? [] : [
              { name: 'JV practice', color: '#15803D', points: jvPoints('practice') },
              { name: 'JV strength', color: '#D97706', dotted: true, points: jvPoints('lift') },
            ]),
          ]} />
        </div>

        {/* Eligibility Watch */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px', display: 'flex', flexDirection: 'column' }}>
          <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                        color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 2px' }}>
            ELIGIBILITY WATCH
          </h2>
          <p style={{ fontSize: 10, color: C.muted, margin: '0 0 8px', lineHeight: 1.4 }}>
            Friday grade check · above 70 to play, above 75 to start
          </p>
          {/* Stacked bar */}
          <div style={{ height: 7, borderRadius: 4, overflow: 'hidden', background: C.border,
                         display: 'flex', marginBottom: 10 }}>
            {elig.total > 0 && <>
              <div style={{ flex: elig.start,   background: GRADE_GREEN }} />
              <div style={{ flex: elig.playOnly, background: GRADE_YELLOW }} />
              <div style={{ flex: elig.inelig,   background: C.brand }} />
            </>}
          </div>
          <div style={{ display: 'flex', gap: 16, marginBottom: 10 }}>
            <EligStat value={elig.start}    label="START-ELIGIBLE" color={GRADE_GREEN} />
            <EligStat value={elig.playOnly} label="PLAY ONLY"       color={GRADE_YELLOW} />
            <EligStat value={elig.inelig}   label="INELIGIBLE"      color={C.brand} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {elig.watchList.length === 0
              ? <p style={{ fontSize: 11, color: C.muted }}>{elig.total ? 'Everyone is start-eligible' : 'No grade data loaded yet'}</p>
              : elig.watchList.map((e, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: 11, color: '#374151', margin: 0 }}>{e.player_name}</p>
                  <span style={{
                    fontSize: 14, fontWeight: 400, fontFamily: "'Oswald', sans-serif",
                    color: e.grade_pct < 70 ? C.brand : GRADE_YELLOW,
                  }}>{Number(e.grade_pct).toFixed(2)}</span>
                </div>
              ))}
          </div>
          {isCoach && (
            <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 12, paddingTop: 10, flex: 1, display: 'flex', flexDirection: 'column', containerType: 'inline-size' }}>
              <p style={{ fontSize: 11, letterSpacing: '0.12em', fontFamily: HDG_FONT, fontWeight: 700, color: C.text, margin: '0 0 6px' }}>TEAM GPA</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, margin: 'auto 0', textAlign: 'center' }}>
                {teamGpa.rows.map(r => {
                  const change = r.now != null && r.before != null ? Number((r.now - r.before).toFixed(2)) : null
                  const title = change == null ? '' : `Latest ${r.now!.toFixed(2)} · check before ${r.before!.toFixed(2)}`
                  return (
                    <div key={r.label}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                        <span style={{ fontFamily: NUM_FONT, fontWeight: 400, fontSize: 'min(54px, 12.5cqw)', lineHeight: 1, color: r.now == null ? C.text : r.now >= 90 ? GRADE_GREEN : r.now >= 85 ? GRADE_YELLOW : C.brand }}>{r.now == null ? '—' : r.now.toFixed(2)}</span>
                        {change != null && (change === 0
                          ? <span role="img" aria-label={`Same. ${title}`} title={title} style={{ width: 12, height: 3, background: C.muted, borderRadius: 2 }} />
                          : <span role="img" aria-label={`${change > 0 ? 'Improving' : 'Getting worse'}. ${title}`} title={title} style={{ fontSize: 'min(16px, 4cqw)', color: change > 0 ? GRADE_GREEN : C.brand }}>{change > 0 ? '▲' : '▼'}</span>)}
                      </div>
                      <p style={{ fontSize: 11, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted, margin: '4px 0 0' }}>{r.label}</p>
                    </div>
                  )
                })}
              </div>
              {!teamGpa.hasEarlier && <p style={{ fontSize: 10, color: C.muted, margin: '6px 0 0' }}>Trend arrows start after the next grade upload.</p>}
            </div>
          )}
        </div>
      </div>

      {tab === 'jv' && (
        <div style={{ padding: '0 20px 20px' }}>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0 }}>JV PLAYERS</h2>
              <button type="button" onClick={() => navigate('/jv')} style={{ fontFamily: HDG_FONT, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.brand, background: 'none', border: 'none', cursor: 'pointer' }}>Open JV page ›</button>
            </div>
            <JvPlayers players={strength.players.filter(p => jv.jvIds.has(p.id))} grades={jv.grades} lifts={strength.lifts} sessions={jv.sessions} since={since} />
          </div>
        </div>
      )}

      {tab !== 'jv' && <>
      {/* ── Varsity Efficiency Board ─────────────────────────────────────── */}
      <div style={{ padding: '0 20px 10px' }}>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px', overflowX: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                          color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0 }}>
              VARSITY EFFICIENCY BOARD
            </h2>
            <span style={{ fontSize: 10, color: C.muted, fontFamily: "'Oswald', sans-serif" }}>
              {roles.size > 0 && '🐺 Wolf · 🦅 Hawk · 🐻 Bear · '}{board.length} players · click to open profile
            </span>
          </div>
          {board.length === 0
            ? <p style={{ color: C.muted, fontSize: 13 }}>No players found for {displaySeason}.</p>
            : (
              <table style={{ width: '100%', borderCollapse: 'collapse' as const }}>
                <thead>
                  <tr>
                    <th colSpan={roles.size ? 5 : 3} />
                    <th colSpan={10} style={groupHead}>GAMES · PER GAME</th>
                    <th colSpan={4} style={groupHead}>PRACTICE · LIVE PLAY</th>
                    <th colSpan={2} style={groupHead}>GRADES</th>
                  </tr>
                  <tr style={{ borderBottom: `2px solid ${C.border}` }}>
                    {['#','PLAYER','POS', ...(roles.size ? ['DEF', 'SHOOT'] : []),
                      'G','PPG','eFG%','3FG%','FT%','REB','AST','TO','PPS','CASPER',
                      'W-L','eFG%','3FG%','FT%',
                      'GPA','GRADE'].map((h, i) => (
                      <th key={i} style={{ padding: '0 7px 6px 0', textAlign: 'left',
                                           fontSize: 9, letterSpacing: '0.08em', color: C.muted,
                                           fontFamily: "'Oswald', sans-serif",
                                           fontWeight: 400, whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {board.map((r) => {
                    const gradeLabel = r.gradePct == null ? '—'
                      : r.gradePct >= 75 ? 'START'
                      : r.gradePct >= 70 ? 'PLAY ONLY'
                      : 'INELIGIBLE'
                    const gradeBg = r.gradePct == null ? 'transparent'
                      : r.gradePct >= 75 ? '#16A34A'
                      : r.gradePct >= 70 ? '#D97706'
                      : C.brand
                    const one = (v: number | null) => (v == null ? '—' : v.toFixed(1))
                    const pct = (x: { value: number | null; made: number; att: number }, key: string) => (
                      <td key={key} style={numCell} title={x.att ? `${x.made} of ${x.att}` : undefined}>
                        {x.value == null ? '—' : `${Math.round(x.value * 100)}%`}
                      </td>
                    )
                    return (
                      <tr key={r.id}
                          onClick={() => navigate(`/player/${r.id}`)}
                          style={{ borderBottom: `1px solid ${C.border}`, cursor: 'pointer' }}
                          onMouseEnter={e => (e.currentTarget.style.background = C.phaseBg)}
                          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                        <td style={{ padding: '7px 7px 7px 0', fontFamily: "'Barlow Condensed','Oswald',sans-serif",
                                      fontWeight: 400, fontSize: 16, color: C.brand, whiteSpace: 'nowrap' }}>
                          {r.jersey !== '—' ? `#${r.jersey}` : '—'}
                        </td>
                        <td style={{ paddingRight: 7, fontWeight: 700, fontSize: 12, color: C.text, whiteSpace: 'nowrap' }}>
                          {r.name}
                        </td>
                        <td style={{ paddingRight: 7, fontSize: 10, color: C.sub }}>{r.pos}</td>
                        {roles.size > 0 && (
                          <>
                            <td style={{ paddingRight: 7, fontSize: 13, whiteSpace: 'nowrap' }}>
                              {roles.get(r.id)?.defensive_roles.map(d => (
                                <span key={d} title={d} aria-label={d}>{DEF_ICONS[d] ?? d}</span>
                              )) ?? <span style={{ color: C.muted, fontSize: 11 }}>—</span>}
                            </td>
                            <td style={{ paddingRight: 7, fontFamily: "'Barlow Condensed','Oswald',sans-serif", fontWeight: 900, fontSize: 17, color: C.text }}>
                              {roles.get(r.id)?.shooting_grade ?? '—'}
                            </td>
                          </>
                        )}
                        <td style={{ ...numCell, color: C.sub }}>{r.gc || '—'}</td>
                        <td style={numCell}>{r.gc > 0 ? r.ppg.toFixed(1) : '—'}</td>
                        {pct(r.efg, 'efg')}{pct(r.three, 'three')}{pct(r.ft, 'ft')}
                        <td style={numCell}>{one(r.rpg)}</td>
                        <td style={numCell}>{one(r.apg)}</td>
                        <td style={numCell}>{one(r.topg)}</td>
                        <td style={{ paddingRight: 7 }}>
                          {r.gc > 0 ? <EffBadge value={r.pps} type="pps" /> : <span style={{ color: C.muted, fontSize: 11 }}>—</span>}
                        </td>
                        <td style={numCell}>{r.gc > 0 && r.casperG > 0 ? r.casperG.toFixed(1) : '—'}</td>
                        <td style={{ ...numCell, borderLeft: `2px solid ${C.border}`, paddingLeft: 7 }}>
                          {r.record ? `${r.record.w}-${r.record.l}` : practice.isLoading ? '…' : '—'}
                        </td>
                        {pct(r.pEfg, 'pEfg')}{pct(r.pThree, 'pThree')}{pct(r.pFt, 'pFt')}
                        <td style={{ ...numCell, borderLeft: `2px solid ${C.border}`, paddingLeft: 7 }}>
                          {r.gradePct == null ? '—' : r.gradePct.toFixed(2)}
                        </td>
                        <td>
                          {r.gradePct != null
                            ? <span style={{ display: 'inline-block', padding: '2px 6px', borderRadius: 3,
                                              background: gradeBg, color: '#fff', fontSize: 10, fontWeight: 700,
                                              fontFamily: "'Oswald', sans-serif", letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
                                {gradeLabel}
                              </span>
                            : <span style={{ color: C.muted, fontSize: 11 }}>—</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
        </div>
      </div>

      {/* ── Bottom Row ───────────────────────────────────────────────────── */}
      <div style={{ padding: '0 20px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>

        {/* Hunt Mentality */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
          <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                        color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 6px' }}>
            HUNT MENTALITY
          </h2>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 4 }}>
            <span style={{ fontFamily: NUM_FONT, fontSize: 'clamp(34px, 3.2vw, 40px)', fontWeight: 900,
                            color: C.text, lineHeight: 1 }}>
              {noGames ? '—' : f1(hunt.killsG)}
            </span>
            <span style={{ fontSize: 11, color: C.sub }}>Kills per game · goal 7</span>
          </div>
          <div style={{ marginBottom: 6 }}>
            <SegmentBar value={noGames ? 0 : hunt.killsG} goal={7} segments={10} />
          </div>
          <p style={{ fontSize: 10, color: C.muted, margin: 0, lineHeight: 1.5 }}>
            1 Kill = 3 stops in a row · Opp {noGames ? '—' : f1(hunt.oppPPG)} PPG
          </p>
          <DefensiveFactors games={gameReports.games} />
        </div>

        {/* Brody Performance Center */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
          <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                        color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 8px' }}>
            BRODY PERFORMANCE CENTER
          </h2>
          {isCoach
            ? <BrodySummary teamId={currentUser?.teamId ?? ''} />
            : <p style={{ fontSize: 11, color: C.sub, margin: 0 }}>Your lifting and InBody results are on your player page.</p>}
        </div>

        {/* Casper Points Leaders (garnet card) */}
        <div style={{ background: C.brand, borderRadius: 5, padding: '12px 14px' }}>
          <p style={{ fontSize: 9, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.15em',
                       textTransform: 'uppercase', color: 'rgba(255,255,255,0.8)', margin: '0 0 2px' }}>
            #BELIKEMITCH
          </p>
          <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                        color: '#fff', letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 6px' }}>
            CASPER POINTS LEADERS
          </h2>
          {casperLeaders.length === 0
            ? <p style={{ fontSize: 12, color: '#fff', margin: 0 }}>No data yet</p>
            : (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) repeat(3, auto)', columnGap: 12, rowGap: 0, alignItems: 'baseline' }}>
                {['', 'GAMES', 'PRACTICE', 'TOTAL'].map(h => (
                  <span key={h} style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: 'rgba(255,255,255,0.8)', textAlign: 'center', fontWeight: 700 }}>{h}</span>
                ))}
                {casperLeaders.map((r, i) => {
                  const num: React.CSSProperties = { fontFamily: NUM_FONT, fontSize: 18, lineHeight: 1.3, fontWeight: 400, color: '#fff', textAlign: 'center' }
                  const show = (v: number) => Number(v.toFixed(1)).toLocaleString()
                  return [
                    <p key={r.id} style={{ fontSize: 13, color: '#fff', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <span style={{ color: 'rgba(255,255,255,0.75)', marginRight: 6 }}>{i + 1}.</span>{r.name}
                    </p>,
                    <span key={r.id + 'g'} style={num}>{show(r.games)}</span>,
                    <span key={r.id + 'p'} style={num}>{practice.isLoading ? '…' : show(r.practice)}</span>,
                    <span key={r.id + 't'} style={{ ...num, fontSize: 22, fontWeight: 400 }}>{show(r.total)}</span>,
                  ]
                })}
              </div>
            )}
          <p style={{ fontSize: 9, color: 'rgba(255,255,255,0.85)', margin: '4px 0 0', lineHeight: 1.5 }}>
            Charges ×4 · OR ×1.5 · DR, STL, BLK, DEFL ×1 · practice adds dives ×2, tips ×0.5
          </p>
        </div>
      </div>

      </>}

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <div style={{ padding: '0 20px 14px', textAlign: 'center' }}>
        <p style={{ fontSize: 9, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.12em',
                     textTransform: 'uppercase', color: '#C4BDB0', margin: 0 }}>
          COMMIT TO THE PROCESS · EMBRACE CHALLENGES · CREATE LEGACY · SOURCES: LUDOLYTICS · HUDL · HOMECOURT · TEAMBUILDR · INBODY · ONCAMPUS
        </p>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function KpiCard({ label, value, sub, color, now, before }: {
  label: string; value: string; sub: string; color?: string
  now?: number | null; before?: number | null // the latest figure and the one before it
}) {
  const change = now != null && before != null ? Number((now - before).toFixed(2)) : null
  const title = change == null ? '' : `Latest ${Number(now!.toFixed(2))} · before ${Number(before!.toFixed(2))}`
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #E8E3D8', borderRadius: 4,
                  padding: '8px 11px', minWidth: 0 }}>
      <p style={{ fontSize: 8, color: '#9CA3AF', fontFamily: HDG_FONT, letterSpacing: '0.12em',
                   textTransform: 'uppercase', margin: '0 0 1px', fontWeight: 400 }}>{label}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '0 0 3px' }}>
        <span style={{ fontFamily: NUM_FONT, fontSize: 'clamp(26px, 3.2vw, 44px)', fontWeight: 400,
                       color: color ?? '#111827', lineHeight: 1, letterSpacing: '-0.01em' }}>{value}</span>
        {change != null && (change === 0
          ? <span role="img" aria-label={`Same. ${title}`} title={title} style={{ width: 12, height: 3, background: '#9CA3AF', borderRadius: 2, flexShrink: 0 }} />
          : <span role="img" aria-label={`${change > 0 ? 'Up' : 'Down'}. ${title}`} title={title} style={{ fontSize: 13, color: change > 0 ? GRADE_GREEN : '#B20000' }}>{change > 0 ? '▲' : '▼'}</span>)}
      </div>
      <p style={{ fontSize: 9, color: '#9CA3AF', margin: 0, lineHeight: 1.3 }}>{sub}</p>
    </div>
  )
}

function EligStat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div>
      <p style={{ fontFamily: NUM_FONT, fontSize: 'clamp(26px, 3vw, 36px)', fontWeight: 400,
                   color, lineHeight: 1, margin: '0 0 1px' }}>{value}</p>
      <p style={{ fontSize: 8, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.06em',
                   textTransform: 'uppercase', color: '#9CA3AF', margin: 0 }}>{label}</p>
    </div>
  )
}
