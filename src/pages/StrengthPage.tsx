import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { useTeamBaseline, buildBaselineLeaderboard } from '../hooks/useTeamAthletics'
import AddBaselineTestModal from '../components/AddBaselineTestModal'
import type { BaselineTest, Player } from '../types'

const TEAM_ID = 'ves-basketball'

function fmt1(n?: number) { return n != null ? n.toFixed(1) : '—' }
function fmt2(n?: number) { return n != null ? n.toFixed(2) : '—' }
function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
}

// ── Metric color helpers ───────────────────────────────────────────────────────
function vertColor(v?: number): string {
  if (!v) return 'var(--text-muted)'
  if (v >= 36) return '#34D399'
  if (v >= 30) return '#F59E0B'
  return '#EF4444'
}
function sprintColor(s?: number): string {
  if (!s) return 'var(--text-muted)'
  if (s <= 1.55) return '#34D399'
  if (s <= 1.70) return '#F59E0B'
  return '#EF4444'
}

// ── Stat Cell ─────────────────────────────────────────────────────────────────
function StatCell({ label, value, unit, color }: { label: string; value: string; unit?: string; color?: string }) {
  return (
    <div className="rounded p-3 text-center" style={{ background: 'var(--bg-raised)' }}>
      <div className="text-xs font-bold tracking-wider mb-1" style={{ color: 'var(--text-dim)' }}>{label}</div>
      <div className="text-lg font-black" style={{ color: color ?? '#fff' }}>{value}</div>
      {unit && <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{unit}</div>}
    </div>
  )
}

