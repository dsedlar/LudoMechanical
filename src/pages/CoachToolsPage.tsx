import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import type { ShootingWorkout } from '../types'
import { useTeamGames, gameEntries } from '../hooks/useTeamGames'
import { useTeamPractice } from '../hooks/useTeamPractice'
import { useTeamShooting } from '../hooks/useTeamShooting'

const TEAM_ID = 'ves-basketball'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function deriveSeason() {
  const now = new Date()
  const y   = now.getFullYear()
  return now.getMonth() >= 10 ? `${y}-${y + 1}` : `${y - 1}-${y}`
}

function fmt1(n: number) { return n.toFixed(1) }
function pct(n: number)  { return n > 0 ? `${Math.round(n * 100)}%` : '—' }

function gradeLabel(effort: number): { letter: string; color: string } {
  if (effort >= 9) return { letter: 'A', color: '#34D399' }
  if (effort >= 7) return { letter: 'B', color: '#3B82F6' }
  if (effort >= 5) return { letter: 'C', color: '#F59E0B' }
  if (effort >= 3) return { letter: 'D', color: '#F97316' }
  return { letter: 'F', color: '#EF4444' }
}

function workoutTotals(workouts: ShootingWorkout[]): { makes: number; attempts: number } {
  return workouts.reduce((acc, w) => {
    if (w.workoutType === 'Baylor') {
      return { makes: acc.makes + (w.baylorMakes ?? 0), attempts: acc.attempts + (w.baylorAttempts ?? 0) }
    }
    if (w.workoutType === 'Free Throws') {
      return { makes: acc.makes + (w.ftMakes ?? 0), attempts: acc.attempts + (w.ftAttempts ?? 0) }
    }
    return {
      makes:    acc.makes    + (w.hcFg2Made ?? 0) + (w.hcFg3Made ?? 0),
      attempts: acc.attempts + (w.hcFg2Att  ?? 0) + (w.hcFg3Att  ?? 0),
    }
  }, { makes: 0, attempts: 0 })
}

// ─── Greeting Header ──────────────────────────────────────────────────────────
function GreetingHeader({ name }: { name: string }) {
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  return (
    <div className="flex items-start justify-between pt-1">
      <div>
        <p className="text-sm font-medium" style={{ color: '#6B7280' }}>{greeting}</p>
        <h1 className="text-3xl font-black text-white mt-0.5">{name}</h1>
      </div>
      <div className="w-14 h-14 rounded-full flex items-center justify-center shrink-0"
           style={{ background: '#BE123C1A', border: '1.5px solid #BE123C33' }}>
        <span style={{ fontSize: 26 }}>🛡️</span>
      </div>
    </div>
  )
}

