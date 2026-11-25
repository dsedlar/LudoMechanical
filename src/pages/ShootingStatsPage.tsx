import { useState } from 'react'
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
function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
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

// ─── Team summary strip ───────────────────────────────────────────────────────
function TeamSummary({ workouts }: { workouts: ShootingWorkout[] }) {
  const ftW   = workouts.filter(w => w.workoutType === 'Free Throws')
  const ftM   = ftW.reduce((n, w) => n + (w.ftMakes ?? 0), 0)
  const ftA   = ftW.reduce((n, w) => n + (w.ftAttempts ?? 0), 0)

  let fg3M = 0, fg3A = 0
  for (const w of workouts) {
    if (w.workoutType === 'Baylor' && w.baylorMakes != null) {
      fg3M += w.baylorMakes; fg3A += baylorTarget(w)
    } else if (w.workoutType === 'HomeCourt+') {
      fg3M += w.hcFg3Made ?? 0; fg3A += w.hcFg3Att ?? 0
    }
  }

  const bayW = workouts.filter(w => w.workoutType === 'Baylor' && w.baylorMakes != null)
  const avgBaylor = bayW.length > 0
    ? bayW.reduce((n, w) => n + (w.baylorMakes ?? 0), 0) / bayW.length
    : null

  return (
    <div className="grid grid-cols-3 gap-3 mb-4">
      <Tile label="TEAM FT%" value={ftA > 0 ? pct(ftM / ftA) : '—'} sub={`${ftM}/${ftA}`} />
      <Tile label="TEAM 3FG%" value={fg3A > 0 ? pct(fg3M / fg3A) : '—'} sub={`${fg3M}/${fg3A}`} />
      <Tile label="AVG BAYLOR" value={avgBaylor != null ? avgBaylor.toFixed(1) : '—'} sub="makes/session" />
    </div>
  )
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl p-3" style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
      <div className="text-xs font-bold tracking-wider mb-1" style={{ color: '#6B7280' }}>{label}</div>
      <div className="text-lg font-black text-white">{value}</div>
      {sub && <div className="text-xs mt-0.5" style={{ color: '#6B7280' }}>{sub}</div>}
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
        <span className="text-sm font-bold" style={{ color: p >= 0.75 ? '#34D399' : p >= 0.6 ? '#F59E0B' : '#EF4444' }}>
          {workout.baylorMakes}/{target} · {pct(p, 0)}
        </span>
      )
    }
    if (workout.workoutType === 'Free Throws' && workout.ftAttempts) {
      const p = ftPct(workout)!
      return (
        <span className="text-sm font-bold" style={{ color: p >= 0.75 ? '#34D399' : p >= 0.65 ? '#F59E0B' : '#EF4444' }}>
          {workout.ftMakes}/{workout.ftAttempts} · {pct(p, 0)}
        </span>
      )
    }
    if (workout.workoutType === 'HomeCourt+') {
      const parts: string[] = []
      if (workout.hcFg2Att) parts.push(`2FG ${workout.hcFg2Made}/${workout.hcFg2Att}`)
      if (workout.hcFg3Att) {
        const p = hcFg3Pct(workout)!
        parts.push(`3FG ${workout.hcFg3Made}/${workout.hcFg3Att} (${pct(p, 0)})`)
      }
      if (workout.releaseSec) {
        parts.push(`${workout.releaseSec.toFixed(2)}s`)
      }
      return <span className="text-sm font-bold text-white">{parts.join(' · ') || '—'}</span>
    }
    return <span style={{ color: '#6B7280' }}>—</span>
  }

  return (
    <button onClick={onClick}
            className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors border-b"
            style={{ borderColor: '#1F2937' }}>
      <div className="w-12 shrink-0 text-center">
        <div className="text-xs font-bold text-white">{shortDate(workout.date).split(' ')[1]}</div>
        <div className="text-xs" style={{ color: '#6B7280' }}>{shortDate(workout.date).split(' ')[0]}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-white truncate">{playerName}</span>
          <TypeBadge type={workout.workoutType} />
        </div>
        <div className="mt-0.5">{keyStat()}</div>
      </div>
      <span className="text-lg shrink-0" style={{ color: '#374151' }}>›</span>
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
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>
        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between"
             style={{ borderColor: '#1F2937' }}>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">{WORKOUT_TYPE_ICON[workout.workoutType]}</span>
              <div>
                <div className="font-black text-white">{workout.workoutType}</div>
                <div className="text-sm" style={{ color: '#6B7280' }}>
                  {playerName} · {new Date(workout.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </div>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: '#6B7280' }}>×</button>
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
                           color={ftPct(workout)! >= 0.75 ? '#34D399' : ftPct(workout)! >= 0.65 ? '#F59E0B' : '#EF4444'}
                           big />
              )}
            </div>
          )}

          {/* HomeCourt+ */}
          {workout.workoutType === 'HomeCourt+' && (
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
                  className="w-full py-3 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: '#9CA3AF' }}>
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
      <span className="text-sm" style={{ color: '#6B7280' }}>{label}</span>
      <span className={big ? 'text-xl font-black' : 'text-sm font-semibold text-white'}
            style={big ? { color } : undefined}>
        {value}
      </span>
    </div>
  )
}

