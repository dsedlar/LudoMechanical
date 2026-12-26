import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface LibraryDoc {
  id: string
  category: string
  format: string
  title: string
  description: string
  audience: string
  author: string
  date: string
  url?: string
  filePath?: string
  fileName?: string
  fileSize?: number
}

/** Team documents shared through the database; the database decides who sees what. */
export function useLibrary(teamId: string) {
  const [docs, setDocs]   = useState<LibraryDoc[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('team_documents').select('*').order('uploaded_at')
    if (error) { setError(error.message); return }
    setDocs((data ?? []).map(d => ({
      id: d.id, category: d.category, format: d.format, title: d.title, description: d.description,
      audience: d.audience?.[0] ?? 'Staff only', author: d.author,
      date: new Date(d.uploaded_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      url: d.url || undefined, filePath: d.file_path ?? undefined,
      fileName: d.file_path?.split('/').at(-1), fileSize: d.file_size ?? undefined,
    })))
  }, [])

  useEffect(() => { load() }, [load])

  async function add(doc: Omit<LibraryDoc, 'id' | 'date' | 'filePath'>, file?: File) {
    const id = crypto.randomUUID()
    let filePath: string | null = null
    if (file) {
      // Storage keys accept a limited set of characters
      filePath = `${teamId}/${id}/${file.name.replace(/[^\w.-]+/g, '_')}`
      const { error } = await supabase.storage.from('documents').upload(filePath, file, { contentType: file.type || undefined })
      if (error) throw new Error(error.message)
    }
    const { error } = await supabase.from('team_documents').insert({
      id, team_id: teamId, title: doc.title, description: doc.description, category: doc.category,
      format: doc.format, author: doc.author, audience: [doc.audience],
      type: file ? 'file' : 'link', url: file ? '' : doc.url, file_path: filePath, file_size: file?.size ?? null,
    })
    if (error) {
      if (filePath) await supabase.storage.from('documents').remove([filePath])
      throw new Error(error.message)
    }
    await load()
  }

  async function remove(doc: LibraryDoc) {
    // The file goes first: once its row is gone nothing points to it
    if (doc.filePath) {
      const { error } = await supabase.storage.from('documents').remove([doc.filePath])
      if (error) { setError(error.message); return }
    }
    const { error } = await supabase.from('team_documents').delete().eq('id', doc.id)
    if (error) setError(error.message)
    await load()
  }

  async function open(doc: LibraryDoc) {
    if (!doc.filePath) {
      if (doc.url) window.open(doc.url, '_blank', 'noopener,noreferrer')
      return
    }
    // Open the tab during the click, or iPad Safari blocks it
    const tab = window.open('', '_blank')
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(doc.filePath, 3600)
    if (error || !data) { tab?.close(); setError(error?.message ?? 'Could not open that file'); return }
    if (tab) { tab.opener = null; tab.location.href = data.signedUrl }
    else window.location.href = data.signedUrl
  }

  return { docs, error, add, remove, open }
}
