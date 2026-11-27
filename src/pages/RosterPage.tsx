import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import AddPlayerModal from '../components/AddPlayerModal'
import type { Player } from '../types'

const TEAM_ID = 'ves-basketball'

// ─── Position color helper ────────────────────────────────────────────────────
function posColor(pos: string): string {
  const p = pos.toUpperCase()
  if (p.includes('G'))  return '#3B82F6'
  if (p.includes('F'))  return '#10B981'
  if (p.includes('C'))  return '#8B5CF6'
  return 'var(--text-dim)'
}

// ─── Class year → grade label ─────────────────────────────────────────────────
function gradeLabel(classYear: string): string {
  if (!classYear) return ''
  const yr = classYear.replace(/\D/g, '')
  if (!yr) return classYear
  const labels: Record<string, string> = {
    '9': 'Fr', '10': 'So', '11': 'Jr', '12': 'Sr'
  }
  return labels[yr] ?? classYear
}

// ─── Player Card ──────────────────────────────────────────────────────────────
function PlayerCard({ player, onClick }: { player: Player; onClick: () => void }) {
  const initials = player.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  const hasCollege = !!player.collegeDestination

  return (
    <button onClick={onClick}
            className="w-full text-left rounded overflow-hidden hover:scale-[1.01] transition-transform"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
      {/* Jersey hero strip */}
      <div className="flex items-center px-4 pt-4 pb-3 gap-3">
        {/* Jersey number */}
        <div className="shrink-0 w-14 text-center">
          <div className="text-3xl font-black leading-none" style={{ color: '#B20000', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>
            {player.number ? `#${player.number}` : '—'}
          </div>
        </div>

        {/* Avatar */}
        <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 overflow-hidden"
             style={{ background: 'var(--bg-raised)' }}>
          {player.profilePhotoURL
            ? <img src={player.profilePhotoURL} alt={player.name} className="w-full h-full object-cover" />
            : <span className="text-sm font-bold" style={{ color: '#B20000' }}>{initials}</span>
          }
        </div>

        {/* Name + position */}
        <div className="flex-1 min-w-0">
          <p className="font-black text-sm truncate" style={{ color: 'var(--text)' }}>{player.name}</p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            {player.position && (
              <span className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: posColor(player.position) + '22', color: posColor(player.position) }}>
                {player.position}
              </span>
            )}
            {player.classYear && (
              <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>
                {gradeLabel(player.classYear)}
              </span>
            )}
            {player.height && (
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{player.height}</span>
            )}
          </div>
        </div>
      </div>

      {/* College destination */}
      {hasCollege && (
        <div className="mx-3 mb-3 px-3 py-1.5 rounded flex items-center gap-2"
             style={{ background: '#10B98112', border: '1px solid #10B98130' }}>
          <span className="text-xs">🎓</span>
          <span className="text-xs font-semibold truncate" style={{ color: '#34D399' }}>
            {player.collegeDestination}
          </span>
        </div>
      )}
    </button>
  )
}