// ─── Player Leaderboard ───────────────────────────────────────────────────────
function Leaderboard({ summaries, players }: {
  summaries: PlayerShootingSummary[]
  players: Map<string, Player>
}) {
  const getName = (id: string) => players.get(id)?.name ?? id.slice(0, 8)

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
      <div className="px-4 py-3 border-b" style={{ borderColor: '#1F2937' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: '#6B7280' }}>PLAYER LEADERBOARD</span>
      </div>
      {summaries.map((s, i) => {
        const ftPctVal = s.ftAttempts > 0 ? s.ftMakes / s.ftAttempts : null
        const fg3PctVal = s.fg3Att > 0 ? s.fg3Made / s.fg3Att : null
        return (
          <div key={s.playerId} className="flex items-center gap-3 px-4 py-3 border-b last:border-b-0"
               style={{ borderColor: '#1F2937' }}>
            <span className="text-sm font-black w-5 text-center" style={{ color: i < 3 ? '#BE123C' : '#374151' }}>
              {i + 1}
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-white truncate">{getName(s.playerId)}</div>
              <div className="text-xs mt-0.5" style={{ color: '#6B7280' }}>
                {s.totalWorkouts} workouts · {s.currentStreak > 0 ? `🔥 ${s.currentStreak}-day streak` : `${s.daysThisMonth} days this month`}
              </div>
            </div>
            <div className="text-right shrink-0">
              {ftPctVal != null && (
                <div className="text-xs text-white">FT {pct(ftPctVal, 0)}</div>
              )}
              {fg3PctVal != null && (
                <div className="text-xs text-white">3FG {pct(fg3PctVal, 0)}</div>
              )}
              <div className="text-xs" style={{ color: '#6B7280' }}>{s.totalMade} makes</div>
            </div>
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
      <p className="font-bold text-white">Could not load shooting workouts</p>
      <p className="text-sm" style={{ color: '#6B7280' }}>{error}</p>
      <button onClick={reload} className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
              style={{ background: '#8B5CF6' }}>Retry</button>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-black text-white">Shooting</h1>
          <p className="text-sm mt-0.5" style={{ color: '#6B7280' }}>
            {workouts.length} workouts logged
          </p>
        </div>
        <button onClick={() => setShowLog(true)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
                style={{ background: '#8B5CF6' }}>
          + Log Workout
        </button>
      </div>

      {workouts.length === 0 ? (
        <EmptyState onLog={() => setShowLog(true)} />
      ) : (
        <>
          {canStaff && <TeamSummary workouts={workouts} />}

          {/* Type filter pills */}
          <div className="flex gap-2 mb-4 flex-wrap">
            {(['All', 'Baylor', 'Free Throws', 'HomeCourt+'] as const).map(t => (
              <button key={t}
                      onClick={() => setFilterType(t)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold transition-colors"
                      style={{
                        background: filterType === t ? (t === 'All' ? '#BE123C' : WORKOUT_TYPE_COLOR[t as WorkoutType]) : '#1F2937',
                        color: filterType === t ? '#fff' : '#9CA3AF',
                      }}>
                {t !== 'All' && WORKOUT_TYPE_ICON[t as WorkoutType]} {t}
              </button>
            ))}
          </div>

          {/* Workout log */}
          <div className="rounded-2xl overflow-hidden mb-5"
               style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
            <div className="px-4 py-3 border-b flex items-center justify-between"
                 style={{ borderColor: '#1F2937' }}>
              <span className="text-xs font-bold tracking-widest" style={{ color: '#6B7280' }}>WORKOUT LOG</span>
              <span className="text-xs" style={{ color: '#6B7280' }}>{filtered.length} workouts</span>
            </div>
            {filtered.length === 0
              ? <p className="text-center py-8 text-sm" style={{ color: '#6B7280' }}>No {filterType} workouts yet</p>
              : filtered.map(w => (
                <WorkoutRow key={w.id} workout={w}
                            playerName={players.get(w.playerId)?.name ?? 'Unknown'}
                            onClick={() => setSelected(w)} />
              ))
            }
          </div>

          {/* Staff leaderboard */}
          {canStaff && summaries.length > 0 && (
            <Leaderboard summaries={summaries} players={players} />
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
          players={[...players.values()].filter(p => p.isActive).sort((a, b) => Number(a.number) - Number(b.number))}
          defaultPlayerId={myId}
          onSaved={() => { setShowLog(false); reload() }}
          onClose={() => setShowLog(false)}
        />
      )}
    </div>
  )
}

function EmptyState({ onLog }: { onLog: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <span className="text-5xl" style={{ color: '#374151' }}>🎯</span>
      <p className="text-lg font-bold text-white">No shooting workouts yet</p>
      <p className="text-sm" style={{ color: '#6B7280' }}>Log a Baylor drill, free throws, or HomeCourt+ session</p>
      <button onClick={onLog} className="mt-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white"
              style={{ background: '#8B5CF6' }}>
        + Log Workout
      </button>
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
