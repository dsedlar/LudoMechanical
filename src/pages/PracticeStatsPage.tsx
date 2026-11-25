import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { useTeamPractice, PRACTICE_LEVEL_INFO, PRACTICE_TYPE_COLOR } from '../hooks/useTeamPractice'
import AddPracticeSessionModal from '../components/AddPracticeSessionModal'
import type { PracticeSession, PracticeStat, Player } from '../types'

const TEAM_ID = 'ves-basketball'

function fmt(n: number, dec = 0) {
  return n.toFixed(dec)
}
function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`
}
function shortDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// ─── Practice Level Badge ─────────────────────────────────────────────────────
function LevelBadge({ level }: { level: number | null }) {
  if (!level) return null
  const info = PRACTICE_LEVEL_INFO[level]
  if (!info) return null
  return (
    <span className="text-xs font-bold px-2 py-0.5 rounded-full"
          style={{ background: info.color + '22', color: info.color }}>
      {level} · {info.label}
    </span>
  )
}

// ─── Practice Type Badge ──────────────────────────────────────────────────────
function TypeBadge({ type }: { type: string }) {
  const color = PRACTICE_TYPE_COLOR[type as keyof typeof PRACTICE_TYPE_COLOR] ?? '#6B7280'
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: color + '22', color }}>
      {type}
    </span>
  )
}

// ─── Team Dashboard Header ────────────────────────────────────────────────────
function TeamDashboard({ sessions }: { sessions: PracticeSession[] }) {
  const recent = sessions.slice(0, 5)

  const allFGM = sessions.reduce((n, s) => n + s.rawStats.reduce((a, r) => a + (r.fgm ?? 0), 0), 0)
  const allFGA = sessions.reduce((n, s) => n + s.rawStats.reduce((a, r) => a + (r.fga ?? 0), 0), 0)
  const allFTM = sessions.reduce((n, s) => n + s.rawStats.reduce((a, r) => a + (r.ftm ?? 0), 0), 0)
  const allFTA = sessions.reduce((n, s) => n + s.rawStats.reduce((a, r) => a + (r.fta ?? 0), 0), 0)
  const effortVals = sessions.flatMap(s => s.rawStats.map(r => r.effortRating).filter((x): x is number => x != null))
  const avgEffort = effortVals.length > 0 ? effortVals.reduce((a, b) => a + b, 0) / effortVals.length : null

  const recentLevel = recent.find(s => s.practiceLevel != null)?.practiceLevel ?? null
  const levelInfo   = recentLevel ? PRACTICE_LEVEL_INFO[recentLevel] : null

  return (
    <div className="rounded-2xl p-4 mb-4" style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
      {/* Level headline */}
      {levelInfo && (
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2.5 h-2.5 rounded-full" style={{ background: levelInfo.color }} />
          <span className="text-xs font-bold tracking-widest" style={{ color: levelInfo.color }}>
            PRACTICE LEVEL {recentLevel} — {levelInfo.label}
          </span>
          <span className="text-xs" style={{ color: '#6B7280' }}>{levelInfo.standard}</span>
        </div>
      )}

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-3">
        <StatTile label="TEAM FG%" value={allFGA > 0 ? pct(allFGM / allFGA) : '—'} />
        <StatTile label="TEAM FT%" value={allFTA > 0 ? pct(allFTM / allFTA) : '—'} />
        <StatTile label="AVG EFFORT" value={avgEffort != null ? `${fmt(avgEffort, 1)}/10` : '—'} />
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className="text-xs" style={{ color: '#6B7280' }}>{sessions.length} sessions this season</span>
      </div>
    </div>
  )
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl p-3" style={{ background: 'var(--bg-raised)' }}>
      <div className="text-xs font-bold tracking-wider mb-1" style={{ color: '#6B7280' }}>{label}</div>
      <div className="text-lg font-black text-white">{value}</div>
    </div>
  )
}

// ─── Session Row ──────────────────────────────────────────────────────────────
function SessionRow({ session, onClick }: { session: PracticeSession; onClick: () => void }) {
  return (
    <button onClick={onClick}
            className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors border-b"
            style={{ borderColor: '#1F2937' }}>
      {/* Date column */}
      <div className="w-12 shrink-0 text-center">
        <div className="text-xs font-bold text-white">{shortDate(session.date).split(' ')[1]}</div>
        <div className="text-xs" style={{ color: '#6B7280' }}>{shortDate(session.date).split(' ')[0]}</div>
      </div>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold text-white truncate">{session.sessionName}</span>
          {session.practiceLevel && <LevelBadge level={session.practiceLevel} />}
        </div>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <TypeBadge type={session.practiceType} />
          <span className="text-xs" style={{ color: '#6B7280' }}>
            {session.playerCount} players
          </span>
          {session.teamFGPct > 0 && (
            <span className="text-xs" style={{ color: '#6B7280' }}>
              FG {pct(session.teamFGPct)}
            </span>
          )}
          {session.avgEffort != null && (
            <span className="text-xs" style={{ color: '#6B7280' }}>
              Effort {fmt(session.avgEffort, 1)}/10
            </span>
          )}
        </div>
      </div>

      <span className="text-lg shrink-0" style={{ color: '#374151' }}>›</span>
    </button>
  )
}

// ─── Session Detail Modal ─────────────────────────────────────────────────────
function SessionDetailModal({ session, players, onClose }: {
  session: PracticeSession
  players: Map<string, Player>
  onClose: () => void
}) {
  const sorted = [...session.rawStats].sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0))

  function playerName(id: string) {
    const p = players.get(id)
    return p ? p.name : id.slice(0, 8)
  }
  function playerNum(id: string) {
    return players.get(id)?.number ?? ''
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.75)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>
        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between gap-4"
             style={{ borderColor: '#1F2937' }}>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-black text-white">{session.sessionName}</h2>
              <LevelBadge level={session.practiceLevel} />
            </div>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span className="text-sm" style={{ color: '#6B7280' }}>
                {new Date(session.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
              <TypeBadge type={session.practiceType} />
              <span className="text-sm" style={{ color: '#6B7280' }}>{session.playerCount} players</span>
            </div>
          </div>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: '#6B7280' }}>×</button>
        </div>

        {/* Team summary strip */}
        <div className="px-5 py-3 grid grid-cols-3 gap-3 border-b" style={{ borderColor: '#1F2937' }}>
          <div className="text-center">
            <div className="text-xs font-bold tracking-wider" style={{ color: '#6B7280' }}>TEAM FG%</div>
            <div className="text-base font-black text-white">{pct(session.teamFGPct)}</div>
          </div>
          <div className="text-center">
            <div className="text-xs font-bold tracking-wider" style={{ color: '#6B7280' }}>TEAM FT%</div>
            <div className="text-base font-black text-white">{pct(session.teamFTPct)}</div>
          </div>
          <div className="text-center">
            <div className="text-xs font-bold tracking-wider" style={{ color: '#6B7280' }}>AVG EFFORT</div>
            <div className="text-base font-black text-white">
              {session.avgEffort != null ? `${fmt(session.avgEffort, 1)}/10` : '—'}
            </div>
          </div>
        </div>

        {/* Player table */}
        <div className="overflow-auto flex-1">
          <table className="w-full text-sm min-w-[600px]">
            <thead>
              <tr style={{ background: 'var(--bg-raised)' }}>
                <th className="text-left px-4 py-2 text-xs font-bold tracking-wider sticky left-0"
                    style={{ color: '#6B7280', background: 'var(--bg-raised)' }}>PLAYER</th>
                {['PTS','REB','AST','STL','TO','FG','FT','3PT','EFF'].map(h => (
                  <th key={h} className="text-center px-2 py-2 text-xs font-bold tracking-wider"
                      style={{ color: '#6B7280' }}>{h}</th>
                ))}
                <th className="text-center px-2 py-2 text-xs font-bold tracking-wider" style={{ color: '#6B7280' }}>EFT</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(stat => {
                const fgPct = stat.fga > 0 ? stat.fgm / stat.fga : 0
                const ftPct = stat.fta > 0 ? stat.ftm / stat.fta : 0
                const fg3Pct = stat.fga3 > 0 ? stat.fgm3 / stat.fga3 : 0
                const per = computePER(stat)
                const isPoTD = stat.isPlayerOfDay
                return (
                  <tr key={stat.id} className="border-t hover:bg-white/5"
                      style={{ borderColor: '#1F2937', background: isPoTD ? '#BE123C0A' : undefined }}>
                    <td className="px-4 py-2.5 sticky left-0" style={{ background: isPoTD ? '#BE123C0A' : 'var(--bg-card)' }}>
                      <div className="flex items-center gap-2">
                        <span className="text-xs w-5 text-center font-mono" style={{ color: '#6B7280' }}>
                          {playerNum(stat.playerId)}
                        </span>
                        <span className="font-semibold text-white text-sm truncate max-w-[120px]">
                          {playerName(stat.playerId)}
                        </span>
                        {isPoTD && (
                          <span className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                                style={{ background: '#BE123C22', color: '#BE123C' }}>POTD</span>
                        )}
                      </div>
                    </td>
                    <td className="text-center px-2 py-2.5 font-bold text-white">{stat.pts ?? 0}</td>
                    <td className="text-center px-2 py-2.5 text-white">{(stat.oreb ?? 0) + (stat.dreb ?? 0)}</td>
                    <td className="text-center px-2 py-2.5 text-white">{stat.ast ?? 0}</td>
                    <td className="text-center px-2 py-2.5 text-white">{stat.stl ?? 0}</td>
                    <td className="text-center px-2 py-2.5" style={{ color: '#EF4444' }}>{stat.to ?? 0}</td>
                    <td className="text-center px-2 py-2.5 text-white text-xs">
                      {stat.fga > 0 ? `${stat.fgm}/${stat.fga}` : '—'}
                      {stat.fga > 0 && <div style={{ color: '#6B7280' }}>{pct(fgPct)}</div>}
                    </td>
                    <td className="text-center px-2 py-2.5 text-white text-xs">
                      {stat.fta > 0 ? `${stat.ftm}/${stat.fta}` : '—'}
                      {stat.fta > 0 && <div style={{ color: '#6B7280' }}>{pct(ftPct)}</div>}
                    </td>
                    <td className="text-center px-2 py-2.5 text-white text-xs">
                      {stat.fga3 > 0 ? `${stat.fgm3}/${stat.fga3}` : '—'}
                      {stat.fga3 > 0 && <div style={{ color: '#6B7280' }}>{pct(fg3Pct)}</div>}
                    </td>
                    <td className="text-center px-2 py-2.5 font-bold text-xs"
                        style={{ color: perColor(per) }}>{fmt(per, 1)}</td>
                    <td className="text-center px-2 py-2.5 text-white">
                      {stat.effortRating != null ? stat.effortRating : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function computePER(s: PracticeStat): number {
  return (
    (s.pts ?? 0)
    + 0.4 * (s.fgm ?? 0)
    - 0.6 * (s.fga ?? 0)
    - 0.4 * ((s.fta ?? 0) - (s.ftm ?? 0))
    + 0.7 * (s.oreb ?? 0)
    + 0.3 * (s.dreb ?? 0)
    + (s.stl ?? 0)
    + (s.ast ?? 0)
    + 0.7 * (s.blk ?? 0)
    - 1.2 * (s.to ?? 0)
  )
}

function perColor(per: number): string {
  if (per >= 20) return '#34D399'
  if (per >= 15) return '#86EFAC'
  if (per >= 10) return '#F59E0B'
  if (per >= 0)  return '#9CA3AF'
  return '#EF4444'
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PracticeStatsPage() {
  const { currentUser } = useAuth()
  const teamId = currentUser?.teamId ?? TEAM_ID
  const canEdit = currentUser ? isStaff(currentUser.role) : false

  const { sessions, players, isLoading, error, reload } = useTeamPractice(teamId)
  const [selected, setSelected] = useState<PracticeSession | null>(null)
  const [showAdd, setShowAdd]   = useState(false)

  if (isLoading) return <PageLoading />

  if (error) return (
    <div className="flex flex-col items-center justify-center min-h-96 gap-4">
      <span className="text-4xl">⚠️</span>
      <p className="font-bold text-white">Could not load practice stats</p>
      <p className="text-sm" style={{ color: '#6B7280' }}>{error}</p>
      <button onClick={reload} className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
              style={{ background: '#10B981' }}>Retry</button>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Page header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-black text-white">Practice Stats</h1>
          <p className="text-sm mt-0.5" style={{ color: '#6B7280' }}>
            {sessions.length} sessions
          </p>
        </div>
        {canEdit && (
          <button onClick={() => setShowAdd(true)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
                  style={{ background: '#10B981' }}>
            + Enter Practice
          </button>
        )}
      </div>

      {sessions.length === 0 ? (
        <EmptyState onAdd={canEdit ? () => setShowAdd(true) : undefined} />
      ) : (
        <>
          <TeamDashboard sessions={sessions} />

          <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
            <div className="px-4 py-3 border-b flex items-center justify-between"
                 style={{ borderColor: '#1F2937' }}>
              <span className="text-xs font-bold tracking-widest" style={{ color: '#6B7280' }}>SESSION LOG</span>
              <span className="text-xs" style={{ color: '#6B7280' }}>{sessions.length} sessions</span>
            </div>
            {sessions.map(s => (
              <SessionRow key={s.id} session={s} onClick={() => setSelected(s)} />
            ))}
          </div>
        </>
      )}

      {selected && (
        <SessionDetailModal
          session={selected}
          players={players}
          onClose={() => setSelected(null)}
        />
      )}

      {showAdd && (
        <AddPracticeSessionModal
          teamId={teamId}
          players={[...players.values()].filter(p => p.isActive).sort((a, b) => Number(a.number) - Number(b.number))}
          onSaved={() => { setShowAdd(false); reload() }}
          onClose={() => setShowAdd(false)}
        />
      )}
    </div>
  )
}

function EmptyState({ onAdd }: { onAdd?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <span className="text-5xl" style={{ color: '#374151' }}>📋</span>
      <p className="text-lg font-bold text-white">No practice stats yet</p>
      <p className="text-sm" style={{ color: '#6B7280' }}>Enter a practice session to get started</p>
      {onAdd && (
        <button onClick={onAdd} className="mt-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white"
                style={{ background: '#10B981' }}>
          + Enter Practice
        </button>
      )}
    </div>
  )
}

function PageLoading() {
  return (
    <div className="flex items-center justify-center min-h-96">
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
           style={{ borderColor: '#10B981', borderTopColor: 'transparent' }} />
    </div>
  )
}
