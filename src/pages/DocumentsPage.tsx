import { useState, useMemo, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useLibrary } from '../hooks/useLibrary'
import FeaturedDocs from '../components/FeaturedDocs'
import { planDateFrom } from '../lib/planDate'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  phaseBg: '#EDE8DB', text: '#111827', sub: '#6B7280', muted: '#9CA3AF', dark: '#181818'
}
const HDG_FONT = "'Oswald', sans-serif"

interface Doc {
  id: number | string
  category: string
  format: 'PDF' | 'Scout' | 'Template' | 'Newsletter' | 'Link'
  title: string
  description: string
  audience: 'Everyone' | 'Players' | 'Families' | 'Staff only'
  author: string
  date: string
  url?: string
  isUploaded?: boolean
  hasLocalFile?: boolean   // file stored in IndexedDB
  fileName?: string
  fileSize?: number
  fileMime?: string
  planDate?: string
}

const CATS = ['All', 'Program', 'Playbook', 'Development', 'Analytics', 'Game Prep', 'Practice Plans', 'Families', 'Staff']
const AUDIENCES = ['All audiences', 'Players', 'Families', 'Staff only']
const FORMATS: Doc['format'][] = ['PDF', 'Scout', 'Template', 'Newsletter', 'Link']
const AUDIENCE_OPTS: Doc['audience'][] = ['Everyone', 'Players', 'Families', 'Staff only']

const IDB_NAME = 'ludo_docs_db'
const IDB_STORE = 'files'
const LS_KEY = 'ludo_uploaded_docs'

// ── Files saved in this browser before the library was shared ──────────────────
function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function getFileFromIDB(id: string): Promise<{ buffer: ArrayBuffer; type: string; name: string } | null> {
  const db = await openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly')
    const req = tx.objectStore(IDB_STORE).get(id)
    req.onsuccess = () => resolve(req.result ?? null)
    req.onerror = () => reject(req.error)
  })
}

// ── localStorage helpers ──────────────────────────────────────────────────────