// ─── Player Profile Modal ─────────────────────────────────────────────────────
function PlayerProfileModal({ player, canEdit, onClose }: {
  player: Player
  canEdit: boolean
  onClose: () => void
}) {
  const navigate   = useNavigate()
  const initials   = player.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()

  const bio: { label: string; value: string }[] = [
    player.position     && { label: 'Position',   value: player.position },
    player.height       && { label: 'Height',      value: player.height },
    player.weight       && { label: 'Weight',      value: `${player.weight} lbs` },
    player.classYear    && { label: 'Class',        value: player.classYear },
    player.graduationYear && { label: 'Grad Year',  value: String(player.graduationYear) },
    player.dob          && { label: 'Birthday',    value: new Date(player.dob).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) },
    player.activeSeasons?.length > 0 && { label: 'Seasons', value: player.activeSeasons.join(', ') },
  ].filter(Boolean) as { label: string; value: string }[]

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-sm max-h-[90vh] overflow-y-auto rounded-t-xl sm:rounded"
           style={{ background: 'var(--bg-card)' }}>

        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-10 h-1 rounded-full" style={{ background: 'var(--border)' }} />
        </div>

        <div className="px-5 pb-6 pt-4 space-y-4">
          {/* Header */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded flex items-center justify-center shrink-0 overflow-hidden"
                 style={{ background: 'var(--bg-raised)' }}>
              {player.profilePhotoURL
                ? <img src={player.profilePhotoURL} alt={player.name} className="w-full h-full object-cover" />
                : <span className="text-xl font-black" style={{ color: '#B20000' }}>{initials}</span>
              }
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-black leading-tight" style={{ color: 'var(--text)' }}>{player.name}</h2>
              <div className="text-3xl font-black leading-tight" style={{ color: '#B20000', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>
                {player.number ? `#${player.number}` : '—'}
              </div>
            </div>
            <button onClick={onClose} className="text-2xl leading-none shrink-0" style={{ color: 'var(--text-dim)' }}>×</button>
          </div>

          {/* College destination */}
          {player.collegeDestination && (
            <div className="rounded px-4 py-3 flex items-center gap-3"
                 style={{ background: '#10B98112', border: '1px solid #10B98130' }}>
              <span className="text-2xl">🎓</span>
              <div>
                <div className="text-xs font-bold tracking-widest" style={{ color: '#10B981' }}>COLLEGE DESTINATION</div>
                <div className="text-sm font-black mt-0.5" style={{ color: 'var(--text)' }}>{player.collegeDestination}</div>
              </div>
            </div>
          )}

          {player.pursuingCollege && !player.collegeDestination && (
            <div className="rounded px-4 py-2.5 flex items-center gap-2"
                 style={{ background: '#3B82F612', border: '1px solid #3B82F630' }}>
              <span className="text-sm">🏀</span>
              <span className="text-xs font-semibold" style={{ color: '#60A5FA' }}>Pursuing college basketball</span>
            </div>
          )}

          {/* Bio grid */}
          {bio.length > 0 && (
            <div className="rounded overflow-hidden" style={{ border: '1px solid var(--border)' }}>
              {bio.map((item, i) => (
                <div key={item.label}
                     className="flex items-center justify-between px-4 py-2.5"
                     style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined, background: i % 2 === 0 ? 'var(--bg-raised)' : 'var(--bg-card)' }}>
                  <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{item.label.toUpperCase()}</span>
                  <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{item.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* View stats button (staff only or self) */}
          {canEdit && (
            <button onClick={() => { onClose(); navigate(`/player/${player.id}`) }}
                    className="w-full py-3 rounded text-sm font-bold text-white"
                    style={{ background: '#B20000' }}>
              View Full Dashboard →
            </button>
          )}

          <button onClick={onClose}
                  className="w-full py-2.5 rounded text-sm font-semibold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function RosterPage() {
  const { currentUser } = useAuth()
  const [players, setPlayers]       = useState<Player[]>([])
  const [isLoading, setLoading]     = useState(true)
  const [search, setSearch]         = useState('')
  const [selectedPlayer, setSelected] = useState<Player | null>(null)
  const [showAdd, setShowAdd]       = useState(false)
  const teamId  = currentUser?.teamId ?? TEAM_ID
  const canEdit = currentUser ? isStaff(currentUser.role) : false

  async function load() {
    setLoading(true)
    const { data, error } = await supabase
      .from('players')
      .select('*')
      .eq('team_id', teamId)
      .eq('is_active', true)
    if (!error && data) {
      const list: Player[] = data
        .map(row => ({
          id:                 row.id,
          teamId:             row.team_id ?? '',
          name:               row.name ?? '',
          number:             row.jersey ?? row.number ?? '',
          position:           row.position ?? '',
          classYear:          row.class_year ?? '',
          height:             row.height ?? '',
          weight:             row.weight ?? '',
          linkedUserId:       row.linked_user_id ?? undefined,
          parentUserIds:      row.parent_user_ids ?? [],
          profilePhotoURL:    row.profile_photo_url ?? undefined,
          isActive:           row.is_active ?? true,
          isAlumni:           row.is_alumni ?? false,
          activeSeasons:      row.active_seasons ?? [],
          collegeDestination: row.college_destination ?? undefined,
          pursuingCollege:    row.pursuing_college ?? false,
        }))
        .sort((a, b) => Number(a.number) - Number(b.number) || a.name.localeCompare(b.name))
      setPlayers(list)
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [teamId])

  const filtered = players.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.number.includes(search) ||
    (p.position ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (p.classYear ?? '').toLowerCase().includes(search.toLowerCase())
  )

  // Group by position for display
  const hasPositions = filtered.some(p => p.position)

  if (isLoading) return <PageLoading />

  return (
    <div className="max-w-4xl mx-auto" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      {/* Page header */}
      <div className="flex items-center justify-between" style={{ padding: '12px 0 8px' }}>
        <div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0 }}>ROSTER</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>
            {players.length} active players
          </p>
        </div>
        {canEdit && (
          <button onClick={() => setShowAdd(true)}
                  className="px-4 py-2 rounded text-sm font-semibold text-white"
                  style={{ background: '#B20000' }}>
            + Add Player
          </button>
        )}
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--text-dim)' }}>🔍</span>
        <input
          type="search"
          placeholder="Search by name, number, position…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 rounded text-sm outline-none"
          style={{ color: 'var(--text)', border: '1px solid var(--border)', background: 'var(--bg-raised)' }}
        />
      </div>

      {/* Stats strip */}
      {players.length > 0 && (
        <div className="flex gap-3 mb-4 overflow-x-auto pb-1">
          {[
            { label: 'Players', value: String(players.length) },
            { label: 'Guards',  value: String(players.filter(p => p.position?.toUpperCase().includes('G')).length) },
            { label: 'Forwards', value: String(players.filter(p => p.position?.toUpperCase().includes('F')).length) },
            { label: 'Centers', value: String(players.filter(p => p.position?.toUpperCase().includes('C')).length) },
            { label: 'College', value: String(players.filter(p => p.collegeDestination).length) },
          ].filter(t => t.label === 'Players' || Number(t.value) > 0).map(t => (
            <div key={t.label} className="shrink-0 rounded px-3 py-2 text-center"
                 style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
              <div className="text-lg font-black" style={{ color: 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{t.value}</div>
              <div className="text-xs font-semibold tracking-wide" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif", letterSpacing: '0.08em', textTransform: 'uppercase' }}>{t.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map(player => (
            <PlayerCard key={player.id} player={player} onClick={() => setSelected(player)} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <span className="text-4xl" style={{ color: '#132340' }}>🔍</span>
          <p className="font-bold" style={{ color: 'var(--text)' }}>No players found</p>
          {search && (
            <button onClick={() => setSearch('')} className="text-sm"
                    style={{ color: '#B20000' }}>Clear search</button>
          )}
        </div>
      )}

      {/* Profile modal */}
      {selectedPlayer && (
        <PlayerProfileModal
          player={selectedPlayer}
          canEdit={canEdit}
          onClose={() => setSelected(null)}
        />
      )}

      {/* Add player modal */}
      {showAdd && (
        <AddPlayerModal
          teamId={teamId}
          onSaved={() => { setShowAdd(false); setLoading(true); load() }}
          onClose={() => setShowAdd(false)}
        />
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
