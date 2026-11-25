import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { LudoPrompt } from '../types'

function rowToPrompt(row: any): LudoPrompt {
  return {
    id:     row.id,
    teamId: row.team_id,
    text:   row.text,
    author: row.author,
    date:   row.date ?? '',
    pinned: row.pinned,
  }
}

export function useLudoPrompt(teamId: string) {
  const [prompt, setPrompt]     = useState<LudoPrompt | null>(null)
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setLoading(false); return }

    async function load() {
      const today = new Date().toISOString().slice(0, 10)
      const { data } = await supabase.from('ludo_prompts').select('*').eq('team_id', teamId)
      const all = (data ?? []).map(rowToPrompt)
      const todays = all.filter(p => p.date.slice(0, 10) === today)
      const pinned = all.filter(p => p.pinned).sort((a, b) => b.date.localeCompare(a.date))
      const recent = [...all].sort((a, b) => b.date.localeCompare(a.date))
      setPrompt(todays[0] ?? pinned[0] ?? recent[0] ?? null)
      setLoading(false)
    }

    load()

    const channel = supabase.channel(`ludo_prompts:${teamId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ludo_prompts',
          filter: `team_id=eq.${teamId}` }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [teamId])

  return { prompt, isLoading }
}
