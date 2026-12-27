import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import {
  useTeamShooting, WORKOUT_TYPE_COLOR, WORKOUT_TYPE_ICON,
  baylorTarget, baylorPct, ftPct, hcFg3Pct, releaseColor, releaseLabel,
  type PlayerShootingSummary,
} from '../hooks/useTeamShooting'
import LogShootingModal from '../components/LogShootingModal'
import type { ShootingWorkout, WorkoutType, Player } from '../types'

const TEAM_ID = 'ves-basketball'

function pct(n: number, dec = 1) { return `${(n * 100).toFixed(dec)}%` }
const localDay = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`)

function shortDate(iso: string) {
  return localDay(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// ─── Type Badge ───────────────────────────────────────────────────────────────
function TypeBadge({ type }: { type: WorkoutType }) {
  const color = WORKOUT_TYPE_COLOR[type]
  return (
    <span className="text-xs font-bold px-2 py-0.5 rounded-full"
          style={{ background: color + '22', color }}>
      {WORKOUT_TYPE_ICON[type]} {type}
    </span>
  )
}

// ─── Team Overview Card ───────────────────────────────────────────────────────
function TeamOverviewCard({ workouts, summaries }: {
  workouts: ShootingWorkout[]
  summaries: PlayerShootingSummary[]
}) {
  const bayW = workouts.filter(w => w.workoutType === 'Baylor')
  const ftW  = workouts.filter(w => w.workoutType === 'Free Throws')
  const hcW  = workouts.filter(w => w.workoutType === 'Ludo Arc')

  const ftM = ftW.reduce((n, w) => n + (w.ftMakes ?? 0), 0)
  const ftA = ftW.reduce((n, w) => n + (w.ftAttempts ?? 0), 0)

  let fg3M = 0, fg3A = 0, totalMade = 0, totalAtt = 0
  for (const w of workouts) {
    if (w.workoutType === 'Baylor' && w.baylorMakes != null) {
      fg3M += w.baylorMakes; fg3A += baylorTarget(w)
      totalMade += w.baylorMakes; totalAtt += baylorTarget(w)
    } else if (w.workoutType === 'Free Throws') {
      totalMade += w.ftMakes ?? 0; totalAtt += w.ftAttempts ?? 0
    } else if (w.workoutType === 'Ludo Arc') {
      fg3M += w.hcFg3Made ?? 0; fg3A += w.hcFg3Att ?? 0
      totalMade += (w.hcFg2Made ?? 0) + (w.hcFg3Made ?? 0)
      totalAtt  += (w.hcFg2Att  ?? 0) + (w.hcFg3Att  ?? 0)
    }
  }

  const avgBaylor = bayW.filter(w => w.baylorMakes != null).length > 0
    ? bayW.reduce((n, w) => n + (w.baylorMakes ?? 0), 0) / bayW.filter(w => w.baylorMakes != null).length
    : null

  const topStreak = summaries.reduce((m, s) => Math.max(m, s.currentStreak), 0)
  const topStreakPlayer = summaries.find(s => s.currentStreak === topStreak && topStreak > 0)

  return (
    <div className="rounded overflow-hidden mb-4"
         style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {/* Header */}
      <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
        <span className="text-xs font-bold tracking-widest text-[color:var(--text)]">TEAM OVERVIEW</span>
        <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{workouts.length} sessions · {totalMade} makes</span>
      </div>

      {/* Row 1: FT% · 3FG% · Overall% · Avg Baylor */}
      <div className="grid grid-cols-4 gap-0 border-b" style={{ borderColor: 'var(--border)' }}>
        {[
          { label: 'FT%',      value: ftA  > 0 ? pct(ftM  / ftA)  : '—', sub: `${ftM}/${ftA}`,     color: ftA  > 0 ? (ftM/ftA  >= 0.8 ? '#34D399' : ftM/ftA  >= 0.68 ? '#F59E0B' : '#EF4444') : 'var(--border)' },
          { label: '3FG%',     value: fg3A > 0 ? pct(fg3M / fg3A) : '—', sub: `${fg3M}/${fg3A}`,   color: fg3A > 0 ? (fg3M/fg3A >= 0.35 ? '#34D399' : fg3M/fg3A >= 0.27 ? '#F59E0B' : '#EF4444') : 'var(--border)' },
          { label: 'OVERALL%', value: totalAtt > 0 ? pct(totalMade / totalAtt) : '—', sub: `${totalMade}/${totalAtt}`, color: 'var(--text-muted)' },
          { label: 'AVG BAY',  value: avgBaylor != null ? avgBaylor.toFixed(1) : '—', sub: 'makes/sess', color: avgBaylor != null ? (avgBaylor >= 60 ? '#34D399' : avgBaylor >= 45 ? '#F59E0B' : '#EF4444') : 'var(--border)' },
        ].map((t, i) => (
          <div key={t.label} className="relative text-center py-3 px-1">
            {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
            <div className="text-base font-black" style={{ color: t.color }}>{t.value}</div>
            <div className="text-xs font-bold tracking-wider mt-0.5" style={{ color: 'var(--text-dim)' }}>{t.label}</div>
            <div className="text-xs mt-0.5 font-mono" style={{ color: '#9CA3AF' }}>{t.sub}</div>
          </div>
        ))}
      </div>

      {/* Row 2: Session type counts + top streak */}
      <div className="flex gap-0">
        {[
          { label: '🔥 Baylor',    value: bayW.length, color: WORKOUT_TYPE_COLOR['Baylor'] },
          { label: '🏆 Free Throw', value: ftW.length,  color: WORKOUT_TYPE_COLOR['Free Throws'] },
          { label: '🎯 Arc',       value: hcW.length,  color: WORKOUT_TYPE_COLOR['Ludo Arc'] },
          { label: '🔁 Top Streak', value: topStreak > 0 ? `${topStreak}d` : '—', color: topStreak >= 7 ? '#34D399' : topStreak >= 3 ? '#F59E0B' : 'var(--text-muted)' },
        ].map((t, i) => (
          <div key={t.label} className="flex-1 text-center py-3 relative">
            {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
            <div className="text-lg font-black" style={{ color: t.color }}>{t.value}</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{t.label}</div>
          </div>
        ))}
      </div>

      {/* Top streak callout */}
      {topStreakPlayer && (
        <div className="border-t px-4 py-2 flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
          <span className="text-sm">🔥</span>
          <span className="text-xs" style={{ color: 'var(--text-dim)' }}>Longest active streak:</span>
          <span className="text-xs font-bold" style={{ color: '#F97316' }}>{topStreak} days</span>
        </div>
      )}
    </div>
  )
}



// ─── Workout Row ──────────────────────────────────────────────────────────────
function WorkoutRow({ workout, playerName, onClick }: {
  workout: ShootingWorkout; playerName: string; onClick: () => void
}) {
  function keyStat() {
    if (workout.workoutType === 'Baylor' && workout.baylorMakes != null) {
      const target = baylorTarget(workout)
      const p = baylorPct(workout)!
      return (
        <span className="text-sm font-bold" style={{ color: p >= 0.8 ? '#34D399' : p >= 0.6 ? '#F59E0B' : '#EF4444' }}>
          {workout.baylorMakes}/{target} · {pct(p, 0)}
        </span>
      )
    }
    if (workout.workoutType === 'Free Throws' && workout.ftAttempts) {
      const p = ftPct(workout)!
      return (
        <span className="text-sm font-bold" style={{ color: p >= 0.8 ? '#34D399' : p >= 0.68 ? '#F59E0B' : '#EF4444' }}>
          {workout.ftMakes}/{workout.ftAttempts} · {pct(p, 0)}
        </span>
      )
    }
    if (workout.workoutType === 'Ludo Arc') {
      const parts: string[] = []
      if (workout.hcFg2Att) parts.push(`2FG ${workout.hcFg2Made}/${workout.hcFg2Att}`)
      if (workout.hcFg3Att) {
        const p = hcFg3Pct(workout)!
        parts.push(`3FG ${workout.hcFg3Made}/${workout.hcFg3Att} (${pct(p, 0)})`)
      }
      if (workout.releaseSec) {
        parts.push(`${workout.releaseSec.toFixed(2)}s`)
      }
      return <span className="text-sm font-bold text-[color:var(--text)]">{parts.join(' · ') || '—'}</span>
    }
    return <span style={{ color: 'var(--text-dim)' }}>—</span>
  }

  return (
    <button onClick={onClick}
            className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors border-b"
            style={{ borderColor: 'var(--border)' }}>
      <div className="w-12 shrink-0 text-center">
        <div className="text-xs font-bold text-[color:var(--text)]">{shortDate(workout.date).split(' ')[1]}</div>
        <div className="text-xs" style={{ color: 'var(--text-dim)' }}>{shortDate(workout.date).split(' ')[0]}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-[color:var(--text)] truncate">{playerName}</span>
          <TypeBadge type={workout.workoutType} />
        </div>
        <div className="mt-0.5">{keyStat()}</div>
      </div>
      <span className="text-lg shrink-0" style={{ color: '#9CA3AF' }}>›</span>
    </button>
  )
}

// ─── Workout Detail Modal ─────────────────────────────────────────────────────
function WorkoutDetailModal({ workout, playerName, onClose }: {
  workout: ShootingWorkout; playerName: string; onClose: () => void
}) {
  const color = WORKOUT_TYPE_COLOR[workout.workoutType]
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.75)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>
        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between"
             style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">{WORKOUT_TYPE_ICON[workout.workoutType]}</span>
              <div>
                <div className="font-black text-[color:var(--text)]">{workout.workoutType}</div>
                <div className="text-sm" style={{ color: 'var(--text-dim)' }}>
                  {playerName} · {localDay(workout.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </div>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="px-5 py-5 space-y-4">
          {/* Baylor */}
          {workout.workoutType === 'Baylor' && (
            <div className="space-y-3">
              <DetailRow label="Duration" value={workout.baylorDuration === '10min' ? '10-min drill' : '5-min drill'} color={color} />
              <DetailRow label="Target" value={`${baylorTarget(workout)} makes`} color={color} />
              <DetailRow label="Makes" value={`${workout.baylorMakes ?? '—'}`} color={color} big />
              {workout.baylorAttempts && <DetailRow label="Attempts" value={`${workout.baylorAttempts}`} color={color} />}
              {workout.baylorMakes != null && (
                <DetailRow label="Completion"
                           value={pct(baylorPct(workout)!, 1)}
                           color={baylorPct(workout)! >= 0.75 ? '#34D399' : baylorPct(workout)! >= 0.6 ? '#F59E0B' : '#EF4444'}
                           big />
              )}
            </div>
          )}

          {/* Free Throws */}
          {workout.workoutType === 'Free Throws' && (
            <div className="space-y-3">
              <DetailRow label="Makes" value={`${workout.ftMakes ?? '—'}`} color={color} big />
              <DetailRow label="Attempts" value={`${workout.ftAttempts ?? '—'}`} color={color} />
              {ftPct(workout) != null && (
                <DetailRow label="FT%"
                           value={pct(ftPct(workout)!)}
                           color={ftPct(workout)! >= 0.8 ? '#34D399' : ftPct(workout)! >= 0.68 ? '#F59E0B' : '#EF4444'}
                           big />
              )}
            </div>
          )}

          {/* Ludo Arc */}
          {workout.workoutType === 'Ludo Arc' && (
            <div className="space-y-3">
              {workout.hcFg2Att != null && (
                <>
                  <DetailRow label="2FG Made" value={`${workout.hcFg2Made ?? 0}`} color={color} />
                  <DetailRow label="2FG Att"  value={`${workout.hcFg2Att}`} color={color} />
                  {workout.hcFg2Att > 0 && (
                    <DetailRow label="2FG%" value={pct((workout.hcFg2Made ?? 0) / workout.hcFg2Att)} color={color} big />
                  )}
                </>
              )}
              {workout.hcFg3Att != null && (
                <>
                  <DetailRow label="3FG Made" value={`${workout.hcFg3Made ?? 0}`} color={color} />
                  <DetailRow label="3FG Att"  value={`${workout.hcFg3Att}`} color={color} />
                  {workout.hcFg3Att > 0 && hcFg3Pct(workout) != null && (
                    <DetailRow label="3FG%"
                               value={pct(hcFg3Pct(workout)!)}
                               color={hcFg3Pct(workout)! >= 0.4 ? '#34D399' : hcFg3Pct(workout)! >= 0.33 ? '#F59E0B' : '#EF4444'}
                               big />
                  )}
                </>
              )}
              {workout.releaseSec != null && (
                <DetailRow label="Release Time"
                           value={`${workout.releaseSec.toFixed(2)}s · ${releaseLabel(workout.releaseSec)}`}
                           color={releaseColor(workout.releaseSec)}
                           big />
              )}
            </div>
          )}
        </div>

        <div className="px-5 pb-5">
          <button onClick={onClose}
                  className="w-full py-3 rounded text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

function DetailRow({ label, value, color, big }: { label: string; value: string; color: string; big?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm" style={{ color: 'var(--text-dim)' }}>{label}</span>
      <span className={big ? 'text-xl font-black' : 'text-sm font-semibold text-[color:var(--text)]'}
            style={big ? { color } : undefined}>
        {value}
      </span>
    </div>
  )
}

// ─── Tabbed Player Leaderboard ────────────────────────────────────────────────
function TabbedLeaderboard({ summaries, players }: {
  summaries: PlayerShootingSummary[]
  players: Map<string, Player>
}) {
  const [tab, setTab] = useState<'active' | 'rankings'>('active')
  const getName = (id: string) => {
    const p = players.get(id)
    return p ? p.name : id.slice(0, 8)
  }
  const getNum = (id: string) => players.get(id)?.number ?? ''

  const mostActive = useMemo(() =>
    [...summaries].sort((a, b) => {
      if (b.totalWorkouts !== a.totalWorkouts) return b.totalWorkouts - a.totalWorkouts
      return b.currentStreak - a.currentStreak
    }), [summaries])

  const byMakes = useMemo(() =>
    [...summaries].sort((a, b) => {
      if (b.totalMade !== a.totalMade) return b.totalMade - a.totalMade
      const aFg3 = a.fg3Att > 0 ? a.fg3Made / a.fg3Att : 0
      const bFg3 = b.fg3Att > 0 ? b.fg3Made / b.fg3Att : 0
      return bFg3 - aFg3
    }), [summaries])

  const rows = tab === 'active' ? mostActive : byMakes

  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {/* Tab header */}
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        {([
          { key: 'active',   label: '🔥 Most Active' },
          { key: 'rankings', label: '🏆 Rankings' },
        ] as const).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
                  className="flex-1 py-3 text-xs font-bold tracking-wider transition-colors"
                  style={{
                    color: tab === t.key ? '#8B5CF6' : 'var(--text-dim)',
                    borderBottom: tab === t.key ? '2px solid #8B5CF6' : '2px solid transparent',
                  }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Column headers */}
      <div className="grid px-4 py-2 text-xs font-bold tracking-wider border-b"
           style={{ gridTemplateColumns: '1fr 3rem 3rem 3rem', borderColor: 'var(--border)', color: 'var(--text-dim)' }}>
        <span>PLAYER</span>
        <span className="text-center">{tab === 'active' ? 'SESS' : 'MAKES'}</span>
        <span className="text-center">FT%</span>
        <span className="text-center">3FG%</span>
      </div>

      {rows.map((s, i) => {
        const ftPctVal  = s.ftAttempts > 0 ? s.ftMakes  / s.ftAttempts : null
        const fg3PctVal = s.fg3Att     > 0 ? s.fg3Made  / s.fg3Att    : null
        const primary   = tab === 'active' ? s.totalWorkouts : s.totalMade
        return (
          <div key={s.playerId}
               className="grid items-center px-4 py-2.5 border-b last:border-b-0 hover:bg-white/5"
               style={{ gridTemplateColumns: '1fr 3rem 3rem 3rem', borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs w-4 font-black" style={{ color: i < 3 ? '#B20000' : 'var(--border)' }}>{i + 1}</span>
              {getNum(s.playerId) && (
                <span className="text-xs font-black shrink-0" style={{ color: 'var(--text-dim)' }}>#{getNum(s.playerId)}</span>
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[color:var(--text)] truncate">{getName(s.playerId)}</div>
                {tab === 'active' && s.currentStreak > 0 && (
                  <div className="text-xs" style={{ color: '#F97316' }}>🔥 {s.currentStreak}-day streak</div>
                )}
                {tab === 'active' && s.currentStreak === 0 && (
                  <div className="text-xs" style={{ color: '#9CA3AF' }}>{s.daysThisMonth}d this month</div>
                )}
              </div>
            </div>
            <span className="text-center text-sm font-black text-[color:var(--text)]">{primary}</span>
            <span className="text-center text-xs font-semibold"
                  style={{ color: ftPctVal != null ? (ftPctVal >= 0.8 ? '#34D399' : ftPctVal >= 0.68 ? '#F59E0B' : '#EF4444') : 'var(--border)' }}>
              {ftPctVal != null ? pct(ftPctVal, 0) : '—'}
            </span>
            <span className="text-center text-xs font-semibold"
                  style={{ color: fg3PctVal != null ? (fg3PctVal >= 0.35 ? '#34D399' : fg3PctVal >= 0.27 ? '#F59E0B' : '#EF4444') : 'var(--border)' }}>
              {fg3PctVal != null ? pct(fg3PctVal, 0) : '—'}
            </span>
          </div>
        )
      })}
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ShootingStatsPage() {
  const { currentUser } = useAuth()
  const teamId   = currentUser?.teamId ?? TEAM_ID
  const canStaff = currentUser ? isStaff(currentUser.role) : false
  const myId     = currentUser?.linkedPlayerId

  // Staff log for anyone; a player logs only their own
  const canLog = canStaff || !!myId

  // Players only see their own workouts
  const filterPid = canStaff ? undefined : myId

  const { workouts, players, summaries, isLoading, error, reload } = useTeamShooting(teamId, filterPid)
  const [selected, setSelected]           = useState<ShootingWorkout | null>(null)
  const [showLog, setShowLog]             = useState(false)
  const [filterType, setFilterType]       = useState<WorkoutType | 'All'>('All')

  const filtered = filterType === 'All' ? workouts : workouts.filter(w => w.workoutType === filterType)

  if (isLoading) return <PageLoading />

  if (error) return (
    <div className="flex flex-col items-center justify-center min-h-96 gap-4">
      <span className="text-4xl">⚠️</span>
      <p className="font-bold text-[color:var(--text)]">Could not load shooting workouts</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>{error}</p>
      <button onClick={reload} className="px-4 py-2 rounded text-sm font-semibold text-[color:var(--text)]"
              style={{ background: '#8B5CF6' }}>Retry</button>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, paddingTop: 12 }}>SHOOTING</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>
            {workouts.length} workouts logged
          </p>
        </div>
        {canLog && (
          <button onClick={() => setShowLog(true)}
                  className="px-4 py-2 rounded text-sm font-semibold text-[color:var(--text)]"
                  style={{ background: '#8B5CF6' }}>
            + Log Workout
          </button>
        )}
      </div>

      {workouts.length === 0 ? (
        <EmptyState onLog={canLog ? () => setShowLog(true) : undefined} />
      ) : (
        <>
          {canStaff && <TeamOverviewCard workouts={workouts} summaries={summaries} />}

          {/* Type filter pills */}
          <div className="flex gap-2 mb-4 flex-wrap">
            {(['All', 'Baylor', 'Free Throws', 'Ludo Arc'] as const).map(t => (
              <button key={t}
                      onClick={() => setFilterType(t)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold transition-colors"
                      style={{
                        background: filterType === t ? (t === 'All' ? '#B20000' : WORKOUT_TYPE_COLOR[t as WorkoutType]) : 'var(--border)',
                        color: filterType === t ? '#fff' : 'var(--text-muted)',
                      }}>
                {t !== 'All' && WORKOUT_TYPE_ICON[t as WorkoutType]} {t}
              </button>
            ))}
          </div>

          {/* Workout log */}
          <div className="rounded overflow-hidden mb-5"
               style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <div className="px-4 py-3 border-b flex items-center justify-between"
                 style={{ borderColor: 'var(--border)' }}>
              <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>WORKOUT LOG</span>
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{filtered.length} workouts</span>
            </div>
            {filtered.length === 0
              ? <p className="text-center py-8 text-sm" style={{ color: 'var(--text-dim)' }}>No {filterType} workouts yet</p>
              : filtered.map(w => (
                <WorkoutRow key={w.id} workout={w}
                            playerName={players.get(w.playerId)?.name ?? 'Unknown'}
                            onClick={() => setSelected(w)} />
              ))
            }
          </div>

          {/* Staff leaderboard */}
          {canStaff && summaries.length > 0 && (
            <TabbedLeaderboard summaries={summaries} players={players} />
          )}
        </>
      )}

      {selected && (
        <WorkoutDetailModal
          workout={selected}
          playerName={players.get(selected.playerId)?.name ?? 'Unknown'}
          onClose={() => setSelected(null)}
        />
      )}

      {showLog && (
        <LogShootingModal
          teamId={teamId}
          players={[...players.values()].filter(p => canStaff ? p.isActive : p.id === myId).sort((a, b) => Number(a.number) - Number(b.number))}
          defaultPlayerId={myId}
          onSaved={() => { setShowLog(false); reload() }}
          onClose={() => setShowLog(false)}
        />
      )}
    </div>
  )
}

function EmptyState({ onLog }: { onLog?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <span className="text-5xl" style={{ color: '#9CA3AF' }}>🎯</span>
      <p className="text-lg font-bold text-[color:var(--text)]">No shooting workouts yet</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>Log a Baylor drill, free throws, or Ludo Arc session</p>
      {onLog && (
        <button onClick={onLog} className="mt-2 px-5 py-2.5 rounded text-sm font-bold text-[color:var(--text)]"
                style={{ background: '#8B5CF6' }}>
          + Log Workout
        </button>
      )}
    </div>
  )
}

function PageLoading() {
  return (
    <div className="flex items-center justify-center min-h-96">
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
           style={{ borderColor: '#8B5CF6', borderTopColor: 'transparent' }} />
    </div>
  )
}
