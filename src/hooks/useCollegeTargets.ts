import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { CollegeTarget } from '../types'

/** Fired after a save, since live database updates are not switched on for this table. */
export const TARGETS_CHANGED = 'college-targets-changed'

function rowToTarget(row: any): CollegeTarget {
  return {
    id:             row.id,
    playerId:       row.player_id,
    teamId:         row.team_id,
    addedDate:      row.added_date ?? '',
    school:         row.school,
    city:           row.city ?? undefined,
    state:          row.state ?? undefined,
    division:       row.division,
    scorecardId:    row.scorecard_id ?? undefined,
    interestType:   row.interest_type,
    acceptanceRate: row.acceptance_rate ?? undefined,
    avgSAT:         row.avg_sat ?? undefined,
    avgACT:         row.avg_act ?? undefined,
    offerReceived:  row.offer_received,
    officialVisit:  row.official_visit,
    contacted:      row.contacted,
    responded:      row.responded,
    coachName:      row.coach_name ?? undefined,
    notes:          row.notes ?? '',
  }
}

export function useCollegeTargets(teamId: string, filterPlayerId?: string) {
  const [targets, setTargets] = useState<CollegeTarget[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setIsLoading(false); return }

    async function load(silent = false) {
      // a silent reload keeps the player you are looking at open
      if (!silent) setIsLoading(true)
      let q = supabase.from('college_targets').select('*')
      if (filterPlayerId) {
        q = q.eq('player_id', filterPlayerId)
      } else {
        q = q.eq('team_id', teamId)
      }
      const { data } = await q
      const rows = (data ?? []).map(rowToTarget)
      rows.sort((a, b) => a.school.localeCompare(b.school))
      setTargets(rows)
      setIsLoading(false)
    }

    load()
    const refresh = () => load(true)
    window.addEventListener(TARGETS_CHANGED, refresh)

    const channel = supabase.channel(`college_targets:${teamId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'college_targets',
          filter: `team_id=eq.${teamId}` }, () => load(true))
      .subscribe()

    return () => { window.removeEventListener(TARGETS_CHANGED, refresh); supabase.removeChannel(channel) }
  }, [teamId, filterPlayerId])

  return { targets, isLoading }
}
