import { useState, useEffect, useMemo } from 'react'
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
interface RawGame {
  date: string; opponent: string; result: 'W' | 'L'; team_score: number; opp_score: number
  player_id: string; season: string; game_type: string
  pts: number; fgm: number; fga: number; fga3: number; fta: number; ftm: number
  oreb: number; ast: number; to: number
  charges: number; deflections: number
}
interface RawPractice {
  date: string; session_name: string; practice_level: number | null
}
interface RawGrade { player_name: string; grade_pct: number; import_date: string }
interface RawInBody { player_id: string; date: string; lean_body_mass: number; weight: number }
interface RawShoot { workout_type: string; baylor_makes: number | null; hcm: number | null; ft_makes: number | null }
interface RawPlayer { id: string; name: string; jersey: string; position: string | null; is_active: boolean; is_alumni: boolean }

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
  const season  = computeCurrentSeason()
  const phase   = currentPhase()
  const week    = seasonWeek()
  const [tab, setTab] = useState<TabKey>('program')

  const [games,    setGames]    = useState<RawGame[]>([])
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
      const [g26, g25, pr, gr, ib, sh, pl, tm] = await Promise.all([
        supabase.from('game_stats').select('date,opponent,result,team_score,opp_score,player_id,season,game_type,pts,fgm,fga,fga3,fta,ftm,oreb,ast,"to",charges,deflections').eq('season', season),
        supabase.from('game_stats').select('date,opponent,result,team_score,opp_score,player_id,season,game_type,pts,fgm,fga,fga3,fta,ftm,oreb,ast,"to",charges,deflections').eq('season', '2025-26'),
        supabase.from('practice_stats').select('date,session_name,practice_level').or(`season.eq.${season},season.eq.${seasonLong}`).order('date'),
        supabase.from('team_grades').select('player_name,grade_pct,import_date').order('import_date', { ascending: false }),
        supabase.from('inbody_tests').select('player_id,date,lean_body_mass,weight').order('date', { ascending: false }),
        supabase.from('shooting_workouts').select('workout_type,baylor_makes,hcm,ft_makes'),
        supabase.from('players').select('id,name,jersey,position,is_active,is_alumni'),
        supabase.from('teams').select('state_rank').limit(1),
      ])

      const currentGames = (g26.data ?? []) as RawGame[]
      const prevGames    = (g25.data ?? []) as RawGame[]

      // Prefer current season; fall back to 2025-26 if no current data
      if (currentGames.length === 0 && prevGames.length > 0) {
        setGames(prevGames)
        setDisplaySeason('2025-26')
      } else {
        setGames(currentGames)
        setDisplaySeason(season)
      }

      const gradeMap = new Map<string, RawGrade>()
      for (const e of (gr.data ?? [])) {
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
    const seen = new Map<string, { result: 'W' | 'L'; gameType: string; oppScore: number }>()
    for (const g of games) {
      const k = `${g.date}|${g.opponent}`
      if (!seen.has(k)) seen.set(k, { result: g.result, gameType: g.game_type, oppScore: g.opp_score })
    }
    let w = 0, l = 0, bw = 0, bl = 0
    for (const v of seen.values()) {
      if (v.result === 'W') w++; else l++
      if (v.gameType?.toLowerCase().includes('brac') || v.gameType?.toLowerCase().includes('conference')) {
        if (v.result === 'W') bw++; else bl++
      }
    }

    // Team season totals (sum per game then aggregate)
    const gameTotals = new Map<string, { pts: number; fga: number; fta: number; oreb: number; to: number; oppPts: number }>()
    for (const g of games) {
      const k = `${g.date}|${g.opponent}`
      if (!gameTotals.has(k)) gameTotals.set(k, { pts: 0, fga: 0, fta: 0, oreb: 0, to: 0, oppPts: g.opp_score })
      const r = gameTotals.get(k)!
      r.pts += g.pts ?? 0; r.fga += g.fga ?? 0; r.fta += g.fta ?? 0
      r.oreb += g.oreb ?? 0; r.to += (g as any)['to'] ?? 0
    }

    let totPts = 0, totFGA = 0, totFTA = 0, totOreb = 0, totTO = 0, totOpp = 0
    for (const v of gameTotals.values()) {
      totPts += v.pts; totFGA += v.fga; totFTA += v.fta
      totOreb += v.oreb; totTO += v.to; totOpp += v.oppPts
    }
    const gc = gameTotals.size || 1
    const poss = totFGA - totOreb + totTO + 0.44 * totFTA
    const teamPPS = poss > 0 ? totPts / poss : 0
    const tsDenom = 2 * (totFGA + 0.44 * totFTA)
    const teamTS = tsDenom > 0 ? totPts / tsDenom : 0
    const oppPPG = totOpp / gc

    // Casper (charges×4 + deflections×2 + oreb×1.5)
    const casperTotal = games.reduce((s, g) =>
      s + (g.charges ?? 0) * 4 + (g.deflections ?? 0) * 2 + (g.oreb ?? 0) * 1.5, 0)

    return { w, l, bw, bl, teamPPS, teamTS, casperTotal, casperPerGame: casperTotal / gc, oppPPG, gameCount: gc }
  }, [games])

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
      if (w.workout_type === 'HomeCourt+') return s + (w.hcm ?? 0)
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
    const pmap = new Map<string, {
      name: string; jersey: string; pos: string
      pts: number; fga: number; fta: number; ftm: number
      ast: number; to: number; oreb: number; charges: number; deflections: number; games: Set<string>
    }>()
    const pLookup = new Map(players.map(p => [p.id, p]))
    for (const g of games) {
      if (!pmap.has(g.player_id)) {
        const p = pLookup.get(g.player_id)
        pmap.set(g.player_id, {
          name: p?.name ?? 'Unknown', jersey: p?.jersey ?? '—',
          pos: p?.position ?? '—',
          pts: 0, fga: 0, fta: 0, ftm: 0, ast: 0, to: 0, oreb: 0, charges: 0, deflections: 0,
          games: new Set(),
        })
      }
      const r = pmap.get(g.player_id)!
      r.games.add(`${g.date}|${g.opponent}`)
      r.pts += g.pts ?? 0; r.fga += g.fga ?? 0; r.fta += g.fta ?? 0; r.ftm += g.ftm ?? 0
      r.ast += g.ast ?? 0; r.to += (g as any)['to'] ?? 0
      r.oreb += g.oreb ?? 0; r.charges += g.charges ?? 0; r.deflections += g.deflections ?? 0
    }
    return [...pmap.values()].map(r => {
      const gc = r.games.size || 1
      const poss = r.fga - r.oreb + r.to + 0.44 * r.fta
      const tsDen = 2 * (r.fga + 0.44 * r.fta)
      return {
        name: r.name, pos: r.pos,
        pps:  poss > 0 ? r.pts / poss : 0,
        ts:   tsDen > 0 ? r.pts / tsDen : 0,
        ato:  r.to > 0 ? r.ast / r.to : (r.ast > 0 ? r.ast : 0),
        ftPct: r.fta > 0 ? r.ftm / r.fta : 0,
        casperG: ((r.charges * 4) + (r.deflections * 2) + (r.oreb * 1.5)) / gc,
        casperTotal: (r.charges * 4) + (r.deflections * 2) + (r.oreb * 1.5),
        gc,
      }
    })
    .filter(r => r.gc >= 2)
    .sort((a, b) => b.pts - a.pts)
    .slice(0, 7)
  }, [games, players])

  const casperLeaders = useMemo(() =>
    [...board].sort((a, b) => b.casperTotal - a.casperTotal).slice(0, 3), [board])

  // ── Hunt ──────────────────────────────────────────────────────────────────
  const hunt = useMemo(() => {
    const gc = gameKpis.gameCount || 1
    const totalDefl = games.reduce((s, g) => s + (g.deflections ?? 0), 0) / gc
    const killsG = totalDefl / 3
    return { killsG, deflG: totalDefl, oppPPG: gameKpis.oppPPG }
  }, [games, gameKpis])

  // ── InBody ────────────────────────────────────────────────────────────────
  const inBodyAvgLean = useMemo(() =>
    inbodies.length ? inbodies.reduce((s, i) => s + (i.lean_body_mass ?? 0), 0) / inbodies.length : 0,
    [inbodies])

  if (loading) return (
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
          sub={noGames ? 'No games yet'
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
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 700,
                          color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0 }}>
              VARSITY EFFICIENCY BOARD
            </h2>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' as const }}>
              {[
                { label: 'Elite',      bg: C.brand,    fg: '#fff',     border: C.brand },
                { label: 'High-level', bg: '#1D4ED8',  fg: '#fff',     border: '#1D4ED8' },
                { label: 'Above avg',  bg: '#16A34A',  fg: '#fff',     border: '#16A34A' },
                { label: 'Average',    bg: 'transparent', fg: C.text,  border: '#D1D5DB' },
                { label: 'Below',      bg: 'transparent', fg: C.text,  border: '#D1D5DB', dashed: true },
              ].map(b => (
                <span key={b.label} style={{
                  padding: '3px 8px', borderRadius: 3, fontSize: 10, fontWeight: 700,
                  fontFamily: "'Oswald', sans-serif", letterSpacing: '0.03em',
                  background: b.bg, color: b.fg,
                  border: `1px ${b.dashed ? 'dashed' : 'solid'} ${b.border}`,
                }}>
                  {b.label}
                </span>
              ))}
            </div>
          </div>
          {board.length === 0
            ? <p style={{ color: C.muted, fontSize: 13 }}>No game stats for {displaySeason} yet.</p>
            : (
              <table style={{ width: '100%', borderCollapse: 'collapse' as const }}>
                <thead>
                  <tr style={{ borderBottom: `2px solid ${C.border}` }}>
                    {['PLAYER','ROLE','PPS','TS%','A/TO','FT%','CASPER PTS/G','HOMECOURT MAKES'].map(h => (
                      <th key={h} style={{ padding: '0 10px 6px 0', textAlign: 'left',
                                           fontSize: 9, letterSpacing: '0.08em', color: C.muted,
                                           fontFamily: "'Oswald', sans-serif", textTransform: 'uppercase',
                                           fontWeight: 400 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {board.map((r, i) => (
                    <tr key={i} style={{ borderBottom: `1px solid ${C.border}` }}>
                      <td style={{ padding: '7px 10px 7px 0', fontWeight: 700, fontSize: 12, color: C.text }}>{r.name}</td>
                      <td style={{ paddingRight: 10, fontSize: 10, color: C.sub }}>{r.pos}</td>
                      <td style={{ paddingRight: 10 }}><EffBadge value={r.pps} type="pps" /></td>
                      <td style={{ paddingRight: 10 }}><EffBadge value={r.ts}  type="ts"  /></td>
                      <td style={{ paddingRight: 10 }}><EffBadge value={r.ato} type="ato" /></td>
                      <td style={{ paddingRight: 10, fontSize: 12, color: '#374151', fontWeight: 500 }}>
                        {r.ftPct > 0 ? fpct(r.ftPct) : '—'}
                      </td>
                      <td style={{ paddingRight: 10, fontSize: 12, fontWeight: 700, color: C.text }}>
                        {r.casperG > 0 ? r.casperG.toFixed(1) : '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ background: C.brand, height: 6, borderRadius: 2, width: 60, minWidth: 4 }} />
                          <span style={{ fontSize: 11, color: '#374151' }}>—</span>
                        </div>
                      </td>
                    </tr>
                  ))}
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
            Charges ×4 · Deflections ×2 · OR ×1.5 · season to date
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
