import React, { useState } from 'react'
import { supabase } from '../lib/supabase'

const field: React.CSSProperties = { border: '1px solid #E8E3D8', borderRadius: 3, padding: '6px 10px', fontSize: 13, color: '#111827', background: '#fff' }

/** Lets anyone signed in replace their temporary password. */
export default function ChangePassword() {
  const [password, setPassword] = useState('')
  const [again, setAgain]       = useState('')
  const [busy, setBusy]         = useState(false)
  const [note, setNote]         = useState<{ ok: boolean; text: string } | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (password !== again) { setNote({ ok: false, text: 'The two passwords do not match.' }); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) { setNote({ ok: false, text: error.message }); return }
    setPassword(''); setAgain('')
    setNote({ ok: true, text: 'Password changed.' })
  }

  return (
    <form onSubmit={save} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
      <input type="password" style={field} value={password} onChange={e => setPassword(e.target.value)} placeholder="New password (8+)" aria-label="New password" autoComplete="new-password" minLength={8} required />
      <input type="password" style={field} value={again} onChange={e => setAgain(e.target.value)} placeholder="Type it again" aria-label="Type the new password again" autoComplete="new-password" minLength={8} required />
      <button type="submit" disabled={busy} style={{ fontFamily: "'Oswald', sans-serif", fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', background: '#B20000', color: '#fff', border: 'none', borderRadius: 3, padding: '8px 14px', cursor: 'pointer' }}>
        {busy ? 'Saving…' : 'Change password'}
      </button>
      {note && <span role="status" style={{ fontSize: 12, color: note.ok ? '#065F46' : '#B20000' }}>{note.text}</span>}
    </form>
  )
}
