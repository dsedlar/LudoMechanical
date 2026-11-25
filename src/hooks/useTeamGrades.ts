import { useEffect, useState, useMemo } from 'react'
import { collection, query, where, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import type { TeamGradeEntry, TeamGradeStats } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

export function useTeamGrades(teamId: string) {
  const [entries, setEntries]   = useState<TeamGradeEntry[]>([])
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setLoading(false); return }
    const q = query(collection(db, 'teamGrades'), where('teamId', '==', teamId))
    const unsub = onSnapshot(q, snap => {
      const all = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        importDate: toIso((d.data() as any).importDate).slice(0, 10),
      }) as TeamGradeEntry)
      // Keep only the most recent entry per player
      const byPlayer = new Map<string, TeamGradeEntry>()
      for (const e of [...all].sort((a, b) => a.importDate.localeCompare(b.importDate))) {
        byPlayer.set(e.playerId, e)
      }
      setEntries([...byPlayer.values()])
      setLoading(false)
    }, () => setLoading(false))
    return unsub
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