// ── Test Detail Modal ─────────────────────────────────────────────────────────
function TestDetailModal({ test, playerName, onClose }: {
  test: BaselineTest; playerName: string; onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.75)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>
        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between"
             style={{ borderColor: '#0C1D34' }}>
          <div>
            <div className="font-black text-white text-lg">{playerName}</div>
            <div className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>
              {new Date(test.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
              {test.season ? ` · ${test.season}` : ''}
            </div>
          </div>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="px-5 py-5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <StatCell label="VERTICAL" value={fmt1(test.vertical)} unit="inches"
                      color={vertColor(test.vertical)} />
            <StatCell label="BENCH MAX" value={test.maxBench ? `${test.maxBench}` : '—'} unit="lbs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <StatCell label="STATIC 10-YD" value={fmt2(test.static10)} unit="sec"
                      color={sprintColor(test.static10)} />
            <StatCell label="FLYING 10-YD" value={fmt2(test.fly10)} unit="sec"
                      color={sprintColor(test.fly10)} />
          </div>
          {test.notes && (
            <div className="rounded p-3" style={{ background: 'var(--bg-raised)' }}>
              <div className="text-xs font-bold tracking-wider mb-1" style={{ color: 'var(--text-dim)' }}>NOTES</div>
              <p className="text-sm text-white">{test.notes}</p>
            </div>
          )}
        </div>

        <div className="px-5 pb-5">
          <button onClick={onClose} className="w-full py-3 rounded text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Close</button>
        </div>
      </div>
    </div>
  )
}

// ── Test Row ──────────────────────────────────────────────────────────────────
function TestRow({ test, playerName, onClick }: {
  test: BaselineTest; playerName: string; onClick: () => void
}) {
  return (
    <button onClick={onClick}
            className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors border-b"
            style={{ borderColor: '#0C1D34' }}>
      <div className="w-12 shrink-0 text-center">
        <div className="text-xs font-bold text-white">{shortDate(test.date).split(' ')[1]}</div>
        <div className="text-xs" style={{ color: 'var(--text-dim)' }}>{shortDate(test.date).split(' ')[0]}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-white truncate">{playerName}</div>
        <div className="flex gap-3 mt-0.5 flex-wrap">
          {test.vertical != null && (
            <span className="text-xs font-bold" style={{ color: vertColor(test.vertical) }}>
              ↑ {fmt1(test.vertical)}"
            </span>
          )}
          {test.maxBench != null && (
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Bench {test.maxBench} lbs</span>
          )}
          {test.static10 != null && (
            <span className="text-xs font-bold" style={{ color: sprintColor(test.static10) }}>
              {fmt2(test.static10)}s
            </span>
          )}
        </div>
      </div>
      <span className="text-lg shrink-0" style={{ color: '#132340' }}>›</span>
    </button>
  )
}

// ── Team Leaderboard ──────────────────────────────────────────────────────────
function TeamLeaderboard({ tests, players }: { tests: BaselineTest[]; players: Map<string, Player> }) {
  const board = buildBaselineLeaderboard(tests)
  if (!board.length) return null
  const getName = (id: string) => players.get(id)?.name ?? id.slice(0, 8)

  return (
    <div className="rounded overflow-hidden mb-5"
         style={{ background: 'var(--bg-card)', border: '1px solid #0C1D34' }}>
      <div className="px-4 py-3 border-b" style={{ borderColor: '#0C1D34' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>
          VERTICAL LEADERBOARD
        </span>
      </div>
      {board.slice(0, 10).map((entry, i) => (
        <div key={entry.playerId}
             className="flex items-center gap-3 px-4 py-3 border-b last:border-b-0"
             style={{ borderColor: '#0C1D34' }}>
          <span className="text-sm font-black w-5 text-center"
                style={{ color: i < 3 ? '#B20000' : '#132340' }}>{i + 1}</span>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-white truncate">{getName(entry.playerId)}</div>
            <div className="flex gap-3 mt-0.5">
              {entry.latest.maxBench != null && (
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Bench {entry.latest.maxBench} lbs</span>
              )}
              {entry.latest.static10 != null && (
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  10yd {fmt2(entry.latest.static10)}s
                </span>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-lg font-black" style={{ color: vertColor(entry.latest.vertical) }}>
              {fmt1(entry.latest.vertical)}"
            </div>
            <div className="text-xs" style={{ color: 'var(--text-dim)' }}>vertical</div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function StrengthPage() {
  const { currentUser } = useAuth()
  const teamId   = currentUser?.teamId ?? TEAM_ID
  const canStaff = currentUser ? isStaff(currentUser.role) : false
  const myId     = currentUser?.linkedPlayerId

  const { tests, players, isLoading, error, reload } = useTeamBaseline(teamId, canStaff ? undefined : myId)
  const [selected, setSelected] = useState<BaselineTest | null>(null)
  const [showAdd, setShowAdd]   = useState(false)

  if (isLoading) return <PageLoading />
  if (error) return <ErrorState msg={error} onRetry={reload} />

  return (
    <div className="max-w-4xl mx-auto" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, paddingTop: 12 }}>STRENGTH &amp; TESTING</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>{tests.length} tests recorded</p>
        </div>
        {canStaff && (
          <button onClick={() => setShowAdd(true)}
                  className="px-4 py-2 rounded text-sm font-semibold text-white"
                  style={{ background: '#B20000' }}>
            + Add Test
          </button>
        )}
      </div>

      {tests.length === 0 ? (
        <EmptyState onAdd={canStaff ? () => setShowAdd(true) : undefined} />
      ) : (
        <>
          {canStaff && <TeamLeaderboard tests={tests} players={players} />}

          <div className="rounded overflow-hidden"
               style={{ background: 'var(--bg-card)', border: '1px solid #0C1D34' }}>
            <div className="px-4 py-3 border-b flex items-center justify-between"
                 style={{ borderColor: '#0C1D34' }}>
              <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>TEST LOG</span>
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{tests.length} records</span>
            </div>
            {tests.map(t => (
              <TestRow key={t.id} test={t}
                       playerName={players.get(t.playerId)?.name ?? 'Unknown'}
                       onClick={() => setSelected(t)} />
            ))}
          </div>
        </>
      )}

      {selected && (
        <TestDetailModal test={selected}
                         playerName={players.get(selected.playerId)?.name ?? 'Unknown'}
                         onClose={() => setSelected(null)} />
      )}
      {showAdd && (
        <AddBaselineTestModal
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
      <span className="text-5xl" style={{ color: '#132340' }}>💪</span>
      <p className="text-lg font-bold text-white">No athletic tests yet</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>Record vertical jump, bench max, and sprint times</p>
      {onAdd && (
        <button onClick={onAdd} className="mt-2 px-5 py-2.5 rounded text-sm font-bold text-white"
                style={{ background: '#B20000' }}>+ Add Test</button>
      )}
    </div>
  )
}
function PageLoading() {
  return (
    <div className="flex items-center justify-center min-h-96">
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
           style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
    </div>
  )
}
function ErrorState({ msg, onRetry }: { msg: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-96 gap-4">
      <span className="text-4xl">⚠️</span>
      <p className="font-bold text-white">Could not load tests</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>{msg}</p>
      <button onClick={onRetry} className="px-4 py-2 rounded text-sm font-semibold text-white"
              style={{ background: '#B20000' }}>Retry</button>
    </div>
  )
}
