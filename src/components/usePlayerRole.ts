import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface PlayerRole {
  strength_group: string | null
  shooting_grade?: string | null
  rotation?: number | null
  offensive_role: string | null
  defensive_roles: string[]
}

/**
 * A player's group and roles. Coaches get everything; a player viewing their own
 * page gets the roles only, without rotation or shooting grade.
 */
export function usePlayerRole(playerId: string, own: boolean) {
  const [role, setRole] = useState<PlayerRole | null>(null)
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
  return role
}
