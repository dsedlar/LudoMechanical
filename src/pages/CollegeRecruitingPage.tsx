import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import type { CollegeTarget, CollegeDivision, CollegeInterestType, Player } from '../types'
import { DIVISION_COLOR } from '../types'
import { useCollegeTargets, TARGETS_CHANGED } from '../hooks/useCollegeTargets'
import AddCollegeModal from '../components/AddCollegeModal'

const TEAM_ID = 'ves-basketball'

function acceptColor(rate: number) {
  if (rate <= 0.15) return '#EF4444'
  if (rate <= 0.40) return '#F59E0B'
  return '#10B981'
}

// ─── Status chip ──────────────────────────────────────────────────────────────
function StatusChip({ label, active, color, onClick }: {
  label: string; active: boolean; color: string
  onClick?: () => void
}) {
  return (
    <button onClick={onClick} disabled={!onClick}
            className="px-2 py-0.5 rounded-full text-xs font-bold"
            style={{
              background: active ? color + '22' : 'var(--border)',
              color: active ? color : '#4B5563',
              border: `1px solid ${active ? color : 'transparent'}`,
              cursor: onClick ? 'pointer' : 'default',
            }}>
      {label}
    </button>
  )
}

// ─── College Target Card ──────────────────────────────────────────────────────
function CollegeCard({ target, canEdit }: { target: CollegeTarget; canEdit: boolean }) {
  const divColor = DIVISION_COLOR[target.division]

  const FIELD_COL: Record<string, string> = {
    offerReceived: 'offer_received',
    officialVisit: 'official_visit',
    contacted:     'contacted',
    responded:     'responded',
  }

  async function toggle(field: 'offerReceived' | 'officialVisit' | 'contacted' | 'responded') {
    if (!canEdit) return
    await supabase.from('college_targets')
      .update({ [FIELD_COL[field]]: !target[field] })
      .eq('id', target.id)
    window.dispatchEvent(new Event(TARGETS_CHANGED))
  }

  return (
    <div className="rounded p-4 space-y-3" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded-full text-xs font-black"
                  style={{ background: divColor + '22', color: divColor }}>
              {target.division}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                  style={{
                    background: target.interestType === 'Pursuing' ? '#3B82F622' : '#10B98122',
                    color: target.interestType === 'Pursuing' ? '#3B82F6' : '#10B981',
                  }}>
              {target.interestType}
            </span>
          </div>
          <p className="text-base font-black text-[color:var(--text)] mt-1 leading-tight">{target.school}</p>
          {(target.city || target.state) && (
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
              {[target.city, target.state].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
      </div>

      {/* Academic stats */}
      {(target.acceptanceRate != null || target.avgSAT != null || target.avgACT != null) && (
        <div className="flex gap-4">
          {target.acceptanceRate != null && (
            <div>
              <p className="text-sm font-black" style={{ color: acceptColor(target.acceptanceRate) }}>
                {Math.round(target.acceptanceRate * 100)}%
              </p>
              <p className="text-xs" style={{ color: 'var(--text-dim)' }}>Accept</p>
            </div>
          )}
          {target.avgSAT != null && (
            <div>
              <p className="text-sm font-black text-[color:var(--text)]">{Math.round(target.avgSAT)}</p>
              <p className="text-xs" style={{ color: 'var(--text-dim)' }}>Avg SAT</p>
            </div>
          )}
          {target.avgACT != null && (
            <div>
              <p className="text-sm font-black text-[color:var(--text)]">{Math.round(target.avgACT)}</p>
              <p className="text-xs" style={{ color: 'var(--text-dim)' }}>Avg ACT</p>
            </div>
          )}
        </div>
      )}

      {/* Status chips */}
      <div className="flex flex-wrap gap-1.5">
        <StatusChip label="Offer" active={target.offerReceived} color="#F59E0B"
                    onClick={canEdit ? () => toggle('offerReceived') : undefined} />
        <StatusChip label="Visit" active={target.officialVisit} color="#8B5CF6"
                    onClick={canEdit ? () => toggle('officialVisit') : undefined} />
        <StatusChip label="Contacted" active={target.contacted} color="#3B82F6"
                    onClick={canEdit ? () => toggle('contacted') : undefined} />
        <StatusChip label="Responded" active={target.responded} color="#10B981"
                    onClick={canEdit ? () => toggle('responded') : undefined} />
      </div>

      {/* Coach / Notes */}
      {target.coachName && (
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          <span style={{ color: 'var(--text-dim)' }}>Coach: </span>{target.coachName}
        </p>
      )}
      {target.notes && (
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{target.notes}</p>
      )}
    </div>
  )
}

// ─── Player Board (single player's targets) ──────────────────────────────────
function PlayerBoard({ playerName, targets, canEdit, teamId, playerId, players, canAdd }: {
  playerName: string
  targets: CollegeTarget[]
  canEdit: boolean
  teamId: string
  playerId: string
  players: Player[]
  canAdd: boolean
}) {
  const [tab, setTab] = useState<CollegeInterestType>('Pursuing')
  const [showAdd, setShowAdd] = useState(false)

  const filtered = targets.filter(t => t.interestType === tab)
  const pursuingCount = targets.filter(t => t.interestType === 'Pursuing').length
  const interestedCount = targets.filter(t => t.interestType === 'Interested').length
  const hasOffer = targets.some(t => t.offerReceived)

  return (
    <div className="space-y-4">
      {/* Player header (staff view) */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-lg font-black text-[color:var(--text)]">{playerName}</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
            {pursuingCount} Pursuing · {interestedCount} Interested
            {hasOffer && <span className="ml-2" style={{ color: '#F59E0B' }}>🏆 Offer</span>}
          </p>
        </div>
        {canAdd && (
          <button onClick={() => setShowAdd(true)}
                  className="px-3 py-2 rounded text-sm font-bold text-white"
                  style={{ background: '#B20000' }}>
            + Add
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded" style={{ background: 'var(--bg-raised)' }}>
        {(['Pursuing', 'Interested'] as CollegeInterestType[]).map(t => (
          <button key={t} onClick={() => setTab(t)}
                  className="flex-1 py-2 rounded text-sm font-bold transition-colors"
                  style={{
                    background: tab === t ? 'var(--bg-card)' : 'transparent',
                    color: tab === t ? 'var(--text)' : 'var(--text-dim)',
                  }}>
            {t} ({t === 'Pursuing' ? pursuingCount : interestedCount})
          </button>
        ))}
      </div>

      {/* Cards */}
      {filtered.length === 0 ? (
        <div className="text-center py-10" style={{ color: '#4B5563' }}>
          <p className="text-2xl mb-2">🎓</p>
          <p className="text-sm">No {tab.toLowerCase()} schools yet</p>
          {canAdd && (
            <button onClick={() => setShowAdd(true)}
                    className="mt-3 px-4 py-2 rounded text-sm font-semibold text-white"
                    style={{ background: '#B20000' }}>
              Add First School
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(t => (
            <CollegeCard key={t.id} target={t} canEdit={canEdit} />
          ))}
        </div>
      )}

      {showAdd && (
        <AddCollegeModal
          teamId={teamId}
          playerId={playerId}
          players={players}
          onSaved={() => { setShowAdd(false); window.dispatchEvent(new Event(TARGETS_CHANGED)) }}
          onClose={() => setShowAdd(false)}
        />
      )}
    </div>
  )
}

// ─── Team Overview (staff) ────────────────────────────────────────────────────
function TeamOverview({ targets, players, teamId }: {
  targets: CollegeTarget[]
  players: Player[]
  teamId: string
}) {
  const [showAdd, setShowAdd] = useState(false)
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null)

  // Group by player
  const playerMap: Record<string, { player: Player; targets: CollegeTarget[] }> = {}
  for (const p of players) {
    playerMap[p.id] = { player: p, targets: [] }
  }
  for (const t of targets) {
    if (playerMap[t.playerId]) {
      playerMap[t.playerId].targets.push(t)
    }
  }
  const activePlayers = Object.values(playerMap)
    .filter(({ player, targets: ts }) => player.isActive && ts.length > 0)
    .sort((a, b) => a.player.name.localeCompare(b.player.name))
  const noActivity = players.filter(p => p.isActive && p.pursuingCollege && (!playerMap[p.id] || playerMap[p.id].targets.length === 0))

  if (selectedPlayer) {
    const entry = playerMap[selectedPlayer]
    if (!entry) return null
    return (
      <div className="space-y-4">
        <button onClick={() => setSelectedPlayer(null)} className="text-xs font-semibold flex items-center gap-1"
                style={{ color: '#3B82F6' }}>
          ← All Players
        </button>
        <PlayerBoard
          playerName={entry.player.name}
          targets={entry.targets}
          canEdit
          teamId={teamId}
          playerId={selectedPlayer}
          players={players}
          canAdd
        />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-3">
        <SummaryCard label="Schools" value={String(targets.length)} color="#3B82F6" />
        <SummaryCard label="Offers" value={String(targets.filter(t => t.offerReceived).length)} color="#F59E0B" />
        <SummaryCard label="Players" value={String(activePlayers.length)} color="#10B981" />
      </div>

      {/* Add button */}
      <button onClick={() => setShowAdd(true)}
              className="w-full py-3 rounded text-sm font-bold text-white"
              style={{ background: '#B20000' }}>
        + Add School
      </button>

      {/* Player rows */}
      {activePlayers.length === 0 ? (
        <div className="text-center py-8" style={{ color: '#4B5563' }}>
          <p className="text-2xl mb-2">🎓</p>
          <p className="text-sm">No recruiting data yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {activePlayers.map(({ player, targets: ts }) => {
            const offers = ts.filter(t => t.offerReceived).length
            const divCounts: Partial<Record<CollegeDivision, number>> = {}
            for (const t of ts) divCounts[t.division] = (divCounts[t.division] ?? 0) + 1
            return (
              <button key={player.id} onClick={() => setSelectedPlayer(player.id)}
                      className="w-full text-left p-4 rounded"
                      style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-black text-[color:var(--text)]">#{player.number} {player.name}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(divCounts).map(([div, cnt]) => (
                        <span key={div} className="px-1.5 py-0.5 rounded text-xs font-bold"
                              style={{ background: DIVISION_COLOR[div as CollegeDivision] + '22',
                                       color: DIVISION_COLOR[div as CollegeDivision] }}>
                          {cnt} {div}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    {offers > 0 && (
                      <p className="text-xs font-black" style={{ color: '#F59E0B' }}>
                        {offers} Offer{offers > 1 ? 's' : ''}
                      </p>
                    )}
                    <p className="text-xs" style={{ color: 'var(--text-dim)' }}>{ts.length} schools →</p>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Players pursuing college but no data yet */}
      {noActivity.length > 0 && (
        <div>
          <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>PURSUING — NO DATA YET</p>
          <div className="flex flex-wrap gap-2">
            {noActivity.map(p => (
              <button key={p.id} onClick={() => setSelectedPlayer(p.id)}
                      className="px-3 py-1.5 rounded text-xs font-bold text-[color:var(--text)]"
                      style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}>
                #{p.number} {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {showAdd && (
        <AddCollegeModal
          teamId={teamId}
          players={players.filter(p => p.isActive)}
          onSaved={() => { setShowAdd(false); window.dispatchEvent(new Event(TARGETS_CHANGED)) }}
          onClose={() => setShowAdd(false)}
        />
      )}
    </div>
  )
}

function SummaryCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="p-3 rounded text-center" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <p className="text-xl font-black" style={{ color }}>{value}</p>
      <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{label}</p>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function CollegeRecruitingPage() {
  const { currentUser } = useAuth()
  const teamId = currentUser?.teamId ?? TEAM_ID
  const staff = isStaff(currentUser?.role ?? 'player')
  const myPlayerId = currentUser?.linkedPlayerId

  const filterPlayerId = staff ? undefined : myPlayerId
  const { targets, isLoading } = useCollegeTargets(teamId, filterPlayerId)

  const [players, setPlayers] = useState<Player[]>([])
  useEffect(() => {
    if (!staff) return
    supabase.from('players').select('id,name,jersey,is_active,is_alumni,pursuing_college').eq('team_id', teamId).order('name')
      .then(({ data }) => setPlayers((data ?? []).map(p => ({
        id: p.id, name: p.name, number: p.jersey ?? '', isActive: p.is_active && !p.is_alumni, pursuingCollege: p.pursuing_college,
      }) as Player)))
  }, [staff, teamId])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="w-6 h-6 border-2 rounded-full animate-spin"
             style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
      </div>
    )
  }

  if (staff) {
    // Staff sees team-wide overview
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
        <div>
          <h1 className="text-2xl font-black text-[color:var(--text)]">College Recruiting</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-dim)' }}>Team recruiting overview</p>
        </div>
        <TeamOverview targets={targets} players={players} teamId={teamId} />
      </div>
    )
  }

  // Player sees their own board
  if (!myPlayerId) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <p className="text-sm" style={{ color: 'var(--text-dim)' }}>No player linked to your account.</p>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      <div>
        <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, paddingTop: 12 }}>COLLEGE RECRUITING</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-dim)' }}>Your recruiting board</p>
      </div>
      <PlayerBoard
        playerName="My Board"
        targets={targets}
        canEdit
        teamId={teamId}
        playerId={myPlayerId}
        players={[]}
        canAdd
      />
    </div>
  )
}
