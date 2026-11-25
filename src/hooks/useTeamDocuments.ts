import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { TeamDocument } from '../types'

function rowToDoc(row: any): TeamDocument {
  return {
    id:          row.id,
    teamId:      row.team_id,
    title:       row.title,
    description: row.description ?? '',
    category:    row.category,
    type:        row.type,
    url:         row.url,
    audience:    row.audience ?? [],
    uploadedAt:  row.uploaded_at ?? '',
    fileSize:    row.file_size ?? undefined,
  }
}

export function useTeamDocuments(teamId: string, role: string) {
  const [documents, setDocuments] = useState<TeamDocument[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setIsLoading(false); return }

    async function load() {
      setIsLoading(true)
      const { data } = await supabase
        .from('team_documents')
        .select('*')
        .eq('team_id', teamId)
        .order('uploaded_at', { ascending: false })

      const all = (data ?? []).map(rowToDoc)
      const visible = all.filter(d =>
        !d.audience?.length || d.audience.includes(role) || d.audience.includes('admin')
      )
      setDocuments(visible)
      setIsLoading(false)
    }

    load()

    const channel = supabase.channel(`team_documents:${teamId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_documents',
          filter: `team_id=eq.${teamId}` }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [teamId, role])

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
    await supabase.from('team_documents').delete().eq('id', document.id)
    // Note: file storage deletion (Supabase Storage) can be added here if needed
  }

  return { documents, categories, isLoading, deleteDocument }
}

export const DEFAULT_CATEGORIES = ['Team Handbook', 'Forms & Waivers', 'Scouting Reports', 'Film & Video', 'Strength & Conditioning', 'Academics']
