import React, { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

interface Row {
  id: string; name: string; jersey: string | null; position: string | null; class_year: string | null
  is_active: boolean | null; is_alumni: boolean | null; active_seasons: string[] | null
}
type Status = 'active' | 'inactive' | 'alumni'
interface Edit { name: string; jersey: string; position: string; classYear: string; status: Status; mentor: string }
interface Coach { id: string; name: string }

const HDG = "'Oswald', sans-serif"
const field: React.CSSProperties = { border: '1px solid #E8E3D8', borderRadius: 3, padding: '6px 8px', fontSize: 13, color: '#111827', background: '#fff', width: '100%' }
const button: React.CSSProperties = { fontFamily: HDG, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', background: '#B20000', color: '#fff', border: '1px solid #B20000', borderRadius: 3, padding: '6px 12px', cursor: 'pointer' }
const plain: React.CSSProperties = { ...button, background: '#fff', color: '#111827', border: '1px solid #E8E3D8' }

const GROUPS: [Status, string][] = [['active', 'Active'], ['inactive', 'Inactive'], ['alumni', 'Alumni']]
const statusOf = (r: Row): Status => (r.is_alumni ? 'alumni' : r.is_active === false ? 'inactive' : 'active')
const toEdit = (r: Row, mentor: string): Edit => ({ mentor, name: r.name, jersey: r.jersey ?? '', position: r.position ?? '', classYear: r.class_year ?? '', status: statusOf(r) })

/** Keeps a saved value selectable even when it is not one of the usual choices. */
const choices = (list: string[], current: string) => (current && !list.includes(current) ? [...list, current] : list)

/** Admin only. The practice app reads the same player list, so changes show up there too. */
export default function RosterManager({ teamId, season, version, onChange }: { teamId: string; season: string; version: number; onChange: () => void }) {
  const [rows, setRows]   = useState<Row[] | null>(null)
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [coaches, setCoaches] = useState<Coach[]>([])
  const [mentors, setMentors] = useState<Record<string, string>>({}) // player id -> coach id
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState('')
  const [done, setDone]   = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('players')
      .select('id,name,jersey,position,class_year,is_active,is_alumni,active_seasons').eq('team_id', teamId)
    if (error) { setError(error.message); return }
    const [staff, assigned] = await Promise.all([
      supabase.from('profiles').select('id,display_name').in('role', ['admin', 'coach']),
      supabase.from('player_mentors').select('player_id,coach_id'),
    ])
    setCoaches((staff.data ?? []).map(c => ({ id: c.id, name: `Coach ${String(c.display_name).trim().split(' ').pop()}` }))
      .sort((a, b) => a.name.localeCompare(b.name)))
    setMentors(Object.fromEntries((assigned.data ?? []).map(m => [m.player_id, m.coach_id])))
    setRows((data ?? []) as Row[])
  }, [teamId])

  useEffect(() => { load() }, [load, version])

  async function save(row: Row, e: Edit) {
    if (!e.name.trim()) { setError('A player needs a name.'); return }
    setBusy(true); setError(''); setDone('')
    const active = e.status === 'active'
    const seasons = row.active_seasons ?? []
    const { data, error } = await supabase.from('players').update({
      name: e.name.trim(), jersey: e.jersey.trim(), position: e.position || null, class_year: e.classYear || null,
      // the practice app reads `active`; this site reads `is_active`
      active, is_active: active, is_alumni: e.status === 'alumni',
      active_seasons: active && season && !seasons.includes(season) ? [...seasons, season] : seasons,
    }).eq('id', row.id).select('id')
    if (error || !data?.length) { setBusy(false); setError(error?.message ?? 'Nothing was saved.'); return }
    if (e.mentor !== (mentors[row.id] ?? '')) {
      const { error: mErr } = e.mentor
        ? await supabase.from('player_mentors').upsert({ player_id: row.id, coach_id: e.mentor, coach_name: coaches.find(c => c.id === e.mentor)!.name })
        : await supabase.from('player_mentors').delete().eq('player_id', row.id)
      if (mErr) { setBusy(false); setError(mErr.message); return }
    }
    setBusy(false)
    setEdits(({ [row.id]: _, ...rest }) => rest)
    setDone(`${e.name.trim()} saved.`)
    await load()
    onChange()
  }

  if (!rows) return <p style={{ fontSize: 12, color: '#6B7280' }}>{error || 'Loading roster…'}</p>

  return (
    <div>
      <p style={{ fontSize: 12, color: '#6B7280', margin: '0 0 12px' }}>
        Add players under Accounts. Inactive and alumni players leave the roster but keep all their history.
      </p>
      {error && <p role="alert" style={{ fontSize: 12, color: '#B20000', fontWeight: 600 }}>{error}</p>}
      {done && <p role="status" style={{ fontSize: 12, color: '#065F46', fontWeight: 600 }}>{done}</p>}
      {GROUPS.map(([status, title]) => {
        const group = rows.filter(r => statusOf(r) === status)
          .sort((a, b) => Number(a.jersey || 999) - Number(b.jersey || 999) || a.name.localeCompare(b.name))
        if (!group.length) return null
        return (
          <details key={status} open={status === 'active'} style={{ marginBottom: 10 }}>
            <summary style={{ fontFamily: HDG, fontSize: 13, fontWeight: 700, textTransform: 'uppercase', color: '#111827', cursor: 'pointer', borderBottom: '2px solid #E8E3D8', paddingBottom: 4 }}>
              {title} · {group.length}
            </summary>
            {group.map(row => {
              const saved = toEdit(row, mentors[row.id] ?? '')
              const e = edits[row.id] ?? saved
              const changed = JSON.stringify(e) !== JSON.stringify(saved)
              const set = (patch: Partial<Edit>) => setEdits(all => ({ ...all, [row.id]: { ...e, ...patch } }))
              return (
                <form key={row.id} onSubmit={ev => { ev.preventDefault(); save(row, e) }}
                  style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #E8E3D8' }}>
                  <div style={{ flex: '0 0 56px' }}><input style={field} value={e.jersey} onChange={ev => set({ jersey: ev.target.value })} maxLength={3} inputMode="numeric" aria-label={`Number for ${row.name}`} placeholder="#" /></div>
                  <div style={{ flex: '2 1 170px' }}><input style={field} value={e.name} onChange={ev => set({ name: ev.target.value })} aria-label={`Name of ${row.name}`} /></div>
                  <div style={{ flex: '0 1 80px' }}>
                    <select style={field} value={e.position} onChange={ev => set({ position: ev.target.value })} aria-label={`Position for ${row.name}`}>
                      <option value="">Pos.</option>{choices(['PG', 'SG', 'SF', 'PF', 'C'], e.position).map(p => <option key={p}>{p}</option>)}
                    </select>
                  </div>
                  <div style={{ flex: '0 1 120px' }}>
                    <select style={field} value={e.classYear} onChange={ev => set({ classYear: ev.target.value })} aria-label={`Class for ${row.name}`}>
                      <option value="">Class</option>{choices(['Freshman', 'Sophomore', 'Junior', 'Senior'], e.classYear).map(p => <option key={p}>{p}</option>)}
                    </select>
                  </div>
                  <div style={{ flex: '0 1 100px' }}>
                    <select style={field} value={e.status} onChange={ev => set({ status: ev.target.value as Status })} aria-label={`Status of ${row.name}`}>
                      {GROUPS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </div>
                  <div style={{ flex: '0 1 150px' }}>
                    <select style={field} value={e.mentor} onChange={ev => set({ mentor: ev.target.value })} aria-label={`Mentor for ${row.name}`}>
                      <option value="">No mentor</option>{coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  {changed && (<>
                    <button type="submit" style={button} disabled={busy}>Save</button>
                    <button type="button" style={plain} onClick={() => setEdits(({ [row.id]: _, ...rest }) => rest)}>Undo</button>
                  </>)}
                </form>
              )
            })}
          </details>
        )
      })}
    </div>
  )
}
