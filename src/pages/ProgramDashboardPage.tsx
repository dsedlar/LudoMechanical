import { useGameReports } from '../hooks/useGameReports'
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import TeamStrengthBoard from '../components/TeamStrengthBoard'
import { supabase } from '../lib/supabase'

// ─── Helpers ─────────────────────────────────────────────────────────────────
function computeCurrentSeason(): string {
  const y = new Date().getFullYear(), m = new Date().getMonth()
  return m >= 7 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`
}
function seasonWeek(): number {
  // Season starts early November; each week is 7 days
  const now = new Date()
  const seasonStart = new Date(now.getFullYear(), 10, 1) // Nov 1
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
interface RawGrade { player_name: string; grade_pct: number; import_date: string }
interface RawInBody { player_id: string; date: string; lean_body_mass: number; weight: number }
interface RawShoot { workout_type: string; baylor_makes: number | null; hcm: number | null; ft_makes: number | null }
interface RawPlayer { id: string; name: string; jersey: string; position: string | null; is_active: boolean; is_alumni: boolean }

const DEF_ICONS: Record<string, string> = { Wolf: '🐺', Hawk: '🦅', Bear: '🐻' }
interface RoleRow { player_id: string; season: string; defensive_roles: string[]; shooting_grade: string | null }

// ─── SVG Chart ───────────────────────────────────────────────────────────────
function GradeTrendChart({ data }: { data: { label: string; value: number }[] }) {
  const W = 580, H = 130
  const PAD = { t: 12, b: 6, l: 22, r: 22 }
  const iW = W - PAD.l - PAD.r
  const iH = H - PAD.t - PAD.b
  const MIN = 2, MAX = 5

  if (data.length < 2) {
    return (
      <div style={{ height: H, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#9CA3AF', fontSize: 11 }}>
        {data.length === 0 ? 'No practice sessions yet' : 'Need 2+ sessions for a trend'}
      </div>
    )
  }

  const toX = (i: number) => PAD.l + (i / (data.length - 1)) * iW
  const toY = (v: number) => PAD.t + iH - ((v - MIN) / (MAX - MIN)) * iH

  const pts = data.map((d, i) => ({ x: toX(i), y: toY(d.value) }))
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaPath = linePath
    + ` L${pts[pts.length - 1].x.toFixed(1)},${(PAD.t + iH).toFixed(1)}`
    + ` L${pts[0].x.toFixed(1)},${(PAD.t + iH).toFixed(1)} Z`

  const gridYs = [2, 3, 4, 5]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B20000" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#B20000" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {gridYs.map(g => (
        <g key={g}>
          <line x1={PAD.l} x2={PAD.l + iW} y1={toY(g)} y2={toY(g)}
                stroke="#E5E7EB" strokeWidth="1" />
          <text x={PAD.l - 6} y={toY(g)} fontSize="9" fill="#9CA3AF"
                textAnchor="end" dominantBaseline="middle" fontFamily="'Oswald', sans-serif">{g}</text>
        </g>
      ))}
      <path d={areaPath} fill="url(#chartGrad)" />
      <path d={linePath} fill="none" stroke="#B20000" strokeWidth="2.5"
            strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 4.5 : 3}
                fill="#B20000" />
      ))}
      {/* Last value label */}
      {pts.length > 0 && (
        <text x={pts[pts.length - 1].x + 6} y={pts[pts.length - 1].y}
              fontSize="9" fill="#B20000" fontWeight="700" fontFamily="'Oswald', sans-serif"
              dominantBaseline="middle">
          {data[data.length - 1].value.toFixed(1)}
        </text>
      )}
    </svg>
  )
}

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
                   fontSize: 12, fontWeight: 700, fontFamily: "'Oswald', sans-serif",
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

export default function ProgramDashboardPage() {
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const isCoach = currentUser?.role === 'admin' || currentUser?.role === 'coach'
  const season  = computeCurrentSeason()
  const phase   = currentPhase()
  const week    = seasonWeek()
  const [tab, setTab] = useState<TabKey>('program')

  const gameReports = useGameReports()
  const [roles, setRoles] = useState(new Map<string, RoleRow>())

  // Only coaches get rows back; the columns stay hidden for everyone else
  useEffect(() => {
    supabase.from('player_roles').select('player_id,season,defensive_roles,shooting_grade').order('season')
      .then(({ data }) => setRoles(new Map((data ?? []).map(r => [r.player_id, r as RoleRow]))))
  }, [])
  const [pracs,    setPracs]    = useState<RawPractice[]>([])
  const [grades,   setGrades]   = useState<RawGrade[]>([])
  const [inbodies, setInbodies] = useState<RawInBody[]>([])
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
      const [pr, gr, ib, sh, pl, tm] = await Promise.all([
        supabase.from('practice_stats').select('player_id,date,session_name,practice_level').or(`season.eq.${season},season.eq.${seasonLong}`).order('date'),
        supabase.from('team_grades').select('player_name,grade_pct,import_date,squad').order('import_date', { ascending: false }),
        supabase.from('inbody_tests').select('player_id,date,lean_body_mass,weight').order('date', { ascending: false }),
        supabase.from('shooting_workouts').select('workout_type,baylor_makes,hcm,ft_makes'),
        supabase.from('players').select('id,name,jersey,position,is_active,is_alumni'),
        supabase.from('teams').select('state_rank').limit(1),
      ])

      setDisplaySeason(season)

      const gradeMap = new Map<string, RawGrade>()
      const lastCheck = gr.data?.[0]?.import_date // rows arrive newest first
      for (const e of (gr.data ?? []).filter(g => g.import_date === lastCheck && g.squad !== 'Manager')) {
        if (!gradeMap.has(e.player_name)) gradeMap.set(e.player_name, e as RawGrade)
      }
      const ibMap = new Map<string, RawInBody>()
      for (const e of (ib.data ?? [])) {
        if (!ibMap.has(e.player_id)) ibMap.set(e.player_id, e as RawInBody)
      }

      setPracs((pr.data ?? []) as RawPractice[])
      setGrades([...gradeMap.values()])
      setInbodies([...ibMap.values()])
      setShooting((sh.data ?? []) as RawShoot[])
      setPlayers((pl.data ?? []) as RawPlayer[])
      setStateRank(tm.data?.[0]?.state_rank ?? null)
      setLoading(false)
    }
    load()
  }, [season])

  // ── Game KPIs ──────────────────────────────────────────────────────────────
  const gameKpis = useMemo(() => {
    const games = gameReports.games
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
  }, [gameReports.games])

  // ── Practice KPIs ──────────────────────────────────────────────────────────
  const pracKpis = useMemo(() => {
    const sessionMap = new Map<string, number[]>()
    for (const p of pracs) {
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
  }, [pracs])

  // ── Shooting 5K ───────────────────────────────────────────────────────────
  const shootingMakes = useMemo(() =>
    shooting.reduce((s, w) => {
      if (w.workout_type === 'Baylor') return s + (w.baylor_makes ?? 0)
      if (w.workout_type === 'Ludo Arc') return s + (w.hcm ?? 0)
      if (w.workout_type === 'Free Throws') return s + (w.ft_makes ?? 0)
      return s
    }, 0), [shooting])

  // ── Eligibility ───────────────────────────────────────────────────────────
  const elig = useMemo(() => {
    const start    = grades.filter(g => g.grade_pct >= 75)
    const playOnly = grades.filter(g => g.grade_pct >= 70 && g.grade_pct < 75)
    const inelig   = grades.filter(g => g.grade_pct < 70)
    const watchList = [...inelig, ...playOnly].sort((a, b) => a.grade_pct - b.grade_pct).slice(0, 5)
    return { start: start.length, playOnly: playOnly.length, inelig: inelig.length, watchList, total: grades.length }
  }, [grades])

  // ── Efficiency Board ──────────────────────────────────────────────────────
  const board = useMemo(() => {
    const pLookup = new Map(players.filter(p => p.is_active && !p.is_alumni).map(p => [p.id, p]))

    // Game reports identify players by jersey; match by name first, then jersey
    const norm = (n: string) => n.toLowerCase().replace(/[^a-z]/g, '')
    const active = [...pLookup.values()]
    const nameByJersey = new Map(gameReports.players.map(p => [p.id, p.name]))
    const idFor = (jersey: string) => {
      const name = norm(nameByJersey.get(jersey) ?? '')
      return (active.find(p => norm(p.name) === name) ?? active.find(p => p.jersey === jersey))?.id
    }

    const gameMap = new Map<string, {
      pts: number; fga: number; fta: number; ftm: number
      ast: number; to: number; cp: number; games: number
    }>()
    for (const g of gameReports.allStats) {
      const id = idFor(g.playerId)
      if (!id) continue
      if (!gameMap.has(id)) gameMap.set(id, { pts: 0, fga: 0, fta: 0, ftm: 0, ast: 0, to: 0, cp: 0, games: 0 })
      const r = gameMap.get(id)!
      r.games++
      r.pts += g.pts; r.fga += g.fga; r.fta += g.fta; r.ftm += g.ftm
      r.ast += g.ast; r.to += g.to; r.cp += g.cp ?? 0
    }

    // Aggregate practice stats per player
    const practiceMap = new Map<string, { sessions: Set<string>; levelSum: number; levelCount: number }>()
    for (const p of pracs) {
      if (!p.player_id) continue
      if (!practiceMap.has(p.player_id)) practiceMap.set(p.player_id, { sessions: new Set(), levelSum: 0, levelCount: 0 })
      const r = practiceMap.get(p.player_id)!
      r.sessions.add(`${p.date}|${p.session_name}`)
      if (p.practice_level != null) { r.levelSum += p.practice_level; r.levelCount++ }
    }

    // Grade lookup by player name (fuzzy: last name match)
    const gradeNameMap = new Map<string, number>()
    for (const g of grades) {
      gradeNameMap.set(g.player_name.toLowerCase().trim(), g.grade_pct)
    }
    function findGrade(playerName: string): number | null {
      const lower = playerName.toLowerCase().trim()
      if (gradeNameMap.has(lower)) return gradeNameMap.get(lower)!
      const lastName = lower.split(' ').pop() ?? ''
      for (const [gname, pct] of gradeNameMap) {
        if (lastName && (gname.includes(lastName) || lastName.includes(gname.split(' ').pop() ?? ''))) return pct
      }
      return null
    }

    // Build a row for EVERY active non-alumni player
    return [...pLookup.entries()].map(([id, p]) => {
      const g = gameMap.get(id)
      const pr = practiceMap.get(id)
      const gc = g?.games ?? 0
      const tsDen = g ? 2 * (g.fga + 0.44 * g.fta) : 0
      const gradePct = findGrade(p.name)
      return {
        id,
        name: p.name,
        jersey: p.jersey ?? '—',
        pos: p.position ?? '—',
        gc,
        ppg:         gc > 0 && g ? g.pts / gc : 0,
        pps:         g && g.fga > 0 ? g.pts / g.fga : 0,
        ts:          tsDen > 0 && g ? g.pts / tsDen : 0,
        ato:         g && g.to > 0 ? g.ast / g.to : (g && g.ast > 0 ? g.ast : 0),
        ftPct:       g && g.fta > 0 ? g.ftm / g.fta : 0,
        casperG:     gc > 0 && g ? g.cp / gc : 0,
        casperTotal: g?.cp ?? 0,
        pracSessions: pr?.sessions.size ?? 0,
        pracAvgLevel: pr && pr.levelCount > 0 ? pr.levelSum / pr.levelCount : 0,
        gradePct,
      }
    }).sort((a, b) => {
      if (a.gc > 0 && b.gc === 0) return -1
      if (a.gc === 0 && b.gc > 0) return 1
      if (a.gc > 0 && b.gc > 0) return b.ppg - a.ppg
      return a.name.localeCompare(b.name)
    })
  }, [gameReports.allStats, gameReports.players, players, pracs, grades])

  const casperLeaders = useMemo(() =>
    [...board].filter(r => r.gc >= 2).sort((a, b) => b.casperTotal - a.casperTotal).slice(0, 3), [board])

  // ── Hunt ──────────────────────────────────────────────────────────────────
  const hunt = useMemo(() => {
    const games = gameReports.games
    const tracked = games.filter(g => g.kills != null)
    const killsG = tracked.length ? tracked.reduce((a, g) => a + g.kills!, 0) / tracked.length : 0
    const deflG  = games.length ? games.reduce((a, g) => a + g.team.defl, 0) / games.length : 0
    return { killsG, deflG, oppPPG: gameKpis.oppPPG }
  }, [gameReports.games, gameKpis])

  // ── InBody ────────────────────────────────────────────────────────────────
  const inBodyAvgLean = useMemo(() =>
    inbodies.length ? inbodies.reduce((s, i) => s + (i.lean_body_mass ?? 0), 0) / inbodies.length : 0,
    [inbodies])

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
  const f1   = (n: number) => isNaN(n) || !n ? '—' : n.toFixed(1)
  const f2   = (n: number) => isNaN(n) || !n ? '—' : n.toFixed(2)
  const fpct = (n: number) => isNaN(n) || !n ? '—' : `${Math.round(n * 100)}%`
  const fN   = (n: number) => !n ? '—' : Math.round(n).toLocaleString()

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
        <div style={{ display: 'flex', gap: 4 }}>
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
                    gridTemplateColumns: 'repeat(6,1fr)', gap: 8 }}>
        <KpiCard label="RECORD"
          value={noGames ? '—' : `${gameKpis.w}-${gameKpis.l}`}
          sub={gameReports.signedIn === false ? 'Sign in on the Games page'
            : noGames ? 'No games yet'
            : `${gameKpis.bw > 0 || gameKpis.bl > 0 ? `BRAC ${gameKpis.bw}-${gameKpis.bl} · ` : ''}${stateRank ? `VISAA #${stateRank}` : ''}`} />
        <KpiCard label="AVG PRACTICE GRADE"
          value={pracKpis.overall > 0 ? f1(pracKpis.overall) : '—'}
          sub={pracKpis.sessionCount > 0
            ? `Last 5: ${f1(pracKpis.last5avg)} · target 4+`
            : 'No sessions yet'} />
        <KpiCard label="TEAM PPS"
          value={noGames ? '—' : f2(gameKpis.teamPPS)}
          sub={noGames ? '' : gameKpis.teamPPS >= 1.4 ? 'At goal 1.40' : 'Goal 1.40'} />
        <KpiCard label="TEAM TS%"
          value={noGames ? '—' : fpct(gameKpis.teamTS)}
          sub={noGames ? '' : gameKpis.teamTS >= 0.57 ? 'Above average' : 'Below average'} />
        <KpiCard label="CASPER POINTS"
          value={noGames ? '—' : fN(gameKpis.casperTotal)}
          sub={noGames ? '' : `Season · ${f1(gameKpis.casperPerGame)}/game`} />
        <KpiCard label="5K SHOOTING CLUB"
          value={shootingMakes > 0 ? fpct(shootingMakes / 5000) : '—'}
          sub={shootingMakes > 0 ? `${Math.round(shootingMakes).toLocaleString()} / 5,000 makes`
            : 'Program makes toward goal'} />
      </div>

      {/* ── Ludo Prompt of the Day ──────────────────────────────────────── */}
      <div style={{ padding: '0 20px 10px' }}>
        <div style={{
          background: '#181818', borderRadius: 5, padding: '14px 20px',
          display: 'flex', alignItems: 'center', gap: 20,
        }}>
          <div style={{ flexShrink: 0 }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 8, letterSpacing: '0.15em', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: 3 }}>
              LUDO PROMPT OF THE DAY · NOV 29
            </div>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              SET BY COACH SEDLAR · 6:12 AM
            </div>
          </div>
          <div style={{ width: 1, height: 36, background: 'rgba(255,255,255,0.12)', flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <p style={{ fontFamily: NUM_FONT, fontSize: 20, fontWeight: 700, color: '#fff', margin: 0, lineHeight: 1.3 }}>
              "Every rep is a vote for the player you're becoming. Cast the right vote today."
            </p>
          </div>
          <div style={{ flexShrink: 0, textAlign: 'right' }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              PHASE II · DAY 29
            </div>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 2 }}>
              PRACTICE #18 TODAY
            </div>
          </div>
        </div>
      </div>

      {/* ── Ludo Tools ──────────────────────────────────────────────────── */}
      <div style={{ padding: '0 20px 10px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>

          {/* Ludolytics — external practice stats app */}
          <a href="https://ludo-lytics-practice-stats.vercel.app" target="_blank" rel="noopener noreferrer"
             style={{ textDecoration: 'none', display: 'block' }}>
            <div style={{ background: '#0F1923', border: `1px solid #1E2D3D`, borderRadius: 5,
                          padding: '12px 14px', cursor: 'pointer', height: '100%',
                          boxSizing: 'border-box' }}>
              {/* Logo: LUD●LYTICS */}
              <div style={{ fontFamily: HDG_FONT, fontSize: 16, fontWeight: 900, letterSpacing: '0.04em', lineHeight: 1,
                            color: '#fff', marginBottom: 6 }}>
                LUD<span style={{ color: C.brand, fontSize: 18 }}>●</span>LYTICS
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', fontFamily: HDG_FONT,
                            letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>
                VES BASKETBALL
              </div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 4 }}>
                Track Practice Data →
              </div>
            </div>
          </a>

          {/* Ludo Whiteboard — external plays app */}
          <a href="https://dsedlar.github.io/ludo-whiteboard/" target="_blank" rel="noopener noreferrer"
             style={{ textDecoration: 'none', display: 'block' }}>
            <div style={{ background: '#1A1A1A', border: `1px solid #333`, borderRadius: 5,
                          padding: '12px 14px', cursor: 'pointer', height: '100%',
                          boxSizing: 'border-box' }}>
              {/* Logo: ■ WHITEBOARD */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                <div style={{ width: 16, height: 16, background: C.brand, borderRadius: 2, flexShrink: 0 }} />
                <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 900, color: '#fff',
                               letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  WHITEBOARD
                </span>
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', fontFamily: HDG_FONT,
                            letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>
                VES BASKETBALL
              </div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 4 }}>
                Draw & Present Plays →
              </div>
            </div>
          </a>

          {/* Ludo Arc — internal arc club page */}
          <a href="/arc-club" style={{ textDecoration: 'none', display: 'block' }}>
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderLeft: `3px solid #7C3AED`,
                          borderRadius: 5, padding: '12px 14px', cursor: 'pointer', height: '100%',
                          boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                <span style={{ fontSize: 20 }}>🎯</span>
                <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 900, color: '#7C3AED',
                               letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  LUDO ARC
                </span>
              </div>
              <div style={{ fontSize: 10, color: C.muted, fontFamily: HDG_FONT,
                            letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>
                5,000-MAKE CLUB
              </div>
              <div style={{ fontSize: 11, color: C.sub, marginTop: 4 }}>Track Shots & Habit Board →</div>
            </div>
          </a>

          {/* Hail Mary Project — placeholder */}
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderLeft: `3px solid #374151`,
                        borderRadius: 5, padding: '12px 14px', height: '100%',
                        boxSizing: 'border-box', opacity: 0.7 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
              <span style={{ fontSize: 20 }}>🙏</span>
              <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 900, color: C.text,
                             letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                HAIL MARY
              </span>
            </div>
            <div style={{ fontSize: 10, color: C.muted, fontFamily: HDG_FONT,
                          letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>
              PROJECT TEAM
            </div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Coming soon</div>
          </div>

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
          <GradeTrendChart data={pracKpis.avgs} />
          {/* Sub-stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6,
                         borderTop: `1px solid ${C.border}`, marginTop: 8, paddingTop: 8 }}>
            {[
              { label: 'LIVE PLAY',   val: '—' },
              { label: 'SHOOTING',    val: '—' },
              { label: 'HUNT DRILLS', val: '—' },
              { label: 'SKILL BLOCK', val: '—' },
            ].map(({ label, val }) => (
              <div key={label} style={{ textAlign: 'center' }}>
                <p style={{ fontSize: 9, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.08em',
                             textTransform: 'uppercase', color: C.muted, margin: '0 0 2px' }}>{label}</p>
                <p style={{ fontFamily: NUM_FONT, fontSize: 28, fontWeight: 900,
                             color: C.text, margin: 0 }}>{val}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Eligibility Watch */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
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
              <div style={{ flex: elig.start,   background: C.brand }} />
              <div style={{ flex: elig.playOnly, background: '#F59E0B' }} />
              <div style={{ flex: elig.inelig,   background: '#374151' }} />
            </>}
          </div>
          <div style={{ display: 'flex', gap: 16, marginBottom: 10 }}>
            <EligStat value={elig.start}    label="START-ELIGIBLE" color={C.brand} />
            <EligStat value={elig.playOnly} label="PLAY ONLY"       color="#F59E0B" />
            <EligStat value={elig.inelig}   label="INELIGIBLE"      color="#374151" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {elig.watchList.length === 0
              ? <p style={{ fontSize: 11, color: C.muted }}>No grade data loaded yet</p>
              : elig.watchList.map((e, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: 11, color: '#374151', margin: 0 }}>{e.player_name}</p>
                  <span style={{
                    fontSize: 14, fontWeight: 700, fontFamily: "'Oswald', sans-serif",
                    color: e.grade_pct < 70 ? '#374151' : '#F59E0B',
                  }}>{Math.round(e.grade_pct)}</span>
                </div>
              ))}
          </div>
        </div>
      </div>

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
                  <tr style={{ borderBottom: `2px solid ${C.border}` }}>
                    {['#','PLAYER','POS', ...(roles.size ? ['DEFENSE', 'SHOOTING'] : []), 'G','PPG','PPS','CASPER/G','PRAC LEVEL','PRAC SESS','GRADE'].map(h => (
                      <th key={h} style={{ padding: '0 10px 6px 0', textAlign: 'left',
                                           fontSize: 9, letterSpacing: '0.08em', color: C.muted,
                                           fontFamily: "'Oswald', sans-serif", textTransform: 'uppercase',
                                           fontWeight: 400, whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {board.map((r) => {
                    const pracLabel = r.pracAvgLevel >= 4.5 ? 'ELITE'
                      : r.pracAvgLevel >= 3.5 ? 'STRONG'
                      : r.pracAvgLevel >= 2.5 ? 'AVG'
                      : r.pracAvgLevel >= 1.5 ? 'BELOW'
                      : r.pracAvgLevel > 0   ? 'LOW'
                      : null
                    const pracColor = r.pracAvgLevel >= 4.5 ? '#16A34A'
                      : r.pracAvgLevel >= 3.5 ? '#1D4ED8'
                      : r.pracAvgLevel >= 2.5 ? '#6B7280'
                      : r.pracAvgLevel > 0   ? '#EF4444'
                      : C.muted
                    const gradeLabel = r.gradePct == null ? '—'
                      : r.gradePct >= 75 ? 'START'
                      : r.gradePct >= 70 ? 'PLAY ONLY'
                      : 'INELIGIBLE'
                    const gradeBg = r.gradePct == null ? 'transparent'
                      : r.gradePct >= 75 ? '#16A34A'
                      : r.gradePct >= 70 ? '#D97706'
                      : C.brand
                    const gradeColor = r.gradePct == null ? C.muted : '#fff'
                    return (
                      <tr key={r.id}
                          onClick={() => navigate(`/player/${r.id}`)}
                          style={{ borderBottom: `1px solid ${C.border}`, cursor: 'pointer' }}
                          onMouseEnter={e => (e.currentTarget.style.background = C.phaseBg)}
                          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                        <td style={{ padding: '7px 10px 7px 0', fontFamily: "'Barlow Condensed','Oswald',sans-serif",
                                      fontWeight: 900, fontSize: 16, color: C.brand, whiteSpace: 'nowrap' }}>
                          {r.jersey !== '—' ? `#${r.jersey}` : '—'}
                        </td>
                        <td style={{ paddingRight: 10, fontWeight: 700, fontSize: 12, color: C.text, whiteSpace: 'nowrap' }}>
                          {r.name}
                        </td>
                        <td style={{ paddingRight: 10, fontSize: 10, color: C.sub }}>{r.pos}</td>
                        {roles.size > 0 && (
                          <>
                            <td style={{ paddingRight: 10, fontSize: 15, whiteSpace: 'nowrap' }}>
                              {roles.get(r.id)?.defensive_roles.map(d => (
                                <span key={d} title={d} aria-label={d} style={{ marginRight: 2 }}>{DEF_ICONS[d] ?? d}</span>
                              )) ?? <span style={{ color: C.muted, fontSize: 11 }}>—</span>}
                            </td>
                            <td style={{ paddingRight: 10, fontFamily: "'Barlow Condensed','Oswald',sans-serif", fontWeight: 900, fontSize: 17, color: C.text }}>
                              {roles.get(r.id)?.shooting_grade ?? '—'}
                            </td>
                          </>
                        )}
                        <td style={{ paddingRight: 10, fontSize: 12, color: C.sub }}>{r.gc || '—'}</td>
                        <td style={{ paddingRight: 10, fontFamily: "'Barlow Condensed','Oswald',sans-serif",
                                      fontWeight: 700, fontSize: 14, color: C.text }}>
                          {r.gc > 0 ? r.ppg.toFixed(1) : '—'}
                        </td>
                        <td style={{ paddingRight: 10 }}>
                          {r.gc > 0 ? <EffBadge value={r.pps} type="pps" /> : <span style={{ color: C.muted, fontSize: 11 }}>—</span>}
                        </td>
                        <td style={{ paddingRight: 10, fontFamily: "'Barlow Condensed','Oswald',sans-serif",
                                      fontWeight: 700, fontSize: 14, color: C.text }}>
                          {r.gc > 0 && r.casperG > 0 ? r.casperG.toFixed(1) : '—'}
                        </td>
                        <td style={{ paddingRight: 10 }}>
                          {pracLabel
                            ? <span style={{ display: 'inline-block', padding: '2px 7px', borderRadius: 3,
                                              background: pracColor, color: '#fff', fontSize: 10, fontWeight: 700,
                                              fontFamily: "'Oswald', sans-serif", letterSpacing: '0.03em' }}>
                                {pracLabel}
                              </span>
                            : <span style={{ color: C.muted, fontSize: 11 }}>—</span>}
                        </td>
                        <td style={{ paddingRight: 10, fontSize: 12, color: C.sub }}>
                          {r.pracSessions > 0 ? r.pracSessions : '—'}
                        </td>
                        <td>
                          {r.gradePct != null
                            ? <span style={{ display: 'inline-block', padding: '2px 7px', borderRadius: 3,
                                              background: gradeBg, color: gradeColor, fontSize: 10, fontWeight: 700,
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

      {/* ── Strength & Body (coaches) ───────────────────────────────────── */}
      {isCoach && (
        <div style={{ margin: '0 20px 8px', background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
          <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700, color: C.brand,
                       textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 10px' }}>
            Strength &amp; Body
          </h2>
          <TeamStrengthBoard teamId={currentUser?.teamId ?? ''} />
        </div>
      )}

      {/* ── Bottom Row ───────────────────────────────────────────────────── */}
      <div style={{ padding: '0 20px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>

        {/* Hunt Mentality */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
          <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                        color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 6px' }}>
            HUNT MENTALITY
          </h2>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 4 }}>
            <span style={{ fontFamily: NUM_FONT, fontSize: 'clamp(44px, 5vw, 60px)', fontWeight: 900,
                            color: C.text, lineHeight: 1 }}>
              {noGames ? '—' : f1(hunt.killsG)}
            </span>
            <span style={{ fontSize: 11, color: C.sub }}>Kills per game · goal 7</span>
          </div>
          <div style={{ marginBottom: 6 }}>
            <SegmentBar value={noGames ? 0 : hunt.killsG} goal={7} segments={10} />
          </div>
          <p style={{ fontSize: 10, color: C.muted, margin: 0, lineHeight: 1.5 }}>
            1 Kill = 3 stops in a row · Opp {noGames ? '—' : f1(hunt.oppPPG)} PPG · Defl/G {noGames ? '—' : f1(hunt.deflG)}
          </p>
        </div>

        {/* Brody Performance Center */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
          <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                        color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 8px' }}>
            BRODY PERFORMANCE CENTER
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5, marginBottom: 10 }}>
            {[
              { label: 'BUILD',   value: '—' },
              { label: 'EXPLODE', value: '—' },
              { label: 'STRONG',  value: '—' },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: C.cream, border: `1px solid ${C.border}`,
                                        borderRadius: 4, padding: '8px 6px', textAlign: 'center' }}>
                <p style={{ fontFamily: NUM_FONT, fontSize: 32, fontWeight: 900,
                              color: C.text, margin: '0 0 2px', lineHeight: 1 }}>{value}</p>
                <p style={{ fontSize: 9, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.08em',
                              textTransform: 'uppercase', color: C.muted, margin: 0 }}>{label}</p>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' as const }}>
            {[
              { label: 'Lift attendance (TeamBuildr)', val: '—', valColor: C.text },
              { label: 'Avg lean mass (InBody)', val: inBodyAvgLean > 0 ? `${f1(inBodyAvgLean)} lbs` : '—', valColor: C.text },
              { label: 'Next InBody scan', val: '—', valColor: C.brand },
            ].map(({ label, val, valColor }, i, arr) => (
              <div key={label} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '5px 0',
                borderBottom: i < arr.length - 1 ? `1px solid ${C.border}` : 'none',
              }}>
                <p style={{ fontSize: 11, color: '#374151', margin: 0 }}>{label}</p>
                <p style={{ fontSize: 13, fontWeight: 700, color: valColor, margin: 0 }}>{val}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Casper Points Leaders (dark card) */}
        <div style={{ background: '#181818', borderRadius: 5, padding: '12px 14px' }}>
          <p style={{ fontSize: 9, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.15em',
                       textTransform: 'uppercase', color: '#3D3D3D', margin: '0 0 4px' }}>
            #BELIKEMITCH
          </p>
          <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                        color: '#fff', letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 10px' }}>
            CASPER POINTS LEADERS
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 8 }}>
            {casperLeaders.length === 0
              ? <p style={{ fontSize: 12, color: '#6B7280', margin: 0 }}>No data yet</p>
              : casperLeaders.map((r, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <p style={{ fontSize: 13, color: '#D1D5DB', margin: 0 }}>
                    <span style={{ color: '#3D3D3D', marginRight: 8 }}>{i + 1}.</span>
                    {r.name}
                  </p>
                  <span style={{ fontFamily: NUM_FONT, fontSize: 30, fontWeight: 900, color: '#fff' }}>
                    {Math.round(r.casperTotal)}
                  </span>
                </div>
              ))}
          </div>
          <p style={{ fontSize: 9, color: '#333', margin: '16px 0 0', lineHeight: 1.5 }}>
            Charges ×4 · OR ×1.5 · DR, STL, BLK, DEFL ×1 · season to date
          </p>
        </div>
      </div>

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
function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #E8E3D8', borderRadius: 4,
                  padding: '8px 11px' }}>
      <p style={{ fontSize: 8, color: '#9CA3AF', fontFamily: HDG_FONT, letterSpacing: '0.12em',
                   textTransform: 'uppercase', margin: '0 0 1px', fontWeight: 400 }}>{label}</p>
      <p style={{ fontFamily: NUM_FONT, fontSize: 'clamp(26px, 3.5vw, 46px)', fontWeight: 900,
                   color: '#111827', lineHeight: 1, margin: '0 0 3px', letterSpacing: '-0.01em' }}>{value}</p>
      <p style={{ fontSize: 9, color: '#9CA3AF', margin: 0, lineHeight: 1.3 }}>{sub}</p>
    </div>
  )
}

function EligStat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div>
      <p style={{ fontFamily: NUM_FONT, fontSize: 'clamp(26px, 3vw, 36px)', fontWeight: 900,
                   color, lineHeight: 1, margin: '0 0 1px' }}>{value}</p>
      <p style={{ fontSize: 8, fontFamily: "'Oswald', sans-serif", letterSpacing: '0.06em',
                   textTransform: 'uppercase', color: '#9CA3AF', margin: 0 }}>{label}</p>
    </div>
  )
}
