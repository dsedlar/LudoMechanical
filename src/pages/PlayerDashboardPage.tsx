import { useState } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePlayerDashboard } from '../hooks/usePlayerDashboard'
import { gamePer } from '../hooks/useGameReports'
import { useTeamGrades, useMyGrades, type GradeRecord } from '../hooks/useTeamGrades'
import { nameKey } from '../lib/gradebook'
import PlayerRoleCard from '../components/PlayerRoleCard'
import type { SeasonAverages } from '../hooks/usePlayerDashboard'
import { isStaff } from '../types'
import type { GameStat, PracticeStat, ShootingWorkout, InBodyTest, BaselineTest } from '../types'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt1(n: number) { return n.toFixed(1) }
function pct(n: number)  { return `${Math.round(n * 100)}%` }
function fmtDate(s: string) {
  if (!s) return ''
  const d = new Date(s)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
}

function workoutMakesAttempts(w: ShootingWorkout): { makes: number; attempts: number } {
  if (w.workoutType === 'Baylor') {
    return { makes: w.baylorMakes ?? 0, attempts: w.baylorAttempts ?? 0 }
  }
  if (w.workoutType === 'Free Throws') {
    return { makes: w.ftMakes ?? 0, attempts: w.ftAttempts ?? 0 }
  }
  // Ludo Arc
  return {
    makes:    (w.hcFg2Made ?? 0) + (w.hcFg3Made ?? 0),
    attempts: (w.hcFg2Att  ?? 0) + (w.hcFg3Att  ?? 0),
  }
}

// ─── Section wrapper ──────────────────────────────────────────────────────────
function Section({ icon, title, count, color, defaultOpen = false, children }: {
  icon: string; title: string; count?: number
  color?: string; defaultOpen?: boolean; children: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 5 }} className="overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left"
      >
        <div className="w-7 h-7 rounded flex items-center justify-center shrink-0 text-sm"
             style={{ background: color ? color + '22' : 'var(--bg-raised)' }}>
          {icon}
        </div>
        <span className="font-bold flex-1" style={{ color: 'var(--text)', fontFamily: "'Oswald', sans-serif", fontSize: 14, letterSpacing: '0.03em' }}>{title}</span>
        {count !== undefined && (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>
            {count}
          </span>
        )}
        <span style={{ color: 'var(--text-dim)', fontSize: 18 }}>{open ? '▾' : '›'}</span>
      </button>
      {open && <div className="border-t" style={{ borderColor: 'var(--border)' }}>{children}</div>}
    </div>
  )
}

