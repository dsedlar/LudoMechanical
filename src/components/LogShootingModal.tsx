import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { WorkoutType, BaylorDuration, Player } from '../types'

const C = { brand: '#B20000', deep: '#3C0019', border: '#E8E3D8', cream: '#F5F1E8', text: '#111827', sub: '#6B7280' }
const HDG = "'Oswald', sans-serif"
const NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const RATING = { good: '#059669', close: '#D97706', off: '#B20000' }

const TYPES: { type: WorkoutType; label: string; note: string }[] = [
  { type: 'Baylor', label: 'Baylor', note: '5 or 10 minutes' },
  { type: 'Free Throws', label: 'Free throws', note: 'Goal 80%' },
  { type: 'Ludo Arc', label: 'Ludo Arc', note: '2s, 3s, release' },
]

/** Today where the user is, not in UTC. */
function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const label: React.CSSProperties = { display: 'block', fontFamily: HDG, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.sub, marginBottom: 5 }
const box: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.border}`, borderRadius: 4, background: '#fff', color: C.text, colorScheme: 'light' }
const choice = (on: boolean): React.CSSProperties => ({
  border: `1px solid ${on ? C.deep : C.border}`, borderRadius: 4, cursor: 'pointer', padding: '10px 6px',
  background: on ? C.deep : '#fff', color: on ? '#fff' : C.text,
})

function Field({ name, value, onChange, decimal }: { name: string; value: string; onChange: (v: string) => void; decimal?: boolean }) {
  return (
    <label style={{ flex: 1, minWidth: 0 }}>
      <span style={label}>{name}</span>
      <input value={value} inputMode={decimal ? 'decimal' : 'numeric'} placeholder="0"
        onChange={e => onChange(e.target.value.replace(decimal ? /[^\d.]/g : /\D/g, ''))}
        style={{ ...box, fontFamily: NUM, fontSize: 30, fontWeight: 700, textAlign: 'center', padding: '8px 4px' }} />
    </label>
  )
}

/** Percentage as you type, green at the goal, yellow within 15% of it. */
function Result({ name, makes, attempts, goal }: { name: string; makes: string; attempts: string; goal?: number }) {
  const m = Number(makes), a = Number(attempts)
  if (!makes || !a || m > a) return null
  const p = m / a
  const color = goal == null ? C.text : p >= goal ? RATING.good : p >= goal * 0.85 ? RATING.close : RATING.off
  return <div style={{ textAlign: 'center', marginTop: 8, fontFamily: NUM, fontSize: 24, fontWeight: 700, color }}>{name} {Math.round(p * 100)}%</div>
}

export default function LogShootingModal({ teamId, players, defaultPlayerId, onSaved, onClose }: {
  teamId: string
  players: Player[]
  defaultPlayerId?: string
  onSaved: () => void
  onClose: () => void
}) {
  const [playerId, setPlayerId] = useState(defaultPlayerId ?? players[0]?.id ?? '')
  const [date, setDate] = useState(today())
  const [type, setType] = useState<WorkoutType>('Baylor')
  const [duration, setDuration] = useState<BaylorDuration>('5min')
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const v = (key: string) => values[key] ?? ''
  const set = (key: string) => (value: string) => { setError(''); setValues(all => ({ ...all, [key]: value })) }
  const int = (key: string) => (v(key) ? parseInt(v(key), 10) : null)
  const target = duration === '10min' ? 100 : 75

  /** Why this can't be saved yet, or nothing if it can. */
  function problem(): string {
    if (!playerId) return 'Choose a player.'
    if (type === 'Baylor' && !v('bayMakes')) return 'Enter your makes.'
    if (type === 'Free Throws' && (!v('ftMakes') || !int('ftAtts'))) return 'Enter makes and attempts.'
    if (type === 'Ludo Arc' && !int('att2') && !int('att3')) return 'Enter attempts for 2s or 3s.'
    const pairs = type === 'Baylor' ? [['bayMakes', 'bayAtts']] : type === 'Free Throws' ? [['ftMakes', 'ftAtts']] : [['made2', 'att2'], ['made3', 'att3']]
    if (pairs.some(([m, a]) => v(a) && Number(v(m)) > Number(v(a)))) return 'Makes cannot be more than attempts.'
    return ''
  }

  async function save() {
    const why = problem()
    if (why) { setError(why); return }
    setSaving(true)
    const fields = type === 'Baylor' ? { baylor_makes: int('bayMakes'), baylor_attempts: int('bayAtts'), baylor_duration: duration }
      : type === 'Free Throws' ? { ft_makes: int('ftMakes'), ft_attempts: int('ftAtts') }
      : {
          hc_fg2_made: int('att2') ? int('made2') ?? 0 : null, hc_fg2_att: int('att2') || null,
          hc_fg3_made: int('att3') ? int('made3') ?? 0 : null, hc_fg3_att: int('att3') || null,
          release_sec: parseFloat(v('release')) || null,
        }
    const { error } = await supabase.from('shooting_workouts').insert({ player_id: playerId, team_id: teamId, date, workout_type: type, ...fields })
    setSaving(false)
    if (error) setError(error.message)
    else onSaved()
  }

  const row: React.CSSProperties = { display: 'flex', gap: 10 }
  const player = players.find(p => p.id === playerId)

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()}
      style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <form role="dialog" aria-label="Log shooting workout" onSubmit={e => { e.preventDefault(); save() }}
        style={{ background: C.cream, borderRadius: 8, width: '100%', maxWidth: 460, maxHeight: '94vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: C.text }}>
        <div style={{ background: C.deep, color: '#fff', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: HDG, fontSize: 24, fontWeight: 600, textTransform: 'uppercase', color: '#fff', lineHeight: 1.15 }}>Log workout</div>
            {players.length === 1 && player && <div style={{ fontSize: 12, opacity: 0.75 }}>{player.name}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', color: '#fff', fontSize: 26, cursor: 'pointer' }}>×</button>
        </div>

        <div style={{ overflowY: 'auto', padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ ...row, flexWrap: 'wrap' }}>
            {players.length > 1 && (
              <label style={{ flex: 2, minWidth: 180 }}>
                <span style={label}>Player</span>
                <select value={playerId} onChange={e => setPlayerId(e.target.value)} style={{ ...box, padding: '9px 10px', fontSize: 14 }}>
                  {players.map(p => <option key={p.id} value={p.id}>#{p.number} {p.name}</option>)}
                </select>
              </label>
            )}
            <label style={{ flex: 1, minWidth: 150 }}>
              <span style={label}>Date</span>
              <input type="date" value={date} max={today()} required onChange={e => setDate(e.target.value)} style={{ ...box, padding: '8px 10px', fontSize: 14 }} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {TYPES.map(t => (
              <button type="button" key={t.type} aria-pressed={type === t.type} onClick={() => { setType(t.type); setError('') }} style={choice(type === t.type)}>
                <div style={{ fontFamily: HDG, fontSize: 15, textTransform: 'uppercase' }}>{t.label}</div>
                <div style={{ fontSize: 10, opacity: 0.7 }}>{t.note}</div>
              </button>
            ))}
          </div>

          <div style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 5, padding: 14 }}>
            {type === 'Baylor' && (
              <>
                <div style={{ ...row, marginBottom: 12 }}>
                  {(['5min', '10min'] as BaylorDuration[]).map(d => (
                    <button type="button" key={d} aria-pressed={duration === d} onClick={() => setDuration(d)} style={{ ...choice(duration === d), flex: 1, fontFamily: HDG, fontSize: 12, textTransform: 'uppercase' }}>
                      {d === '5min' ? '5 minutes · goal 75' : '10 minutes · goal 100'}
                    </button>
                  ))}
                </div>
                <div style={row}>
                  <Field name="Makes" value={v('bayMakes')} onChange={set('bayMakes')} />
                  <Field name="Attempts (optional)" value={v('bayAtts')} onChange={set('bayAtts')} />
                </div>
                {v('bayMakes') && (
                  <div style={{ marginTop: 10 }}>
                    <div style={{ height: 8, background: C.border }}><div style={{ height: '100%', width: `${Math.min(100, Number(v('bayMakes')) / target * 100)}%`, background: Number(v('bayMakes')) >= target ? RATING.good : C.brand }} /></div>
                    <div style={{ fontSize: 12, marginTop: 4, color: C.sub }}>{Number(v('bayMakes')) >= target ? 'Goal reached' : `${target - Number(v('bayMakes'))} short of ${target}`}</div>
                  </div>
                )}
              </>
            )}

            {type === 'Free Throws' && (
              <>
                <div style={row}>
                  <Field name="Makes" value={v('ftMakes')} onChange={set('ftMakes')} />
                  <Field name="Attempts" value={v('ftAtts')} onChange={set('ftAtts')} />
                </div>
                <Result name="FT" makes={v('ftMakes')} attempts={v('ftAtts')} goal={0.8} />
              </>
            )}

            {type === 'Ludo Arc' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={row}>
                    <Field name="2s made" value={v('made2')} onChange={set('made2')} />
                    <Field name="2s attempted" value={v('att2')} onChange={set('att2')} />
                  </div>
                  <Result name="2PT" makes={v('made2')} attempts={v('att2')} />
                </div>
                <div>
                  <div style={row}>
                    <Field name="3s made" value={v('made3')} onChange={set('made3')} />
                    <Field name="3s attempted" value={v('att3')} onChange={set('att3')} />
                  </div>
                  <Result name="3PT" makes={v('made3')} attempts={v('att3')} goal={0.33} />
                </div>
                <div style={row}><Field name="Release time, seconds (optional)" value={v('release')} onChange={set('release')} decimal /></div>
              </div>
            )}
          </div>

          {error && <div role="alert" style={{ color: C.brand, fontSize: 13, fontWeight: 700, textAlign: 'center' }}>{error}</div>}
        </div>

        <div style={{ ...row, padding: '12px 18px', borderTop: `1px solid ${C.border}` }}>
          <button type="button" onClick={onClose} style={{ ...choice(false), flex: 1, fontFamily: HDG, textTransform: 'uppercase' }}>Cancel</button>
          <button type="submit" disabled={saving} style={{ flex: 2, border: 'none', borderRadius: 4, padding: 12, background: C.brand, color: '#fff', fontFamily: HDG, fontSize: 15, textTransform: 'uppercase', cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Saving…' : 'Save workout'}
          </button>
        </div>
      </form>
    </div>
  )
}
