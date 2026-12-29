import React, { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

interface Account { id: string; email: string; name: string; role: string; playerId: string | null; lastSignIn: string | null; off: boolean }
interface Player { id: string; name: string; jersey: string | null; is_active: boolean | null }

const HDG = "'Oswald', sans-serif"
const BRAND = '#B20000', BORDER = '#E8E3D8', TEXT = '#111827', SUB = '#6B7280', MUTED = '#9CA3AF'
const head: React.CSSProperties = { fontFamily: HDG, fontSize: 9, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 3 }
const field: React.CSSProperties = { border: `1px solid ${BORDER}`, borderRadius: 3, padding: '6px 8px', fontSize: 13, color: TEXT, background: '#fff', width: '100%' }
const primary: React.CSSProperties = { fontFamily: HDG, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', background: BRAND, color: '#fff', border: `1px solid ${BRAND}`, borderRadius: 3, padding: '7px 14px', cursor: 'pointer' }
const plain: React.CSSProperties = { ...primary, background: '#fff', color: TEXT, border: `1px solid ${BORDER}`, padding: '5px 9px', fontSize: 10 }

const GROUPS = [['admin', 'Admin'], ['coach', 'Coaches'], ['manager', 'Managers'], ['player', 'Players']]
const EMPTY = { role: 'player', playerId: '', name: '', jersey: '', position: '', classYear: '', email: '', password: '' }
const NEW = 'new'

const label = (p: Player) => `${p.jersey ? `#${p.jersey} ` : ''}${p.name}`

async function call(body: Record<string, unknown>): Promise<{ accounts?: Account[] }> {
  const { data, error } = await supabase.functions.invoke('manage-accounts', { body })
  if (error) {
    const detail = await (error as { context?: Response }).context?.json?.().catch(() => null)
    throw new Error(detail?.error ?? error.message)
  }
  return data
}

/** Admin only: every sign-in, and which roster player it belongs to. */
export default function AccountManager({ teamId, version, onChange }: { teamId: string; version: number; onChange: () => void }) {
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [players, setPlayers]   = useState<Player[]>([])
  const [form, setForm]         = useState<typeof EMPTY | null>(null)
  const [edits, setEdits]       = useState<Record<string, { role: string; playerId: string | null }>>({})
  const [reset, setReset]       = useState<{ id: string; password: string } | null>(null)
  const [busy, setBusy]         = useState(false)
  const [error, setError]       = useState('')
  const [done, setDone]         = useState('')

  const load = useCallback(async () => {
    const [list, roster] = await Promise.all([
      call({ action: 'list' }),
      supabase.from('players').select('id,name,jersey,is_active').eq('team_id', teamId).order('name'),
    ])
    setAccounts(list.accounts ?? [])
    setPlayers(roster.data ?? [])
  }, [teamId])

  useEffect(() => { load().catch(e => setError(e.message)) }, [load, version])

  async function run(body: Record<string, unknown>, message: string, after?: () => void) {
    setBusy(true); setError(''); setDone('')
    try {
      await call(body)
      after?.()
      await load()
      onChange()
      setDone(message)
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  const taken = new Set((accounts ?? []).map(a => a.playerId).filter(Boolean))
  const free = players.filter(p => !taken.has(p.id) && p.is_active !== false)
  const set = (patch: Partial<typeof EMPTY>) => setForm(f => ({ ...f!, ...patch }))

  // What the new account will be tied to, spelled out before it is made
  const chosen = players.find(p => p.id === form?.playerId)
  const matchName = form?.playerId === NEW ? form.name.trim() : chosen?.name ?? ''
  const lastName = matchName.replace(/\s+(jr\.?|sr\.?|i{2,3}|iv)$/i, '').split(/\s+/).pop()?.toLowerCase().replace(/[^a-z]/g, '') ?? ''
  const oddEmail = !!(lastName && form?.email.includes('@') && !form.email.toLowerCase().split('@')[0].replace(/[^a-z]/g, '').includes(lastName))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const f = form!
    run({
      action: 'create', role: f.role, email: f.email, password: f.password, name: f.name,
      playerId: f.playerId === NEW ? null : f.playerId || null,
      newPlayer: f.playerId === NEW ? { name: f.name, jersey: f.jersey, position: f.position, classYear: f.classYear } : undefined,
    }, `Account created for ${f.email}. Give them the temporary password.`, () => setForm(null))
  }

  const rosterSelect = (value: string | null, role: string, own: string | null, onChange: (v: string) => void, ariaLabel: string) => (
    <select value={value ?? ''} onChange={e => onChange(e.target.value)} style={field} aria-label={ariaLabel}>
      <option value="">{role === 'player' ? 'Choose a player' : 'No roster link'}</option>
      {players.filter(p => p.id === own || free.includes(p)).map(p => <option key={p.id} value={p.id}>{label(p)}</option>)}
    </select>
  )

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <p style={{ fontSize: 12, color: SUB, margin: 0 }}>
          {accounts ? `${accounts.length} accounts · ${accounts.filter(a => !a.lastSignIn).length} have never signed in` : error ? '' : 'Loading accounts…'}
        </p>
        {accounts && !form && <button style={primary} onClick={() => { setForm(EMPTY); setDone(''); setError('') }}>+ Add player or account</button>}
      </div>

      {accounts && free.length > 0 && !form && (
        <div style={{ border: '1px solid #FDE68A', background: '#FFFBEB', borderRadius: 4, padding: '10px 12px', marginBottom: 12 }}>
          <span style={{ ...head, color: '#92400E' }}>On the roster, no account</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {free.map(p => <button key={p.id} style={plain} onClick={() => setForm({ ...EMPTY, playerId: p.id })}>{label(p)} · create</button>)}
          </div>
        </div>
      )}

      {form && (
        <form onSubmit={submit} style={{ border: `1px solid ${BORDER}`, borderRadius: 4, padding: 14, marginBottom: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <label><span style={head}>Role</span>
              <select style={field} value={form.role} onChange={e => set({ role: e.target.value, playerId: '' })}>
                <option value="player">Player</option><option value="coach">Coach</option><option value="manager">Manager</option>
              </select>
            </label>
            {form.role !== 'coach' && (
              <label><span style={head}>Roster player{form.role === 'manager' ? ' (optional)' : ''}</span>
                <select style={field} value={form.playerId} onChange={e => set({ playerId: e.target.value })} required={form.role === 'player'}>
                  <option value="">{form.role === 'player' ? 'Choose a player' : 'No roster link'}</option>
                  {form.role === 'player' && <option value={NEW}>+ New player (add to roster)</option>}
                  {free.map(p => <option key={p.id} value={p.id}>{label(p)}</option>)}
                </select>
              </label>
            )}
            {(form.role !== 'player' || form.playerId === NEW) && (
              <label><span style={head}>Full name</span><input style={field} value={form.name} onChange={e => set({ name: e.target.value })} required /></label>
            )}
            {form.playerId === NEW && (<>
              <label><span style={head}>Jersey #</span><input style={field} value={form.jersey} onChange={e => set({ jersey: e.target.value })} inputMode="numeric" maxLength={3} /></label>
              <label><span style={head}>Position</span>
                <select style={field} value={form.position} onChange={e => set({ position: e.target.value })}>
                  <option value="">—</option>{['PG', 'SG', 'SF', 'PF', 'C'].map(p => <option key={p}>{p}</option>)}
                </select>
              </label>
              <label><span style={head}>Class</span>
                <select style={field} value={form.classYear} onChange={e => set({ classYear: e.target.value })}>
                  <option value="">—</option>{['Freshman', 'Sophomore', 'Junior', 'Senior'].map(p => <option key={p}>{p}</option>)}
                </select>
              </label>
            </>)}
            <label><span style={head}>Email</span><input style={field} type="email" value={form.email} onChange={e => set({ email: e.target.value })} autoComplete="off" required /></label>
            <label><span style={head}>Temporary password (8+)</span><input style={field} value={form.password} onChange={e => set({ password: e.target.value })} autoComplete="off" minLength={8} required /></label>
          </div>

          {matchName && (
            <p style={{ fontSize: 12, color: TEXT, margin: '10px 0 0' }}>
              <b>{form.email || 'This account'}</b> will see the data for <b>{form.playerId === NEW ? matchName : label(chosen!)}</b>.
              {oddEmail && <span style={{ color: '#B45309', display: 'block' }}>Check the match: the email does not include that last name.</span>}
            </p>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="submit" style={primary} disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
            <button type="button" style={plain} onClick={() => { setForm(null); setError('') }}>Cancel</button>
          </div>
        </form>
      )}

      {error && <p role="alert" style={{ fontSize: 12, color: BRAND, fontWeight: 600 }}>{error}</p>}
      {done && <p role="status" style={{ fontSize: 12, color: '#065F46', fontWeight: 600 }}>{done}</p>}

      {accounts && GROUPS.map(([role, title]) => {
        const rows = accounts.filter(a => a.role === role)
          .sort((a, b) => (players.find(p => p.id === a.playerId)?.name || a.name || a.email).localeCompare(players.find(p => p.id === b.playerId)?.name || b.name || b.email))
        if (!rows.length) return null
        return (
          <div key={role} style={{ marginBottom: 14 }}>
            <div style={{ fontFamily: HDG, fontSize: 13, fontWeight: 700, color: TEXT, textTransform: 'uppercase', borderBottom: `2px solid ${BORDER}`, paddingBottom: 4 }}>{title} · {rows.length}</div>
            {rows.map(a => {
              const linked = players.find(p => p.id === a.playerId)
              const edit = edits[a.id] ?? { role: a.role, playerId: a.playerId }
              const changed = edit.role !== a.role || (edit.playerId ?? null) !== a.playerId
              const who = linked?.name || a.name || a.email
              const change = (patch: Partial<typeof edit>) => setEdits(e => ({ ...e, [a.id]: { ...edit, ...patch } }))
              const clear = () => setEdits(({ [a.id]: _, ...rest }) => rest)
              return (
                <div key={a.id} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', padding: '8px 0', borderBottom: `1px solid ${BORDER}` }}>
                  <div style={{ flex: '2 1 200px', minWidth: 0, opacity: a.off ? 0.5 : 1 }}>
                    <div style={{ fontFamily: HDG, fontSize: 13, fontWeight: 700, color: TEXT }}>{who}{a.off && <span style={{ color: BRAND, fontSize: 10 }}> · ACCESS OFF</span>}</div>
                    <div style={{ fontSize: 10, color: MUTED, overflowWrap: 'anywhere' }}>{a.email}</div>
                    <div style={{ fontSize: 10, color: a.lastSignIn ? MUTED : '#B45309' }}>
                      {a.lastSignIn ? `Last sign-in ${new Date(a.lastSignIn).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'Never signed in'}
                    </div>
                  </div>
                  {a.role !== 'admin' && (<>
                    <div style={{ flex: '0 1 110px' }}>
                      <select style={field} value={edit.role} aria-label={`Role for ${who}`} onChange={e => change({ role: e.target.value, playerId: e.target.value === 'coach' ? null : edit.playerId })}>
                        <option value="player">Player</option><option value="coach">Coach</option><option value="manager">Manager</option>
                      </select>
                    </div>
                    <div style={{ flex: '1 1 170px' }}>
                      {edit.role !== 'coach' && rosterSelect(edit.playerId, edit.role, a.playerId, v => change({ playerId: v || null }), `Roster player for ${who}`)}
                    </div>
                  </>)}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {changed && (<>
                      <button style={primary} disabled={busy} onClick={() => run({ action: 'update', id: a.id, ...edit }, `${who} updated.`, clear)}>Save</button>
                      <button style={plain} onClick={clear}>Undo</button>
                    </>)}
                    {reset?.id === a.id ? (
                      <form style={{ display: 'flex', gap: 6 }} onSubmit={e => { e.preventDefault(); run({ action: 'password', id: a.id, password: reset.password }, `New temporary password set for ${who}.`, () => setReset(null)) }}>
                        <input autoFocus style={{ ...field, width: 150 }} value={reset.password} onChange={e => setReset({ id: a.id, password: e.target.value })} placeholder="New password (8+)" aria-label={`New password for ${who}`} minLength={8} required autoComplete="off" />
                        <button type="submit" style={primary} disabled={busy}>Set</button>
                        <button type="button" style={plain} onClick={() => setReset(null)}>Cancel</button>
                      </form>
                    ) : a.role !== 'admin' && <button style={plain} onClick={() => setReset({ id: a.id, password: '' })}>Reset password</button>}
                    {a.role !== 'admin' && (
                      <button style={{ ...plain, color: a.off ? '#065F46' : BRAND }} disabled={busy}
                        onClick={() => { if (a.off || window.confirm(`Turn off sign-in for ${who}? Their data is kept and you can restore access.`)) run({ action: 'access', id: a.id, off: !a.off }, a.off ? `${who} can sign in again.` : `${who} can no longer sign in.`) }}>
                        {a.off ? 'Restore access' : 'Turn off access'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
