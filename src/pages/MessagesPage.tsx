import { useState, useRef, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { isStaff, roleColor } from '../types'
import type { TeamMessage, MessageReply, UserRole } from '../types'
import { useTeamMessages, useMessageReplies } from '../hooks/useTeamMessages'

const TEAM_ID = 'ves-basketball'

const AUDIENCE_OPTIONS = [
  { key: 'manager', label: 'Managers',  icon: '📋', color: '#8B5CF6' },
  { key: 'player',  label: 'Players',   icon: '🏀', color: '#3B82F6' },
  { key: 'parent',  label: 'Parents',   icon: '👨‍👩‍👦', color: '#10B981' },
  { key: 'alumni',  label: 'Alumni',    icon: '🏆', color: '#F59E0B' },
]

function timeAgo(iso: string): string {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const mins  = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days  = Math.floor(diff / 86400000)
  if (mins < 1)   return 'just now'
  if (mins < 60)  return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7)   return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function audienceSummary(audience: string[]): string {
  const has = (r: string) => audience.includes(r)
  if (has('player') && has('parent') && has('alumni') && has('manager')) return 'Everyone'
  const labels: string[] = []
  if (has('manager')) labels.push('Managers')
  if (has('player'))  labels.push('Players')
  if (has('parent'))  labels.push('Parents')
  if (has('alumni'))  labels.push('Alumni')
  if (!labels.length) return 'Staff Only'
  return labels.join(', ')
}

function RoleBadge({ role }: { role: UserRole }) {
  const color = roleColor[role] ?? 'var(--text-dim)'
  return (
    <span className="px-1.5 py-0.5 rounded-full text-xs font-bold capitalize"
          style={{ background: color + '22', color }}>
      {role}
    </span>
  )
}

function Avatar({ name, role, size = 8 }: { name: string; role: UserRole; size?: number }) {
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const color    = roleColor[role] ?? 'var(--text-dim)'
  return (
    <div className={`w-${size} h-${size} rounded-full flex items-center justify-center text-xs font-black text-white flex-shrink-0`}
         style={{ background: color, fontSize: size < 9 ? 11 : 13 }}>
      {initials}
    </div>
  )
}

// ─── Message Card ─────────────────────────────────────────────────────────────
function MessageCard({ msg, currentUserId, canManage, onOpenThread, onPin, onDelete, onEdit }: {
  msg: TeamMessage
  currentUserId: string
  canManage: boolean
  onOpenThread: () => void
  onPin: () => void
  onDelete: () => void
  onEdit: () => void
}) {
  const [showMenu, setShowMenu] = useState(false)
  const mine  = msg.authorId === currentUserId
  const isNew = Date.now() - new Date(msg.createdAt).getTime() < 86400000

  return (
    <div className="rounded overflow-hidden relative"
         style={{ background: 'var(--bg-card)', border: `1px solid ${msg.pinned ? '#B2000044' : 'var(--border)'}` }}>

      {/* Pinned indicator */}
      {msg.pinned && (
        <div className="flex items-center gap-1.5 px-4 py-2 border-b text-xs font-bold"
             style={{ background: '#B200001A', borderColor: '#B2000033', color: '#B20000' }}>
          📌 Pinned
        </div>
      )}

      {/* Body */}
      <div className="px-4 pt-4 pb-3">
        {/* Author row */}
        <div className="flex items-start gap-3">
          <Avatar name={msg.authorName} role={msg.authorRole} size={9} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-[color:var(--text)]">{msg.authorName}</span>
              <RoleBadge role={msg.authorRole} />
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{timeAgo(msg.createdAt)}</span>
              {isNew && (
                <span className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                      style={{ background: '#34D39922', color: '#34D399' }}>NEW</span>
              )}
            </div>
            <span className="text-xs" style={{ color: '#4B5563' }}>
              To: {audienceSummary(msg.audience ?? [])}
            </span>
          </div>

          {/* Menu button */}
          {(canManage || mine) && (
            <div className="relative">
              <button onClick={() => setShowMenu(v => !v)}
                      className="w-7 h-7 flex items-center justify-center rounded text-sm"
                      style={{ color: 'var(--text-dim)', background: showMenu ? 'var(--bg-raised)' : 'transparent' }}>
                ⋯
              </button>
              {showMenu && (
                <div className="absolute right-0 top-8 z-20 rounded overflow-hidden shadow-xl min-w-[140px]"
                     style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}>
                  {(canManage || mine) && (
                    <button onClick={() => { onEdit(); setShowMenu(false) }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold hover:opacity-80"
                            style={{ color: '#D1D5DB' }}>
                      ✏️ Edit
                    </button>
                  )}
                  {canManage && (
                    <button onClick={() => { onPin(); setShowMenu(false) }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold hover:opacity-80"
                            style={{ color: 'var(--text-muted)' }}>
                      {msg.pinned ? '📌 Unpin' : '📌 Pin'}
                    </button>
                  )}
                  {(canManage || mine) && (
                    <button onClick={() => { onDelete(); setShowMenu(false) }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold"
                            style={{ color: '#EF4444' }}>
                      🗑 Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Message body */}
        <p className="text-sm mt-3 leading-relaxed whitespace-pre-wrap" style={{ color: '#D1D5DB' }}>
          {msg.body}
        </p>
      </div>

      {/* Footer */}
      <button onClick={onOpenThread}
              className="w-full flex items-center gap-2 px-4 py-3 border-t text-sm text-left hover:opacity-80"
              style={{ borderColor: 'var(--border)', color: 'var(--text-dim)' }}>
        <span>💬</span>
        <span>
          {(msg.replyCount ?? 0) > 0
            ? `${msg.replyCount} repl${msg.replyCount === 1 ? 'y' : 'ies'}`
            : 'Reply'}
        </span>
        <span className="ml-auto">›</span>
      </button>

      {/* Click outside to close menu */}
      {showMenu && (
        <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
      )}
    </div>
  )
}

// ─── Thread Sheet ─────────────────────────────────────────────────────────────
function ThreadSheet({ msg, currentUser, onClose }: {
  msg: TeamMessage
  currentUser: { id: string; displayName: string; role: UserRole }
  onClose: () => void
}) {
  const { replies, isLoading } = useMessageReplies(msg.id)
  const [replyText, setReplyText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [replies.length])

  async function sendReply() {
    const body = replyText.trim()
    if (!body || isSending) return
    setIsSending(true)
    setReplyText('')
    try {
      const reply: Omit<MessageReply, 'id'> = {
        messageId: msg.id,
        teamId:    msg.teamId,
        authorId:  currentUser.id,
        authorName: currentUser.displayName,
        authorRole: currentUser.role,
        body,
        createdAt: new Date().toISOString(),
      }
      await supabase.from('message_replies').insert({
        message_id:  reply.messageId,
        team_id:     reply.teamId,
        author_id:   reply.authorId,
        author_name: reply.authorName,
        author_role: reply.authorRole,
        body:        reply.body,
      })
    } catch {
      setReplyText(body)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-lg h-[90vh] sm:max-h-[80vh] flex flex-col rounded-t-3xl sm:rounded overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-center gap-3"
             style={{ borderColor: 'var(--border)' }}>
          <Avatar name={msg.authorName} role={msg.authorRole} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-[color:var(--text)] truncate">{msg.authorName}</p>
            <p className="text-xs" style={{ color: 'var(--text-dim)' }}>{timeAgo(msg.createdAt)}</p>
          </div>
          <button onClick={onClose} className="text-2xl leading-none flex-shrink-0" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        {/* Original message */}
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
          <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: '#D1D5DB' }}>{msg.body}</p>
        </div>

        {/* Replies */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {isLoading ? (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 border-2 rounded-full animate-spin"
                   style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
            </div>
          ) : replies.length === 0 ? (
            <p className="text-center text-sm py-6" style={{ color: 'var(--text-dim)' }}>
              No replies yet — be the first!
            </p>
          ) : (
            replies.map(r => (
              <div key={r.id} className="flex items-start gap-3">
                <Avatar name={r.authorName} role={r.authorRole} size={8} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold text-[color:var(--text)]">{r.authorName}</span>
                    <RoleBadge role={r.authorRole} />
                    <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{timeAgo(r.createdAt)}</span>
                  </div>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: '#D1D5DB' }}>{r.body}</p>
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Reply input */}
        <div className="px-4 py-3 border-t flex items-end gap-3" style={{ borderColor: 'var(--border)' }}>
          <Avatar name={currentUser.displayName} role={currentUser.role} />
          <div className="flex-1 relative">
            <textarea
              value={replyText}
              onChange={e => setReplyText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply() } }}
              placeholder="Write a reply…"
              rows={1}
              className="w-full px-3 py-2.5 rounded text-sm text-[color:var(--text)] outline-none resize-none"
              style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)', maxHeight: 100 }}
            />
          </div>
          <button onClick={sendReply} disabled={!replyText.trim() || isSending}
                  className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 text-white"
                  style={{ background: replyText.trim() ? '#B20000' : '#9CA3AF' }}>
            {isSending ? '…' : '↑'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Compose Modal ────────────────────────────────────────────────────────────
function ComposeModal({ teamId, currentUser, onSaved, onClose }: {
  teamId: string
  currentUser: { id: string; displayName: string; role: UserRole }
  onSaved: () => void
  onClose: () => void
}) {
  const [body, setBody]           = useState('')
  const [audience, setAudience]   = useState<Set<string>>(new Set(['manager', 'player', 'parent', 'alumni']))
  const [pinned, setPinned]       = useState(false)
  const [isSaving, setIsSaving]   = useState(false)
  const [error, setError]         = useState('')

  function toggleAudience(key: string) {
    setAudience(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n })
  }

  async function handleSave() {
    if (!body.trim()) return
    setError(''); setIsSaving(true)
    try {
      const { error: sbErr } = await supabase.from('team_messages').insert({
        team_id:     teamId,
        author_id:   currentUser.id,
        author_name: currentUser.displayName,
        author_role: currentUser.role,
        body:        body.trim(),
        audience:    ['admin', 'coach', ...Array.from(audience)],
        pinned,
        reply_count: 0,
      })
      if (sbErr) throw sbErr
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Failed to post')
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-lg font-black text-[color:var(--text)]">New Message</h2>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">

          {/* Author preview */}
          <div className="flex items-center gap-3 px-3 py-2.5 rounded"
               style={{ background: 'var(--bg-raised)' }}>
            <Avatar name={currentUser.displayName} role={currentUser.role} />
            <div>
              <p className="text-sm font-bold text-[color:var(--text)]">{currentUser.displayName}</p>
              <RoleBadge role={currentUser.role} />
            </div>
          </div>

          {/* Body */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>MESSAGE</p>
            <textarea
              value={body}
              onChange={e => setBody(e.target.value)}
              placeholder="What do you want to say to the team?"
              rows={5}
              className="w-full px-3 py-2.5 rounded text-sm text-[color:var(--text)] outline-none resize-none"
              style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}
            />
          </div>

          {/* Audience */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>WHO CAN SEE THIS?</p>
            <div className="rounded overflow-hidden" style={{ border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
                <span style={{ color: '#B20000' }}>🔑</span>
                <span className="text-sm font-semibold text-[color:var(--text)] flex-1">Coaches & Admins</span>
                <span className="text-xs font-bold" style={{ color: 'var(--text-dim)' }}>Always</span>
              </div>
              {AUDIENCE_OPTIONS.map(({ key, label, icon, color }, i) => (
                <label key={key}
                       className={`flex items-center gap-3 px-4 py-3 cursor-pointer ${i < AUDIENCE_OPTIONS.length - 1 ? 'border-b' : ''}`}
                       style={{ borderColor: 'var(--border)' }}>
                  <span>{icon}</span>
                  <span className="text-sm font-semibold text-[color:var(--text)] flex-1">{label}</span>
                  <div onClick={() => toggleAudience(key)}
                       className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
                       style={{ background: audience.has(key) ? color : '#9CA3AF' }}>
                    <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
                         style={{ transform: audience.has(key) ? 'translateX(22px)' : 'translateX(2px)' }} />
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Pin toggle */}
          <label className="flex items-center justify-between cursor-pointer px-4 py-3 rounded"
                 style={{ background: 'var(--bg-raised)' }}>
            <div className="flex items-center gap-3">
              <span className="text-base">📌</span>
              <div>
                <p className="text-sm font-semibold text-[color:var(--text)]">Pin message</p>
                <p className="text-xs" style={{ color: 'var(--text-dim)' }}>Appears at the top of the feed</p>
              </div>
            </div>
            <div onClick={() => setPinned(v => !v)}
                 className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
                 style={{ background: pinned ? '#B20000' : '#9CA3AF' }}>
              <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
                   style={{ transform: pinned ? 'translateX(22px)' : 'translateX(2px)' }} />
            </div>
          </label>

          {error && <p className="text-sm text-center" style={{ color: '#EF4444' }}>{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="flex-1 py-3 rounded text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
          <button onClick={handleSave} disabled={!body.trim() || isSaving}
                  className="flex-1 py-3 rounded text-sm font-bold text-white"
                  style={{ background: body.trim() ? '#B20000' : '#9CA3AF' }}>
            {isSaving ? 'Posting…' : 'Post Message'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Edit Message Modal ───────────────────────────────────────────────────────
function EditMessageModal({ msg, onSaved, onClose }: {
  msg: TeamMessage
  onSaved: () => void
  onClose: () => void
}) {
  const [body, setBody]       = useState(msg.body)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError]     = useState('')

  async function handleSave() {
    if (!body.trim() || isSaving) return
    setIsSaving(true); setError('')
    try {
      await supabase.from('team_messages').update({ body: body.trim() }).eq('id', msg.id)
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Failed to save')
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-lg flex flex-col rounded-t-3xl sm:rounded overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-lg font-black text-[color:var(--text)]">Edit Message</h2>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>
        <div className="px-5 py-4">
          <textarea
            value={body}
            onChange={e => setBody(e.target.value)}
            rows={5}
            className="w-full px-3 py-2.5 rounded text-sm text-[color:var(--text)] outline-none resize-none"
            style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}
          />
          {error && <p className="text-sm mt-2" style={{ color: '#EF4444' }}>{error}</p>}
        </div>
        <div className="px-5 pb-5 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
          <button onClick={handleSave} disabled={!body.trim() || isSaving}
                  className="flex-1 py-3 rounded text-sm font-bold text-white"
                  style={{ background: body.trim() ? '#B20000' : '#9CA3AF' }}>
            {isSaving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Delete Confirm ───────────────────────────────────────────────────────────
function DeleteConfirm({ onConfirm, onCancel, isDeleting }: {
  onConfirm: () => void; onCancel: () => void; isDeleting: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onCancel()}>
      <div className="w-full max-w-sm rounded p-6 space-y-4"
           style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="text-center">
          <p className="text-2xl mb-2">🗑️</p>
          <p className="text-base font-black text-[color:var(--text)]">Delete Message?</p>
          <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>
            This message and all its replies will be permanently removed.
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-3 rounded text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
          <button onClick={onConfirm} disabled={isDeleting}
                  className="flex-1 py-3 rounded text-sm font-bold text-[color:var(--text)]"
                  style={{ background: '#EF4444', opacity: isDeleting ? 0.5 : 1 }}>
            {isDeleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function MessagesPage() {
  const { currentUser } = useAuth()
  const teamId   = currentUser?.teamId ?? TEAM_ID
  const role     = currentUser?.role ?? 'player'
  const canPost  = isStaff(role)
  const canManage = role === 'admin' || role === 'coach'

  const { messages, isLoading } = useTeamMessages(teamId, role)

  const [showCompose, setShowCompose]   = useState(false)
  const [threadMsg,   setThreadMsg]     = useState<TeamMessage | null>(null)
  const [toDelete,    setToDelete]      = useState<TeamMessage | null>(null)
  const [toEdit,      setToEdit]        = useState<TeamMessage | null>(null)
  const [isDeleting,  setIsDeleting]    = useState(false)
  const [deleteError, setDeleteError]   = useState('')
  const [filter,      setFilter]        = useState('all')

  const FILTER_CHIPS = [
    { key: 'all',     label: 'All',      icon: '💬' },
    { key: 'pinned',  label: 'Pinned',   icon: '📌' },
    { key: 'player',  label: 'Players',  icon: '🏀' },
    { key: 'parent',  label: 'Parents',  icon: '👨‍👩‍👦' },
    { key: 'alumni',  label: 'Alumni',   icon: '🏆' },
    { key: 'manager', label: 'Managers', icon: '📋' },
  ]

  const filtered = useMemo(() => {
    if (filter === 'all')    return messages
    if (filter === 'pinned') return messages.filter(m => m.pinned)
    return messages.filter(m => m.audience?.includes(filter))
  }, [messages, filter])

  async function handlePin(msg: TeamMessage) {
    await supabase.from('team_messages').update({ pinned: !msg.pinned }).eq('id', msg.id)
  }

  async function handleDelete() {
    if (!toDelete) return
    setIsDeleting(true); setDeleteError('')
    try {
      await supabase.from('team_messages').delete().eq('id', toDelete.id)
      setToDelete(null)
    } catch (e: any) {
      setDeleteError(e.message ?? 'Delete failed')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, paddingTop: 12 }}>MESSAGES</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-dim)' }}>
            {messages.length === 0 ? 'No messages yet' : `${messages.length} message${messages.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        {canPost && (
          <button onClick={() => setShowCompose(true)}
                  className="px-4 py-2 rounded text-sm font-bold text-white flex items-center gap-2"
                  style={{ background: '#B20000' }}>
            <span>+</span> Post
          </button>
        )}
      </div>

      {/* Filter bar (staff only — they see all messages) */}
      {canManage && messages.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {FILTER_CHIPS.map(({ key, label, icon }) => {
            const active = filter === key
            return (
              <button key={key} onClick={() => setFilter(key)}
                      className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors"
                      style={{
                        background: active ? '#B20000' : 'var(--bg-card)',
                        color:      active ? '#fff' : 'var(--text-muted)',
                        border:     `1px solid ${active ? '#B20000' : 'var(--border)'}`,
                      }}>
                <span>{icon}</span>
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin"
               style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && messages.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-20 h-20 flex items-center justify-center rounded-full"
               style={{ background: '#B200001A' }}>
            <span className="text-3xl">💬</span>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold text-[color:var(--text)]">No Messages Yet</p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-dim)' }}>
              {canPost
                ? 'Post the first message to the team.'
                : 'No messages have been posted yet.'}
            </p>
          </div>
          {canPost && (
            <button onClick={() => setShowCompose(true)}
                    className="px-6 py-3 rounded-full text-sm font-bold text-white"
                    style={{ background: '#B20000' }}>
              Post First Message
            </button>
          )}
        </div>
      )}

      {/* Feed */}
      {!isLoading && filtered.length === 0 && messages.length > 0 && (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <span className="text-3xl" style={{ color: '#9CA3AF' }}>🔍</span>
          <p className="font-bold text-[color:var(--text)]">No messages in this filter</p>
          <button onClick={() => setFilter('all')} className="text-sm" style={{ color: '#B20000' }}>
            Clear filter
          </button>
        </div>
      )}

      {!isLoading && filtered.map(msg => (
        <MessageCard
          key={msg.id}
          msg={msg}
          currentUserId={currentUser?.id ?? ''}
          canManage={canManage}
          onOpenThread={() => setThreadMsg(msg)}
          onPin={() => handlePin(msg)}
          onDelete={() => setToDelete(msg)}
          onEdit={() => setToEdit(msg)}
        />
      ))}

      {deleteError && (
        <p className="text-sm text-center" style={{ color: '#EF4444' }}>{deleteError}</p>
      )}

      {/* Compose */}
      {showCompose && currentUser && (
        <ComposeModal
          teamId={teamId}
          currentUser={{ id: currentUser.id, displayName: currentUser.displayName, role: currentUser.role }}
          onSaved={() => setShowCompose(false)}
          onClose={() => setShowCompose(false)}
        />
      )}

      {/* Thread */}
      {threadMsg && currentUser && (
        <ThreadSheet
          msg={threadMsg}
          currentUser={{ id: currentUser.id, displayName: currentUser.displayName, role: currentUser.role }}
          onClose={() => setThreadMsg(null)}
        />
      )}

      {/* Delete confirm */}
      {toDelete && (
        <DeleteConfirm
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
          isDeleting={isDeleting}
        />
      )}

      {/* Edit modal */}
      {toEdit && (
        <EditMessageModal
          msg={toEdit}
          onSaved={() => setToEdit(null)}
          onClose={() => setToEdit(null)}
        />
      )}
    </div>
  )
}
