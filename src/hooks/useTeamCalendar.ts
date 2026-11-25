import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { CalendarEvent } from '../types'

function rowToEvent(row: any): CalendarEvent {
  return {
    id:          row.id,
    teamId:      row.team_id,
    title:       row.title,
    date:        row.date ?? '',
    endDate:     row.end_date ?? undefined,
    isAllDay:    row.is_all_day,
    type:        row.type,
    intensity:   row.intensity,
    description: row.description ?? undefined,
    location:    row.location ?? undefined,
    streamURL:   row.stream_url ?? undefined,
  }
}

export function useTeamCalendar(teamId: string, year: number, month: number) {
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setIsLoading(false); return }

    // month is 0-indexed from the caller
    const firstOfMonth = `${year}-${String(month + 1).padStart(2, '0')}-01`
    const nextMonth = month === 11 ? 1 : month + 2
    const nextYear  = month === 11 ? year + 1 : year
    const firstOfNext = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`

    async function load() {
      setIsLoading(true)
      const { data } = await supabase
        .from('calendar_events')
        .select('*')
        .eq('team_id', teamId)
        .gte('date', firstOfMonth)
        .lt('date', firstOfNext)
        .order('date', { ascending: true })
      setEvents((data ?? []).map(rowToEvent))
      setIsLoading(false)
    }

    load()

    const channel = supabase.channel(`calendar:${teamId}:${year}:${month}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'calendar_events',
          filter: `team_id=eq.${teamId}` }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [teamId, year, month])

  return { events, isLoading }
}
