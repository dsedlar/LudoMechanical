import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { shortDay } from '../lib/strength'
import type { Player } from '../types'
import { C, HDG, card, title, small } from './PlayerOverview'
import { Tile, Table, tiles, pill } from './PlayerStrength'
import AddCollegeModal from './AddCollegeModal'

interface Target {
  id: string; school: string; city: string | null; state: string | null; division: string; interest_type: string
  acceptance_rate: number | null; avg_sat: number | null; avg_act: number | null; added_date: string | null
  offer_received: boolean; official_visit: boolean; contacted: boolean; responded: boolean
  coach_name: string | null; notes: string | null
}
type Step = 'contacted' | 'responded' | 'official_visit' | 'offer_received'

const RATING = { good: '#059669', close: '#D97706', off: '#B20000' }
const STEPS: [Step, string][] = [['contacted', 'Contacted'], ['responded', 'Responded'], ['official_visit', 'Official visit'], ['offer_received', 'Offer']]
const rate = (r: number | null) => (r == null ? C.muted : r <= 0.15 ? RATING.off : r <= 0.4 ? RATING.close : RATING.good)
const odds = (r: number | null) => (r == null ? 'Not listed' : r <= 0.15 ? 'Reach' : r <= 0.4 ? 'Selective' : 'Likely range')
const pc = (r: number | null) => (r == null ? '—' : `${Math.round(r * 100)}%`)
const field: React.CSSProperties = { width: '100%', border: `1px solid ${C.border}`, borderRadius: 3, padding: '7px 9px', fontSize: 12, color: C.text, background: '#fff' }

