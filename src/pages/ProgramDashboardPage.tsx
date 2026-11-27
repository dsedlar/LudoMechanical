import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'

// ─── Season / Phase ──────────────────────────────────────────────────────────
function computeCurrentSeason(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() // 0-indexed
  return m >= 7 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`
}

type Phase = 1 | 2 | 3 | 4
function currentPhase(): Phase {
  const m = new Date().getMonth() // 0-indexed
  if (m >= 7 && m <= 9) return 1   // Aug-Oct  Pre-Season
  if (m >= 10 || m <= 1) return 2  // Nov-Feb  Season
  if (m >= 2 && m <= 4) return 3   // Mar-May  Post-Season
  return 4                          // Jun-Jul  Summer
}

const PHASES = [
  { n: 1, label: 'PRE-SEASON · BUILD THE BASE', prefix: 'PHASE I' },
  { n: 2, label: 'SEASON · COMPETE AND GROW',   prefix: 'PHASE II · NOW · WEEK 4' },
  { n: 3, label: 'POST-SEASON (AAU)',            prefix: 'PHASE III' },
  { n: 4, label: 'SUMMER · DEVELOP',            prefix: 'PHASE IV' },
]

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmt1(n: number) { return isNaN(n) ? '—' : n.toFixed(1) }
function fmtPct(n: number) { return isNaN(n) || !isFinite(n) ? '—' : `${Math.round(n * 100)}%` }
function fmtN(n: number) { return isNaN(n) ? '—' : Math.round(n).toLocaleString() }

function casperPts(charges: number, deflections: number, oreb: number): number {
  return charges * 4 + deflections * 2 + oreb * 1.5
}

// ─── Data Types ───────────────────────────────────────────────────────────────
interface RawGame {
  date: string; opponent: string; result: 'W' | 'L'; team_score: number; opp_score: number
  player_id: string; player_name?: string; season: string; game_type: string; location: string
  pts: number; fgm: number; fga: number; fga3: number; ftm: number; fta: number
  oreb: number; dreb: number; ast: number; stl: number; blk: number; to: number
  charges: number; deflections: number; minutes: number; casper_award: boolean
}
interface RawPractice {
  date: string; session_name: string; practice_level: number | null
  effort_rating: number | null; player_id: string
  live_play?: number; shooting_grade?: number; hunt_drills?: number; skill_block?: number
}
interface RawGrade { player_name: string; grade_pct: number; gpa: number }
interface RawInBody { player_id: string; date: string; lean_body_mass: number; weight: number; pbf: number }
interface RawShoot { workout_type: string; baylor_makes: number | null; baylor_attempts: number | null; hcm: number | null; ft_makes: number | null }
interface RawPlayer { id: string; name: string; jersey: string; is_active: boolean; position: string | null }

// ─── SVG Line Chart ───────────────────────────────────────────────────────────
function LineChart({ points, color = '#B20000', w = 580, h = 160 }: {
  points: number[]; color?: string; w?: number; h?: number
}) {
  if (points.length < 2) return <div style={{ height: h, color: '#94A3B8' }} className="flex items-center justify-center text-xs">Not enough data</div>
  const pad = { t: 12, b: 24, l: 28, r: 12 }
  const iW = w - pad.l - pad.r
  const iH = h - pad.t - pad.b
  const minV = Math.min(...points)
  const maxV = Math.max(...points)
  const range = maxV - minV || 1
  const toX = (i: number) => pad.l + (i / (points.length - 1)) * iW
  const toY = (v: number) => pad.t + iH - ((v - minV) / range) * iH

  const path = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ')
  const area = `${path} L${toX(points.length - 1).toFixed(1)},${(pad.t + iH).toFixed(1)} L${pad.l.toFixed(1)},${(pad.t + iH).toFixed(1)} Z`

  // y gridlines at 1,2,3,4,5
  const ticks = [1, 2, 3, 4, 5].filter(t => t >= minV - 0.5 && t <= maxV + 0.5)

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ display: 'block' }}>
      {ticks.map(t => (
        <g key={t}>
          <line x1={pad.l} x2={pad.l + iW} y1={toY(t)} y2={toY(t)} stroke="#E5E7EB" strokeWidth="1" />
          <text x={pad.l - 4} y={toY(t)} fontSize="9" fill="#94A3B8" textAnchor="end" dominantBaseline="middle">{t}</text>
        </g>
      ))}
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.15" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#areaGrad)" />
      <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((v, i) => (
        <circle key={i} cx={toX(i)} cy={toY(v)} r="3" fill={color} />
      ))}
      {/* Last value label */}
      <text x={toX(points.length - 1) + 5} y={toY(points[points.length - 1])}
            fontSize="9" fill={color} dominantBaseline="middle" fontWeight="700">
        {points[points.length - 1].toFixed(1)}
      </text>
    </svg>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
type TabKey = 'program' | 'varsity' | 'jv' | 'last7'

export default function ProgramDashboardPage() {
  const season = computeCurrentSeason()
  const phase  = currentPhase()

  const [tab, setTab] = useState<TabKey>('program')
  const [games,     setGames]     = useState<RawGame[]>([])
  const [practices, setPractices] = useState<RawPractice[]>([])
  const [grades,    setGrades]    = useState<RawGrade[]>([])
  const [inbodies,  setInbodies]  = useState<RawInBody[]>([])
  const [shooting,  setShooting]  = useState<RawShoot[]>([])
  const [players,   setPlayers]   = useState<RawPlayer[]>([])
  const [loading,   setLoading]   = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const [g, pr, gr, ib, sh, pl] = await Promise.all([
        supabase.from('game_stats')
          .select('date,opponent,result,team_score,opp_score,player_id,season,game_type,location,pts,fgm,fga,fga3,ftm,fta,oreb,dreb,ast,stl,blk,to,charges,deflections,minutes,casper_award')
          .eq('season', season),
        supabase.from('practice_stats')
          .select('date,session_name,practice_level,effort_rating,player_id')
          .eq('season', season)
          .order('date', { ascending: true }),
        supabase.from('team_grades')
          .select('player_name,grade_pct,gpa,import_date')
          .order('import_date', { ascending: false }),
        supabase.from('inbody_tests')
          .select('player_id,date,lean_body_mass,weight,pbf')
          .order('date', { ascending: false }),
        supabase.from('shooting_workouts')
          .select('workout_type,baylor_makes,baylor_attempts,hcm,ft_makes')
          .eq('season', season),
        supabase.from('players')
          .select('id,name,jersey,is_active,position')
          .eq('is_active', true),
      ])
      setGames((g.data ?? []) as RawGame[])
      setPractices((pr.data ?? []) as RawPractice[])
      // keep latest grade per player name
      const gradeMap = new Map<string, RawGrade>()
      for (const e of (gr.data ?? [])) {
        if (!gradeMap.has(e.player_name)) gradeMap.set(e.player_name, e as RawGrade)
      }
      setGrades([...gradeMap.values()])
      // keep latest inbody per player
      const ibMap = new Map<string, RawInBody>()
      for (const e of (ib.data ?? [])) {
        if (!ibMap.has(e.player_id)) ibMap.set(e.player_id, e as RawInBody)
      }
      setInbodies([...ibMap.values()])
      setShooting((sh.data ?? []) as RawShoot[])
      setPlayers((pl.data ?? []) as RawPlayer[])
      setLoading(false)
    }
    load()
  }, [season])

  // ── Derived KPIs ────────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    // Record: dedupe games by date+opponent+result
    const gameKeys = new Set<string>()
    let wins = 0, losses = 0
    for (const g of games) {
      const key = `${g.date}|${g.opponent}`
      if (!gameKeys.has(key)) {
        gameKeys.add(key)
        if (g.result === 'W') wins++; else losses++
      }
    }

    // Team totals (deduplicated per game)
    const gameMap = new Map<string, { pts: number; fga: number; fga3: number; fta: number; oreb: number; to: number }>()
    for (const g of games) {
      const key = `${g.date}|${g.opponent}`
      if (!gameMap.has(key)) gameMap.set(key, { pts: 0, fga: 0, fga3: 0, fta: 0, oreb: 0, to: 0 })
      const r = gameMap.get(key)!
      r.pts += g.pts; r.fga += g.fga; r.fga3 += g.fga3
      r.fta += g.fta; r.oreb += g.oreb; r.to += g.to
    }
    let totPts = 0, totFGA = 0, totFTA = 0, totOreb = 0, totTO = 0
    for (const v of gameMap.values()) {
      totPts += v.pts; totFGA += v.fga; totFTA += v.fta; totOreb += v.oreb; totTO += v.to
    }
    // PPS = pts / possessions, possessions ≈ FGA - OREB + TO + 0.44*FTA
    const poss = totFGA - totOreb + totTO + 0.44 * totFTA
    const teamPPS = poss > 0 ? totPts / poss : 0
    // TS% = pts / (2 * (FGA + 0.44*FTA))
    const tsDenom = 2 * (totFGA + 0.44 * totFTA)
    const teamTS = tsDenom > 0 ? totPts / tsDenom : 0

    // Casper Points (all players, all games)
    const totalCasper = games.reduce((s, g) => s + casperPts(g.charges ?? 0, g.deflections ?? 0, g.oreb ?? 0), 0)
    const casperPerGame = gameMap.size > 0 ? totalCasper / gameMap.size : 0

    // 5K Shooting Club
    let totalMakes = 0
    for (const w of shooting) {
      if (w.workout_type === 'Baylor') totalMakes += w.baylor_makes ?? 0
      else if (w.workout_type === 'HomeCourt+') totalMakes += w.hcm ?? 0
      else if (w.workout_type === 'Free Throws') totalMakes += w.ft_makes ?? 0
    }

    // Avg practice grade (using effort_rating scaled to 5 or practice_level)
    const sessionMap = new Map<string, number[]>()
    for (const p of practices) {
      const key = `${p.date}|${p.session_name}`
      if (!sessionMap.has(key)) sessionMap.set(key, [])
      if (p.practice_level != null) sessionMap.get(key)!.push(p.practice_level)
    }
    const sessionAvgs: number[] = []
    for (const vals of sessionMap.values()) {
      if (vals.length > 0) sessionAvgs.push(vals.reduce((a, b) => a + b, 0) / vals.length)
    }
    const avgPracticeGrade = sessionAvgs.length > 0
      ? sessionAvgs.reduce((a, b) => a + b, 0) / sessionAvgs.length : 0

    return {
      wins, losses, teamPPS, teamTS, totalCasper, casperPerGame,
      totalMakes, avgPracticeGrade, sessionAvgs,
      gameCount: gameMap.size,
    }
  }, [games, practices, shooting])

  // ── Practice Grade Trend ─────────────────────────────────────────────────
  const practiceGradeTrend = kpis.sessionAvgs

  // ── Eligibility Watch ────────────────────────────────────────────────────
  const eligibility = useMemo(() => {
    const startEligible = grades.filter(g => g.grade_pct >= 75)
    const playOnly      = grades.filter(g => g.grade_pct >= 70 && g.grade_pct < 75)
    const ineligible    = grades.filter(g => g.grade_pct < 70)
    const watchList     = [...ineligible, ...playOnly].sort((a, b) => a.grade_pct - b.grade_pct).slice(0, 5)
    return { startEligible: startEligible.length, playOnly: playOnly.length, ineligible: ineligible.length, watchList }
  }, [grades])

  // ── Varsity Efficiency Board ──────────────────────────────────────────────
  const efficiencyBoard = useMemo(() => {
    const playerMap = new Map<string, {
      name: string; jersey: string; position: string
      pts: number; fga: number; fga3: number; fta: number; ftm: number
      ast: number; to: number; oreb: number; charges: number; deflections: number
      games: number
    }>()
    const playerLookup = new Map(players.map(p => [p.id, p]))

    for (const g of games) {
      if (!playerMap.has(g.player_id)) {
        const p = playerLookup.get(g.player_id)
        playerMap.set(g.player_id, {
          name: p?.name ?? 'Unknown',
          jersey: p?.jersey ?? '—',
          position: p?.position ?? '—',
          pts: 0, fga: 0, fga3: 0, fta: 0, ftm: 0,
          ast: 0, to: 0, oreb: 0, charges: 0, deflections: 0, games: 0,
        })
      }
      const r = playerMap.get(g.player_id)!
      r.pts += g.pts ?? 0; r.fga += g.fga ?? 0; r.fga3 += g.fga3 ?? 0
      r.fta += g.fta ?? 0; r.ftm += g.ftm ?? 0
      r.ast += g.ast ?? 0; r.to += g.to ?? 0; r.oreb += g.oreb ?? 0
      r.charges += g.charges ?? 0; r.deflections += g.deflections ?? 0
      r.games++
    }

    return [...playerMap.values()]
      .map(r => {
        const poss = r.fga - r.oreb + r.to + 0.44 * r.fta
        const tsDenom = 2 * (r.fga + 0.44 * r.fta)
        return {
          ...r,
          pps:    poss > 0 ? r.pts / poss : 0,
          ts:     tsDenom > 0 ? r.pts / tsDenom : 0,
          ato:    r.to > 0 ? r.ast / r.to : r.ast > 0 ? r.ast : 0,
          ftPct:  r.fta > 0 ? r.ftm / r.fta : 0,
          casper: casperPts(r.charges, r.deflections, r.oreb),
          casperG: r.games > 0 ? casperPts(r.charges, r.deflections, r.oreb) / r.games : 0,
          hcMakes: 0, // placeholder; HomeCourt makes from shooting_workouts per player
        }
      })
      .filter(r => r.games >= 1)
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 8)
  }, [games, players])

  // ── Casper Points Leaders ─────────────────────────────────────────────────
  const casperLeaders = useMemo(() => {
    return [...efficiencyBoard]
      .sort((a, b) => b.casper - a.casper)
      .slice(0, 3)
  }, [efficiencyBoard])

  // ── Hunt Mentality ────────────────────────────────────────────────────────
  const huntMentality = useMemo(() => {
    const gameKeys = new Set<string>()
    let deflections = 0, charges = 0, oppPts = 0, oppGames = 0
    for (const g of games) {
      deflections += g.deflections ?? 0; charges += g.charges ?? 0
      const key = `${g.date}|${g.opponent}`
      if (!gameKeys.has(key)) {
        gameKeys.add(key)
        oppPts += g.opp_score ?? 0; oppGames++
      }
    }
    const gCount = gameKeys.size || 1
    const deflG = deflections / gCount
    const chrG  = charges / gCount
    // kills = approx deflections / 3 (3 stops in a row concept)
    const killsG = deflG / 3
    const oppPPG = oppGames > 0 ? oppPts / oppGames : 0
    return { killsG, deflG, chrG, oppPPG, gCount }
  }, [games])

  // ── InBody / Brody Center ─────────────────────────────────────────────────
  const brodyStats = useMemo(() => {
    if (inbodies.length === 0) return null
    const avgLean = inbodies.reduce((s, i) => s + (i.lean_body_mass ?? 0), 0) / inbodies.length
    return { count: inbodies.length, avgLean }
  }, [inbodies])

  // ── Efficiency badge ─────────────────────────────────────────────────────
  function effBadge(val: number, type: 'pps' | 'ts' | 'ato') {
    let isElite = false, isHigh = false, isAvg = false, isBelow = false
    if (type === 'pps')  { isElite = val >= 1.5; isHigh = val >= 1.3; isAvg = val >= 1.1; isBelow = val < 1.1 }
    if (type === 'ts')   { isElite = val >= 0.65; isHigh = val >= 0.57; isAvg = val >= 0.5; isBelow = val < 0.5 }
    if (type === 'ato')  { isElite = val >= 3; isHigh = val >= 2; isAvg = val >= 1.2; isBelow = val < 1.2 }
    const bg = isElite ? '#B20000' : isHigh ? '#1D4ED8' : isAvg ? '#16A34A' : isBelow ? '#DC2626' : '#94A3B8'
    const label = val > 0 ? (type === 'pps' ? val.toFixed(2) : type === 'ts' ? fmtPct(val) : val.toFixed(1)) : '—'
    const isColored = isElite || isHigh || isBelow || (!isAvg)
    return (
      <span className="inline-flex items-center justify-center rounded px-2 py-0.5 text-xs font-bold tabular-nums"
            style={{ background: isColored ? bg : 'transparent', color: isColored ? '#fff' : '#374151',
                     border: isAvg && !isElite && !isHigh && !isBelow ? '1px dashed #D1D5DB' : 'none' }}>
        {label}
      </span>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ background: '#F5F1E8' }}>
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-3"
               style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
          <p style={{ fontFamily: 'var(--font-compressed)', color: '#B20000', letterSpacing: '0.1em', fontSize: 11 }}>
            LOADING DASHBOARD
          </p>
        </div>
      </div>
    )
  }

  const CREAM = '#F5F1E8'
  const BRAND = '#B20000'
  const CARD_BG = '#FFFFFF'
  const BORDER = '#E5E7EB'

  return (
    <div className="min-h-screen" style={{ background: CREAM, fontFamily: 'var(--font-gothic, system-ui)' }}>

      {/* ── Top bar ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 pt-5 pb-2">
        <p style={{ fontSize: 10, letterSpacing: '0.15em', color: '#6B7280', fontFamily: 'var(--font-compressed)', textTransform: 'uppercase' }}>
          LUDOLYTICS · PROGRAM DASHBOARD · {season}
        </p>
        <div className="flex gap-1">
          {(['program', 'varsity', 'jv', 'last7'] as TabKey[]).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className="px-3 py-1.5 text-xs font-bold tracking-widest uppercase transition-all"
              style={{
                background: tab === t ? BRAND : 'transparent',
                color: tab === t ? '#fff' : '#374151',
                border: `1px solid ${tab === t ? BRAND : BORDER}`,
                borderRadius: 2,
                fontFamily: 'var(--font-compressed)',
                letterSpacing: '0.08em',
              }}>
              {t === 'last7' ? 'LAST 7 DAYS' : t.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* ── Hero header ──────────────────────────────────────────────────── */}
      <div className="px-6 pb-3">
        <h1 style={{
          fontFamily: 'var(--font-compressed)',
          fontSize: 42, fontWeight: 900, color: BRAND,
          letterSpacing: '-0.01em', lineHeight: 1, textTransform: 'uppercase',
        }}>
          VES BOYS BASKETBALL
        </h1>
        <p style={{ fontSize: 12, color: '#6B7280', fontStyle: 'italic', marginTop: 2 }}>
          Measure the work. Relentless growth.
        </p>
      </div>

      {/* ── Phase tracker ────────────────────────────────────────────────── */}
      <div className="px-6 mb-5">
        <div className="grid grid-cols-4 gap-1">
          {PHASES.map(p => {
            const active = p.n === phase
            return (
              <div key={p.n} className="rounded p-2.5"
                   style={{ background: active ? BRAND : '#E8E3D8', border: `1px solid ${active ? BRAND : '#D4CFC4'}` }}>
                <p style={{ fontSize: 9, fontFamily: 'var(--font-compressed)', letterSpacing: '0.1em',
                             color: active ? 'rgba(255,255,255,0.7)' : '#9CA3AF', textTransform: 'uppercase' }}>
                  {p.prefix}
                </p>
                <p style={{ fontSize: 11, fontFamily: 'var(--font-compressed)', fontWeight: 700, letterSpacing: '0.03em',
                             color: active ? '#fff' : '#374151', textTransform: 'uppercase', marginTop: 2 }}>
                  {p.label}
                </p>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── KPI Cards ────────────────────────────────────────────────────── */}
      <div className="px-6 mb-5">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <KpiCard label="RECORD"
            value={`${kpis.wins}-${kpis.losses}`}
            sub="Season" />
          <KpiCard label="AVG PRACTICE GRADE"
            value={kpis.avgPracticeGrade > 0 ? fmt1(kpis.avgPracticeGrade) : '—'}
            sub={kpis.sessionAvgs.length > 0 ? `${kpis.sessionAvgs.length} sessions · target 4+` : 'No sessions yet'} />
          <KpiCard label="TEAM PPS"
            value={kpis.teamPPS > 0 ? kpis.teamPPS.toFixed(2) : '—'}
            sub={kpis.teamPPS > 0 ? (kpis.teamPPS >= 1.4 ? 'At goal' : 'Goal 1.40') : 'No games yet'} />
          <KpiCard label="TEAM TS%"
            value={kpis.teamTS > 0 ? fmtPct(kpis.teamTS) : '—'}
            sub="True Shooting" />
          <KpiCard label="CASPER POINTS"
            value={kpis.totalCasper > 0 ? fmtN(kpis.totalCasper) : '—'}
            sub={kpis.gameCount > 0 ? `${fmt1(kpis.casperPerGame)}/game` : 'Season'} />
          <KpiCard label="5K SHOOTING CLUB"
            value={kpis.totalMakes > 0 ? fmtPct(kpis.totalMakes / 5000) : '—'}
            sub={`${fmtN(kpis.totalMakes)} / 5,000 makes`} />
        </div>
      </div>

      {/* ── Mid section: Practice Trend + Eligibility ────────────────────── */}
      <div className="px-6 mb-5 grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Practice Grade Trend */}
        <div className="lg:col-span-2 rounded-lg p-4" style={{ background: CARD_BG, border: `1px solid ${BORDER}` }}>
          <div className="flex items-start justify-between mb-3">
            <div>
              <h2 style={{ fontFamily: 'var(--font-compressed)', fontSize: 15, fontWeight: 700, color: BRAND, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                PRACTICE GRADE TREND
              </h2>
              <p style={{ fontSize: 10, color: '#9CA3AF', marginTop: 1 }}>
                1 Reset · 3 Up and down · 5 Championship standard
              </p>
            </div>
          </div>

          {practiceGradeTrend.length >= 2 ? (
            <LineChart points={practiceGradeTrend} />
          ) : (
            <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9CA3AF', fontSize: 13 }}>
              {practiceGradeTrend.length === 0 ? 'No practice data yet' : 'Need 2+ sessions for trend'}
            </div>
          )}

          {/* Sub-stat row */}
          <div className="grid grid-cols-4 gap-2 mt-4 pt-4" style={{ borderTop: `1px solid ${BORDER}` }}>
            {[
              { label: 'LIVE PLAY', val: '—' },
              { label: 'SHOOTING', val: '—' },
              { label: 'HUNT DRILLS', val: '—' },
              { label: 'SKILL BLOCK', val: '—' },
            ].map(({ label, val }) => (
              <div key={label} className="text-center">
                <p style={{ fontSize: 9, color: '#9CA3AF', fontFamily: 'var(--font-compressed)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{label}</p>
                <p style={{ fontSize: 20, fontWeight: 700, color: '#111827', fontFamily: 'var(--font-compressed)' }}>{val}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Eligibility Watch */}
        <div className="rounded-lg p-4" style={{ background: CARD_BG, border: `1px solid ${BORDER}` }}>
          <h2 style={{ fontFamily: 'var(--font-compressed)', fontSize: 15, fontWeight: 700, color: BRAND, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            ELIGIBILITY WATCH
          </h2>
          <p style={{ fontSize: 10, color: '#9CA3AF', marginTop: 1, marginBottom: 12 }}>
            Friday grade check · above 70 to play, above 75 to start
          </p>

          {/* Stacked bar */}
          <div className="flex h-2 rounded-full overflow-hidden mb-4" style={{ background: BORDER }}>
            {grades.length > 0 && <>
              <div style={{ flex: eligibility.startEligible, background: BRAND }} />
              <div style={{ flex: eligibility.playOnly, background: '#F59E0B' }} />
              <div style={{ flex: eligibility.ineligible, background: '#374151' }} />
            </>}
          </div>

          <div className="flex gap-4 mb-5">
            <EligStat value={eligibility.startEligible} label="START-ELIGIBLE" />
            <EligStat value={eligibility.playOnly}      label="PLAY ONLY" color="#F59E0B" />
            <EligStat value={eligibility.ineligible}    label="INELIGIBLE"  color="#374151" />
          </div>

          {/* Watch list */}
          <div className="space-y-2">
            {eligibility.watchList.length === 0 ? (
              <p style={{ fontSize: 11, color: '#9CA3AF' }}>No grade data yet</p>
            ) : eligibility.watchList.map((e, i) => (
              <div key={i} className="flex items-center justify-between">
                <p style={{ fontSize: 11, color: '#374151' }}>{e.player_name}</p>
                <span className="font-bold tabular-nums" style={{ fontSize: 13, color: e.grade_pct < 70 ? '#374151' : '#F59E0B' }}>
                  {Math.round(e.grade_pct)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Varsity Efficiency Board ─────────────────────────────────────── */}
      <div className="px-6 mb-5">
        <div className="rounded-lg p-4" style={{ background: CARD_BG, border: `1px solid ${BORDER}` }}>
          <div className="flex items-center justify-between mb-4">
            <h2 style={{ fontFamily: 'var(--font-compressed)', fontSize: 15, fontWeight: 700, color: BRAND, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              VARSITY EFFICIENCY BOARD
            </h2>
            <div className="flex gap-1 items-center flex-wrap">
              {[
                { label: 'Elite',     bg: BRAND,      fg: '#fff' },
                { label: 'High-level',bg: '#1D4ED8',  fg: '#fff' },
                { label: 'Above avg', bg: '#16A34A',  fg: '#fff' },
                { label: 'Average',   bg: 'transparent', fg: '#374151', border: '#D1D5DB' },
                { label: 'Below',     bg: 'transparent', fg: '#374151', border: '#D1D5DB', dashed: true },
              ].map(b => (
                <span key={b.label} className="px-2 py-0.5 text-xs font-bold rounded"
                      style={{ background: b.bg, color: b.fg, border: `1px ${b.dashed ? 'dashed' : 'solid'} ${b.border ?? b.bg}`,
                               fontFamily: 'var(--font-compressed)', letterSpacing: '0.03em' }}>
                  {b.label}
                </span>
              ))}
            </div>
          </div>

          {efficiencyBoard.length === 0 ? (
            <p style={{ color: '#9CA3AF', fontSize: 13 }}>No game stats for {season} yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: `2px solid ${BORDER}` }}>
                    {['PLAYER','ROLE','PPS','TS%','A/TO','FT%','CASPER PTS/G','HOMECOURT MAKES'].map(h => (
                      <th key={h} className="pb-2 text-left font-semibold"
                          style={{ fontSize: 9, letterSpacing: '0.08em', color: '#6B7280', fontFamily: 'var(--font-compressed)', textTransform: 'uppercase',
                                   paddingRight: 12 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {efficiencyBoard.map((r, i) => (
                    <tr key={i} style={{ borderBottom: `1px solid ${BORDER}` }}>
                      <td className="py-2.5 font-bold pr-3" style={{ color: '#111827', fontSize: 13 }}>{r.name}</td>
                      <td className="py-2.5 pr-3" style={{ color: '#6B7280', fontSize: 11 }}>{r.position ?? '—'}</td>
                      <td className="py-2.5 pr-3">{effBadge(r.pps, 'pps')}</td>
                      <td className="py-2.5 pr-3">{effBadge(r.ts, 'ts')}</td>
                      <td className="py-2.5 pr-3">{effBadge(r.ato, 'ato')}</td>
                      <td className="py-2.5 pr-3 font-semibold tabular-nums" style={{ fontSize: 13, color: '#374151' }}>
                        {r.ftPct > 0 ? fmtPct(r.ftPct) : '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-bold tabular-nums" style={{ fontSize: 13, color: '#111827' }}>
                        {r.casperG > 0 ? r.casperG.toFixed(1) : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 rounded-full" style={{ background: BRAND, width: Math.min(100, r.hcMakes / 50 * 100) + 'px', minWidth: 4 }} />
                          <span style={{ fontSize: 11, color: '#374151' }}>—</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── Bottom row ───────────────────────────────────────────────────── */}
      <div className="px-6 mb-8 grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Hunt Mentality */}
        <div className="rounded-lg p-4" style={{ background: CARD_BG, border: `1px solid ${BORDER}` }}>
          <h2 style={{ fontFamily: 'var(--font-compressed)', fontSize: 15, fontWeight: 700, color: BRAND, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            HUNT MENTALITY
          </h2>
          <div className="mt-2 mb-3">
            <span style={{ fontFamily: 'var(--font-compressed)', fontSize: 42, fontWeight: 900, color: '#111827', lineHeight: 1 }}>
              {huntMentality.killsG > 0 ? fmt1(huntMentality.killsG) : '—'}
            </span>
            <span style={{ fontSize: 12, color: '#6B7280', marginLeft: 6 }}>Kills per game · goal 7</span>
          </div>

          {/* progress bar */}
          <div className="h-2 rounded-full mb-4" style={{ background: BORDER }}>
            <div className="h-full rounded-full" style={{
              background: BRAND,
              width: `${Math.min(100, (huntMentality.killsG / 7) * 100)}%`,
            }} />
          </div>
          <p style={{ fontSize: 10, color: '#9CA3AF' }}>
            1 Kill = 3 stops in a row · Opp {huntMentality.oppPPG > 0 ? fmt1(huntMentality.oppPPG) : '—'} PPG · Defl/G {fmt1(huntMentality.deflG)}
          </p>
        </div>

        {/* Brody Performance Center */}
        <div className="rounded-lg p-4" style={{ background: CARD_BG, border: `1px solid ${BORDER}` }}>
          <h2 style={{ fontFamily: 'var(--font-compressed)', fontSize: 15, fontWeight: 700, color: BRAND, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            BRODY PERFORMANCE CENTER
          </h2>

          {/* Lift categories — placeholder until TeamBuildr data */}
          <div className="flex gap-3 mt-3 mb-4">
            {[
              { label: 'BUILD',   value: '—' },
              { label: 'EXPLODE', value: '—' },
              { label: 'STRONG',  value: '—' },
            ].map(({ label, value }) => (
              <div key={label} className="rounded px-3 py-2 text-center flex-1"
                   style={{ background: CREAM, border: `1px solid ${BORDER}` }}>
                <p style={{ fontSize: 20, fontWeight: 700, color: '#111827', fontFamily: 'var(--font-compressed)' }}>{value}</p>
                <p style={{ fontSize: 9, color: '#9CA3AF', fontFamily: 'var(--font-compressed)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{label}</p>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p style={{ fontSize: 11, color: '#374151' }}>InBody scans on file</p>
              <p className="font-bold" style={{ fontSize: 13, color: '#111827' }}>{inbodies.length}</p>
            </div>
            {brodyStats && (
              <div className="flex items-center justify-between">
                <p style={{ fontSize: 11, color: '#374151' }}>Avg lean body mass</p>
                <p className="font-bold" style={{ fontSize: 13, color: '#111827' }}>{fmt1(brodyStats.avgLean)} lbs</p>
              </div>
            )}
          </div>
        </div>

        {/* Casper Points Leaders */}
        <div className="rounded-lg p-4" style={{ background: '#1A1A1A', border: `1px solid #333` }}>
          <p style={{ fontSize: 9, color: '#6B7280', fontFamily: 'var(--font-compressed)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4 }}>
            #BELIKEMITCH
          </p>
          <h2 style={{ fontFamily: 'var(--font-compressed)', fontSize: 15, fontWeight: 700, color: '#fff', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 12 }}>
            CASPER POINTS LEADERS
          </h2>

          <div className="space-y-3">
            {casperLeaders.length === 0 ? (
              <p style={{ fontSize: 12, color: '#6B7280' }}>No game data yet</p>
            ) : casperLeaders.map((r, i) => (
              <div key={i} className="flex items-center justify-between">
                <p style={{ fontSize: 13, color: '#D1D5DB' }}>
                  <span style={{ color: '#6B7280', marginRight: 6 }}>{i + 1}.</span>
                  {r.name}
                </p>
                <span className="font-black tabular-nums" style={{ fontSize: 18, color: '#fff', fontFamily: 'var(--font-compressed)' }}>
                  {Math.round(r.casper)}
                </span>
              </div>
            ))}
          </div>

          <p style={{ fontSize: 9, color: '#4B5563', marginTop: 16 }}>
            Charges ×4 · Deflections ×2 · OR ×1.5 · season to date
          </p>
        </div>
      </div>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <div className="px-6 pb-6 text-center">
        <p style={{ fontSize: 9, color: '#9CA3AF', letterSpacing: '0.12em', textTransform: 'uppercase', fontFamily: 'var(--font-compressed)' }}>
          COMMIT TO THE PROCESS · EMBRACE CHALLENGES · CREATE LEGACY · SOURCES: LUDOLYTICS · HUDL · HOMECOURT · TEAMBUILDR · INBODY · ONCAMPUS
        </p>
      </div>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg p-3" style={{ background: '#fff', border: '1px solid #E5E7EB' }}>
      <p style={{ fontSize: 9, color: '#9CA3AF', fontFamily: 'var(--font-compressed)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4 }}>
        {label}
      </p>
      <p style={{ fontFamily: 'var(--font-compressed)', fontSize: 32, fontWeight: 900, color: '#111827', lineHeight: 1 }}>
        {value}
      </p>
      <p style={{ fontSize: 10, color: '#9CA3AF', marginTop: 3 }}>{sub}</p>
    </div>
  )
}

function EligStat({ value, label, color = '#B20000' }: { value: number; label: string; color?: string }) {
  return (
    <div>
      <p style={{ fontFamily: 'var(--font-compressed)', fontSize: 28, fontWeight: 900, color, lineHeight: 1 }}>{value}</p>
      <p style={{ fontSize: 9, color: '#9CA3AF', fontFamily: 'var(--font-compressed)', letterSpacing: '0.06em', textTransform: 'uppercase', marginTop: 1 }}>{label}</p>
    </div>
  )
}
