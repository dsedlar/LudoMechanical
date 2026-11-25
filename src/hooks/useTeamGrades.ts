import { useEffect, useState, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import type { TeamGradeEntry, TeamGradeStats } from '../types'

function rowToGrade(row: any): TeamGradeEntry {
  return {
    id:          row.id,
    teamId:      row.team_id,
    playerId:    row.player_id,
    playerName:  row.player_name,
    gradePct:    row.grade_pct,
    gpa:         row.gpa,
    importDate:  (row.import_date ?? '').slice(0, 10),
    season:      row.season,
  }
}

export function useTeamGrades(teamId: string) {
  const [entries, setEntries]   = useState<TeamGradeEntry[]>([])
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setLoading(false); return }

    async function load() {
      setLoading(true)
      const { data } = await supabase
        .from('team_grades')
        .select('*')
        .eq('team_id', teamId)
        .order('import_date', { ascending: true })

      const all = (data ?? []).map(rowToGrade)
      // Keep only the most recent entry per player
      const byPlayer = new Map<string, TeamGradeEntry>()
      for (const e of all) {
        byPlayer.set(e.playerId, e)
      }
      setEntries([...byPlayer.values()])
      setLoading(false)
    }

    load()

    const channel = supabase.channel(`team_grades:${teamId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_grades',
          filter: `team_id=eq.${teamId}` }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [teamId])

  const stats: TeamGradeStats | null = useMemo(() => {
    if (entries.length === 0) return null
    const avgPct         = entries.reduce((a, e) => a + e.gradePct, 0) / entries.length
    const avgGPA         = entries.reduce((a, e) => a + e.gpa, 0) / entries.length
    const notEligible    = entries.filter(e => e.gradePct < 70).length
    const cantStart      = entries.filter(e => e.gradePct < 75).length
    const lastImportDate = [...entries.map(e => e.importDate)].sort().reverse()[0] ?? ''
    return { avgPct, avgGPA, playerCount: entries.length, notEligible, cantStart, lastImportDate }
  }, [entries])

  return { entries, stats, isLoading }
}
