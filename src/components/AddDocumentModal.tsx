import { useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import type { TeamDocument, DocType } from '../types'
import { DEFAULT_CATEGORIES } from '../hooks/useTeamDocuments'

function todayISO() { return new Date().toISOString() }

const AUDIENCE_OPTIONS = [
  { key: 'manager', label: 'Managers',  icon: '📋', color: '#8B5CF6' },
  { key: 'player',  label: 'Players',   icon: '🏀', color: '#3B82F6' },
  { key: 'parent',  label: 'Parents',   icon: '👨‍👩‍👦', color: '#10B981' },
  { key: 'alumni',  label: 'Alumni',    icon: '🏆', color: '#F59E0B' },
]

export default function AddDocumentModal({ teamId, existingCategories, onSaved, onClose }: {
  teamId: string
  existingCategories: string[]
  onSaved: () => void
  onClose: () => void
}) {
  const [docType, setDocType]       = useState<DocType>('link')
  const [title, setTitle]           = useState('')
  const [description, setDesc]      = useState('')
  const [linkURL, setLinkURL]       = useState('')
  const [category, setCategory]     = useState(existingCategories[0] ?? DEFAULT_CATEGORIES[0])
  const [isNewCat, setIsNewCat]     = useState(false)
  const [newCat, setNewCat]         = useState('')
  const [audience, setAudience]     = useState<Set<string>>(new Set(['manager', 'player', 'parent', 'alumni']))

  const [pdfFile, setPdfFile]       = useState<File | null>(null)
  const [isSaving, setIsSaving]     = useState(false)
  const [uploadPct, setUploadPct]   = useState(0)
  const [error, setError]           = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const finalCategory = isNewCat ? newCat.trim() : category
  const canSave = title.trim() &&
    finalCategory &&
    (docType === 'link' ? linkURL.trim() : pdfFile != null) &&
    !isSaving

  function toggleAudience(key: string) {
    setAudience(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  async function handleSave() {
    if (!canSave) return
    setError(''); setIsSaving(true); setUploadPct(0)
    try {
      const docId = crypto.randomUUID()
      let url = linkURL.trim()

      if (docType === 'pdf' && pdfFile) {
        const path = `${teamId}/${docId}.pdf`
        const { error: uploadErr } = await supabase.storage
          .from('documents')
          .upload(path, pdfFile, { contentType: 'application/pdf' })
        if (uploadErr) throw uploadErr
        const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(path)
        url = publicUrl
        setUploadPct(100)
      }

      const fullAudience = ['admin', 'coach', ...Array.from(audience)]
      const { error: sbErr } = await supabase.from('team_documents').insert({
        id:          docId,
        team_id:     teamId,
        title:       title.trim(),
        description: description.trim(),
        category:    finalCategory,
        type:        docType,
        url,
        audience:    fullAudience,
        file_size:   pdfFile?.size ?? null,
      })
      if (sbErr) throw sbErr
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Save failed')
    } finally {
      setIsSaving(false)
    }
  }

  const allCategories = Array.from(new Set([...existingCategories, ...DEFAULT_CATEGORIES])).sort()

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-lg max-h-[94vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: '#0C1D34' }}>
          <h2 className="text-lg font-black text-white">Add Document</h2>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">

          {/* Type toggle */}
          <div className="flex gap-2">
            {([
              { type: 'link' as DocType, label: 'Web Link', icon: '🔗', color: '#3B82F6' },
              { type: 'pdf'  as DocType, label: 'PDF File',  icon: '📄', color: '#EF4444' },
            ]).map(({ type, label, icon, color }) => (
              <button key={type} onClick={() => setDocType(type)}
                      className="flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                      style={{
                        background: docType === type ? color + '22' : 'var(--bg-raised)',
                        color: docType === type ? color : 'var(--text-dim)',
                        border: `1px solid ${docType === type ? color : '#132340'}`,
                      }}>
                {icon} {label}
              </button>
            ))}
          </div>

          {/* Title + Description */}
          <Section label="DETAILS">
            <Field label="TITLE *" value={title} onChange={setTitle} placeholder="e.g. Team Handbook 2025–26" />
            <div className="mt-3">
              <Field label="DESCRIPTION (optional)" value={description} onChange={setDesc} placeholder="Brief description…" />
            </div>
          </Section>

          {/* Content */}
          {docType === 'link' ? (
            <Section label="WEB LINK">
              <Field label="URL *" value={linkURL} onChange={setLinkURL}
                     placeholder="https://…" type="url" />
            </Section>
          ) : (
            <Section label="PDF FILE">
              <input ref={fileRef} type="file" accept=".pdf,application/pdf"
                     className="hidden"
                     onChange={e => {
                       const f = e.target.files?.[0] ?? null
                       setPdfFile(f)
                       if (f && !title) setTitle(f.name.replace(/\.pdf$/i, ''))
                     }} />
              <button onClick={() => fileRef.current?.click()}
                      className="w-full p-4 rounded-xl flex items-center gap-4 text-left"
                      style={{ background: 'var(--bg-raised)', border: '1px solid #132340' }}>
                <div className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0"
                     style={{ background: '#EF444422' }}>
                  <span className="text-xl">{pdfFile ? '📄' : '➕'}</span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {pdfFile ? pdfFile.name : 'Choose PDF from device'}
                  </p>
                  {pdfFile && (
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
                      {pdfFile.size < 1024 * 1024
                        ? `${Math.round(pdfFile.size / 1024)} KB`
                        : `${(pdfFile.size / (1024 * 1024)).toFixed(1)} MB`}
                    </p>
                  )}
                </div>
                <span className="ml-auto text-xs font-semibold" style={{ color: '#B20000' }}>
                  {pdfFile ? 'Change' : 'Browse'}
                </span>
              </button>
              {isSaving && docType === 'pdf' && uploadPct < 100 && (
                <div className="mt-2 rounded-full overflow-hidden h-1.5" style={{ background: '#0C1D34' }}>
                  <div className="h-full rounded-full transition-all"
                       style={{ width: `${uploadPct}%`, background: '#EF4444' }} />
                </div>
              )}
            </Section>
          )}

          {/* Category / Folder */}
          <Section label="FOLDER">
            <div className="space-y-1">
              {allCategories.map(cat => (
                <button key={cat} onClick={() => { setCategory(cat); setIsNewCat(false) }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-left"
                        style={{
                          background: !isNewCat && category === cat ? '#F59E0B22' : 'transparent',
                          color: !isNewCat && category === cat ? '#F59E0B' : 'var(--text-muted)',
                        }}>
                  <span>📁</span>
                  <span>{cat}</span>
                  {!isNewCat && category === cat && <span className="ml-auto text-xs">✓</span>}
                </button>
              ))}
              <button onClick={() => setIsNewCat(v => !v)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-left"
                      style={{
                        background: isNewCat ? '#3B82F622' : 'transparent',
                        color: isNewCat ? '#3B82F6' : 'var(--text-dim)',
                      }}>
                <span>📂+</span>
                <span>New Folder…</span>
                {isNewCat && <span className="ml-auto text-xs">✓</span>}
              </button>
              {isNewCat && (
                <div className="pt-1">
                  <Field label="FOLDER NAME" value={newCat} onChange={setNewCat}
                         placeholder="e.g. Scouting Reports" />
                </div>
              )}
            </div>
          </Section>

          {/* Audience */}
          <Section label="WHO CAN SEE THIS?">
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #0C1D34' }}>
              {/* Always-on row */}
              <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: '#0C1D34' }}>
                <span style={{ color: '#B20000' }}>🔑</span>
                <span className="text-sm font-semibold text-white flex-1">Coaches & Admins</span>
                <span className="text-xs font-bold" style={{ color: 'var(--text-dim)' }}>Always</span>
              </div>
              {AUDIENCE_OPTIONS.map(({ key, label, icon, color }, i) => (
                <label key={key}
                       className={`flex items-center gap-3 px-4 py-3 cursor-pointer ${i < AUDIENCE_OPTIONS.length - 1 ? 'border-b' : ''}`}
                       style={{ borderColor: '#0C1D34' }}>
                  <span>{icon}</span>
                  <span className="text-sm font-semibold text-white flex-1">{label}</span>
                  <div onClick={() => toggleAudience(key)}
                       className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
                       style={{ background: audience.has(key) ? color : '#132340' }}>
                    <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
                         style={{ transform: audience.has(key) ? 'translateX(22px)' : 'translateX(2px)' }} />
                  </div>
                </label>
              ))}
            </div>
          </Section>

          {error && <p className="text-sm text-center" style={{ color: '#EF4444' }}>{error}</p>}
        </div>

        <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: '#0C1D34' }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
          <button onClick={handleSave} disabled={!canSave}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: canSave ? '#B20000' : '#132340' }}>
            {isSaving ? (docType === 'pdf' ? 'Uploading…' : 'Saving…') : 'Save Document'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>{label}</p>
      {children}
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)}
             placeholder={placeholder}
             className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
             style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }} />
    </div>
  )
}
