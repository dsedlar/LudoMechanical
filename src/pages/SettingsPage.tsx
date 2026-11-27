import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { isStaff, roleColor, canEditCalendar } from '../types'
import type { AppUser, UserRole } from '../types'

const TEAM_ID = 'ves-basketball'
const PRIVACY_URL = 'https://sites.google.com/ves.org/ludoappprivacypolicy/home'

function computeCurrentSeason() {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() // 0-indexed; Aug=7
  return m >= 7 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`
}

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

// ─── Shared primitives ────────────────────────────────────────────────────────

function SectionLabel({ label }: { label: string }) {
  return (
    <p className="text-xs font-bold tracking-widest px-1 mt-1" style={{ color: 'var(--text-dim)' }}>
      {label}
    </p>
  )
}

function SettingsRow({ icon, iconColor = 'var(--text-dim)', title, subtitle, chevron = true, danger = false, onClick }: {
  icon: string; iconColor?: string; title: string; subtitle?: string
  chevron?: boolean; danger?: boolean; onClick?: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:opacity-80 transition-opacity"
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <div className="w-9 h-9 rounded flex items-center justify-center flex-shrink-0 text-sm"
           style={{ background: iconColor + '22' }}>
        <span>{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold"
           style={{ color: danger ? '#EF4444' : 'var(--text)' }}>
          {title}
        </p>
        {subtitle && (
          <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-dim)' }}>{subtitle}</p>
        )}
      </div>
      {chevron && <span className="text-sm flex-shrink-0" style={{ color: '#4B5563' }}>›</span>}
    </button>
  )
}

function SettingsCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded overflow-hidden divide-y"
         style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {children}
    </div>
  )
}

// ─── Account Card ─────────────────────────────────────────────────────────────
function AccountCard({ user }: { user: AppUser }) {
  const color = roleColor[user.role] ?? '#B20000'
  return (
    <div className="rounded p-4 flex items-center gap-4"
         style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-black flex-shrink-0"
           style={{ background: color + '33', border: `2px solid ${color}44`, color }}>
        {initials(user.displayName)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-lg font-black truncate" style={{ color: 'var(--text)' }}>{user.displayName}</p>
        <p className="text-sm truncate" style={{ color: 'var(--text-dim)' }}>{user.email}</p>
        <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold capitalize"
              style={{ background: color + '22', color }}>
          {user.role}
        </span>
      </div>
    </div>
  )
}

// ─── Team Settings ────────────────────────────────────────────────────────────
function TeamSettingsSection({ teamId }: { teamId: string }) {
  const [teamName,  setTeamName]  = useState('VES Boys Basketball')
  const [stateRank, setRank]      = useState('')
  const [isSaving,  setIsSaving]  = useState(false)
  const [saved,     setSaved]     = useState(false)
  const [loaded,    setLoaded]    = useState(false)

  useEffect(() => {
    supabase.from('teams').select('name,state_rank').eq('id', teamId).maybeSingle()
      .then(({ data }) => {
        if (data) {
          if (data.name)       setTeamName(data.name)
          if (data.state_rank) setRank(data.state_rank)
        }
        setLoaded(true)
      })
  }, [teamId])

  async function handleSave() {
    setIsSaving(true)
    try {
      await supabase.from('teams').update({ name: teamName, state_rank: stateRank || null }).eq('id', teamId)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setIsSaving(false)
    }
  }

  if (!loaded) return null

  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="px-4 pt-4 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>TEAM INFO</span>
      </div>
      <div className="p-4 space-y-4">
        {([
          { label: 'TEAM NAME',  value: teamName,  onChange: setTeamName,  placeholder: 'VES Boys Basketball' },
          { label: 'STATE RANK', value: stateRank, onChange: setRank,      placeholder: 'e.g. #3 in VAIS' },
        ] as const).map(({ label, value, onChange, placeholder }) => (
          <div key={label} className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>{label}</label>
            <input
              value={value}
              onChange={e => onChange(e.target.value)}
              placeholder={placeholder}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
          </div>
        ))}
        <button onClick={handleSave} disabled={isSaving}
                className="w-full py-3 rounded-xl font-bold text-sm text-white transition-colors"
                style={{ background: saved ? '#10B981' : '#B20000', opacity: isSaving ? 0.5 : 1 }}>
          {saved ? '✓ Saved' : isSaving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}

// ─── Seasons Section ──────────────────────────────────────────────────────────
interface PlayerRow { id: string; name: string; jersey: string; isActive: boolean; activeSeasons: string[] }

function SeasonsSection({ teamId }: { teamId: string }) {
  const [currentSeason,  setCurrentSeasonState] = useState(computeCurrentSeason())
  const [pinnedSeasons,  setPinnedSeasons]  = useState<string[]>([])  // from teams.seasons column
  const [players,        setPlayers]        = useState<PlayerRow[]>([])
  const [expandedSeason, setExpanded]       = useState<string | null>(null)
  const [addingNew,      setAddingNew]      = useState(false)
  const [newSeason,      setNewSeason]      = useState('')
  const [savingPlayer,   setSavingPlayer]   = useState<string | null>(null)
  const [settingCurrent, setSettingCurrent] = useState<string | null>(null)
  const [selectingAll,   setSelectingAll]   = useState(false)
  const [loaded,         setLoaded]         = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('teams').select('current_season,seasons').eq('id', teamId).maybeSingle(),
      supabase.from('players').select('id,name,jersey,is_active,active_seasons').eq('team_id', teamId).order('name'),
    ]).then(([teamRes, playerRes]) => {
      setCurrentSeasonState(teamRes.data?.current_season ?? computeCurrentSeason())
      setPinnedSeasons(teamRes.data?.seasons ?? [])
      setPlayers((playerRes.data ?? []).map(p => ({
        id:            p.id,
        name:          p.name,
        jersey:        p.jersey ?? '',
        isActive:      p.is_active ?? true,
        activeSeasons: p.active_seasons ?? [],
      })))
      setLoaded(true)
    })
  }, [teamId])

  // All seasons: pinned list + computed current + DB current + player active_seasons
  const allSeasons = Array.from(new Set([
    computeCurrentSeason(),
    currentSeason,
    ...pinnedSeasons,
    ...players.flatMap(p => p.activeSeasons),
  ].filter(Boolean))).sort((a, b) => b.localeCompare(a))

  async function togglePlayer(season: string, player: PlayerRow) {
    setSavingPlayer(player.id)
    const has  = player.activeSeasons.includes(season)
    const next = has
      ? player.activeSeasons.filter(s => s !== season)
      : [...player.activeSeasons, season]
    try {
      await supabase.from('players').update({ active_seasons: next }).eq('id', player.id)
      setPlayers(prev => prev.map(p => p.id === player.id ? { ...p, activeSeasons: next } : p))
    } finally {
      setSavingPlayer(null)
    }
  }

  async function selectAllActive(season: string) {
    setSelectingAll(true)
    try {
      const toUpdate = players.filter(p => p.isActive && !p.activeSeasons.includes(season))
      await Promise.all(toUpdate.map(p =>
        supabase.from('players').update({ active_seasons: [...p.activeSeasons, season] }).eq('id', p.id)
      ))
      setPlayers(prev => prev.map(p =>
        p.isActive && !p.activeSeasons.includes(season)
          ? { ...p, activeSeasons: [...p.activeSeasons, season] }
          : p
      ))
    } finally {
      setSelectingAll(false)
    }
  }

  async function setAsCurrent(season: string) {
    setSettingCurrent(season)
    try {
      await supabase.from('teams').update({ current_season: season }).eq('id', teamId)
      setCurrentSeasonState(season)
    } finally {
      setSettingCurrent(null)
    }
  }

  async function addSeason() {
    const s = newSeason.trim()
    if (!s || allSeasons.includes(s)) { setAddingNew(false); setNewSeason(''); return }
    // Persist to teams.seasons so it survives refresh
    const nextPinned = [...pinnedSeasons, s]
    setPinnedSeasons(nextPinned)
    await supabase.from('teams').update({ seasons: nextPinned }).eq('id', teamId)
    setAddingNew(false)
    setNewSeason('')
    setExpanded(s)
  }

  // Build selectable options not already in the list
  const seasonOptions = (() => {
    const opts: string[] = []
    const now = new Date()
    const curYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1
    for (let y = curYear + 1; y >= curYear - 7; y--) {
      const label = `${y}-${String(y + 1).slice(2)}`
      if (!allSeasons.includes(label)) opts.push(label)
    }
    return opts
  })()

  if (!loaded) return (
    <div className="rounded-2xl p-4" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="flex justify-center py-4">
        <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
      </div>
    </div>
  )

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>SEASONS</span>
        <button
          onClick={() => { setAddingNew(v => !v); setNewSeason('') }}
          className="text-xs font-bold px-3 py-1 rounded-lg"
          style={{ background: '#B2000022', color: '#B20000' }}>
          + Add Season
        </button>
      </div>

      {/* Add season dropdown */}
      {addingNew && (
        <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
          <select
            autoFocus
            value={newSeason}
            onChange={e => setNewSeason(e.target.value)}
            className="flex-1 px-3 py-2.5 rounded-xl text-sm outline-none appearance-none"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: newSeason ? 'var(--text)' : 'var(--text-dim)' }}>
            <option value="">Select a season…</option>
            {seasonOptions.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button onClick={addSeason} disabled={!newSeason}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold text-white flex-shrink-0"
                  style={{ background: '#B20000', opacity: newSeason ? 1 : 0.4 }}>Add</button>
          <button onClick={() => { setAddingNew(false); setNewSeason('') }}
                  className="px-3 py-2.5 rounded-xl text-sm font-bold flex-shrink-0"
                  style={{ background: 'var(--bg-accent)', color: 'var(--text-muted)' }}>✕</button>
        </div>
      )}

      {/* Season rows */}
      {allSeasons.length === 0 ? (
        <p className="text-sm text-center py-6" style={{ color: 'var(--text-dim)' }}>No seasons yet. Add one above.</p>
      ) : (
        allSeasons.map((season, idx) => {
          const isCurrent  = season === currentSeason
          const inSeason   = players.filter(p => p.activeSeasons.includes(season))
          const isExpanded = expandedSeason === season
          const isLast     = idx === allSeasons.length - 1

          return (
            <div key={season} className={isLast ? '' : 'border-b'} style={{ borderColor: 'var(--border)' }}>
              {/* Season header row */}
              <button
                onClick={() => setExpanded(isExpanded ? null : season)}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:opacity-80 transition-opacity"
              >
                {/* Chevron */}
                <span className="text-xs flex-shrink-0 transition-transform"
                      style={{ color: 'var(--text-dim)', transform: isExpanded ? 'rotate(90deg)' : 'none' }}>▶</span>

                {/* Season label */}
                <span className="font-black text-sm flex-1" style={{ color: 'var(--text)', fontFamily: 'var(--font-compressed)', fontSize: '1rem', letterSpacing: '0.02em' }}>
                  {season}
                </span>

                {/* Current badge */}
                {isCurrent && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                        style={{ background: '#B2000022', color: '#B20000' }}>CURRENT</span>
                )}

                {/* Player count */}
                <span className="text-xs flex-shrink-0" style={{ color: inSeason.length === 0 ? '#B20000' : 'var(--text-dim)' }}>
                  {inSeason.length === 0 ? 'No roster yet' : `${inSeason.length} player${inSeason.length !== 1 ? 's' : ''}`}
                </span>
              </button>

              {/* Expanded content */}
              {isExpanded && (
                <div className="border-t" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
                  {/* Set as current */}
                  {!isCurrent && (
                    <div className="px-4 py-2.5 border-b" style={{ borderColor: 'var(--border)' }}>
                      <button
                        onClick={() => setAsCurrent(season)}
                        disabled={settingCurrent === season}
                        className="text-xs font-bold px-3 py-1.5 rounded-lg"
                        style={{ background: '#B20000', color: 'white', opacity: settingCurrent === season ? 0.5 : 1 }}>
                        {settingCurrent === season ? 'Setting…' : 'Set as Current Season'}
                      </button>
                    </div>
                  )}

                  {/* Player roster for this season */}
                  <div className="px-4 py-3">
                    <div className="flex items-center justify-between mb-2.5">
                      <p className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>ROSTER</p>
                      <button
                        onClick={() => selectAllActive(season)}
                        disabled={selectingAll}
                        className="text-xs font-bold px-2.5 py-1 rounded-lg"
                        style={{ background: '#B2000018', color: '#B20000', opacity: selectingAll ? 0.5 : 1 }}>
                        {selectingAll ? 'Adding…' : '+ Select All Active'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {players.map(player => {
                        const active  = player.activeSeasons.includes(season)
                        const saving  = savingPlayer === player.id
                        return (
                          <button
                            key={player.id}
                            onClick={() => togglePlayer(season, player)}
                            disabled={saving}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl text-left transition-all"
                            style={{
                              background: active ? '#B2000018' : 'var(--bg-card)',
                              border: `1px solid ${active ? '#B2000055' : 'var(--border)'}`,
                              opacity: saving ? 0.5 : 1,
                            }}>
                            {/* Checkbox */}
                            <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0 text-xs font-black"
                                 style={{ background: active ? '#B20000' : 'var(--bg-accent)', color: 'white' }}>
                              {active ? '✓' : ''}
                            </div>
                            {/* Jersey */}
                            <span className="text-xs font-black flex-shrink-0 w-5 text-center"
                                  style={{ color: active ? '#B20000' : 'var(--text-dim)' }}>
                              #{player.jersey || '—'}
                            </span>
                            {/* Name */}
                            <span className="text-xs font-semibold truncate"
                                  style={{ color: active ? 'var(--text)' : 'var(--text-dim)' }}>
                              {player.name.split(' ').pop()}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                    {players.length === 0 && (
                      <p className="text-xs text-center py-3" style={{ color: 'var(--text-dim)' }}>
                        No players on roster yet. Add players in the Roster page first.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}

// ─── College Recruiting Toggle ─────────────────────────────────────────────────
function CollegeRecruitingRow({ playerId }: { playerId: string }) {
  const [pursuing,   setPursuing]   = useState(true)
  const [isSaving,   setIsSaving]   = useState(false)
  const [loaded,     setLoaded]     = useState(false)

  useEffect(() => {
    supabase.from('players').select('pursuing_college').eq('id', playerId).maybeSingle()
      .then(({ data }) => {
        if (data) setPursuing(data.pursuing_college ?? true)
        setLoaded(true)
      })
  }, [playerId])

  async function toggle() {
    const next = !pursuing
    setPursuing(next)
    setIsSaving(true)
    try {
      await supabase.from('players').update({ pursuing_college: next }).eq('id', playerId)
    } catch {
      setPursuing(!next)
    } finally {
      setIsSaving(false)
    }
  }

  if (!loaded) return null

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm flex-shrink-0"
           style={{ background: 'var(--text-dim)22' }}>
        <span>🎓</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Pursuing College Basketball</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
          {pursuing ? 'Recruiting tab is visible' : 'Recruiting tab is hidden'}
        </p>
      </div>
      {isSaving ? (
        <div className="w-11 h-6 flex items-center justify-center">
          <div className="w-4 h-4 border-2 rounded-full animate-spin flex-shrink-0"
               style={{ borderColor: 'var(--text-dim)', borderTopColor: 'transparent' }} />
        </div>
      ) : (
        <div onClick={toggle}
             className="relative w-11 h-6 rounded-full transition-colors cursor-pointer flex-shrink-0"
             style={{ background: pursuing ? '#B20000' : 'var(--border)' }}>
          <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
               style={{ transform: pursuing ? 'translateX(22px)' : 'translateX(2px)' }} />
        </div>
      )}
    </div>
  )
}

// ─── Manage Accounts ──────────────────────────────────────────────────────────
const ROLE_ORDER: UserRole[] = ['admin', 'coach', 'manager', 'player', 'parent', 'alumni']
const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admins', coach: 'Coaches', manager: 'Managers',
  player: 'Players', parent: 'Parents', alumni: 'Alumni',
}

function ManageAccountsSection({ teamId, currentUserId }: { teamId: string; currentUserId: string }) {
  const [users,     setUsers]     = useState<AppUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [savingId,  setSavingId]  = useState<string | null>(null)
  const [expanded,  setExpanded]  = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('*').eq('team_id', teamId)
      .then(({ data }) => {
        const all: AppUser[] = (data ?? []).map(row => ({
          id:              row.id,
          email:           row.email ?? '',
          displayName:     row.display_name ?? '',
          role:            row.role,
          teamId:          row.team_id ?? '',
          linkedPlayerId:  row.linked_player_id ?? undefined,
          profilePhotoURL: row.profile_photo_url ?? undefined,
        }))
        all.sort((a, b) => a.displayName.localeCompare(b.displayName))
        setUsers(all)
        setIsLoading(false)
      }).catch(() => setIsLoading(false))
  }, [teamId])

  async function changeRole(userId: string, newRole: UserRole) {
    setSavingId(userId)
    try {
      await supabase.from('profiles').update({ role: newRole }).eq('id', userId)
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u))
    } finally {
      setSavingId(null)
      setEditingId(null)
    }
  }

  const groups = ROLE_ORDER
    .map(role => ({ role, members: users.filter(u => u.id !== currentUserId && u.role === role) }))
    .filter(g => g.members.length > 0)

  const totalOthers = users.filter(u => u.id !== currentUserId).length

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center justify-between px-4 py-4 text-left hover:opacity-80"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm flex-shrink-0"
               style={{ background: '#8B5CF622' }}>
            <span>👥</span>
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Manage Accounts</p>
            <p className="text-xs" style={{ color: 'var(--text-dim)' }}>
              {isLoading ? 'Loading…' : `${totalOthers} account${totalOthers !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>
        <span className="text-sm transition-transform" style={{ color: '#4B5563', transform: expanded ? 'rotate(90deg)' : 'none' }}>›</span>
      </button>

      {expanded && (
        <div className="border-t" style={{ borderColor: 'var(--border)' }}>
          {isLoading ? (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 border-2 rounded-full animate-spin"
                   style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
            </div>
          ) : groups.length === 0 ? (
            <p className="text-center text-sm py-6" style={{ color: 'var(--text-dim)' }}>No other accounts.</p>
          ) : (
            groups.map(g => (
              <div key={g.role}>
                <div className="px-4 py-2" style={{ background: 'var(--bg-raised)' }}>
                  <span className="text-xs font-bold tracking-widest" style={{ color: roleColor[g.role] ?? 'var(--text-dim)' }}>
                    {ROLE_LABELS[g.role].toUpperCase()} · {g.members.length}
                  </span>
                </div>
                {g.members.map((u, i) => {
                  const color = roleColor[u.role] ?? 'var(--text-dim)'
                  return (
                    <div key={u.id}
                         className={`flex items-center gap-3 px-4 py-3 ${i < g.members.length - 1 ? 'border-b' : ''}`}
                         style={{ borderColor: 'var(--border)' }}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0"
                           style={{ background: color + '33', color }}>
                        {initials(u.displayName)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>{u.displayName}</p>
                        <p className="text-xs truncate" style={{ color: 'var(--text-dim)' }}>{u.email}</p>
                      </div>

                      {editingId === u.id ? (
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {ROLE_ORDER.map(r => (
                            <button key={r} onClick={() => changeRole(u.id, r)}
                                    className="px-2 py-1 rounded-lg text-xs font-bold"
                                    style={{
                                      background: u.role === r ? roleColor[r] + '33' : 'var(--bg-raised)',
                                      color: u.role === r ? roleColor[r] : 'var(--text-muted)',
                                      border: `1px solid ${u.role === r ? roleColor[r] + '55' : 'transparent'}`,
                                    }}>
                              {r}
                            </button>
                          ))}
                          <button onClick={() => setEditingId(null)}
                                  className="px-2 py-1 rounded-lg text-xs" style={{ color: 'var(--text-dim)' }}>✕</button>
                        </div>
                      ) : (
                        <button onClick={() => setEditingId(u.id)}
                                className="text-xs px-2.5 py-1 rounded-lg font-semibold flex-shrink-0"
                                style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>
                          {savingId === u.id ? '…' : 'Edit Role'}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

// ─── Password Reset ───────────────────────────────────────────────────────────
function PasswordResetRow({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [errMsg, setErrMsg] = useState('')

  async function sendReset() {
    setState('sending')
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email)
      if (error) throw error
      setState('sent')
    } catch (e: any) {
      setErrMsg(e.message ?? 'Failed to send')
      setState('error')
    }
  }

  if (state === 'sent') {
    return (
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm flex-shrink-0"
             style={{ background: '#10B98122' }}>
          <span>✓</span>
        </div>
        <div>
          <p className="text-sm font-semibold" style={{ color: '#10B981' }}>Reset email sent</p>
          <p className="text-xs" style={{ color: 'var(--text-dim)' }}>Check your inbox at {email}</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <button onClick={state === 'idle' ? sendReset : undefined}
              className="w-full flex items-center gap-3 px-4 py-3 text-left hover:opacity-80">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm flex-shrink-0"
             style={{ background: '#3B82F622' }}>
          {state === 'sending'
            ? <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: '#3B82F6', borderTopColor: 'transparent' }} />
            : <span>🔑</span>}
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Change Password</p>
          <p className="text-xs" style={{ color: 'var(--text-dim)' }}>Send a reset link to your email</p>
        </div>
        <span className="text-sm" style={{ color: '#4B5563' }}>›</span>
      </button>
      {state === 'error' && (
        <p className="text-xs px-4 pb-3" style={{ color: '#EF4444' }}>{errMsg}</p>
      )}
    </>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { currentUser, signOut } = useAuth()
  const navigate = useNavigate()
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)

  if (!currentUser) return null

  const { role, teamId: rawTeamId, linkedPlayerId } = currentUser
  const teamId   = rawTeamId ?? TEAM_ID
  const staff    = isStaff(role)
  const canAdmin = role === 'admin' || role === 'coach'

  return (
    <div className="max-w-2xl mx-auto space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, paddingTop: 12 }}>SETTINGS</h1>

      {/* Account */}
      <AccountCard user={currentUser} />

      {/* Quick Actions — staff */}
      {staff && (
        <div className="space-y-2">
          <SectionLabel label="QUICK ACTIONS" />
          <SettingsCard>
            <SettingsRow icon="👥" iconColor="#B20000" title="Roster" subtitle="View and manage players"
                         onClick={() => navigate('/roster')} />
            <SettingsRow icon="🏀" iconColor="#3B82F6" title="Enter Game Stats" subtitle="Log box scores for a game"
                         onClick={() => navigate('/games')} />
            <SettingsRow icon="📋" iconColor="#10B981" title="Enter Practice Stats" subtitle="Log a team practice session"
                         onClick={() => navigate('/practice')} />
            <SettingsRow icon="📊" iconColor="#6366F1" title="Reports" subtitle="Season stats and PDF reports"
                         onClick={() => navigate('/reports')} />
          </SettingsCard>
        </div>
      )}

      {/* College recruiting — players with linked profile */}
      {linkedPlayerId && (
        <div className="space-y-2">
          <SectionLabel label="RECRUITING" />
          <SettingsCard>
            <CollegeRecruitingRow playerId={linkedPlayerId} />
          </SettingsCard>
        </div>
      )}

      {/* Team Settings — admin/coach */}
      {canAdmin && (
        <div className="space-y-2">
          <SectionLabel label="TEAM" />
          <TeamSettingsSection teamId={teamId} />
          <SeasonsSection teamId={teamId} />
        </div>
      )}

      {/* Manage Accounts — admin/coach */}
      {canAdmin && (
        <div className="space-y-2">
          <SectionLabel label="ACCOUNTS" />
          <ManageAccountsSection teamId={teamId} currentUserId={currentUser.id} />
        </div>
      )}

      {/* Security */}
      <div className="space-y-2">
        <SectionLabel label="SECURITY" />
        <SettingsCard>
          <PasswordResetRow email={currentUser.email} />
        </SettingsCard>
      </div>

      {/* Sign out */}
      <button
        onClick={() => setShowSignOutConfirm(true)}
        className="w-full py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center gap-2"
        style={{ background: '#EF44441A', color: '#EF4444', border: '1px solid #EF444433' }}
      >
        <span>↩</span> Sign Out
      </button>

      {/* Footer */}
      <div className="space-y-3 pb-4">
        <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer"
           className="flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold hover:opacity-80"
           style={{ background: 'var(--bg-card)', color: '#3B82F6', border: '1px solid var(--border)' }}>
          <span>🔏</span>
          <span className="flex-1">Privacy Policy</span>
          <span className="text-xs" style={{ color: 'var(--text-dim)' }}>↗</span>
        </a>
        <p className="text-center text-xs" style={{ color: 'var(--text-dim)' }}>
          Ludo Mechanical · VES Boys Basketball
        </p>
      </div>

      {/* Sign out confirm */}
      {showSignOutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
             style={{ background: 'rgba(0,0,0,0.80)' }}
             onClick={e => e.target === e.currentTarget && setShowSignOutConfirm(false)}>
          <div className="w-full max-w-sm rounded-2xl p-6 space-y-4"
               style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <div className="text-center">
              <p className="text-2xl mb-2">↩</p>
              <p className="text-base font-black" style={{ color: 'var(--text)' }}>Sign Out?</p>
              <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>
                You'll need to sign in again to access your account.
              </p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowSignOutConfirm(false)}
                      className="flex-1 py-3 rounded-xl text-sm font-bold"
                      style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
              <button onClick={signOut}
                      className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                      style={{ background: '#EF4444' }}>Sign Out</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
