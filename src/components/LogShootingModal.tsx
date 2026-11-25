import { useState } from 'react'
import { collection, doc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { WORKOUT_TYPE_COLOR, WORKOUT_TYPE_ICON, baylorTarget } from '../hooks/useTeamShooting'
import type { WorkoutType, BaylorDuration, ShootingWorkout, Player } from '../types'

function todayISO() { return new Date().toISOString().slice(0, 10) }

type Step = 'type' | 'form'

export default function LogShootingModal({ teamId, players, defaultPlayerId, onSaved, onClose }: {
  teamId: string
  players: Player[]
  defaultPlayerId?: string
  onSaved: () => void
  onClose: () => void
}) {
  const [playerId, setPlayerId]       = useState(defaultPlayerId ?? players[0]?.id ?? '')
  const [date, setDate]               = useState(todayISO())
  const [step, setStep]               = useState<Step>('type')
  const [workoutType, setWorkoutType] = useState<WorkoutType | null>(null)
  const [isSaving, setIsSaving]       = useState(false)
  const [error, setError]             = useState('')

  // Baylor fields
  const [bayMakes, setBayMakes]         = useState('')
  const [bayAtts, setBayAtts]           = useState('')
  const [bayDur, setBayDur]             = useState<BaylorDuration>('5min')
  // FT fields
  const [ftMakes, setFtMakes]           = useState('')
  const [ftAtts, setFtAtts]             = useState('')
  // HC+ fields
  const [hc2Made, setHc2Made]           = useState('')
  const [hc2Att, setHc2Att]             = useState('')
  const [hc3Made, setHc3Made]           = useState('')
  const [hc3Att, setHc3Att]             = useState('')
  const [relSec, setRelSec]             = useState('')

  function n(v: string) { return parseInt(v) || 0 }
  function f(v: string) { return parseFloat(v) || undefined }

  async function handleSave() {
    if (!workoutType) return
    if (!playerId) { setError('Select a player'); return }
    setError(''); setIsSaving(true)
    try {
      const ref = doc(collection(db, 'shootingWorkouts'))
      const workout: Omit<ShootingWorkout, 'id'> = {
        playerId,
        teamId,
        date: new Date(date + 'T12:00:00').toISOString(),
        workoutType,
        ...(workoutType === 'Baylor' ? {
          baylorMakes:    n(bayMakes),
          baylorAttempts: bayAtts ? n(bayAtts) : undefined,
          baylorDuration: bayDur,
        } : {}),
        ...(workoutType === 'Free Throws' ? {
          ftMakes:    n(ftMakes),
          ftAttempts: n(ftAtts),
        } : {}),
        ...(workoutType === 'HomeCourt+' ? {
          hcFg2Made: hc2Att ? n(hc2Made) : undefined,
          hcFg2Att:  hc2Att ? n(hc2Att)  : undefined,
          hcFg3Made: hc3Att ? n(hc3Made) : undefined,
          hcFg3Att:  hc3Att ? n(hc3Att)  : undefined,
          releaseSec: relSec ? f(relSec) : undefined,
        } : {}),
      }
      await setDoc(ref, workout)
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Save failed')
    } finally {
      setIsSaving(false)
    }
  }

  const target = workoutType === 'Baylor' ? (bayDur === '10min' ? 100 : 75) : 0
  const makesNum = parseInt(bayMakes) || 0

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: '#0C1D34' }}>
          <div>
            <h2 className="text-lg font-black text-white">Log Shooting Workout</h2>
            {step === 'form' && workoutType && (
              <button onClick={() => setStep('type')} className="text-xs mt-0.5"
                      style={{ color: '#8B5CF6' }}>← Change type</button>
            )}
          </div>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto max-h-[70vh] px-5 py-4 space-y-4">
          {/* Player + Date — always visible */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>PLAYER</label>
              {players.length > 1 ? (
                <select value={playerId} onChange={e => setPlayerId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                        style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}>
                  {players.map(p => (
                    <option key={p.id} value={p.id}>#{p.number} {p.name}</option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2.5 rounded-xl text-sm text-white"
                     style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}>
                  {players.find(p => p.id === playerId)?.name ?? '—'}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>DATE</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)}
                     className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34', colorScheme: 'dark' }} />
            </div>
          </div>

          {/* Step 1 — workout type picker */}
          {step === 'type' && (
            <div className="space-y-2">
              <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>WORKOUT TYPE</label>
              {(['Baylor', 'Free Throws', 'HomeCourt+'] as WorkoutType[]).map(t => {
                const color = WORKOUT_TYPE_COLOR[t]
                return (
                  <button key={t} onClick={() => { setWorkoutType(t); setStep('form') }}
                          className="w-full text-left rounded-xl p-4 flex items-center gap-4 hover:bg-white/5 transition-colors"
                          style={{ background: 'var(--bg-raised)', border: `1px solid ${color}44` }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
                         style={{ background: color + '22' }}>
                      {WORKOUT_TYPE_ICON[t]}
                    </div>
                    <div>
                      <div className="font-bold text-white text-sm">{t}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
                        {t === 'Baylor' && 'Baylor Shooting Drill · 5-min or 10-min'}
                        {t === 'Free Throws' && 'Free Throw Practice'}
                        {t === 'HomeCourt+' && 'HomeCourt+ Manual Entry · 2FG / 3FG / Release'}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Step 2 — form based on type */}
          {step === 'form' && workoutType === 'Baylor' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>DURATION</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['5min', '10min'] as BaylorDuration[]).map(d => (
                    <button key={d} onClick={() => setBayDur(d)}
                            className="py-2.5 rounded-xl text-sm font-bold transition-colors"
                            style={{
                              background: bayDur === d ? '#F97316' : 'var(--bg-raised)',
                              color: bayDur === d ? '#fff' : 'var(--text-muted)',
                              border: '1px solid #0C1D34',
                            }}>
                      {d === '5min' ? '5-min · 75' : '10-min · 100'}
                    </button>
                  ))}
                </div>
              </div>
              <NumberInput label={`MAKES (target ${target})`} value={bayMakes} onChange={setBayMakes} />
              {makesNum > 0 && target > 0 && (
                <div className="text-center">
                  <span className="text-2xl font-black"
                        style={{ color: makesNum / target >= 0.75 ? '#34D399' : makesNum / target >= 0.6 ? '#F59E0B' : '#EF4444' }}>
                    {((makesNum / target) * 100).toFixed(0)}%
                  </span>
                  <span className="text-sm ml-2" style={{ color: 'var(--text-dim)' }}>
                    {makesNum >= target ? '✓ Target hit' : `${target - makesNum} short of target`}
                  </span>
                </div>
              )}
              <NumberInput label="ATTEMPTS (optional)" value={bayAtts} onChange={setBayAtts} />
            </div>
          )}

          {step === 'form' && workoutType === 'Free Throws' && (
            <div className="space-y-3">
              <NumberInput label="MAKES" value={ftMakes} onChange={setFtMakes} />
              <NumberInput label="ATTEMPTS" value={ftAtts} onChange={setFtAtts} />
              {ftMakes && ftAtts && parseInt(ftAtts) > 0 && (
                <div className="text-center">
                  <span className="text-2xl font-black"
                        style={{ color: parseInt(ftMakes) / parseInt(ftAtts) >= 0.75 ? '#34D399' : '#F59E0B' }}>
                    {((parseInt(ftMakes) / parseInt(ftAtts)) * 100).toFixed(1)}%
                  </span>
                </div>
              )}
            </div>
          )}

          {step === 'form' && workoutType === 'HomeCourt+' && (
            <div className="space-y-3">
              <div className="rounded-xl p-3 space-y-2" style={{ background: 'var(--bg-raised)' }}>
                <p className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>2-POINT FIELD GOALS</p>
                <div className="grid grid-cols-2 gap-2">
                  <NumberInput label="MADE" value={hc2Made} onChange={setHc2Made} />
                  <NumberInput label="ATT" value={hc2Att} onChange={setHc2Att} />
                </div>
              </div>
              <div className="rounded-xl p-3 space-y-2" style={{ background: 'var(--bg-raised)' }}>
                <p className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>3-POINT FIELD GOALS</p>
                <div className="grid grid-cols-2 gap-2">
                  <NumberInput label="MADE" value={hc3Made} onChange={setHc3Made} />
                  <NumberInput label="ATT" value={hc3Att} onChange={setHc3Att} />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>RELEASE TIME (seconds)</label>
                <input type="number" step="0.01" min="0" max="2" value={relSec} onChange={e => setRelSec(e.target.value)}
                       placeholder="e.g. 0.72"
                       className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none text-center"
                       style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }} />
                <p className="text-xs text-center" style={{ color: 'var(--text-dim)' }}>≤0.7s = Fast · 0.7–0.9s = Good · &gt;0.9s = Slow</p>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-center" style={{ color: '#EF4444' }}>{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: '#0C1D34' }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>
            Cancel
          </button>
          {step === 'form' && (
            <button onClick={handleSave} disabled={isSaving}
                    className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                    style={{ background: '#8B5CF6', opacity: isSaving ? 0.5 : 1 }}>
              {isSaving ? 'Saving…' : 'Save Workout'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function NumberInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{label}</label>
      <input type="number" min="0" value={value} onChange={e => onChange(e.target.value)}
             placeholder="0"
             className="w-full px-3 py-2.5 rounded-xl text-sm text-white text-center outline-none"
             style={{ background: '#05101F', border: '1px solid #0C1D34' }} />
    </div>
  )
}
