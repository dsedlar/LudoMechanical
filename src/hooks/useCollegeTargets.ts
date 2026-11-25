import { useEffect, useState } from 'react'
import { collection, query, where, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import type { CollegeTarget } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (typeof val === 'object' && 'toDate' in val) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

export function useCollegeTargets(teamId: string, filterPlayerId?: string) {
  const [targets, setTargets] = useState<CollegeTarget[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const col = collection(db, 'collegeTargets')
    const q = filterPlayerId
      ? query(col, where('playerId', '==', filterPlayerId))
      : query(col, where('teamId', '==', teamId))

    const unsub = onSnapshot(q, snap => {
      const rows = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        addedDate: toIso((d.data() as any).addedDate),
      })) as CollegeTarget[]
      rows.sort((a, b) => a.school.localeCompare(b.school))
      setTargets(rows)
      setIsLoading(false)
    }, () => setIsLoading(false))

    return unsub
  }, [teamId, filterPlayerId])

  return { targets, isLoading }
}