// ─── Hero Header ──────────────────────────────────────────────────────────────
function HeroHeader({ player, latestInBody, potdCount, casperCount, lockCount }: {
  player: NonNullable<ReturnType<typeof usePlayerDashboard>['player']>
  latestInBody: InBodyTest | null
  potdCount: number; casperCount: number; lockCount: number
}) {
  const initials = player.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <div className="relative overflow-hidden rounded"
         style={{ background: 'linear-gradient(160deg, #1a0a12 0%, #000A18 60%)' }}>
      <div className="absolute inset-0 opacity-10"
           style={{ background: 'radial-gradient(circle at 20% 50%, #B20000 0%, transparent 60%)' }} />
      <div className="relative flex gap-4 p-5">
        {/* Avatar */}
        <div className="relative shrink-0">
          {player.profilePhotoURL ? (
            <img src={player.profilePhotoURL} alt={player.name}
                 className="w-24 h-24 rounded object-cover" />
          ) : (
            <div className="w-24 h-24 rounded flex items-center justify-center font-black text-2xl"
                 style={{ background: '#B2000022', color: '#B20000', border: '2px solid #B2000044' }}>
              {initials}
            </div>
          )}
          {player.number && (
            <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded flex items-center justify-center font-black text-sm text-white"
                 style={{ background: '#B20000', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>
              {player.number}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-black text-white truncate">{player.name}</h1>

          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {player.position && (
              <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                    style={{ background: '#B2000022', color: '#B20000' }}>
                {player.position}
              </span>
            )}
            {player.classYear && (
              <span className="text-xs px-2 py-0.5 rounded-full"
                    style={{ background: '#0C1D34', color: 'var(--text-muted)' }}>
                {player.classYear}
              </span>
            )}
            {player.height && (
              <span className="text-xs px-2 py-0.5 rounded-full"
                    style={{ background: '#0C1D34', color: 'var(--text-muted)' }}>
                {player.height}
              </span>
            )}
            {latestInBody && (
              <span className="text-xs px-2 py-0.5 rounded-full"
                    style={{ background: '#0C1D34', color: 'var(--text-muted)' }}>
                {latestInBody.weight} lbs
              </span>
            )}
          </div>

          {potdCount > 0 && (
            <div className="flex items-center gap-1 mt-2">
              {Array.from({ length: Math.min(potdCount, 7) }).map((_, i) => (
                <span key={i} style={{ color: '#F59E0B', fontSize: 11 }}>★</span>
              ))}
              {potdCount > 7 && (
                <span className="text-xs font-bold" style={{ color: '#F59E0B' }}>+{potdCount - 7}</span>
              )}
              <span className="text-xs font-semibold ml-0.5" style={{ color: '#F59E0BAA' }}>
                Player of the Day
              </span>
            </div>
          )}

          {(casperCount > 0 || lockCount > 0) && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {casperCount > 0 && (
                <span className="text-xs font-bold px-2 py-1 rounded-full"
                      style={{ background: '#F59E0B22', color: '#F59E0B' }}>
                  👐 ×{casperCount} Casper
                </span>
              )}
              {lockCount > 0 && (
                <span className="text-xs font-bold px-2 py-1 rounded-full"
                      style={{ background: '#6366F122', color: '#6366F1' }}>
                  🔒 ×{lockCount} The Lock
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Quick Stats Bar (player self-view) ───────────────────────────────────────
function QuickStatsBar({ averages }: { averages: SeasonAverages }) {
  const items = [
    { label: 'PPG',  value: fmt1(averages.ppg) },
    { label: 'TS%',  value: pct(averages.ts) },
    { label: 'EFG%', value: pct(averages.efg) },
    { label: 'A/TO', value: fmt1(averages.ato) },
    { label: 'PER',  value: fmt1(averages.per) },
  ]
  return (
    <div className="flex rounded overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {items.map((item, i) => (
        <div key={item.label} className="flex-1 flex flex-col items-center py-3.5 relative">
          {i > 0 && (
            <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />
          )}
          <span className="text-xl font-black" style={{ color: 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{item.value}</span>
          <span className="text-xs font-semibold tracking-widest mt-0.5" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>
            {item.label}
          </span>
        </div>
      ))}
    </div>
  )
}

// ─── Process Stats Bar (staff view) ──────────────────────────────────────────
function ProcessStatsBar({ practiceStats, shootingWorkouts, potdCount }: {
  practiceStats: PracticeStat[]
  shootingWorkouts: ShootingWorkout[]
  potdCount: number
}) {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 30)
  const cutoffStr = cutoff.toISOString().slice(0, 10)

  const sessions30 = practiceStats.filter(s => s.date >= cutoffStr).length
  const shoots30   = shootingWorkouts.filter(w => w.date >= cutoffStr).length

  const efforts = practiceStats
    .filter(s => s.effortRating != null && s.effortRating > 0)
    .map(s => s.effortRating as number)
  const avgEffort = efforts.length > 0 ? efforts.reduce((a, b) => a + b, 0) / efforts.length : null
  const grade = avgEffort === null ? '—'
              : avgEffort >= 9 ? 'A'
              : avgEffort >= 7 ? 'B'
              : avgEffort >= 5 ? 'C'
              : avgEffort >= 3 ? 'D' : 'F'
  const gradeColor = grade === 'A' ? '#34D399'
                   : grade === 'B' ? '#3B82F6'
                   : grade === 'C' ? '#F59E0B'
                   : grade === '—' ? 'var(--text-dim)' : '#EF4444'

  const items = [
    { label: 'Practices', value: String(practiceStats.length), sub: `${sessions30} / 30d`, color: '#3B82F6' },
    { label: 'Shoots',    value: String(shootingWorkouts.length), sub: `${shoots30} / 30d`, color: '#F59E0B' },
    { label: 'POTD',      value: String(potdCount), sub: 'this season', color: '#F59E0B' },
    { label: 'Grade',     value: grade, sub: avgEffort ? `${fmt1(avgEffort)} effort` : 'no data', color: gradeColor },
  ]

  return (
    <div className="flex rounded overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {items.map((item, i) => (
        <div key={item.label} className="flex-1 flex flex-col items-center py-3 relative">
          {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
          <span className="text-xl font-black" style={{ color: item.color, fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{item.value}</span>
          <span className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text)', fontFamily: "'Oswald', sans-serif" }}>{item.label}</span>
          <span className="text-xs" style={{ color: 'var(--text-dim)', fontSize: 10 }}>{item.sub}</span>
        </div>
      ))}
    </div>
  )
}

// ─── Season Averages Card ─────────────────────────────────────────────────────
function PlayerSeasonAveragesCard({ averages }: { averages: SeasonAverages }) {
  const topRow = [
    { label: 'PPG', value: fmt1(averages.ppg) },
    { label: 'RPG', value: fmt1(averages.rpg) },
    { label: 'APG', value: fmt1(averages.apg) },
    { label: 'TPG', value: fmt1(averages.tpg) },
  ]
  const botRow = [
    { label: 'FG%',  value: pct(averages.fg) },
    { label: '3PT%', value: pct(averages.fg3) },
    { label: 'FT%',  value: pct(averages.ft) },
    { label: 'eFG%', value: pct(averages.efg) },
    { label: 'TS%',  value: pct(averages.ts) },
  ]
  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {/* Header: record */}
      <div className="flex items-center justify-between px-4 py-2 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
        <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif", letterSpacing: '0.08em', textTransform: 'uppercase' }}>Season Averages</span>
        <span className="text-xs font-black" style={{ color: 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{averages.wins}–{averages.losses}</span>
      </div>
      {/* PPG / RPG / APG / TPG */}
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        {topRow.map((item, i) => (
          <div key={item.label} className="flex-1 flex flex-col items-center py-3 relative">
            {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
            <span className="text-xl font-black" style={{ color: 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{item.value}</span>
            <span className="text-xs font-semibold mt-0.5 tracking-wide" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>
              {item.label}
            </span>
          </div>
        ))}
      </div>
      {/* Shooting pcts */}
      <div className="flex gap-1 px-2 py-2">
        {botRow.map(item => (
          <div key={item.label} className="flex-1 flex flex-col items-center py-1.5 rounded"
               style={{ background: 'var(--bg-raised)' }}>
            <span className="text-sm font-black" style={{ color: 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{item.value}</span>
            <span style={{ color: 'var(--text-dim)', fontSize: 9, fontFamily: "'Oswald', sans-serif" }} className="font-medium mt-0.5">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Game Log Row ─────────────────────────────────────────────────────────────
function GameLogRow({ stat }: { stat: GameStat }) {
  const per     = gamePer(stat)
  const fg3Pct  = stat.fga3 > 0 ? Math.round(stat.fgm3 / stat.fga3 * 100) : null
  const isWin   = stat.result === 'W'

  const chips: { label: string; value: string; hi: boolean; dim?: boolean }[] = [
    { label: 'PER', value: per.toFixed(1),   hi: per >= 15 },
    { label: 'TO',  value: String(stat.to),  hi: false, dim: stat.to >= 3 },
    ...(fg3Pct !== null
      ? [{ label: '3FG%', value: `${fg3Pct}%`, hi: stat.fgm3 >= 3 }]
      : []),
  ]

  return (
    <div className="px-4 py-3 flex items-center gap-3">
      {/* W/L badge */}
      <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-xs font-black"
           style={{ background: isWin ? '#10B98118' : '#EF444418',
                    color:      isWin ? '#10B981'   : '#EF4444' }}>
        {stat.result}
      </div>

      {/* Opponent + score + date */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>vs {stat.opponent}</span>
          {(stat.teamScore > 0 || stat.oppScore > 0) && (
            <span className="text-xs font-bold shrink-0" style={{ color: 'var(--text-muted)' }}>
              {stat.teamScore}–{stat.oppScore}
            </span>
          )}
        </div>
        <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{fmtDate(stat.date)}</span>
      </div>

      {/* Stat chips */}
      <div className="flex gap-1.5 shrink-0">
        {chips.map(chip => (
          <div key={chip.label}
               className="flex flex-col items-center px-1.5 py-1 rounded"
               style={{ background: 'var(--bg-raised)' }}>
            <span className="text-xs font-bold leading-tight"
                  style={{ color: chip.hi ? '#F59E0B' : chip.dim ? '#EF4444' : 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>
              {chip.value}
            </span>
            <span className="text-xs leading-tight font-semibold" style={{ color: 'var(--text-dim)', fontSize: 9 }}>
              {chip.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Game Stats Section ───────────────────────────────────────────────────────
function GameStatsSection({ stats, averages }: { stats: GameStat[]; averages: SeasonAverages | null }) {
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? stats : stats.slice(0, 1)
  return (
    <div>
      {averages && (
        <div className="p-3">
          <PlayerSeasonAveragesCard averages={averages} />
        </div>
      )}
      {stats.length === 0 ? (
        <p className="px-4 py-4 text-sm text-center" style={{ color: 'var(--text-dim)' }}>No game stats this season</p>
      ) : (
        <>
          {/* Game log label */}
          <div className="flex items-center justify-between px-4 py-2 border-t"
               style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>GAME LOG</span>
            {averages && (
              <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                {averages.wins}W – {averages.losses}L
              </span>
            )}
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {shown.map(s => <GameLogRow key={s.id} stat={s} />)}
          </div>
          {stats.length > 1 && (
            <button onClick={() => setExpanded(v => !v)}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold border-t"
                    style={{ borderColor: 'var(--border)', color: '#3B82F6' }}>
              <span>{expanded ? 'Show Less' : `See All ${stats.length} Games`}</span>
              <span className="ml-auto text-base">{expanded ? '▴' : '›'}</span>
            </button>
          )}
        </>
      )}
    </div>
  )
}

// ─── Practice Stats Section ───────────────────────────────────────────────────
function PracticeStatsSection({ stats }: { stats: PracticeStat[] }) {
  if (stats.length === 0) return (
    <p className="px-4 py-6 text-sm text-center" style={{ color: 'var(--text-dim)' }}>No practice stats this season</p>
  )
  const potdCount   = stats.filter(s => s.isPlayerOfDay).length
  const totalWins   = stats.reduce((a, s) => a + (s.w ?? 0), 0)
  const totalLosses = stats.reduce((a, s) => a + (s.l ?? 0), 0)
  const totals = {
    pts:     stats.reduce((a, s) => a + s.pts, 0),
    reb:     stats.reduce((a, s) => a + s.oreb + s.dreb, 0),
    ast:     stats.reduce((a, s) => a + s.ast, 0),
    stl:     stats.reduce((a, s) => a + s.stl, 0),
    charges: stats.reduce((a, s) => a + s.charges, 0),
    bay:     stats.reduce((a, s) => a + s.bay, 0),
  }
  const tiles = [
    { label: 'Sessions', value: stats.length,     color: '#3B82F6' },
    { label: 'POTD',     value: potdCount,         color: '#F59E0B' },
    { label: 'Pts',      value: totals.pts,        color: '#B20000' },
    { label: 'Reb',      value: totals.reb,        color: '#8B5CF6' },
    { label: 'Ast',      value: totals.ast,        color: '#10B981' },
    { label: 'Stl',      value: totals.stl,        color: '#06B6D4' },
    { label: 'Charges',  value: totals.charges,    color: '#EF4444' },
    { label: 'Baylor',   value: totals.bay,        color: '#F97316' },
  ]
  return (
    <div className="p-4 space-y-3">
      {/* POTD banner */}
      {potdCount > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl"
             style={{ background: '#F59E0B10', border: '1px solid #F59E0B25' }}>
          <div className="flex items-center gap-0.5">
            {Array.from({ length: Math.min(potdCount, 5) }).map((_, i) => (
              <span key={i} style={{ color: '#F59E0B', fontSize: 12 }}>★</span>
            ))}
            {potdCount > 5 && (
              <span className="text-xs font-bold ml-0.5" style={{ color: '#F59E0B' }}>+{potdCount - 5}</span>
            )}
          </div>
          <span className="text-sm font-bold text-white flex-1">Practice Player of the Day</span>
          <span className="text-lg font-black" style={{ color: '#F59E0B' }}>{potdCount}×</span>
        </div>
      )}

      {/* Practice W-L record */}
      {(totalWins > 0 || totalLosses > 0) && (
        <div className="flex rounded overflow-hidden" style={{ background: 'var(--bg-raised)' }}>
          <div className="flex-1 flex flex-col items-center py-3">
            <span className="text-2xl font-black" style={{ color: '#10B981', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{totalWins}</span>
            <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>WINS</span>
          </div>
          <div className="w-px self-stretch" style={{ background: 'var(--border)' }} />
          <div className="flex-1 flex flex-col items-center py-3">
            <span className="text-2xl font-black" style={{ color: 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{totalWins}–{totalLosses}</span>
            <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>PRACTICE W-L</span>
          </div>
          <div className="w-px self-stretch" style={{ background: 'var(--border)' }} />
          <div className="flex-1 flex flex-col items-center py-3">
            <span className="text-2xl font-black" style={{ color: '#EF4444', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{totalLosses}</span>
            <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>LOSSES</span>
          </div>
        </div>
      )}

      {/* Stats tiles grid */}
      <div className="grid grid-cols-4 gap-2">
        {tiles.map(t => (
          <div key={t.label} className="rounded p-3 flex flex-col items-center"
               style={{ background: 'var(--bg-raised)' }}>
            <span className="text-xl font-black" style={{ color: t.color, fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{t.value}</span>
            <span className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>{t.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Grades Section ─────────────────────────────────────────────
function GradesSection({ records, rank }: { records: GradeRecord[]; rank?: { rank: number; total: number } | null }) {
  if (records.length === 0) return (
    <p className="px-4 py-6 text-sm text-center" style={{ color: 'var(--text-dim)' }}>No grades uploaded for this player</p>
  )
  const latest = records[records.length - 1]
  const status = latest.gradePct >= 75 ? { label: 'Start-eligible', color: '#10B981' }
               : latest.gradePct >= 70 ? { label: 'Play only', color: '#D97706' }
               : { label: 'Ineligible', color: '#EF4444' }
  const tiles = [
    { label: 'Average', value: latest.gradePct.toFixed(1), color: 'var(--text)' },
    { label: 'GPA',     value: latest.gpa.toFixed(1),      color: 'var(--text)' },
    { label: 'Status',  value: status.label,               color: status.color },
    ...(rank ? [{ label: 'Varsity rank', value: `${rank.rank} of ${rank.total}`, color: 'var(--text)' }] : []),
  ]
  return (
    <div className="p-4 space-y-3">
      <p className="text-xs" style={{ color: 'var(--text-dim)' }}>Grade check {fmtDate(latest.importDate + 'T12:00:00')}</p>
      <div className={`grid gap-2 ${rank ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
        {tiles.map(t => (
          <div key={t.label} className="rounded p-3 flex flex-col items-center" style={{ background: 'var(--bg-raised)' }}>
            <span className="text-xl font-black text-center" style={{ color: t.color, fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{t.value}</span>
            <span className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-dim)' }}>{t.label}</span>
          </div>
        ))}
      </div>
      {latest.courses.length > 0 && (
        <div>
          {[...latest.courses].sort((a, b) => a.grade - b.grade).map(c => (
            <div key={c.course} className="flex justify-between gap-3 py-1.5 border-b text-sm" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--text)' }}>{c.course}</span>
              <span className="font-bold" style={{ color: c.grade < 70 ? '#EF4444' : c.grade < 75 ? '#D97706' : 'var(--text)' }}>{c.grade}</span>
            </div>
          ))}
        </div>
      )}
      {records.length > 1 && (
        <div>
          <p className="text-xs font-bold tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>EARLIER CHECKS</p>
          {records.slice(0, -1).reverse().slice(0, 6).map(r => (
            <div key={r.id} className="flex justify-between text-xs py-1" style={{ color: 'var(--text-muted)' }}>
              <span>{fmtDate(r.importDate + 'T12:00:00')}</span>
              <span>Average {r.gradePct.toFixed(1)} · GPA {r.gpa.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Shooting Section ─────────────────────────────────────────────────────────
function ShootingSection({ workouts }: { workouts: ShootingWorkout[] }) {
  if (workouts.length === 0) return (
    <p className="px-4 py-6 text-sm text-center" style={{ color: 'var(--text-dim)' }}>No shooting workouts logged</p>
  )
  const totals = workouts.reduce((acc, w) => {
    const { makes, attempts } = workoutMakesAttempts(w)
    return { makes: acc.makes + makes, attempts: acc.attempts + attempts }
  }, { makes: 0, attempts: 0 })
  const fgPct = totals.attempts > 0 ? pct(totals.makes / totals.attempts) : '—'

  return (
    <div className="p-4 space-y-3">
      <div className="flex gap-3">
        {[
          { label: 'Sessions', value: String(workouts.length), color: '#3B82F6' },
          { label: 'Makes',    value: String(totals.makes),    color: '#34D399' },
          { label: 'Attempts', value: String(totals.attempts), color: 'var(--text-muted)' },
          { label: 'FG%',      value: fgPct,                   color: '#F59E0B' },
        ].map(t => (
          <div key={t.label} className="flex-1 rounded p-3 text-center"
               style={{ background: 'var(--bg-raised)' }}>
            <div className="font-black text-xl" style={{ color: t.color, fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{t.value}</div>
            <div className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>{t.label}</div>
          </div>
        ))}
      </div>
      <div className="space-y-1.5">
        {workouts.slice(0, 10).map(w => {
          const { makes, attempts } = workoutMakesAttempts(w)
          return (
            <div key={w.id} className="flex items-center gap-3 rounded px-3 py-2.5"
                 style={{ background: 'var(--bg-raised)' }}>
              <div className="flex-1">
                <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{w.workoutType}</span>
                <span className="text-xs ml-2" style={{ color: 'var(--text-dim)' }}>{fmtDate(w.date)}</span>
              </div>
              <span className="font-bold text-sm" style={{ color: '#34D399' }}>{makes}/{attempts}</span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {attempts > 0 ? pct(makes / attempts) : '—'}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Body Comp Section ────────────────────────────────────────────────────────
function BodyCompSection({ tests }: { tests: InBodyTest[] }) {
  if (tests.length === 0) return (
    <p className="px-4 py-6 text-sm text-center" style={{ color: 'var(--text-dim)' }}>No InBody tests recorded</p>
  )
  const latest = tests[0]
  return (
    <div className="p-4 space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'Weight',   value: `${latest.weight} lbs`,              color: '#3B82F6' },
          { label: 'Muscle',   value: `${latest.skeletalMuscleMass} lbs`,  color: '#34D399' },
          { label: 'Body Fat', value: `${latest.pbf}%`,                      color: '#F59E0B' },
          { label: 'BMI',      value: fmt1(latest.bmi),                     color: 'var(--text-muted)' },
        ].map(t => (
          <div key={t.label} className="rounded p-3 text-center"
               style={{ background: 'var(--bg-raised)' }}>
            <div className="font-black text-xl" style={{ color: t.color, fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{t.value}</div>
            <div className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>{t.label}</div>
          </div>
        ))}
      </div>
      {tests.length > 1 && (
        <div className="space-y-1.5">
          {tests.slice(1, 5).map(t => (
            <div key={t.id} className="flex items-center gap-4 rounded px-3 py-2"
                 style={{ background: 'var(--bg-raised)' }}>
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{fmtDate(t.date)}</span>
              <span className="text-sm font-semibold flex-1" style={{ color: 'var(--text)' }}>{t.weight} lbs</span>
              <span className="text-xs" style={{ color: '#F59E0B' }}>{t.pbf}% BF</span>
              <span className="text-xs" style={{ color: '#34D399' }}>{t.skeletalMuscleMass} lbs SMM</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Athletic Testing Section ─────────────────────────────────────────────────
function AthleticTestingSection({ tests }: { tests: BaselineTest[] }) {
  if (tests.length === 0) return (
    <p className="px-4 py-6 text-sm text-center" style={{ color: 'var(--text-dim)' }}>No athletic tests recorded</p>
  )
  const latest = tests[0]
  const metrics = [
    latest.vertical  && { label: 'Vertical', value: `${latest.vertical}"`,    color: '#8B5CF6' },
    latest.static10  && { label: '10-yd',    value: `${latest.static10}s`,    color: '#3B82F6' },
    latest.fly10     && { label: 'Fly 10',   value: `${latest.fly10}s`,       color: '#F59E0B' },
    latest.maxBench  && { label: 'Bench',    value: `${latest.maxBench} lbs`, color: '#EF4444' },
  ].filter(Boolean) as { label: string; value: string; color: string }[]

  if (metrics.length === 0) return (
    <p className="px-4 py-6 text-sm text-center" style={{ color: 'var(--text-dim)' }}>No metrics recorded</p>
  )

  return (
    <div className="p-4">
      <div className="grid grid-cols-3 gap-2">
        {metrics.map(m => (
          <div key={m.label} className="rounded p-3 text-center"
               style={{ background: 'var(--bg-raised)' }}>
            <div className="font-black text-lg" style={{ color: m.color, fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{m.value}</div>
            <div className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>{m.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── College Recruiting Section ───────────────────────────────────────────────
function CollegeSection({ player }: { player: NonNullable<ReturnType<typeof usePlayerDashboard>['player']> }) {
  return (
    <div className="p-4 space-y-3">
      {player.collegeDestination ? (
        <div className="rounded p-4 text-center" style={{ background: 'var(--bg-raised)' }}>
          <div className="text-2xl mb-1">🎓</div>
          <div className="font-black text-lg" style={{ color: 'var(--text)' }}>{player.collegeDestination}</div>
          <div className="text-xs mt-1" style={{ color: '#10B981' }}>Committed</div>
        </div>
      ) : (
        <p className="text-sm text-center py-4" style={{ color: 'var(--text-dim)' }}>
          Recruiting info will appear here
        </p>
      )}
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PlayerDashboardPage() {
  const { currentUser } = useAuth()
  const { id: paramId } = useParams<{ id: string }>()
  const viewerIsStaff = currentUser ? isStaff(currentUser.role) : false

  // For staff without a specific player ID, use empty string so the hook
  // is always called (rules of hooks) but returns nothing meaningful
  const playerId = paramId
    ?? (!viewerIsStaff ? (currentUser?.linkedPlayerId ?? currentUser?.id) : undefined)
    ?? ''

  const {
    player, gameStats, practiceStats, shootingWorkouts,
    inBodyTests, baselineTests, availableSeasons,
    selectedSeason, setSelectedSeason, seasonAverages,
    potdCount, casperCount, lockCount, latestInBody,
    isLoading, error,
  } = usePlayerDashboard(playerId)

  const { records: gradeRecords } = useTeamGrades(viewerIsStaff ? currentUser?.teamId ?? '' : '')
  const ownPage = !viewerIsStaff && !!playerId && playerId === currentUser?.linkedPlayerId
  const mine = useMyGrades(ownPage)
  const playerGrades = ownPage ? mine.records
    : player ? gradeRecords.filter(r => r.playerId === player.id || nameKey(r.playerName) === nameKey(player.name))
    : []

  // Players may only open their own page
  if (!viewerIsStaff && paramId && paramId !== currentUser?.linkedPlayerId) return <Navigate to="/dashboard" replace />

  // Staff landed on /dashboard with no player — redirect them to pick one
  if (viewerIsStaff && !paramId) return (
    <div className="flex items-center justify-center min-h-96">
      <div className="text-center space-y-3">
        <p className="text-5xl">👤</p>
        <p className="font-bold text-white">Select a Player</p>
        <p className="text-sm" style={{ color: 'var(--text-dim)' }}>
          Open a player's profile from the Roster page.
        </p>
        <a href="/roster"
           className="inline-block mt-2 px-5 py-2.5 rounded text-sm font-bold text-white"
           style={{ background: '#B20000' }}>
          Go to Roster →
        </a>
      </div>
    </div>
  )

  if (isLoading) return (
    <div className="flex items-center justify-center min-h-96">
      <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
           style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
    </div>
  )

  if (error || !player) return (
    <div className="flex items-center justify-center min-h-96">
      <div className="text-center">
        <p className="text-5xl mb-4">🏀</p>
        <p className="font-bold text-white mb-1">No Player Profile</p>
        <p className="text-sm" style={{ color: 'var(--text-dim)' }}>
          {error ?? 'No player linked to your account.'}
        </p>
      </div>
    </div>
  )

  return (
    <div className="max-w-2xl mx-auto space-y-4" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      {/* Hero */}
      <HeroHeader
        player={player}
        latestInBody={latestInBody}
        potdCount={potdCount}
        casperCount={casperCount}
        lockCount={lockCount}
      />

      {/* Stats bar: process bar for staff, quick stats for players */}
      {(viewerIsStaff || ownPage) && <PlayerRoleCard playerId={player.id} own={ownPage} />}

      {viewerIsStaff ? (
        <ProcessStatsBar
          practiceStats={practiceStats}
          shootingWorkouts={shootingWorkouts}
          potdCount={potdCount}
        />
      ) : seasonAverages && (
        <QuickStatsBar averages={seasonAverages} />
      )}

      {/* Season Picker */}
      {availableSeasons.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {availableSeasons.map(s => (
            <button
              key={s}
              onClick={() => setSelectedSeason(s)}
              className="shrink-0 px-4 py-1.5 rounded-full text-sm font-semibold transition-colors"
              style={selectedSeason === s
                ? { background: '#B20000', color: '#fff' }
                : { background: 'var(--bg-card)', color: 'var(--text-muted)' }
              }
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Sections — all collapsed by default */}
      <Section icon="🏆" title="Game Stats" count={gameStats.length} color="#F59E0B" defaultOpen={!viewerIsStaff}>
        <GameStatsSection stats={gameStats} averages={seasonAverages} />
      </Section>

      <Section icon="🏀" title="Practice Stats" count={practiceStats.length} color="#B20000">
        <PracticeStatsSection stats={practiceStats} />
      </Section>

      {(viewerIsStaff || ownPage) && (
        <Section icon="📚" title="Grades" count={playerGrades.length} color="#3B82F6" defaultOpen={ownPage}>
          <GradesSection records={playerGrades} rank={ownPage ? mine.rank : null} />
        </Section>
      )}

      <Section icon="🎯" title="Shooting Workouts" count={shootingWorkouts.length} color="#8B5CF6">
        <ShootingSection workouts={shootingWorkouts} />
      </Section>

      <Section icon="📏" title="Body Composition" count={inBodyTests.length} color="#10B981">
        <BodyCompSection tests={inBodyTests} />
      </Section>

      <Section icon="⚡" title="Athletic Testing" count={baselineTests.length} color="#F97316">
        <AthleticTestingSection tests={baselineTests} />
      </Section>

      {player.pursuingCollege && (
        <Section icon="🎓" title="College Recruiting" color="var(--text-dim)">
          <CollegeSection player={player} />
        </Section>
      )}
    </div>
  )
}
