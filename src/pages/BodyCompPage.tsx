import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { useTeamInBody } from '../hooks/useTeamAthletics'
import AddInBodyTestModal from '../components/AddInBodyTestModal'
import type { InBodyTest } from '../types'

const TEAM_ID = 'ves-basketball'

function fmt1(n: number | null | undefined) { return n == null ? '—' : n.toFixed(1) }
function fmt2(n: number | null | undefined) { return n == null ? '—' : n.toFixed(2) }
const localDay = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`)

function shortDate(iso: string) {
  return localDay(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
}

// ── Color helpers ─────────────────────────────────────────────────────────────
function bfColor(pct: number): string {
  if (pct <= 10) return '#34D399'
  if (pct <= 15) return '#10B981'
  if (pct <= 20) return '#F59E0B'
  return '#EF4444'
}
function ecwColor(ratio: number): string {
  if (ratio <= 0.380) return '#34D399'
  if (ratio <= 0.390) return '#F59E0B'
  return '#EF4444'
}
function segColor(pct: number): string {
  if (pct >= 100) return '#34D399'
  if (pct >= 85)  return '#F59E0B'
  return '#EF4444'
}

// ── Stat Cell ─────────────────────────────────────────────────────────────────
function StatCell({ label, value, unit, color }: { label: string; value: string; unit?: string; color?: string }) {
  return (
    <div className="rounded p-3 text-center" style={{ background: 'var(--bg-raised)' }}>
      <div className="text-xs font-bold tracking-wider mb-1" style={{ color: 'var(--text-dim)' }}>{label}</div>
      <div className="text-lg font-black" style={{ color: color ?? 'var(--text)' }}>{value}</div>
      {unit && <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{unit}</div>}
    </div>
  )
}

// ── Segmental bar ─────────────────────────────────────────────────────────────
function SegBar({ label, pct }: { label: string; pct: number }) {
  const color = segColor(pct)
  const width = Math.min(pct, 150)  // cap at 150% for display
  return (
    <div>
      <div className="flex justify-between mb-0.5">
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</span>
        <span className="text-xs font-bold" style={{ color }}>{fmt1(pct)}%</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
        <div className="h-full rounded-full transition-all"
             style={{ width: `${Math.min(width / 1.5, 100)}%`, background: color }} />
      </div>
    </div>
  )
}

// ── Test Detail Modal ─────────────────────────────────────────────────────────
function TestDetailModal({ test, playerName, onClose }: {
  test: InBodyTest; playerName: string; onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.75)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>
        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between"
             style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="font-black text-[color:var(--text)] text-lg">{playerName}</div>
            <div className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>
              {localDay(test.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
          </div>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">
          {/* Key metrics */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>KEY METRICS</p>
            <div className="grid grid-cols-3 gap-2">
              <StatCell label="WEIGHT" value={fmt1(test.weight)} unit="lbs" />
              <StatCell label="SMM" value={fmt1(test.skeletalMuscleMass)} unit="lbs" />
              <StatCell label="BODY FAT" value={`${fmt1(test.pbf)}%`} unit="" color={bfColor(test.pbf)} />
              <StatCell label="FAT MASS" value={fmt1(test.bodyFatMass)} unit="lbs" />
              <StatCell label="LEAN MASS" value={fmt1(test.leanBodyMass)} unit="lbs" />
              <StatCell label="BMI" value={fmt2(test.bmi)} />
            </div>
          </div>

          {/* Hydration & metabolism */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>HYDRATION & METABOLISM</p>
            <div className="grid grid-cols-2 gap-2">
              <StatCell label="ECW/TBW" value={test.ecwTbwRatio == null ? '—' : test.ecwTbwRatio.toFixed(3)}
                        color={ecwColor(test.ecwTbwRatio)} />
              <StatCell label="BMR" value={`${test.basalMetabolicRate}`} unit="kcal" />
              <StatCell label="VISCERAL FAT" value={`${test.visceralFatLevel}`}
                        color={test.visceralFatLevel <= 9 ? '#34D399' : test.visceralFatLevel <= 12 ? '#F59E0B' : '#EF4444'} />
              <StatCell label="SMI" value={fmt2(test.smi)} unit="kg/m²" />
            </div>
          </div>

          {/* Segmental */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-3" style={{ color: 'var(--text-dim)' }}>SEGMENTAL LEAN MASS (% of norm)</p>
            <div className="rounded p-4 space-y-3" style={{ background: 'var(--bg-raised)' }}>
              <SegBar label="Right Arm" pct={test.rightArm.percentage} />
              <SegBar label="Left Arm"  pct={test.leftArm.percentage} />
              <SegBar label="Trunk"     pct={test.trunk.percentage} />
              <SegBar label="Right Leg" pct={test.rightLeg.percentage} />
              <SegBar label="Left Leg"  pct={test.leftLeg.percentage} />
            </div>
          </div>

          {/* Balance */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>BILATERAL BALANCE</p>
            <div className="grid grid-cols-2 gap-2">
              <StatCell label="ARM BALANCE"
                        value={test.rightArm.mass > 0 ? `${fmt1(test.leftArm.mass / test.rightArm.mass * 100)}%` : '—'}
                        color={Math.abs(test.leftArm.mass / (test.rightArm.mass || 1) * 100 - 100) <= 5 ? '#34D399' : '#F59E0B'} />
              <StatCell label="LEG BALANCE"
                        value={test.rightLeg.mass > 0 ? `${fmt1(test.leftLeg.mass / test.rightLeg.mass * 100)}%` : '—'}
                        color={Math.abs(test.leftLeg.mass / (test.rightLeg.mass || 1) * 100 - 100) <= 5 ? '#34D399' : '#F59E0B'} />
            </div>
          </div>

          {test.notes && (
            <div className="rounded p-3" style={{ background: 'var(--bg-raised)' }}>
              <div className="text-xs font-bold tracking-wider mb-1" style={{ color: 'var(--text-dim)' }}>NOTES</div>
              <p className="text-sm text-[color:var(--text)]">{test.notes}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="w-full py-3 rounded text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Close</button>
        </div>
      </div>
    </div>
  )
}

// ── Test Row ──────────────────────────────────────────────────────────────────
function TestRow({ test, playerName, onClick }: {
  test: InBodyTest; playerName: string; onClick: () => void
}) {
  return (
    <button onClick={onClick}
            className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors border-b"
            style={{ borderColor: 'var(--border)' }}>
      <div className="w-12 shrink-0 text-center">
        <div className="text-xs font-bold text-[color:var(--text)]">{shortDate(test.date).split(' ')[1].replace(',', '')}</div>
        <div className="text-xs" style={{ color: 'var(--text-dim)' }}>{shortDate(test.date).split(' ')[0]}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-[color:var(--text)] truncate">{playerName}</div>
        <div className="flex gap-3 mt-0.5 flex-wrap">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{fmt1(test.weight)} lbs</span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>SMM {fmt1(test.skeletalMuscleMass)} lbs</span>
          <span className="text-xs font-bold" style={{ color: bfColor(test.pbf) }}>{fmt1(test.pbf)}% BF</span>
        </div>
      </div>
      <span className="text-lg shrink-0" style={{ color: '#9CA3AF' }}>›</span>
    </button>
  )
}

// ── Team Summary ──────────────────────────────────────────────────────────────
function TeamSummary({ tests }: { tests: InBodyTest[] }) {
  const byPlayer = new Map<string, InBodyTest>()
  for (const t of [...tests].sort((a, b) => b.date.localeCompare(a.date))) {
    if (!byPlayer.has(t.playerId)) byPlayer.set(t.playerId, t)
  }
  const latests = [...byPlayer.values()]
  if (!latests.length) return null

  const avgSMM = latests.reduce((n, t) => n + t.skeletalMuscleMass, 0) / latests.length
  const avgBF  = latests.reduce((n, t) => n + t.pbf, 0) / latests.length
  const avgWt  = latests.reduce((n, t) => n + t.weight, 0) / latests.length

  return (
    <div className="grid grid-cols-3 gap-3 mb-5">
      <div className="rounded p-3 text-center" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="text-xs font-bold tracking-wider mb-1" style={{ color: 'var(--text-dim)' }}>AVG WEIGHT</div>
        <div className="text-lg font-black text-[color:var(--text)]">{fmt1(avgWt)}</div>
        <div className="text-xs" style={{ color: 'var(--text-dim)' }}>lbs</div>
      </div>
      <div className="rounded p-3 text-center" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="text-xs font-bold tracking-wider mb-1" style={{ color: 'var(--text-dim)' }}>AVG SMM</div>
        <div className="text-lg font-black text-[color:var(--text)]">{fmt1(avgSMM)}</div>
        <div className="text-xs" style={{ color: 'var(--text-dim)' }}>lbs</div>
      </div>
      <div className="rounded p-3 text-center" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="text-xs font-bold tracking-wider mb-1" style={{ color: 'var(--text-dim)' }}>AVG BODY FAT</div>
        <div className="text-lg font-black" style={{ color: bfColor(avgBF) }}>{fmt1(avgBF)}%</div>
        <div className="text-xs" style={{ color: 'var(--text-dim)' }}>{latests.length} players</div>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function BodyCompPage() {
  const { currentUser } = useAuth()
  const teamId   = currentUser?.teamId ?? TEAM_ID
  const canStaff = currentUser ? isStaff(currentUser.role) : false
  const myId     = currentUser?.linkedPlayerId

  const { tests, players, isLoading, error, reload } = useTeamInBody(teamId, canStaff ? undefined : myId)
  const [selected, setSelected] = useState<InBodyTest | null>(null)
  const [showAdd, setShowAdd]   = useState(false)

  if (isLoading) return <PageLoading />
  if (error) return <ErrorState msg={error} onRetry={reload} />

  return (
    <div className="max-w-4xl mx-auto" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, paddingTop: 12 }}>BODY COMPOSITION</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>InBody test history</p>
        </div>
        {canStaff && (
          <button onClick={() => setShowAdd(true)}
                  className="px-4 py-2 rounded text-sm font-semibold text-white"
                  style={{ background: '#3B82F6' }}>
            + Add Test
          </button>
        )}
      </div>

      {tests.length === 0 ? (
        <EmptyState onAdd={canStaff ? () => setShowAdd(true) : undefined} />
      ) : (
        <>
          {canStaff && <TeamSummary tests={tests} />}
          <div className="rounded overflow-hidden"
               style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <div className="px-4 py-3 border-b flex items-center justify-between"
                 style={{ borderColor: 'var(--border)' }}>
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
        <AddInBodyTestModal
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
      <span className="text-5xl" style={{ color: '#9CA3AF' }}>📏</span>
      <p className="text-lg font-bold text-[color:var(--text)]">No InBody tests yet</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>Record body composition data from InBody scans</p>
      {onAdd && (
        <button onClick={onAdd} className="mt-2 px-5 py-2.5 rounded text-sm font-bold text-white"
                style={{ background: '#3B82F6' }}>+ Add Test</button>
      )}
    </div>
  )
}
function PageLoading() {
  return (
    <div className="flex items-center justify-center min-h-96">
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
           style={{ borderColor: '#3B82F6', borderTopColor: 'transparent' }} />
    </div>
  )
}
function ErrorState({ msg, onRetry }: { msg: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-96 gap-4">
      <span className="text-4xl">⚠️</span>
      <p className="font-bold text-[color:var(--text)]">Could not load tests</p>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>{msg}</p>
      <button onClick={onRetry} className="px-4 py-2 rounded text-sm font-semibold text-white"
              style={{ background: '#3B82F6' }}>Retry</button>
    </div>
  )
}