export default function PlayerCollege({ player, teamId, canEdit, average, gpa }: {
  player: Player; teamId: string; canEdit: boolean; average?: number; gpa?: number
}) {
  const [targets, setTargets] = useState<Target[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('college_targets').select('*').eq('player_id', player.id).order('school')
    setError(error?.message ?? '')
    setTargets((data ?? []) as Target[])
    setLoading(false)
  }, [player.id])
  useEffect(() => { load() }, [load])

  async function change(id: string, values: Partial<Target>) {
    const { error } = await supabase.from('college_targets').update(values).eq('id', id)
    if (error) setError(error.message)
    else await load()
  }
  async function remove(id: string) {
    const { error } = await supabase.from('college_targets').delete().eq('id', id)
    setRemoving('')
    if (error) setError(error.message)
    else await load()
  }

  if (loading) return <p style={small}>Loading recruiting data…</p>

  const count = (key: Step) => targets.filter(t => t[key]).length
  const divisions = [...new Set(targets.map(t => t.division))].sort()
  const shown = targets.filter(t => filter === 'All' || t.interest_type === filter || t.division === filter)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ borderBottom: `1px solid ${C.brand}`, paddingBottom: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: '0.18em', color: C.sub }}>SCHOOLS · CONTACT · VISITS · OFFERS</div>
            <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 'clamp(30px, 4.5vw, 46px)', color: C.brand, lineHeight: 1.1 }}>COLLEGE RECRUITING</div>
          </div>
          {canEdit && <button onClick={() => setAdding(true)} style={{ ...pill(false), background: C.brand, color: '#fff', border: `1px solid ${C.brand}`, padding: '9px 14px' }}>+ Add school</button>}
        </div>
      </div>

      {error && <p style={{ ...small, color: C.brand }}>{error}</p>}

      {player.collegeDestination && (
        <div style={{ ...card, borderLeft: `4px solid ${RATING.good}` }}>
          <div style={{ ...small, color: RATING.good, fontWeight: 700 }}>COMMITTED</div>
          <div style={{ fontFamily: HDG, fontSize: 24, color: C.text }}>{player.collegeDestination}</div>
        </div>
      )}

      <div style={tiles}>
        <Tile label="Schools" value={String(targets.length)} note={`${targets.filter(t => t.interest_type === 'Pursuing').length} pursuing · ${targets.filter(t => t.interest_type === 'Interested').length} interested`} />
        {STEPS.map(([key, label]) => (
          <Tile key={key} label={key === 'official_visit' ? 'Official visits' : key === 'offer_received' ? 'Offers' : label} value={String(count(key))}
            color={count(key) ? RATING.good : C.muted} note={`of ${targets.length} school${targets.length === 1 ? '' : 's'}`} />
        ))}
        {average != null && <Tile label="Grade average" value={average.toFixed(1)} note={gpa != null ? `GPA ${gpa.toFixed(2)}` : undefined}
          color={average >= 85 ? RATING.good : average >= 75 ? RATING.close : RATING.off} />}
      </div>

      {targets.length === 0 ? (
        <div style={card}><p style={small}>No schools yet.{canEdit ? ' Use "Add school" to start the list.' : ''}</p></div>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['All', 'Pursuing', 'Interested', ...divisions].map(f => <button key={f} onClick={() => setFilter(f)} style={pill(filter === f)}>{f}</button>)}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 14 }}>
            {shown.map(t => (
              <div key={t.id} style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div style={title}>{t.school}</div>
                  <div style={small}>{[[t.city, t.state].filter(Boolean).join(', '), t.division, t.added_date && `added ${shortDay(t.added_date)}`].filter(Boolean).join(' · ')}</div>
                </div>
                <div style={{ display: 'flex', gap: 18 }}>
                  {([['Admit rate', pc(t.acceptance_rate), rate(t.acceptance_rate)], ['Avg SAT', t.avg_sat ?? '—', C.text], ['Avg ACT', t.avg_act ?? '—', C.text]] as const).map(([label, value, color]) => (
                    <div key={label}><div style={{ fontFamily: HDG, fontSize: 22, color }}>{value}</div><div style={small}>{label}</div></div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {['Pursuing', 'Interested'].map(i => <button key={i} disabled={!canEdit} onClick={() => change(t.id, { interest_type: i })} style={pill(t.interest_type === i)}>{i}</button>)}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4 }}>
                  {STEPS.map(([key, label]) => (
                    <button key={key} disabled={!canEdit} aria-pressed={t[key]} onClick={() => change(t.id, { [key]: !t[key] })}
                      style={{ ...pill(false), ...(t[key] ? { background: '#ECFDF5', border: `1px solid ${RATING.good}`, color: RATING.good } : {}) }}>
                      {t[key] ? '✓ ' : ''}{label}
                    </button>
                  ))}
                </div>
                {canEdit ? (
                  <>
                    <input aria-label="Coach name" placeholder="Coach name" defaultValue={t.coach_name ?? ''} style={field}
                      onBlur={e => e.target.value.trim() !== (t.coach_name ?? '') && change(t.id, { coach_name: e.target.value.trim() || null })} />
                    <textarea aria-label="Notes" placeholder="Notes" rows={2} defaultValue={t.notes ?? ''} style={{ ...field, resize: 'vertical' }}
                      onBlur={e => e.target.value.trim() !== (t.notes ?? '') && change(t.id, { notes: e.target.value.trim() })} />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                      {removing === t.id ? (
                        <>
                          <button onClick={() => remove(t.id)} style={{ ...pill(false), color: C.brand }}>Yes, remove</button>
                          <button onClick={() => setRemoving('')} style={pill(false)}>Keep</button>
                        </>
                      ) : <button onClick={() => setRemoving(t.id)} style={pill(false)}>Remove</button>}
                    </div>
                  </>
                ) : (
                  <div style={small}>{[t.coach_name && `Coach: ${t.coach_name}`, t.notes].filter(Boolean).join(' · ')}</div>
                )}
              </div>
            ))}
          </div>

          <div style={card}>
            <div style={{ ...title, marginBottom: 10 }}>Compare schools</div>
            <Table heads={['School', 'Division', 'Admit rate', 'Range', 'SAT', 'ACT', 'Furthest step']}
              rows={[...shown].sort((a, b) => (a.acceptance_rate ?? 2) - (b.acceptance_rate ?? 2)).map(t => [
                t.school, t.division, <span style={{ color: rate(t.acceptance_rate), fontWeight: 700 }}>{pc(t.acceptance_rate)}</span>,
                odds(t.acceptance_rate), t.avg_sat ?? '—', t.avg_act ?? '—', [...STEPS].reverse().find(([k]) => t[k])?.[1] ?? 'Not contacted',
              ])} />
          </div>
        </>
      )}

      {adding && <AddCollegeModal teamId={teamId} playerId={player.id} players={[player]} onSaved={() => { setAdding(false); load() }} onClose={() => setAdding(false)} />}
    </div>
  )
}