function loadSaved(): Doc[] {
  try {
    const raw = localStorage.getItem(LS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

function fmtBytes(n: number) {
  return n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / (1024 * 1024)).toFixed(1)} MB`
}

function guessFormat(mimeOrName: string): Doc['format'] {
  const s = mimeOrName.toLowerCase()
  if (s.includes('pdf')) return 'PDF'
  return 'PDF'
}

// ── Audience badge ────────────────────────────────────────────────────────────

function audienceBadge(a: Doc['audience']) {
  const styles: Record<string, React.CSSProperties> = {
    Everyone:     { background: C.phaseBg, color: C.sub },
    Players:      { background: '#00142D', color: '#fff' },
    Families:     { background: C.phaseBg, color: C.brand },
    'Staff only': { background: '#FEF9C3', color: '#92400E', border: '1px dashed #D97706' },
  }
  return (
    <span style={{
      fontFamily: HDG_FONT, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em',
      padding: '2px 6px', borderRadius: 2, ...styles[a],
    }}>
      {a}
    </span>
  )
}

// ── Upload Modal ──────────────────────────────────────────────────────────────

type UploadMode = 'file' | 'url'

interface UploadForm {
  title: string
  description: string
  category: string
  format: Doc['format']
  audience: Doc['audience']
  author: string
  url: string
}

function UploadModal({ onSave, onClose }: {
  onSave: (doc: Doc, file?: File) => Promise<void>
  onClose: () => void
}) {
  const [mode, setMode] = useState<UploadMode>('file')
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [form, setForm] = useState<UploadForm>({
    title: '', description: '', category: 'Program', format: 'PDF',
    audience: 'Everyone', author: 'Coach Sedlar', url: '',
  })
  const [urlError, setUrlError] = useState('')
  const [planDate, setPlanDate] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  function set(field: keyof UploadForm, val: string) {
    setForm(prev => ({ ...prev, [field]: val }))
    if (field === 'url') setUrlError('')
  }

  function handleFileSelect(f: File) {
    setFile(f)
    if (!form.title) set('title', f.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ').toUpperCase())
    set('format', guessFormat(f.type || f.name))
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFileSelect(f)
  }

  async function handleSave() {
    if (!form.title.trim()) return
    if (mode === 'url' && !form.url.trim()) { setUrlError('A URL is required'); return }
    if (mode === 'url') {
      try { new URL(form.url.trim()) } catch { setUrlError('Enter a valid URL starting with https://'); return }
    }
    if (mode === 'file' && !file) return

    setIsSaving(true)
    const doc: Doc = {
      id: '', date: '',
      category: form.category,
      format: form.format,
      title: form.title.trim().toUpperCase(),
      description: form.description.trim(),
      audience: form.audience,
      author: form.author.trim() || 'Staff',
      ...(form.category === 'Practice Plans' ? { planDate: planDate || planDateFrom(`${form.title} ${file?.name ?? ''}`) } : {}),
      ...(mode === 'url' ? { url: form.url.trim() } : {}),
    }
    setSaveError('')
    try { await onSave(doc, mode === 'file' && file ? file : undefined) }
    catch (e) { setSaveError(e instanceof Error ? e.message : 'Could not save'); setIsSaving(false) }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', border: `1px solid ${C.border}`, borderRadius: 3,
    padding: '8px 10px', fontSize: 13, color: C.text, background: '#fff',
    fontFamily: "'Instrument Sans', sans-serif", outline: 'none', boxSizing: 'border-box',
  }
  const labelStyle: React.CSSProperties = {
    fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase',
    letterSpacing: '0.08em', display: 'block', marginBottom: 4,
  }

  const canSave = !!form.title.trim() && (mode === 'url' ? !!form.url.trim() : !!file) && !isSaving

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: C.cream, border: `1px solid ${C.border}`, borderRadius: 6, width: 540, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.15em', margin: '0 0 2px' }}>
              PROGRAM LIBRARY
            </p>
            <h2 style={{ fontFamily: HDG_FONT, fontWeight: 900, fontSize: 24, color: C.brand, textTransform: 'uppercase', margin: 0 }}>
              ADD DOCUMENT
            </h2>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: C.muted }}>×</button>
        </div>

        {/* Mode toggle */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 20, border: `1px solid ${C.border}`, borderRadius: 3, overflow: 'hidden' }}>
          {(['file', 'url'] as UploadMode[]).map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              style={{
                flex: 1, padding: '8px 0', border: 'none', cursor: 'pointer',
                fontFamily: HDG_FONT, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em',
                background: mode === m ? C.brand : '#fff',
                color: mode === m ? '#fff' : C.sub,
              }}
            >
              {m === 'file' ? 'Upload from Computer' : 'Paste URL'}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* File drop zone or URL input */}
          {mode === 'file' ? (
            <div>
              <label style={labelStyle}>FILE *</label>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg"
                style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFileSelect(f) }}
              />
              <div
                onClick={() => fileRef.current?.click()}
                onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                style={{
                  border: `2px dashed ${isDragging ? C.brand : file ? '#10B981' : C.border}`,
                  borderRadius: 4, padding: '24px 16px', textAlign: 'center', cursor: 'pointer',
                  background: isDragging ? '#FFF5F5' : file ? '#F0FDF4' : '#fff',
                  transition: 'all 0.15s',
                }}
              >
                {file ? (
                  <>
                    <p style={{ fontFamily: HDG_FONT, fontSize: 13, color: '#10B981', margin: '0 0 4px', fontWeight: 700 }}>
                      {file.name}
                    </p>
                    <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>{fmtBytes(file.size)} · click to change</p>
                  </>
                ) : (
                  <>
                    <p style={{ fontFamily: HDG_FONT, fontSize: 13, color: C.sub, margin: '0 0 4px' }}>
                      DROP FILE HERE or click to browse
                    </p>
                    <p style={{ fontSize: 11, color: C.muted, margin: 0 }}>PDF, Word, PowerPoint, Excel, images</p>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label style={labelStyle}>DOCUMENT URL *</label>
              <input
                value={form.url}
                onChange={e => set('url', e.target.value)}
                placeholder="https://drive.google.com/… or any shareable link"
                style={{ ...inputStyle, borderColor: urlError ? C.brand : C.border }}
              />
              {urlError && <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.brand, margin: '4px 0 0' }}>{urlError}</p>}
              <p style={{ fontSize: 11, color: C.muted, margin: '4px 0 0' }}>
                Paste a shareable link from Google Drive, Dropbox, or any web URL.
              </p>
            </div>
          )}

          {/* Title */}
          <div>
            <label style={labelStyle}>TITLE *</label>
            <input
              value={form.title}
              onChange={e => set('title', e.target.value)}
              placeholder="e.g. PRACTICE PLAN — DEC 2"
              style={inputStyle}
            />
          </div>

          {/* Description */}
          <div>
            <label style={labelStyle}>DESCRIPTION</label>
            <input
              value={form.description}
              onChange={e => set('description', e.target.value)}
              placeholder="Brief description of this document"
              style={inputStyle}
            />
          </div>

          {/* Category + Format row */}
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>CATEGORY</label>
              <select
                value={form.category}
                onChange={e => set('category', e.target.value)}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                {CATS.filter(c => c !== 'All').map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {form.category === 'Practice Plans' && (
                <>
                  <label style={{ ...labelStyle, marginTop: 10 }}>PRACTICE DATE (SHOWS ON THE CALENDAR)</label>
                  <input type="date" value={planDate || planDateFrom(`${form.title} ${file?.name ?? ''}`)} onChange={e => setPlanDate(e.target.value)} style={inputStyle} />
                </>
              )}
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>FORMAT</label>
              <select
                value={form.format}
                onChange={e => set('format', e.target.value as Doc['format'])}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                {FORMATS.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
          </div>

          {/* Audience + Author row */}
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>AUDIENCE</label>
              <select
                value={form.audience}
                onChange={e => set('audience', e.target.value as Doc['audience'])}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                {AUDIENCE_OPTS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>AUTHOR</label>
              <input
                value={form.author}
                onChange={e => set('author', e.target.value)}
                placeholder="Coach Sedlar"
                style={inputStyle}
              />
            </div>
          </div>

          {/* Actions */}
          {saveError && <p style={{ color: C.brand, fontSize: 12, margin: 0 }}>{saveError}</p>}
          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <button
              onClick={onClose}
              style={{
                flex: 1, padding: '10px 0', border: `1px solid ${C.border}`, borderRadius: 3,
                background: '#fff', fontFamily: HDG_FONT, fontSize: 13, color: C.sub, cursor: 'pointer',
              }}
            >
              CANCEL
            </button>
            <button
              onClick={handleSave}
              disabled={!canSave}
              style={{
                flex: 2, padding: '10px 0', border: 'none', borderRadius: 3,
                background: canSave ? C.brand : '#D1C9BD',
                fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: '#fff',
                cursor: canSave ? 'pointer' : 'not-allowed',
                textTransform: 'uppercase', letterSpacing: '0.08em',
              }}
            >
              {isSaving ? 'SAVING...' : 'SAVE DOCUMENT'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function DocumentsPage() {
  const [catFilter,      setCatFilter]      = useState<string>('All')
  const [audienceFilter, setAudienceFilter] = useState<string>('All audiences')
  const [search,         setSearch]         = useState('')
  const [showUpload,     setShowUpload]     = useState(false)

  const { currentUser } = useAuth()
  const canManage = currentUser?.role === 'admin' || currentUser?.role === 'coach'
  const library = useLibrary(currentUser?.teamId ?? '')
  const allDocs = library.docs
  const openDoc = library.open

  const [localDocs, setLocalDocs] = useState<Doc[]>([])
  const [sharing, setSharing] = useState('')
  useEffect(() => { setLocalDocs(loadSaved()) }, [])

  async function shareLocal() {
    let left = localDocs
    for (const doc of localDocs) {
      setSharing(`Uploading ${doc.title}…`)
      try {
        const stored = doc.hasLocalFile ? await getFileFromIDB(String(doc.id)) : null
        if (doc.hasLocalFile && !stored) throw new Error('the file is no longer in this browser')
        await library.add(doc, stored ? new File([stored.buffer], stored.name, { type: stored.type }) : undefined)
        left = left.filter(d => d.id !== doc.id)
        localStorage.setItem(LS_KEY, JSON.stringify(left))
        setLocalDocs(left)
      } catch (e) {
        setSharing(`${doc.title}: ${e instanceof Error ? e.message : 'could not upload'}`)
        return
      }
    }
    setSharing('')
  }

  const catCounts = useMemo(() => {
    const counts: Record<string, number> = { All: allDocs.length }
    for (const d of allDocs) {
      counts[d.category] = (counts[d.category] ?? 0) + 1
    }
    return counts
  }, [allDocs])

  const filtered = useMemo(() => {
    return allDocs.filter(d => {
      const catOk = catFilter === 'All' || d.category === catFilter
      const audOk = audienceFilter === 'All audiences' || d.audience === audienceFilter
      const searchOk = !search ||
        d.title.toLowerCase().includes(search.toLowerCase()) ||
        d.description.toLowerCase().includes(search.toLowerCase()) ||
        d.category.toLowerCase().includes(search.toLowerCase()) ||
        d.author.toLowerCase().includes(search.toLowerCase())
      return catOk && audOk && searchOk
    })
  }, [allDocs, catFilter, audienceFilter, search])

  const recentlyUpdated = [...allDocs].reverse().slice(0, 3)

  async function handleSaveDoc(doc: Doc, file?: File) {
    await library.add(doc, file)
    setShowUpload(false)
  }

  return (
    <div style={{ background: C.cream, fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh', padding: '0 20px 32px' }}>

      {showUpload && <UploadModal onSave={handleSaveDoc} onClose={() => setShowUpload(false)} />}

      {/* Header */}
      <div style={{ paddingTop: 24, paddingBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 4 }}>
              PROGRAM LIBRARY · 2026-27 · WHO WE ARE AND HOW WE PLAY
            </p>
            <h1 style={{ fontFamily: HDG_FONT, fontWeight: 900, fontSize: 'clamp(44px, 5.5vw, 64px)', color: C.brand, textTransform: 'uppercase', lineHeight: 1, margin: 0 }}>
              DOCUMENTS
            </h1>
          </div>
          <div style={{ paddingTop: 8, display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="HUNT, Casper Points, itinerary..."
              style={{
                border: `1px solid ${C.border}`, padding: '8px 12px', borderRadius: 3,
                background: '#fff', width: 260, fontSize: 13, color: C.text, outline: 'none',
                fontFamily: "'Instrument Sans', sans-serif",
              }}
            />
            {canManage && (
              <button
                onClick={() => setShowUpload(true)}
                style={{
                  background: C.brand, border: 'none', borderRadius: 3,
                  padding: '8px 14px', fontFamily: HDG_FONT, fontSize: 12, fontWeight: 700,
                  color: '#fff', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.08em',
                  whiteSpace: 'nowrap',
                }}
              >
                + UPLOAD
              </button>
            )}
          </div>
        </div>
      </div>

      <FeaturedDocs docs={allDocs} canManage={canManage} onOpen={openDoc} onFeature={library.feature} />

      {(library.error || (canManage && localDocs.length > 0)) && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: C.text, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {library.error}
          {canManage && localDocs.length > 0 && (
            <>
              <span>{sharing || `${localDocs.length} document${localDocs.length === 1 ? ' is' : 's are'} saved only on this device.`}</span>
              <button onClick={shareLocal} style={{ background: C.brand, color: '#fff', border: 'none', borderRadius: 3, padding: '6px 12px', fontFamily: HDG_FONT, fontSize: 11, cursor: 'pointer' }}>
                SHARE WITH THE TEAM
              </button>
            </>
          )}
        </div>
      )}

      {/* Main content */}
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>

        {/* Left sidebar */}
        <div style={{ width: 180, flexShrink: 0 }}>
          <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6, marginTop: 0 }}>CATEGORY</p>
          {CATS.map(cat => {
            const active = catFilter === cat
            const count = catCounts[cat] ?? 0
            if (cat !== 'All' && !count) return null
            return (
              <div
                key={cat}
                onClick={() => setCatFilter(cat)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '5px 8px', borderRadius: 3, cursor: 'pointer', marginBottom: 1,
                  background: active ? C.brand : 'transparent', color: active ? '#fff' : C.sub,
                }}
                onMouseEnter={e => { if (!active) (e.currentTarget as HTMLDivElement).style.background = C.phaseBg }}
                onMouseLeave={e => { if (!active) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
              >
                <span style={{ fontFamily: HDG_FONT, fontSize: 12 }}>{cat}</span>
                <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 11 }}>{count}</span>
              </div>
            )
          })}

          <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6, marginTop: 20 }}>WHO IT IS FOR</p>
          {AUDIENCES.map(aud => {
            const active = audienceFilter === aud
            return (
              <div
                key={aud}
                onClick={() => setAudienceFilter(aud)}
                style={{
                  padding: '5px 8px', borderRadius: 3, cursor: 'pointer', marginBottom: 1,
                  background: active ? C.brand : 'transparent', color: active ? '#fff' : C.sub,
                }}
                onMouseEnter={e => { if (!active) (e.currentTarget as HTMLDivElement).style.background = C.phaseBg }}
                onMouseLeave={e => { if (!active) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
              >
                <span style={{ fontFamily: HDG_FONT, fontSize: 12 }}>{aud}</span>
              </div>
            )
          })}

          {recentlyUpdated.length > 0 && (
            <>
              <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6, marginTop: 20 }}>RECENTLY ADDED</p>
              {recentlyUpdated.map(r => (
                <div key={r.id} onClick={() => openDoc(r)} style={{ marginBottom: 8, cursor: 'pointer' }}>
                  <p style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 12, color: C.text, margin: '0 0 1px' }}>{r.title}</p>
                  <p style={{ fontSize: 10, color: C.muted, margin: 0 }}>{r.date}</p>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Document grid */}
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 15, color: C.text, textTransform: 'uppercase' }}>
              {catFilter === 'All' ? 'ALL DOCUMENTS' : catFilter.toUpperCase()}
            </span>
            <span style={{ fontSize: 12, color: C.muted }}>
              {filtered.length} document{filtered.length !== 1 ? 's' : ''}{search && ` matching "${search}"`}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 0', color: C.muted }}>
              <p style={{ fontFamily: HDG_FONT, fontSize: 16, textTransform: 'uppercase', margin: '0 0 8px' }}>No documents found</p>
              <p style={{ fontSize: 12 }}>{search ? `No results for "${search}"` : allDocs.length === 0 ? canManage ? 'Use + Upload to add your first document.' : 'Nothing has been shared yet.' : 'No documents match these filters.'}</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {filtered.map(doc => (
                <div
                  key={doc.id}
                  onClick={() => openDoc(doc)}
                  style={{
                    background: C.card, border: `1px solid ${C.border}`, borderRadius: 5,
                    padding: 14, cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', transition: 'box-shadow 0.15s',
                    position: 'relative',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = '0 2px 8px rgba(0,0,0,0.08)' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = 'none' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4 }}>
                    <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{doc.category}</span>
                    <span style={{ border: `1px solid ${C.border}`, borderRadius: 2, padding: '1px 6px', fontFamily: HDG_FONT, fontSize: 9, color: C.sub, whiteSpace: 'nowrap' }}>{doc.format}</span>
                  </div>

                  <p style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 16, color: C.text, textTransform: 'uppercase', marginTop: 6, marginBottom: 0, lineHeight: 1.2 }}>
                    {doc.title}
                  </p>

                  <p style={{ fontSize: 11, color: C.sub, marginTop: 4, marginBottom: 0, lineHeight: 1.4 }}>
                    {doc.description || (doc.fileName ? doc.fileName : ' ')}
                  </p>

                  {doc.fileSize && (
                    <p style={{ fontSize: 10, color: C.muted, margin: '2px 0 0' }}>{fmtBytes(doc.fileSize)}</p>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 'auto', paddingTop: 10, flexWrap: 'wrap' }}>
                    {audienceBadge(doc.audience as Doc['audience'])}
                    <span style={{ fontSize: 10, color: C.muted }}>{doc.author}</span>
                    <span style={{ fontSize: 10, color: C.muted }}>· {doc.date}</span>
                  </div>

                  {canManage && doc.category === 'Practice Plans' && (
                    <input type="date" value={doc.planDate ?? ''} aria-label={`Practice date for ${doc.title}`}
                      onClick={e => e.stopPropagation()}
                      onChange={e => library.setPlanDate(allDocs.find(d => d.id === doc.id)!, e.target.value)}
                      style={{ marginTop: 6, marginBottom: 14, fontSize: 11, border: `1px solid ${C.border}`, borderRadius: 3, padding: '2px 6px', color: C.text, alignSelf: 'flex-start' }} />
                  )}
                  {canManage && (
                    <button
                      onClick={e => {
                        e.stopPropagation()
                        const title = window.prompt('Document title', doc.title)?.trim().toUpperCase()
                        if (title && title !== doc.title) library.rename(doc, title)
                      }}
                      style={{
                        position: 'absolute', bottom: 8, right: 64, background: 'none', border: 'none',
                        cursor: 'pointer', fontFamily: HDG_FONT, fontSize: 9, color: C.muted,
                        textTransform: 'uppercase', letterSpacing: '0.05em', padding: 2,
                      }}
                      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = C.brand }}
                      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = C.muted }}
                    >
                      EDIT TITLE
                    </button>
                  )}
                  {canManage && (
                    <button
                      onClick={e => { e.stopPropagation(); if (window.confirm(`Remove "${doc.title}" for everyone?`)) library.remove(doc) }}
                      style={{
                        position: 'absolute', bottom: 8, right: 8, background: 'none', border: 'none',
                        cursor: 'pointer', fontFamily: HDG_FONT, fontSize: 9, color: C.muted,
                        textTransform: 'uppercase', letterSpacing: '0.05em', padding: 2,
                      }}
                      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = C.brand }}
                      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = C.muted }}
                    >
                      REMOVE
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, marginTop: 24, borderTop: `1px solid ${C.border}` }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          COMMIT TO THE PROCESS · EMBRACE CHALLENGES · CREATE LEGACY
        </span>
      </div>
    </div>
  )
}
