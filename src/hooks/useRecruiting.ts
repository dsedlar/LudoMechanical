import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface Recruit {
  id: string; name: string; position: string | null; height: string | null; grad_year: number | null; entry_year: string | null
  current_school: string | null; residency: string | null; stage: string; stage_since: string; rating: number | null; confidence: string | null
  lead_coach: string | null; film_url: string | null; family_contact: string | null; financial_aid: string | null; notes: string | null; created_at: string
}
export interface Need { id: string; position: string; class_year: number; needed: number; priority: string; notes: string | null }
export interface Plan {
  player_id: string; target_level: string | null; lead_coach: string | null; film_url: string | null; sat: number | null; act: number | null
  eligibility_registered: boolean; transcript_sent: boolean; notes: string | null
}
export interface Followup { id: string; recruit_id: string | null; player_id: string | null; task: string; coach_id: string | null; due: string | null; done_at: string | null }
export interface Contact { id: string; recruit_id: string | null; player_id: string | null; contact_date: string; note: string; coach_id: string | null }
export interface Athlete {
  id: string; name: string; jersey: string | null; position: string | null; graduation_year: number | null
  height: string | null; pursuing_college: boolean; college_destination: string | null
}
export interface Coach { id: string; display_name: string }
export interface Target { player_id: string; contacted: boolean; responded: boolean; official_visit: boolean; offer_received: boolean }

export type Table = 'recruits' | 'recruit_needs' | 'college_plans' | 'recruiting_followups' | 'recruiting_contacts' | 'players'

const EMPTY = {
  recruits: [] as Recruit[], needs: [] as Need[], plans: [] as Plan[], followups: [] as Followup[],
  contacts: [] as Contact[], athletes: [] as Athlete[], coaches: [] as Coach[], targets: [] as Target[],
}

/** Everything the coaches' recruiting page shows. The database only answers coaches. */
export function useRecruiting(teamId: string) {
  const [data, setData] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!teamId) return
    const all = await Promise.all([
      supabase.from('recruits').select('*').order('name'),
      supabase.from('recruit_needs').select('*').order('class_year'),
      supabase.from('college_plans').select('*'),
      supabase.from('recruiting_followups').select('*').order('due'),
      supabase.from('recruiting_contacts').select('*').order('contact_date', { ascending: false }),
      supabase.from('players').select('id,name,jersey,position,graduation_year,height,pursuing_college,college_destination,is_active,is_alumni').eq('team_id', teamId).order('name'),
      supabase.from('profiles').select('id,display_name,email,role').in('role', ['admin', 'coach']).order('display_name'),
      supabase.from('college_targets').select('player_id,contacted,responded,official_visit,offer_received'),
    ])
    const failed = all.find(r => r.error)
    if (failed?.error) setError(failed.error.message)
    const [recruits, needs, plans, followups, contacts, athletes, coaches, targets] = all.map(r => (r.data ?? []) as any[])
    setData({ recruits, needs, plans, followups, contacts, targets,
      coaches: coaches.map(c => ({ id: c.id, display_name: c.display_name?.trim() || c.email?.split('@')[0] || 'Unnamed coach' })), athletes: athletes.filter(p => p.is_active && !p.is_alumni) })
    setLoading(false)
  }, [teamId])
  useEffect(() => { load() }, [load])

  /** Runs a write, reports a failure, then reloads. Resolves true if it saved. */
  async function run(write: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await write
    setError(error?.message ?? '')
    await load()
    return !error
  }
  const add = (table: Table, values: object) => run(supabase.from(table).insert({ team_id: teamId, ...values }))
  const change = (table: Table, key: string, id: string, values: object) => run(supabase.from(table).update(values).eq(key, id))
  const remove = (table: Table, id: string) => run(supabase.from(table).delete().eq('id', id))
  const savePlan = (playerId: string, values: object) =>
    run(supabase.from('college_plans').upsert({ team_id: teamId, player_id: playerId, ...values }, { onConflict: 'player_id' }))

  return { ...data, loading, error, reload: load, add, change, remove, savePlan }
}

export type Recruiting = ReturnType<typeof useRecruiting>
