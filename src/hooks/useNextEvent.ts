import { useEffect, useState } from 'react'
import { collection, query, where, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import type { CalendarEvent } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

export function useNextEvent(teamId: string) {
  const [event, setEvent]       = useState<CalendarEvent | null>(null)
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setLoading(false); return }
    const q = query(collection(db, 'calendarEvents'), where('teamId', '==', teamId))
    const unsub = onSnapshot(q, snap => {
      const now = new Date().toISOString()
      const future = snap.docs
        .map(d => ({ id: d.id, ...d.data(), date: toIso((d.data() as any).date) }) as CalendarEvent)
        .filter(e => e.date >= now)
        .sort((a, b) => a.date.localeCompare(b.date))
      setEvent(future[0] ?? null)
      setLoading(false)
    }, () => setLoading(false))
    return unsub
  }, [teamId])

  return { event, isLoading }
}
