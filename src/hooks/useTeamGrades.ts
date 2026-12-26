import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { nameKey, type Gradebook, type Squad, type CourseGrade } from '../lib/gradebook'

export interface GradeRecord {
  id: string
  playerId: string | null
  playerName: string
  squad: Squad | 'Manager'
  gradePct: number
  gpa: number
  courses: CourseGrade[]
  importDate: string
  season: string
}

export function seasonForDate(date: string): string {
  const [y, m] = date.split('-').map(Number)
  const start = m >= 7 ? y : y - 1
  return `${start}-${String(start + 1).slice(2)}`
}

function toRecord(r: any): GradeRecord {
  return {
    id: r.id,
    playerId: r.player_id,
    playerName: r.player_name,
    squad: r.squad === 'JV' || r.squad === 'Manager' ? r.squad : 'Varsity', // imports before the split were Varsity
    gradePct: Number(r.grade_pct),
    gpa: Number(r.gpa),
    courses: r.courses ?? [],
    importDate: (r.import_date ?? '').slice(0, 10),
    season: r.season,
  }
}

/** A player's own grades and class rank. The database returns nothing about anyone else. */
export function useMyGrades(enabled: boolean) {
  const [records, setRecords] = useState<GradeRecord[]>([])
  const [rank, setRank]       = useState<{ rank: number; total: number } | null>(null)

  useEffect(() => {
    if (!enabled) return
    supabase.rpc('my_grades').then(({ data }) => {
      setRecords((data?.records ?? []).map(toRecord))
      setRank(data?.rank ? { rank: data.rank, total: data.total } : null)
    })
  }, [enabled])

  return { records, rank }
}

export function useTeamGrades(teamId: string) {
  const [records, setRecords]   = useState<GradeRecord[]>([])
  const [isLoading, setLoading] = useState(true)
  const [error, setError]       = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!teamId) { setLoading(false); return }
    const { data, error } = await supabase
      .from('team_grades').select('*').eq('team_id', teamId).order('import_date', { ascending: true })
    setError(error?.message ?? null)
    setRecords((data ?? []).map(toRecord))
    setLoading(false)
  }, [teamId])

  useEffect(() => { load() }, [load])

  /** Saves one grade check. An earlier upload for the same date is replaced. */
  async function importGradebook(book: Gradebook, date: string, choices: Record<string, GradeRecord['squad']>): Promise<string | null> {
    const { data: roster, error: rErr } = await supabase
      .from('players').select('id,name,is_active,is_alumni').eq('team_id', teamId)
    if (rErr) return rErr.message
    const current = (roster ?? []).filter(p => !p.is_alumni)
    const oldIds = records.filter(r => r.importDate === date).map(r => r.id)

    const { error: insErr } = await supabase.from('team_grades').insert(book.players.map(p => ({
      team_id: teamId,
      player_id: current.find(x => nameKey(x.name) === nameKey(p.name))?.id ?? null,
      player_name: p.name,
      squad: choices[nameKey(p.name)] ?? p.squad,
      grade_pct: p.gradePct,
      gpa: p.gpa,
      courses: p.courses,
      import_date: date,
      season: seasonForDate(date),
    })))
    if (insErr) return insErr.message

    if (oldIds.length) {
      const { error: delErr } = await supabase.from('team_grades').delete().in('id', oldIds)
      if (delErr) return `Saved, but the earlier upload for ${date} could not be removed: ${delErr.message}`
    }
    await load()
    return null
  }

  return { records, isLoading, error, importGradebook }
}
