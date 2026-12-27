import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import type { CollegeDivision, CollegeInterestType, Player } from '../types'
import { DIVISION_COLOR } from '../types'

const SCORECARD_KEY = 'TBzwwNYsWIYbm1U7ptUR1udFzIObSs6wFsNAayxB'
const SCORECARD_URL = 'https://api.data.gov/ed/collegescorecard/v1/schools.json'

interface ScorecardResult {
  id: number
  name: string
  city: string
  state: string
  admRate: number | null
  avgSAT: number | null
  avgACT: number | null
}

function todayISO() { return new Date().toISOString().slice(0, 10) }

const DIVISIONS: CollegeDivision[] = ['D1', 'D2', 'D3', 'NAIA', 'JUCO', 'Unknown']
const INTEREST_TYPES: CollegeInterestType[] = ['Pursuing', 'Interested']

export default function AddCollegeModal({ teamId, playerId, players, onSaved, onClose }: {
  teamId: string
  playerId?: string   // pre-selected (player viewing their own board)
  players: Player[]
  onSaved: () => void
  onClose: () => void
}) {
  // Step 1: search
  const [step, setStep] = useState<1 | 2>(1)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<ScorecardResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [selected, setSelected] = useState<ScorecardResult | null>(null)
  const [manualMode, setManualMode] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Step 2: configure
  const [selectedPlayerId, setSelectedPlayerId] = useState(playerId ?? players[0]?.id ?? '')
  const [school, setSchool]           = useState('')
  const [city, setCity]               = useState('')
  const [state, setState]             = useState('')
  const [division, setDivision]       = useState<CollegeDivision>('D1')
  const [interestType, setInterestType] = useState<CollegeInterestType>('Pursuing')
  const [offerReceived, setOffer]     = useState(false)
  const [officialVisit, setVisit]     = useState(false)
  const [contacted, setContacted]     = useState(false)
  const [responded, setResponded]     = useState(false)
  const [coachName, setCoachName]     = useState('')
  const [notes, setNotes]             = useState('')
  const [isSaving, setIsSaving]       = useState(false)
  const [error, setError]             = useState('')

  // Debounce search
  useEffect(() => {
    if (search.trim().length < 2) { setResults([]); return }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => doSearch(search.trim()), 400)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [search])

  async function doSearch(q: string) {
    setIsSearching(true)
    try {
      const params = new URLSearchParams({
        api_key: SCORECARD_KEY,
        'school.name': q,
        fields: 'id,school.name,school.city,school.state,latest.admissions.admission_rate.overall,latest.admissions.sat_scores.average.overall,latest.admissions.act_scores.midpoint.cumulative',
        per_page: '10',
      })
      const res = await fetch(`${SCORECARD_URL}?${params}`)
      const json = await res.json()
      const rows: ScorecardResult[] = (json.results ?? []).map((r: any) => ({
        id: r.id,
        name: r['school.name'] ?? '',
        city: r['school.city'] ?? '',
        state: r['school.state'] ?? '',
        admRate: r['latest.admissions.admission_rate.overall'] ?? null,
        avgSAT: r['latest.admissions.sat_scores.average.overall'] ?? null,
        avgACT: r['latest.admissions.act_scores.midpoint.cumulative'] ?? null,
      }))
      setResults(rows)
    } catch {
      setResults([])
    } finally {
      setIsSearching(false)
    }
  }

  function pickResult(r: ScorecardResult) {
    setSelected(r)
    setSchool(r.name)
    setCity(r.city)
    setState(r.state)
    setStep(2)
  }

  function goManual() {
    setManualMode(true)
    setSelected(null)
    setSchool(search)
    setStep(2)
  }

  async function handleSave() {
    if (!selectedPlayerId) { setError('Select a player'); return }
    if (!school.trim()) { setError('School name is required'); return }
    setError(''); setIsSaving(true)
    try {
      const { error: sbErr } = await supabase.from('college_targets').insert({
        player_id:       selectedPlayerId,
        team_id:         teamId,
        added_date:      todayISO(),
        school:          school.trim(),
        city:            city.trim() || null,
        state:           state.trim() || null,
        division,
        scorecard_id:    selected?.id ?? null,
        interest_type:   interestType,
        acceptance_rate: selected?.admRate ?? null,
        avg_sat:         selected?.avgSAT ?? null,
        avg_act:         selected?.avgACT ?? null,
        offer_received:  offerReceived,
        official_visit:  officialVisit,
        contacted,
        responded,
        coach_name:      coachName.trim() || null,
        notes:           notes.trim(),
      })
      if (sbErr) throw sbErr
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Save failed')
    } finally { setIsSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-lg max-h-[94vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: 'var(--border)' }}>
          <div>
            <h2 className="text-lg font-black text-[color:var(--text)]">Add School</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
              Step {step} of 2 — {step === 1 ? 'Find School' : 'Configure'}
            </p>
          </div>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4">
          {step === 1 ? (
            <div className="space-y-4">
              {/* Search input */}
              <div className="relative">
                <input
                  value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search school name…"
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl text-sm text-[color:var(--text)] outline-none pr-10"
                  style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}
                />
                {isSearching && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 rounded-full animate-spin"
                       style={{ borderColor: '#3B82F6', borderTopColor: 'transparent' }} />
                )}
              </div>

              {/* Results */}
              {results.length > 0 && (
                <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                  {results.map((r, i) => (
                    <button key={r.id} onClick={() => pickResult(r)}
                            className="w-full px-4 py-3 text-left hover:opacity-80 flex items-center justify-between gap-2"
                            style={{ background: 'var(--bg-raised)', borderTop: i ? '1px solid var(--border)' : undefined }}>
                      <div>
                        <p className="text-sm font-semibold text-[color:var(--text)]">{r.name}</p>
                        <p className="text-xs" style={{ color: 'var(--text-dim)' }}>{r.city}, {r.state}</p>
                      </div>
                      {r.admRate != null && (
                        <span className="text-xs font-bold shrink-0"
                              style={{ color: r.admRate <= 0.15 ? '#EF4444' : r.admRate <= 0.40 ? '#F59E0B' : '#10B981' }}>
                          {Math.round(r.admRate * 100)}%
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {/* Manual fallback */}
              {search.trim().length >= 2 && (
                <button onClick={goManual}
                        className="w-full py-3 rounded-xl text-sm font-semibold text-[color:var(--text)]"
                        style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}>
                  Enter "{search}" manually
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Go back */}
              <button onClick={() => setStep(1)} className="text-xs font-semibold flex items-center gap-1"
                      style={{ color: '#3B82F6' }}>
                ← Change school
              </button>

              {/* School info (read-only if from API) */}
              <div className="p-3 rounded-xl" style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}>
                <p className="text-sm font-black text-[color:var(--text)]">{school}</p>
                {(city || state) && (
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{[city, state].filter(Boolean).join(', ')}</p>
                )}
                {selected && (
                  <div className="flex gap-3 mt-2">
                    {selected.admRate != null && (
                      <Stat label="Accept" value={`${Math.round(selected.admRate * 100)}%`}
                            color={selected.admRate <= 0.15 ? '#EF4444' : selected.admRate <= 0.40 ? '#F59E0B' : '#10B981'} />
                    )}
                    {selected.avgSAT != null && <Stat label="SAT" value={String(Math.round(selected.avgSAT))} />}
                    {selected.avgACT != null && <Stat label="ACT" value={String(Math.round(selected.avgACT))} />}
                  </div>
                )}
                {manualMode && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Field label="CITY" value={city} onChange={setCity} placeholder="e.g. Durham" />
                    <Field label="STATE" value={state} onChange={setState} placeholder="e.g. NC" />
                  </div>
                )}
              </div>

              {/* Player selector (staff only) */}
              {!playerId && players.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>PLAYER</label>
                  <select value={selectedPlayerId} onChange={e => setSelectedPlayerId(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--text)] outline-none"
                          style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }}>
                    {players.map(p => <option key={p.id} value={p.id}>#{p.number} {p.name}</option>)}
                  </select>
                </div>
              )}

              {/* Division */}
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>DIVISION</p>
                <div className="flex flex-wrap gap-2">
                  {DIVISIONS.map(d => (
                    <button key={d} onClick={() => setDivision(d)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold"
                            style={{
                              background: division === d ? DIVISION_COLOR[d] + '33' : 'var(--bg-raised)',
                              color: division === d ? DIVISION_COLOR[d] : 'var(--text-dim)',
                              border: `1px solid ${division === d ? DIVISION_COLOR[d] : 'var(--border)'}`,
                            }}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Interest type */}
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>INTEREST TYPE</p>
                <div className="flex gap-2">
                  {INTEREST_TYPES.map(t => (
                    <button key={t} onClick={() => setInterestType(t)}
                            className="flex-1 py-2 rounded-xl text-sm font-bold"
                            style={{
                              background: interestType === t ? (t === 'Pursuing' ? '#3B82F633' : '#10B98133') : 'var(--bg-raised)',
                              color: interestType === t ? (t === 'Pursuing' ? '#3B82F6' : '#10B981') : 'var(--text-dim)',
                              border: `1px solid ${interestType === t ? (t === 'Pursuing' ? '#3B82F6' : '#10B981') : 'var(--border)'}`,
                            }}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status chips */}
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>STATUS</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Offer Received', active: offerReceived, color: '#F59E0B', toggle: () => setOffer(v => !v) },
                    { label: 'Official Visit', active: officialVisit, color: '#8B5CF6', toggle: () => setVisit(v => !v) },
                    { label: 'Contacted',      active: contacted,     color: '#3B82F6', toggle: () => setContacted(v => !v) },
                    { label: 'Responded',      active: responded,     color: '#10B981', toggle: () => setResponded(v => !v) },
                  ].map(({ label, active, color, toggle }) => (
                    <button key={label} onClick={toggle}
                            className="py-2 rounded-xl text-xs font-bold"
                            style={{
                              background: active ? color + '22' : 'var(--bg-raised)',
                              color: active ? color : 'var(--text-dim)',
                              border: `1px solid ${active ? color : 'var(--border)'}`,
                            }}>
                      {active ? '✓ ' : ''}{label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Coach name */}
              <Field label="COACH NAME (optional)" value={coachName} onChange={setCoachName}
                     placeholder="e.g. Coach Smith" />

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>NOTES (optional)</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
                          className="w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--text)] outline-none resize-none"
                          style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }} />
              </div>

              {error && <p className="text-sm text-center" style={{ color: '#EF4444' }}>{error}</p>}
            </div>
          )}
        </div>

        {step === 2 && (
          <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: 'var(--border)' }}>
            <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold"
                    style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
            <button onClick={handleSave} disabled={isSaving}
                    className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                    style={{ background: '#B20000', opacity: isSaving ? 0.5 : 1 }}>
              {isSaving ? 'Saving…' : 'Add School'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Field({ label, value, onChange, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{label}</label>
      <input type="text" value={value} onChange={e => onChange(e.target.value)}
             placeholder={placeholder}
             className="w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--text)] outline-none"
             style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }} />
    </div>
  )
}

function Stat({ label, value, color = 'var(--text-muted)' }: { label: string; value: string; color?: string }) {
  return (
    <div className="text-center">
      <p className="text-xs font-black" style={{ color }}>{value}</p>
      <p className="text-xs" style={{ color: 'var(--text-dim)' }}>{label}</p>
    </div>
  )
}
