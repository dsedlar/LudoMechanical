import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'

function currentSeason() {
  const now = new Date()
  const y = now.getFullYear()
  return now.getMonth() >= 10 ? `${y}-${y + 1}` : `${y - 1}-${y}`
}

// ─── Action Card ──────────────────────────────────────────────────────────────
function ActionCard({ icon, title, description, onClick, color = '#BE123C' }: {
  icon: string; title: string; description: string
  onClick: () => void; color?: string
}) {
  return (
    <button onClick={onClick}
            className="w-full text-left rounded-2xl p-4 flex items-start gap-4 transition-colors hover:bg-white/5"
            style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
      <div className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0"
           style={{ background: color + '22' }}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-bold text-white text-sm">{title}</div>
        <div className="text-xs mt-0.5" style={{ color: '#6B7280' }}>{description}</div>
      </div>
      <span className="text-lg mt-1" style={{ color: '#374151' }}>›</span>
    </button>
  )
}

// ─── Team Settings Form ───────────────────────────────────────────────────────
function TeamSettingsCard({ teamId }: { teamId: string }) {
  const [season, setSeason]     = useState(currentSeason())
  const [teamName, setTeamName] = useState('VES Boys Basketball')
  const [stateRank, setRank]    = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved]       = useState(false)

  async function handleSave() {
    if (!teamId) return
    setIsSaving(true)
    try {
      const ref = doc(db, 'teamSettings', teamId)
      const snap = await getDoc(ref)
      if (snap.exists()) {
        await updateDoc(ref, { currentSeason: season, teamName, stateRank: stateRank || null })
      } else {
        await setDoc(ref, { teamId, currentSeason: season, teamName, stateRank: stateRank || null, schoolName: 'VES', sportLabel: 'Basketball' })
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)' }}>
      <div className="px-4 pt-4 pb-3 border-b" style={{ borderColor: '#1F2937' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: '#6B7280' }}>TEAM SETTINGS</span>
      </div>
      <div className="p-4 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wider" style={{ color: '#6B7280' }}>CURRENT SEASON</label>
          <input value={season} onChange={e => setSeason(e.target.value)}
                 placeholder="2025-26"
                 className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                 style={{ background: 'var(--bg-raised)', border: '1px solid #1F2937' }} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wider" style={{ color: '#6B7280' }}>TEAM NAME</label>
          <input value={teamName} onChange={e => setTeamName(e.target.value)}
                 className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                 style={{ background: 'var(--bg-raised)', border: '1px solid #1F2937' }} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wider" style={{ color: '#6B7280' }}>STATE RANK</label>
          <input value={stateRank} onChange={e => setRank(e.target.value)}
                 placeholder="e.g. #3 in VAIS"
                 className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                 style={{ background: 'var(--bg-raised)', border: '1px solid #1F2937' }} />
        </div>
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
  const teamId   = currentUser?.teamId ?? ''
  const canAdmin = currentUser?.role === 'admin'

  if (!currentUser || !isStaff(currentUser.role)) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <p style={{ color: '#6B7280' }}>Access restricted to coaches and admins.</p>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-black text-white">Coach Tools</h1>
        <p className="text-sm mt-0.5" style={{ color: '#6B7280' }}>Manage players, stats, and team settings</p>
      </div>

      {/* Roster */}
      <div className="space-y-2">
        <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: '#6B7280' }}>ROSTER</h2>
        <ActionCard
          icon="👤" title="Add Player" color="#BE123C"
          description="Create a new player profile on the roster"
          onClick={() => navigate('/roster')}
        />
        <ActionCard
          icon="✏️" title="Edit Roster" color="#8B5CF6"
          description="Update player info, jersey numbers, and positions"
          onClick={() => navigate('/roster')}
        />
      </div>

      {/* Stats Entry */}
      <div className="space-y-2">
        <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: '#6B7280' }}>STATS ENTRY</h2>
        <ActionCard
          icon="🏀" title="Enter Game Stats" color="#3B82F6"
          description="Manually enter per-player box scores for a game"
          onClick={() => navigate('/games')}
        />
        <ActionCard
          icon="📋" title="Enter Practice Stats" color="#10B981"
          description="Log a practice session for the whole team"
          onClick={() => navigate('/practice')}
        />
        <ActionCard
          icon="🎯" title="Log Shooting Workout" color="#F59E0B"
          description="Record individual shooting workout makes / attempts"
          onClick={() => navigate('/shooting')}
        />
      </div>

      {/* Reports */}
      <div className="space-y-2">
        <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: '#6B7280' }}>REPORTS</h2>
        <ActionCard
          icon="📊" title="Season Report" color="#6366F1"
          description="View team-wide stats, trends, and player rankings"
          onClick={() => navigate('/reports')}
        />
      </div>

      {/* Team Settings — admin only */}
      {canAdmin && (
        <div className="space-y-2">
          <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: '#6B7280' }}>ADMIN</h2>
          <TeamSettingsCard teamId={teamId} />
        </div>
      )}

      {/* Sign out */}
      <div className="pt-2 border-t" style={{ borderColor: '#1F2937' }}>
        <p className="text-xs text-center" style={{ color: '#374151' }}>
          Signed in as <span className="text-white font-semibold">{currentUser.displayName}</span>
          {' '}·{' '}
          <span className="capitalize" style={{ color: '#BE123C' }}>{currentUser.role}</span>
        </p>
      </div>
    </div>
  )
}
