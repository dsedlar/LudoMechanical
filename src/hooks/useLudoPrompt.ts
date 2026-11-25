import { useEffect, useState } from 'react'
import { collection, query, where, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import type { LudoPrompt } from '../types'

export function useLudoPrompt(teamId: string) {
  const [prompt, setPrompt]     = useState<LudoPrompt | null>(null)
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setLoading(false); return }
    const today = new Date().toISOString().slice(0, 10)
    const q = query(collection(db, 'ludoPrompts'), where('teamId', '==', teamId))
    const unsub = onSnapshot(q, snap => {
      const all = snap.docs.map(d => ({ id: d.id, ...d.data() }) as LudoPrompt)
      const todays = all.filter(p => p.date.slice(0, 10) === today)
      const pinned = all.filter(p => p.pinned).sort((a, b) => b.date.localeCompare(a.date))
      const recent = [...all].sort((a, b) => b.date.localeCompare(a.date))
      setPrompt(todays[0] ?? pinned[0] ?? recent[0] ?? null)
      setLoading(false)
    }, () => setLoading(false))
    return unsub
  }, [teamId])

  return { prompt, isLoading }
}
