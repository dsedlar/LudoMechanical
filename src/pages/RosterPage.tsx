import { useEffect, useState } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import AddPlayerModal from '../components/AddPlayerModal'
import type { Player } from '../types'

const TEAM_ID = 'ves-basketball'

export default function RosterPage() {
  const { currentUser } = useAuth()
  const [players, setPlayers]     = useState<Player[]>([])
  const [isLoading, setLoading]   = useState(true)
  const [search, setSearch]       = useState('')
  const [showAdd, setShowAdd]     = useState(false)
  const teamId = currentUser?.teamId ?? TEAM_ID
  const canEdit = currentUser ? isStaff(currentUser.role) : false

  async function load() {
    setLoading(true)
    const q = query(
      collection(db, 'players'),
      where('teamId', '==', teamId),
      where('isActive', '==', true)
    )
    const snap = await getDocs(q)
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }) as Player)
      .sort((a, b) => Number(a.number) - Number(b.number) || a.name.localeCompare(b.name))
    setPlayers(list)
    setLoading(false)
  }

  useEffect(() => { load() }, [teamId])

  const filtered = players.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.number.includes(search) ||
    (p.position ?? '').toLowerCase().includes(search.toLowerCase())
  )

  if (isLoading) return <PageLoading />

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-white">Roster</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>
            {players.length} active players
          </p>
        </div>
        {canEdit && (
          <button onClick={() => setShowAdd(true)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
                  style={{ background: '#BE123C' }}>
            + Add Player
          </button>
        )}
      </div>

      {/* Search */}
      <input
        type="search"
        placeholder="Search by name, number, position…"
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="w-full px-4 py-2.5 rounded-xl text-white text-sm mb-4 outline-none"
        style={{ background: 'var(--bg-raised)' }}
      />

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map(player => (
          <PlayerCard key={player.id} player={player} />
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="text-center py-16" style={{ color: 'var(--text-dim)' }}>
          No players found
        </p>
      )}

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

function PlayerCard({ player }: { player: Player }) {
  const initials = player.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div className="rounded-xl p-4 flex items-center gap-4 cursor-pointer
                    hover:border-[#BE123C] border border-transparent transition-colors"
         style={{ background: 'var(--bg-card)' }}>
      {/* Avatar */}
      <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 overflow-hidden"
           style={{ background: 'var(--bg-raised)' }}>
        {player.profilePhotoURL
          ? <img src={player.profilePhotoURL} alt={player.name}
                 className="w-full h-full object-cover" />
          : <span className="text-sm font-bold" style={{ color: '#BE123C' }}>{initials}</span>
        }
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-white text-sm truncate">{player.name}</p>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          #{player.number}
          {player.position ? ` · ${player.position}` : ''}
          {player.classYear ? ` · ${player.classYear}` : ''}
        </p>
      </div>
    </div>
  )
}

function PageLoading() {
  return (
    <div className="flex items-center justify-center min-h-96">
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
           style={{ borderColor: '#BE123C', borderTopColor: 'transparent' }} />
    </div>
  )
}
