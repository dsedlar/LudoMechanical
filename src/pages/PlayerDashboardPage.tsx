import { useState } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePlayerDashboard } from '../hooks/usePlayerDashboard'
import PlayerGames from '../components/PlayerGames'
import { useTeamGrades, useMyGrades, type GradeRecord } from '../hooks/useTeamGrades'
import { nameKey } from '../lib/gradebook'
import { usePlayerRole } from '../components/usePlayerRole'
import PlayerStrength from '../components/PlayerStrength'
import PlayerOverview from '../components/PlayerOverview'
import { PlayerPracticeDetail } from './PracticeStatsPage'
import { isStaff } from '../types'
import type { ShootingWorkout } from '../types'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function pct(n: number)  { return `${Math.round(n * 100)}%` }
function fmtDate(s: string) {
  if (!s) return ''
  const d = new Date(s.length === 10 ? `${s}T12:00:00` : s)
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
  const isCoach = currentUser?.role === 'admin' || currentUser?.role === 'coach'

  // For staff without a specific player ID, use empty string so the hook
  // is always called (rules of hooks) but returns nothing meaningful
  const playerId = paramId
    ?? (!viewerIsStaff ? (currentUser?.linkedPlayerId ?? currentUser?.id) : undefined)
    ?? ''

  const {
    player, gameStats, shootingWorkouts, practice,
    availableSeasons, reportGames, gameReportsSignedIn,
    selectedSeason, setSelectedSeason,
    potdCount, casperCount, lockCount,
    isLoading, error,
  } = usePlayerDashboard(playerId)

  const { records: gradeRecords } = useTeamGrades(viewerIsStaff ? currentUser?.teamId ?? '' : '')
  const ownPage = !viewerIsStaff && !!playerId && playerId === currentUser?.linkedPlayerId
  const mine = useMyGrades(ownPage)
  const playerGrades = ownPage ? mine.records
    : player ? gradeRecords.filter(r => r.playerId === player.id || nameKey(r.playerName) === nameKey(player.name))
    : []

  const role = usePlayerRole(viewerIsStaff || ownPage ? player?.id ?? '' : '', ownPage)
  const [tab, setTab] = useState('Overview')
  const [days, setDays] = useState(0)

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

  const showPrivate = isCoach || ownPage
  const teamId = currentUser?.teamId ?? ''
  const tabs = ['Overview', 'Games', 'Practice', ...(showPrivate ? ['Strength'] : []),
    ...(viewerIsStaff || ownPage ? ['Grades'] : []), 'Shooting', ...(player.pursuingCollege ? ['College'] : [])]
  const squad = playerGrades[playerGrades.length - 1]?.squad
  const practiceSessions = practice.sessions.filter(x => ['Full Contact', 'Some Contact', 'Non-Contact'].includes(x.practiceType))
  const attributes = !role ? [] : [
    ['Offensive role', role.offensive_role ?? '—'],
    ...(ownPage ? [] : [['Shooting level', role.shooting_grade ?? '—']]),
    ['Hunt role', role.defensive_roles.join(' · ') || '—'],
    ['Lift group', role.strength_group ?? '—'],
    ...(ownPage ? [] : [['Rotation', role.rotation != null ? `#${role.rotation}` : '—']]),
  ]
  const awards = [
    potdCount > 0 && `★ ${potdCount}× Player of the Day`,
    casperCount > 0 && `${casperCount}× Casper`,
    lockCount > 0 && `${lockCount}× The Lock`,
  ].filter(Boolean) as string[]
  const heading = { fontFamily: "'Oswald', sans-serif" }
  const panel = { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 5 }

  return (
    <div className="flex flex-col md:flex-row gap-4 p-3 md:p-4" style={{ background: 'var(--bg)', minHeight: '100vh', fontFamily: "'Instrument Sans', sans-serif" }}>
      <aside className="w-full md:w-60 shrink-0 p-6 rounded" style={{ background: '#3C0019', color: '#fff' }}>
        <div style={{ fontSize: 10, letterSpacing: '0.16em', opacity: 0.7 }}>LUDOLYTICS · PLAYER PROFILE</div>
        <div className="flex gap-4 items-center mt-4 mb-4">
          <div className="flex items-center justify-center shrink-0" style={{ ...heading, width: 68, height: 80, border: '1px solid rgba(255,255,255,0.6)', fontSize: 34, fontWeight: 600 }}>
            {player.number || '—'}
          </div>
          <div className="min-w-0">
            <div style={{ ...heading, fontSize: 24, fontWeight: 600, lineHeight: 1.1, textTransform: 'uppercase', overflowWrap: 'break-word' }}>{player.name}</div>
            <div style={{ fontSize: 12, marginTop: 4 }}>
              {[player.graduationYear ? `Class of ${player.graduationYear}` : player.classYear, squad].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>

        {attributes.length > 0 && (
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.2)' }}>
            {attributes.map(([label, value]) => (
              <div key={label}>
                <div style={{ fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.7 }}>{label}</div>
                <div style={{ ...heading, fontSize: 17 }}>{value}</div>
              </div>
            ))}
          </div>
        )}
        {awards.length > 0 && (
          <div className="mt-4 pt-3 space-y-1" style={{ borderTop: '1px solid rgba(255,255,255,0.2)', fontSize: 12 }}>
            {awards.map(a => <div key={a}>{a}</div>)}
          </div>
        )}

        {tab === 'Overview' && (
          <div className="flex flex-row md:flex-col gap-2 mt-6">
            {[[0, 'SEASON TO DATE'], [7, 'LAST 7 DAYS'], [30, 'LAST 30 DAYS']].map(([d, label]) => (
              <button key={d} onClick={() => setDays(d as number)} className="flex-1 md:text-left"
                      style={{ fontSize: 10, letterSpacing: '0.12em', padding: '11px 12px', cursor: 'pointer', border: '1px solid #F5EDD6',
                               background: days === d ? '#F5EDD6' : 'transparent', color: days === d ? '#3C0019' : '#fff' }}>
                {label}
              </button>
            ))}
          </div>
        )}
      </aside>

      <main className="flex-1 min-w-0 space-y-4">
        <div className="flex gap-2 overflow-x-auto">
          {tabs.map(t => (
            <button key={t} onClick={() => setTab(t)} className="shrink-0 px-4 py-2 rounded text-sm font-semibold"
                    style={{ ...heading, textTransform: 'uppercase', cursor: 'pointer', border: '1px solid var(--border)',
                             background: tab === t ? '#B20000' : 'var(--bg-card)', color: tab === t ? '#fff' : 'var(--text-muted)' }}>
              {t}
            </button>
          ))}
        </div>

        {tab === 'Overview' && (
          <PlayerOverview playerId={player.id} teamId={teamId} own={ownPage} showPrivate={showPrivate}
                          practice={practice} shooting={shootingWorkouts} grades={playerGrades} days={days} />
        )}
        {tab === 'Games' && (
          <>
            {availableSeasons.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {availableSeasons.map(season => (
                  <button key={season} onClick={() => setSelectedSeason(season)} className="shrink-0 px-4 py-1.5 rounded-full text-sm font-semibold"
                          style={selectedSeason === season ? { background: '#B20000', color: '#fff' } : { background: 'var(--bg-card)', color: 'var(--text-muted)' }}>
                    {season}
                  </button>
                ))}
              </div>
            )}
            {gameReportsSignedIn === false && (
              <div style={panel} className="p-4 text-sm">
                {viewerIsStaff ? <>Sign in on the <a href="/games" style={{ color: '#B20000', fontWeight: 700 }}>Game Stats</a> page to load this season's games.</> : 'No games yet. They appear after a coach opens Game Stats.'}
              </div>
            )}
            <PlayerGames stats={gameStats} games={reportGames} />
          </>
        )}
        {tab === 'Practice' && <PlayerPracticeDetail playerId={player.id} players={practice.players} practiceSessions={practiceSessions} />}
        {tab === 'Strength' && showPrivate && <div className="space-y-3"><PlayerStrength teamId={teamId} playerId={player.id} own={ownPage} /></div>}
        {tab === 'Grades' && <div style={panel}><GradesSection records={playerGrades} rank={ownPage ? mine.rank : null} /></div>}
        {tab === 'Shooting' && <div style={panel}><ShootingSection workouts={shootingWorkouts} /></div>}
        {tab === 'College' && <div style={panel}><CollegeSection player={player} /></div>}
      </main>
    </div>
  )
}
