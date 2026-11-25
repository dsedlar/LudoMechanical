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

export function useNextEvent(teamId: string) {
  const [event, setEvent]       = useState<CalendarEvent | null>(null)
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setLoading(false); return }

    async function load() {
      const today = new Date().toISOString().slice(0, 10)
      const { data } = await supabase
        .from('calendar_events')
        .select('*')
        .eq('team_id', teamId)
        .gte('date', today)
        .order('date', { ascending: true })
        .limit(1)
      setEvent(data && data.length > 0 ? rowToEvent(data[0]) : null)
      setLoading(false)
    }

    load()

    const channel = supabase.channel(`next_event:${teamId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'calendar_events',
          filter: `team_id=eq.${teamId}` }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [teamId])

  return { event, isLoading }
}