// ─── Season Record Card ───────────────────────────────────────────────────────
function SeasonRecordCard({ teamId, onClick }: { teamId: string; onClick: () => void }) {
  const { allStats, games: allGames, isLoading } = useTeamGames(teamId)

  const currentSeason = useMemo(() => {
    const seasons = Array.from(new Set(allGames.map(g => g.season))).sort().reverse()
    return seasons[0] ?? deriveSeason()
  }, [allGames])

  const { games, stats, wins, losses, bracWins, bracLosses, toPerGame, fg3Pct, ftPct, pppAvg } = useMemo(() => {
    const games = gameEntries(allStats).filter(g => g.season === currentSeason)
    const stats = allStats.filter(s => s.season === currentSeason)

    const wins   = games.filter(g => g.result === 'W').length
    const losses = games.length - wins
    const bracGames = games.filter(g => g.gameType === 'BRAC Conference')
    const bracWins  = bracGames.filter(g => g.result === 'W').length

    const totFga3 = stats.reduce((a, s) => a + s.fga3, 0)
    const totFgm3 = stats.reduce((a, s) => a + s.fgm3, 0)
    const totFta  = stats.reduce((a, s) => a + s.fta, 0)
    const totFtm  = stats.reduce((a, s) => a + s.ftm, 0)
    const fg3Pct  = totFga3 > 0 ? totFgm3 / totFga3 : 0
    const ftPct   = totFta  > 0 ? totFtm  / totFta  : 0

    // Team TO per game: sum player TOs per game, then average
    const toByGame = new Map<string, number>()
    for (const s of stats) {
      const k = `${s.date}-${s.opponent}`
      toByGame.set(k, (toByGame.get(k) ?? 0) + s.to)
    }
    const toVals = [...toByGame.values()]
    const toPerGame = toVals.length > 0 ? toVals.reduce((a, b) => a + b, 0) / toVals.length : 0

    // PPP: de-dup by game, average
    const pppByGame = new Map<string, number>()
    for (const s of stats.filter(s => (s.teamPPP ?? 0) > 0)) {
      pppByGame.set(`${s.date}-${s.opponent}`, s.teamPPP!)
    }
    const pppVals = [...pppByGame.values()]
    const pppAvg  = pppVals.length > 0 ? pppVals.reduce((a, b) => a + b, 0) / pppVals.length : 0

    return { games, stats, wins, losses, bracWins, bracLosses: bracGames.length - bracWins, toPerGame, fg3Pct, ftPct, pppAvg }
  }, [allStats, currentSeason])

  if (isLoading) {
    return (
      <div className="rounded-2xl flex items-center justify-center py-10"
           style={{ background: 'var(--bg-card)' }}>
        <div className="w-5 h-5 border-2 rounded-full animate-spin"
             style={{ borderColor: '#BE123C', borderTopColor: 'transparent' }} />
      </div>
    )
  }

  if (games.length === 0) return null

  const toColor = toPerGame > 18 ? '#EF4444' : toPerGame > 14 ? '#F59E0B' : '#34D399'
  const fg3Color = fg3Pct >= 0.35 ? '#34D399' : fg3Pct >= 0.28 ? '#F59E0B' : fg3Pct > 0 ? '#EF4444' : '#374151'
  const ftColor  = ftPct  >= 0.70 ? '#34D399' : ftPct  >= 0.55 ? '#F59E0B' : ftPct  > 0 ? '#EF4444' : '#374151'
  const pppColor = pppAvg >= 1.00 ? '#34D399' : pppAvg >= 0.90 ? '#F59E0B' : pppAvg > 0 ? '#EF4444' : '#374151'

  return (
    <button onClick={onClick} className="w-full text-left rounded-2xl overflow-hidden"
            style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>

      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div>
          <span className="text-xs font-bold tracking-widest" style={{ color: '#6B7280' }}>
            SEASON RECORD · {currentSeason}
          </span>
        </div>
        <span className="text-xs font-semibold" style={{ color: '#374151' }}>Full Stats ›</span>
      </div>

      {/* W-L row */}
      <div className="flex border-t border-b" style={{ borderColor: '#1F2937' }}>
        {/* Overall */}
        <div className="flex-1 flex flex-col items-center py-4">
          <span className="text-xs font-bold tracking-widest mb-1" style={{ color: '#6B7280' }}>OVERALL</span>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-black text-white">{wins}</span>
            <span className="text-xl font-bold" style={{ color: '#374151' }}>–</span>
            <span className="text-3xl font-black text-white">{losses}</span>
          </div>
          <span className="text-xs font-semibold mt-1" style={{ color: '#6B7280' }}>
            {games.length > 0 ? `${Math.round(wins / games.length * 100)}% WIN` : ''}
          </span>
        </div>
        <div className="w-px self-stretch" style={{ background: '#1F2937' }} />
        {/* Conference */}
        <div className="flex-1 flex flex-col items-center py-4">
          <span className="text-xs font-bold tracking-widest mb-1" style={{ color: '#6B7280' }}>BRAC</span>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-black text-white">{bracWins}</span>
            <span className="text-xl font-bold" style={{ color: '#374151' }}>–</span>
            <span className="text-3xl font-black text-white">{bracLosses}</span>
          </div>
          <span className="text-xs font-semibold mt-1" style={{ color: '#6B7280' }}>CONFERENCE</span>
        </div>
        <div className="w-px self-stretch" style={{ background: '#1F2937' }} />
        {/* PPP */}
        <div className="flex-1 flex flex-col items-center py-4">
          <span className="text-xs font-bold tracking-widest mb-1" style={{ color: '#6B7280' }}>PPP</span>
          <span className="text-3xl font-black" style={{ color: pppColor }}>
            {pppAvg > 0 ? pppAvg.toFixed(2) : '—'}
          </span>
          <span className="text-xs font-semibold mt-1" style={{ color: '#6B7280' }}>PTS/POSS</span>
        </div>
      </div>

      {/* Averages row */}
      <div className="flex">
        {[
          { label: 'TO/G',  value: toPerGame > 0 ? fmt1(toPerGame) : '—', color: toColor },
          { label: '3FG%',  value: pct(fg3Pct), color: fg3Color },
          { label: 'FT%',   value: pct(ftPct),  color: ftColor  },
        ].map((item, i) => (
          <div key={item.label} className="flex-1 flex flex-col items-center py-3 relative">
            {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: '#1F2937' }} />}
            <span className="text-xl font-black" style={{ color: item.color }}>{item.value}</span>
            <span className="text-xs font-bold tracking-wider mt-0.5" style={{ color: '#6B7280' }}>{item.label}</span>
          </div>
        ))}
      </div>
    </button>
  )
}

