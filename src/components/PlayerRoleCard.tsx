import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

interface Role {
  season: string
  rotation?: number | null
  strength_group: string | null
  shooting_grade?: string | null
  offensive_role: string | null
  defensive_roles: string[]
}

/**
 * A player's group and roles. Coaches get everything; a player viewing their own
 * page gets the roles only, without rotation or shooting grade.
 */
export default function PlayerRoleCard({ playerId, own = false }: { playerId: string; own?: boolean }) {
  const [role, setRole] = useState<Role | null>(null)

  useEffect(() => {
    let stale = false
    setRole(null)
    if (!playerId) return
    const request = own
      ? supabase.rpc('my_player_role')
      : supabase.from('player_roles').select('*').eq('player_id', playerId)
          .order('season', { ascending: false }).limit(1).maybeSingle()
    request.then(({ data }) => { if (!stale) setRole(data ?? null) })
    return () => { stale = true }
  }, [playerId, own])

  if (!role) return null

  const items = [
    ...(own ? [] : [{ label: 'Rotation', value: role.rotation != null ? `#${role.rotation}` : '—' }]),
    { label: 'Offensive role', value: role.offensive_role ?? '—' },
    { label: 'Defensive roles', value: role.defensive_roles.join(' · ') || '—' },
    ...(own ? [] : [{ label: 'Shooting', value: role.shooting_grade ?? '—' }]),
    { label: 'Strength group', value: role.strength_group ?? '—' },
  ]

  return (
    <div className="rounded p-4" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <p className="text-xs font-bold tracking-widest mb-3" style={{ color: 'var(--text-dim)', fontFamily: "'Oswald', sans-serif" }}>
        ROLES &amp; ROTATION · {role.season}
      </p>
      <div className={`grid grid-cols-2 gap-3 ${own ? 'sm:grid-cols-3' : 'sm:grid-cols-5'}`}>
        {items.map(item => (
          <div key={item.label}>
            <div className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>{item.label}</div>
            <div className="text-xl font-black" style={{ color: 'var(--text)', fontFamily: "'Barlow Condensed', 'Oswald', sans-serif" }}>{item.value}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
