import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { TeamMessage, MessageReply } from '../types'

function rowToMessage(row: any): TeamMessage {
  return {
    id:          row.id,
    teamId:      row.team_id,
    authorId:    row.author_id,
    authorName:  row.author_name,
    authorRole:  row.author_role,
    body:        row.body,
    createdAt:   row.created_at ?? '',
    audience:    row.audience ?? [],
    pinned:      row.pinned,
    replyCount:  row.reply_count ?? 0,
  }
}

function rowToReply(row: any): MessageReply {
  return {
    id:          row.id,
    messageId:   row.message_id,
    teamId:      row.team_id,
    authorId:    row.author_id,
    authorName:  row.author_name,
    authorRole:  row.author_role,
    body:        row.body,
    createdAt:   row.created_at ?? '',
  }
}

export function useTeamMessages(teamId: string, role: string) {
  const [messages, setMessages] = useState<TeamMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setIsLoading(false); return }

    async function load() {
      setIsLoading(true)
      const { data } = await supabase
        .from('team_messages')
        .select('*')
        .eq('team_id', teamId)
        .order('created_at', { ascending: false })

      const all = (data ?? []).map(rowToMessage)
      const visible = all.filter(m =>
        !m.audience?.length || m.audience.includes(role) || m.audience.includes('admin')
      )
      visible.sort((a, b) => {
        if (a.pinned && !b.pinned) return -1
        if (!a.pinned && b.pinned) return 1
        return b.createdAt.localeCompare(a.createdAt)
      })
      setMessages(visible)
      setIsLoading(false)
    }

    load()

    const channel = supabase.channel(`team_messages:${teamId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_messages',
          filter: `team_id=eq.${teamId}` }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [teamId, role])

  return { messages, isLoading }
}

export function useMessageReplies(messageId: string) {
  const [replies, setReplies] = useState<MessageReply[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!messageId) { setReplies([]); setIsLoading(false); return }

    async function load() {
      setIsLoading(true)
      const { data } = await supabase
        .from('message_replies')
        .select('*')
        .eq('message_id', messageId)
        .order('created_at', { ascending: true })
      setReplies((data ?? []).map(rowToReply))
      setIsLoading(false)
    }

    load()

    const channel = supabase.channel(`replies:${messageId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'message_replies',
          filter: `message_id=eq.${messageId}` }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [messageId])

  return { replies, isLoading }
}