// ─── Practice Pulse Card ──────────────────────────────────────────────────────
function PracticePulseCard({ teamId, onClick }: { teamId: string; onClick: () => void }) {
  const { sessions, isLoading } = useTeamPractice(teamId)

  const { total, last30, avgEffort } = useMemo(() => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 30)
    const cutoffStr = cutoff.toISOString().slice(0, 10)
    const last30 = sessions.filter(s => s.date >= cutoffStr).length
    const efforts = sessions.filter(s => s.avgEffort !== null).map(s => s.avgEffort!)
    const avgEffort = efforts.length > 0 ? efforts.reduce((a, b) => a + b, 0) / efforts.length : null
    return { total: sessions.length, last30, avgEffort }
  }, [sessions])

  const grade = avgEffort !== null ? gradeLabel(avgEffort) : null

  return (
    <button onClick={onClick}
            className="flex-1 flex flex-col rounded-2xl overflow-hidden text-left"
            style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
             style={{ background: '#BE123C22' }}>🏀</div>
        <span className="text-xs font-bold tracking-wider" style={{ color: '#BE123C' }}>PRACTICE</span>
      </div>
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className="w-4 h-4 border-2 rounded-full animate-spin"
               style={{ borderColor: '#BE123C', borderTopColor: 'transparent' }} />
        </div>
      ) : (
        <div className="px-3 pb-3 space-y-2 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-white">{total}</span>
            <span className="text-xs font-semibold" style={{ color: '#6B7280' }}>sessions</span>
          </div>
          <div className="text-xs font-semibold" style={{ color: '#6B7280' }}>
            {last30} in last 30 days
          </div>
          {grade && (
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-lg font-black" style={{ color: grade.color }}>{grade.letter}</span>
              <span className="text-xs" style={{ color: '#6B7280' }}>
                effort ({fmt1(avgEffort!)} avg)
              </span>
            </div>
          )}
        </div>
      )}
      <div className="px-3 py-2 border-t text-xs font-semibold text-right"
           style={{ borderColor: '#1F2937', color: '#374151' }}>View →</div>
    </button>
  )
}

