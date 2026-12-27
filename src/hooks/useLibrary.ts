import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type CardSlot = 'start' | 'required' | 'latest'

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
  featured?: CardSlot
  planDate?: string // the practice a plan belongs to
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
      featured: d.featured ?? undefined,
      planDate: d.plan_date ?? undefined,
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
      type: file ? 'file' : 'link', url: file ? '' : doc.url, file_path: filePath, file_size: file?.size ?? null, plan_date: doc.planDate || null,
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

  async function rename(doc: LibraryDoc, title: string) {
    const { data, error } = await supabase.from('team_documents').update({ title }).eq('id', doc.id).select('id')
    if (error || !data?.length) setError(error?.message ?? 'You do not have permission to rename this')
    await load()
  }

  async function setPlanDate(doc: LibraryDoc, date: string) {
    const { error } = await supabase.from('team_documents').update({ plan_date: date || null }).eq('id', doc.id)
    if (error) setError(error.message)
    await load()
  }

  /** Put a document on one of the large cards; an empty id clears the card. */
  async function feature(slot: CardSlot, id: string) {
    let result = await supabase.from('team_documents').update({ featured: null }).eq('featured', slot)
    if (!result.error && id) result = await supabase.from('team_documents').update({ featured: slot }).eq('id', id)
    if (result.error) setError(result.error.message)
    await load()
  }

  async function open(doc: LibraryDoc) {
    // Counted once per account; not awaited so the new tab still opens on the click
    supabase.from('document_opens').upsert({ document_id: doc.id }, { onConflict: 'document_id,user_id', ignoreDuplicates: true })
      .then(({ error }) => { if (error) console.error('Could not record the open', error.message) })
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

  return { docs, error, add, remove, open, feature, rename, setPlanDate }
}
