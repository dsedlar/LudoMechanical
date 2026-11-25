import { useEffect, useState } from 'react'
import { collection, query, where, onSnapshot, doc, deleteDoc } from 'firebase/firestore'
import { ref, deleteObject } from 'firebase/storage'
import { db, storage } from '../firebase'
import type { TeamDocument } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

export function useTeamDocuments(teamId: string, role: string) {
  const [documents, setDocuments] = useState<TeamDocument[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const col = collection(db, 'teamDocuments')
    const q = query(col, where('teamId', '==', teamId))

    const unsub = onSnapshot(q, snap => {
      const all = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        uploadedAt: toIso((d.data() as any).uploadedAt),
      })) as TeamDocument[]

      // Filter to docs this role can see
      const visible = all.filter(d =>
        !d.audience?.length || d.audience.includes(role) || d.audience.includes('admin')
      )

      // Sort newest first within each category
      visible.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
      setDocuments(visible)
      setIsLoading(false)
    }, () => setIsLoading(false))

    return unsub
  }, [teamId, role])

  // Group by category
  const categories: Array<{ name: string; docs: TeamDocument[] }> = (() => {
    const map: Record<string, TeamDocument[]> = {}
    for (const d of documents) {
      const cat = d.category || 'General'
      map[cat] = map[cat] ?? []
      map[cat].push(d)
    }
    return Object.entries(map)
      .map(([name, docs]) => ({ name, docs }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })()

  async function deleteDocument(document: TeamDocument): Promise<void> {
    await deleteDoc(doc(db, 'teamDocuments', document.id))
    if (document.type === 'pdf' && document.url) {
      try {
        const storageRef = ref(storage, `documents/${teamId}/${document.id}.pdf`)
        await deleteObject(storageRef)
      } catch {
        // Ignore storage delete errors (file may already be gone)
      }
    }
  }

  return { documents, categories, isLoading, deleteDocument }
}

export const DEFAULT_CATEGORIES = ['Team Handbook', 'Forms & Waivers', 'Scouting Reports', 'Film & Video', 'Strength & Conditioning', 'Academics']