// ─── Shooting Pulse Card ──────────────────────────────────────────────────────
function ShootingPulseCard({ teamId, onClick }: { teamId: string; onClick: () => void }) {
  const { workouts, isLoading } = useTeamShooting(teamId)

  const { total, last30, makes, attempts, fgPct } = useMemo(() => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 30)
    const cutoffStr = cutoff.toISOString().slice(0, 10)
    const last30 = workouts.filter(w => w.date >= cutoffStr).length
    const { makes, attempts } = workoutTotals(workouts)
    const fgPct = attempts > 0 ? makes / attempts : 0
    return { total: workouts.length, last30, makes, attempts, fgPct }
  }, [workouts])

  const fgColor = fgPct >= 0.45 ? '#34D399' : fgPct >= 0.35 ? '#F59E0B' : fgPct > 0 ? '#EF4444' : '#6B7280'

  return (
    <button onClick={onClick}
            className="flex-1 flex flex-col rounded-2xl overflow-hidden text-left"
            style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
             style={{ background: '#8B5CF622' }}>🎯</div>
        <span className="text-xs font-bold tracking-wider" style={{ color: '#8B5CF6' }}>SHOOTING</span>
      </div>
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className="w-4 h-4 border-2 rounded-full animate-spin"
               style={{ borderColor: '#8B5CF6', borderTopColor: 'transparent' }} />
        </div>
      ) : (
        <div className="px-3 pb-3 space-y-2 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-white">{total}</span>
            <span className="text-xs font-semibold" style={{ color: '#6B7280' }}>workouts</span>
          </div>
          <div className="text-xs font-semibold" style={{ color: '#6B7280' }}>
            {last30} in last 30 days
          </div>
          {attempts > 0 && (
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-lg font-black" style={{ color: fgColor }}>{pct(fgPct)}</span>
              <span className="text-xs" style={{ color: '#6B7280' }}>
                FG% ({makes}/{attempts})
              </span>
            </div>
          )}
        </div>
      )}
      <div className="px-3 py-2 border-t text-xs font-semibold text-right"
           style={{ borderColor: '#1F2937', color: '#374151' }}>View →</div>
    </button>
  )
}

// ─── Action Card ──────────────────────────────────────────────────────────────
function ActionCard({ icon, title, description, onClick, color = '#BE123C' }: {
  icon: string; title: string; description: string
  onClick: () => void; color?: string
}) {
  return (
    <button onClick={onClick}
            className="w-full text-left rounded-2xl p-4 flex items-start gap-4 hover:bg-white/5"
            style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0"
           style={{ background: color + '22' }}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-bold text-white text-sm">{title}</div>
        <div className="text-xs mt-0.5" style={{ color: '#6B7280' }}>{description}</div>
      </div>
      <span className="text-lg mt-0.5 shrink-0" style={{ color: '#374151' }}>›</span>
    </button>
  )
}

