import { useEffect, useState } from 'react'
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore'
import { db } from '../firebase'
import type { TeamMessage, MessageReply } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

export function useTeamMessages(teamId: string, role: string) {
  const [messages, setMessages] = useState<TeamMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const q = query(
      collection(db, 'teamMessages'),
      where('teamId', '==', teamId)
    )

    const unsub = onSnapshot(q, snap => {
      const all = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        createdAt: toIso((d.data() as any).createdAt),
      })) as TeamMessage[]

      // Filter to messages this role can see
      const visible = all.filter(m =>
        !m.audience?.length || m.audience.includes(role) || m.audience.includes('admin')
      )

      // Pinned first, then newest
      visible.sort((a, b) => {
        if (a.pinned && !b.pinned) return -1
        if (!a.pinned && b.pinned) return 1
        return b.createdAt.localeCompare(a.createdAt)
      })

      setMessages(visible)
      setIsLoading(false)
    }, () => setIsLoading(false))

    return unsub
  }, [teamId, role])

  return { messages, isLoading }
}

export function useMessageReplies(messageId: string) {
  const [replies, setReplies] = useState<MessageReply[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!messageId) { setReplies([]); setIsLoading(false); return }

    const q = query(
      collection(db, 'teamMessageReplies'),
      where('messageId', '==', messageId)
    )

    const unsub = onSnapshot(q, snap => {
      const all = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        createdAt: toIso((d.data() as any).createdAt),
      })) as MessageReply[]

      all.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      setReplies(all)
      setIsLoading(false)
    }, () => setIsLoading(false))

    return unsub
  }, [messageId])

  return { replies, isLoading }
}
