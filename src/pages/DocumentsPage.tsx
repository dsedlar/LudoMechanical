import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import type { TeamDocument } from '../types'
import { useTeamDocuments } from '../hooks/useTeamDocuments'
import AddDocumentModal from '../components/AddDocumentModal'

const TEAM_ID = 'ves-basketball'

function fileSize(bytes?: number): string | null {
  if (bytes == null) return null
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function audienceLabel(audience: string[]): string {
  const has = (r: string) => audience.includes(r)
  if (has('player') && has('parent') && has('alumni')) return 'Everyone'
  const labels: string[] = []
  if (has('manager')) labels.push('Managers')
  if (has('player'))  labels.push('Players')
  if (has('parent'))  labels.push('Parents')
  if (has('alumni'))  labels.push('Alumni')
  if (!labels.length) return 'Staff Only'
  return labels.join(', ')
}

function formatDate(iso: string): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return ''
  }
}

// ─── Document Row ─────────────────────────────────────────────────────────────
function DocRow({ doc, onDelete, canManage }: {
  doc: TeamDocument; onDelete: () => void; canManage: boolean
}) {
  const isPdf  = doc.type === 'pdf'
  const color  = isPdf ? '#EF4444' : '#3B82F6'
  const icon   = isPdf ? '📄' : '🔗'
  const size   = fileSize(doc.fileSize)

  function open() {
    window.open(doc.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="flex items-center gap-4 px-4 py-3.5 group"
         style={{ borderBottom: '1px solid #0C1D34' }}>
      {/* Type icon */}
      <button onClick={open}
              className="w-11 h-11 flex items-center justify-center rounded flex-shrink-0"
              style={{ background: color + '1A' }}>
        <span className="text-lg">{icon}</span>
      </button>

      {/* Info */}
      <button onClick={open} className="flex-1 min-w-0 text-left">
        <p className="text-sm font-semibold text-white truncate">{doc.title}</p>
        {doc.description && (
          <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-dim)' }}>{doc.description}</p>
        )}
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <span className="px-1.5 py-0.5 rounded-full text-xs font-semibold"
                style={{ background: '#0C1D34', color: 'var(--text-muted)' }}>
            {audienceLabel(doc.audience ?? [])}
          </span>
          {size && <span className="text-xs" style={{ color: '#4B5563' }}>{size}</span>}
          {doc.uploadedAt && (
            <span className="text-xs" style={{ color: '#4B5563' }}>{formatDate(doc.uploadedAt)}</span>
          )}
        </div>
      </button>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0">
        <button onClick={open}
                className="p-2 rounded text-sm"
                style={{ color: 'var(--text-dim)' }}
                title={isPdf ? 'Open PDF' : 'Open Link'}>
          {isPdf ? '↗' : '↗'}
        </button>
        {canManage && (
          <button onClick={onDelete}
                  className="p-2 rounded text-sm opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ color: '#EF4444' }}
                  title="Delete">
            🗑
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Delete confirm ───────────────────────────────────────────────────────────
function DeleteConfirm({ doc, onConfirm, onCancel, isDeleting }: {
  doc: TeamDocument; onConfirm: () => void; onCancel: () => void; isDeleting: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onCancel()}>
      <div className="w-full max-w-sm rounded p-6 space-y-4"
           style={{ background: 'var(--bg-card)', border: '1px solid #0C1D34' }}>
        <div className="text-center">
          <p className="text-2xl mb-2">🗑️</p>
          <p className="text-base font-black text-white">Delete Document?</p>
          <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>
            "{doc.title}" will be permanently removed.
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-3 rounded text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
          <button onClick={onConfirm} disabled={isDeleting}
                  className="flex-1 py-3 rounded text-sm font-bold text-white"
                  style={{ background: '#EF4444', opacity: isDeleting ? 0.5 : 1 }}>
            {isDeleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function DocumentsPage() {
  const { currentUser } = useAuth()
  const teamId   = currentUser?.teamId ?? TEAM_ID
  const role     = currentUser?.role ?? 'player'
  const canManage = isStaff(role)

  const { categories, isLoading, deleteDocument } = useTeamDocuments(teamId, role)

  const [showAdd, setShowAdd]       = useState(false)
  const [toDelete, setToDelete]     = useState<TeamDocument | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const existingCategories = categories.map(c => c.name)
  const totalDocs = categories.reduce((n, c) => n + c.docs.length, 0)

  async function confirmDelete() {
    if (!toDelete) return
    setIsDeleting(true); setDeleteError('')
    try {
      await deleteDocument(toDelete)
      setToDelete(null)
    } catch (e: any) {
      setDeleteError(e.message ?? 'Delete failed')
    } finally {
      setIsDeleting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="w-6 h-6 border-2 rounded-full animate-spin"
             style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, paddingTop: 12 }}>DOCUMENTS</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-dim)' }}>
            {totalDocs === 0 ? 'No documents yet' : `${totalDocs} document${totalDocs !== 1 ? 's' : ''} in ${categories.length} folder${categories.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        {canManage && (
          <button onClick={() => setShowAdd(true)}
                  className="px-4 py-2 rounded text-sm font-bold text-white flex items-center gap-2"
                  style={{ background: '#B20000' }}>
            <span>+</span> Add
          </button>
        )}
      </div>

      {/* Empty state */}
      {categories.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-20 h-20 flex items-center justify-center rounded-full"
               style={{ background: '#B200001A' }}>
            <span className="text-3xl">📁</span>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold text-white">No Documents Yet</p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-dim)' }}>
              {canManage ? 'Tap Add to upload a PDF or add a link.' : 'No documents have been shared with you yet.'}
            </p>
          </div>
          {canManage && (
            <button onClick={() => setShowAdd(true)}
                    className="px-6 py-3 rounded-full text-sm font-bold text-white"
                    style={{ background: '#B20000' }}>
              Add First Document
            </button>
          )}
        </div>
      )}

      {/* Category groups */}
      {categories.map(cat => (
        <div key={cat.name} className="rounded overflow-hidden"
             style={{ border: '1px solid #0C1D34' }}>
          {/* Folder header */}
          <div className="flex items-center gap-2 px-4 py-3 border-b"
               style={{ background: 'var(--bg-raised)', borderColor: '#0C1D34' }}>
            <span style={{ color: '#F59E0B' }}>📁</span>
            <span className="text-sm font-bold text-white">{cat.name}</span>
            <span className="ml-auto text-xs font-semibold" style={{ color: '#4B5563' }}>
              {cat.docs.length} {cat.docs.length === 1 ? 'doc' : 'docs'}
            </span>
          </div>

          {/* Doc rows */}
          <div style={{ background: 'var(--bg-card)' }}>
            {cat.docs.map((d, i) => (
              <DocRow
                key={d.id}
                doc={d}
                canManage={canManage}
                onDelete={() => setToDelete(d)}
              />
            ))}
          </div>
        </div>
      ))}

      {deleteError && (
        <p className="text-sm text-center" style={{ color: '#EF4444' }}>{deleteError}</p>
      )}

      {showAdd && (
        <AddDocumentModal
          teamId={teamId}
          existingCategories={existingCategories}
          onSaved={() => setShowAdd(false)}
          onClose={() => setShowAdd(false)}
        />
      )}

      {toDelete && (
        <DeleteConfirm
          doc={toDelete}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
          isDeleting={isDeleting}
        />
      )}
    </div>
  )
}