// ─── Team Settings Form ───────────────────────────────────────────────────────
function TeamSettingsCard({ teamId }: { teamId: string }) {
  const [season, setSeason]     = useState(deriveSeason())
  const [teamName, setTeamName] = useState('VES Boys Basketball')
  const [stateRank, setRank]    = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved]       = useState(false)

  async function handleSave() {
    if (!teamId) return
    setIsSaving(true)
    try {
      const ref  = doc(db, 'teamSettings', teamId)
      const snap = await getDoc(ref)
      if (snap.exists()) {
        await updateDoc(ref, { currentSeason: season, teamName, stateRank: stateRank || null })
      } else {
        await setDoc(ref, { teamId, currentSeason: season, teamName, stateRank: stateRank || null, schoolName: 'VES', sportLabel: 'Basketball' })
      }
      setSaved(true); setTimeout(() => setSaved(false), 2000)
    } finally { setIsSaving(false) }
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)' }}>
      <div className="px-4 pt-4 pb-3 border-b" style={{ borderColor: '#1F2937' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: '#6B7280' }}>TEAM SETTINGS</span>
      </div>
      <div className="p-4 space-y-4">
        {[
          { label: 'CURRENT SEASON', value: season, onChange: setSeason, placeholder: '2025-26' },
          { label: 'TEAM NAME',      value: teamName, onChange: setTeamName, placeholder: 'VES Boys Basketball' },
          { label: 'STATE RANK',     value: stateRank, onChange: setRank, placeholder: 'e.g. #3 in VAIS' },
        ].map(f => (
          <div key={f.label} className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wider" style={{ color: '#6B7280' }}>{f.label}</label>
            <input value={f.value} onChange={e => f.onChange(e.target.value)} placeholder={f.placeholder}
                   className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                   style={{ background: 'var(--bg-raised)', border: '1px solid #1F2937' }} />
          </div>
        ))}
        <button onClick={handleSave} disabled={isSaving}
                className="w-full py-3 rounded-xl font-bold text-sm text-white"
                style={{ background: saved ? '#10B981' : '#BE123C', opacity: isSaving ? 0.5 : 1 }}>
          {saved ? '✓ Saved' : isSaving ? 'Saving…' : 'Save Settings'}
        </button>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function CoachToolsPage() {
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const teamId   = currentUser?.teamId ?? TEAM_ID
  const canAdmin = currentUser?.role === 'admin'

  if (!currentUser || !isStaff(currentUser.role)) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <p style={{ color: '#6B7280' }}>Access restricted to coaches and admins.</p>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">

      {/* Greeting */}
      <GreetingHeader name={currentUser.displayName} />

      {/* Season record */}
      <SeasonRecordCard teamId={teamId} onClick={() => navigate('/games')} />

      {/* Activity pulse — 2 columns */}
      <div className="flex gap-3">
        <PracticePulseCard  teamId={teamId} onClick={() => navigate('/practice')} />
        <ShootingPulseCard  teamId={teamId} onClick={() => navigate('/shooting')} />
      </div>

      {/* Quick Actions */}
      <div className="space-y-4">

        <div className="space-y-2">
          <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: '#6B7280' }}>ROSTER</h2>
          <ActionCard icon="👤" title="Add Player"  color="#BE123C"
                      description="Create a new player profile on the roster"
                      onClick={() => navigate('/roster')} />
          <ActionCard icon="✏️" title="Edit Roster" color="#8B5CF6"
                      description="Update player info, jersey numbers, and positions"
                      onClick={() => navigate('/roster')} />
        </div>

        <div className="space-y-2">
          <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: '#6B7280' }}>STATS ENTRY</h2>
          <ActionCard icon="🏆" title="Enter Game Stats"      color="#F59E0B"
                      description="Manually enter per-player box scores for a game"
                      onClick={() => navigate('/games')} />
          <ActionCard icon="🏀" title="Enter Practice Stats"  color="#BE123C"
                      description="Log a practice session for the whole team"
                      onClick={() => navigate('/practice')} />
          <ActionCard icon="🎯" title="Log Shooting Workout"  color="#8B5CF6"
                      description="Record individual shooting workout makes / attempts"
                      onClick={() => navigate('/shooting')} />
        </div>

        <div className="space-y-2">
          <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: '#6B7280' }}>REPORTS</h2>
          <ActionCard icon="📊" title="Season Report" color="#6366F1"
                      description="View team-wide stats, trends, and player rankings"
                      onClick={() => navigate('/reports')} />
          <ActionCard icon="💬" title="Messages"      color="#3B82F6"
                      description="Post announcements and updates to the team"
                      onClick={() => navigate('/messages')} />
        </div>
      </div>

      {/* Team Settings — admin only */}
      {canAdmin && (
        <div className="space-y-2">
          <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: '#6B7280' }}>ADMIN</h2>
          <TeamSettingsCard teamId={teamId} />
        </div>
      )}

      {/* Footer */}
      <div className="pt-1 border-t" style={{ borderColor: '#1F2937' }}>
        <p className="text-xs text-center" style={{ color: '#374151' }}>
          Signed in as <span className="text-white font-semibold">{currentUser.displayName}</span>
          {' '}·{' '}
          <span className="capitalize" style={{ color: '#BE123C' }}>{currentUser.role}</span>
        </p>
      </div>
    </div>
  )
}
