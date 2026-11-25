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

export function useTeamCalendar(teamId: string, year: number, month: number) {
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const firstOfMonth = new Date(year, month, 1).toISOString()
    const firstOfNext  = new Date(year, month + 1, 1).toISOString()

    const q = query(
      collection(db, 'calendarEvents'),
      where('teamId', '==', teamId),
      where('date', '>=', firstOfMonth),
      where('date', '<',  firstOfNext)
    )

    const unsub = onSnapshot(q, snap => {
      const all = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        date:    toIso((d.data() as any).date),
        endDate: toIso((d.data() as any).endDate) || undefined,
      })) as CalendarEvent[]

      all.sort((a, b) => a.date.localeCompare(b.date))
      setEvents(all)
      setIsLoading(false)
    }, () => setIsLoading(false))

    return unsub
  }, [teamId, year, month])

  return { events, isLoading }
}
