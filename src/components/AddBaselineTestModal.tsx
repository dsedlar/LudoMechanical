import { useState } from 'react'
import { collection, doc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import type { BaselineTest, Player } from '../types'

function todayISO() { return new Date().toISOString().slice(0, 10) }
function currentSeason() {
  const now = new Date(); const y = now.getFullYear()
  return now.getMonth() >= 10 ? `${y}-${y + 1}` : `${y - 1}-${y}`
}

export default function AddBaselineTestModal({ teamId, players, onSaved, onClose }: {
  teamId: string; players: Player[]
  onSaved: () => void; onClose: () => void
}) {
  const [playerId, setPlayerId] = useState(players[0]?.id ?? '')
  const [date, setDate]         = useState(todayISO())
  const [season, setSeason]     = useState(currentSeason())
  const [vertical, setVert]     = useState('')
  const [maxBench, setBench]    = useState('')
  const [static10, setSt10]     = useState('')
  const [fly10, setFly10]       = useState('')
  const [notes, setNotes]       = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError]       = useState('')

  async function handleSave() {
    if (!playerId) { setError('Select a player'); return }
    setError(''); setIsSaving(true)
    try {
      const ref = doc(collection(db, 'baselineTests'))
      const test: Omit<BaselineTest, 'id'> = {
        playerId, teamId,
        date: new Date(date + 'T12:00:00').toISOString(),
        season,
        vertical:  vertical  ? parseFloat(vertical)  : undefined,
        maxBench:  maxBench  ? parseFloat(maxBench)  : undefined,
        static10:  static10  ? parseFloat(static10)  : undefined,
        fly10:     fly10     ? parseFloat(fly10)     : undefined,
        notes:     notes.trim() || undefined,
      }
      await setDoc(ref, test)
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Save failed')
    } finally { setIsSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: '#0C1D34' }}>
          <h2 className="text-lg font-black text-white">Add Athletic Test</h2>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto max-h-[70vh] px-5 py-4 space-y-4">
          {/* Player / Date / Season */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>PLAYER</label>
            <select value={playerId} onChange={e => setPlayerId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                    style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}>
              {players.map(p => <option key={p.id} value={p.id}>#{p.number} {p.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="DATE" type="date" value={date} onChange={setDate} />
            <Field label="SEASON" value={season} onChange={setSeason} placeholder="2025-26" />
          </div>

          {/* Explosion */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>EXPLOSION</p>
            <Field label="VERTICAL JUMP (inches)" type="number" value={vertical}
                   onChange={setVert} placeholder="e.g. 32.5" step="0.5" />
          </div>

          {/* Strength */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>STRENGTH</p>
            <Field label="BENCH MAX (lbs)" type="number" value={maxBench}
                   onChange={setBench} placeholder="e.g. 185" />
          </div>

          {/* Speed */}
          <div>
            <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>SPEED (lower = better)</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="STATIC 10-YD (sec)" type="number" value={static10}
                     onChange={setSt10} placeholder="e.g. 1.62" step="0.01" />
              <Field label="FLYING 10-YD (sec)" type="number" value={fly10}
                     onChange={setFly10} placeholder="e.g. 1.48" step="0.01" />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>NOTES (optional)</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
                      placeholder="Conditions, equipment, observations…"
                      className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none resize-none"
                      style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }} />
          </div>

          {error && <p className="text-sm text-center" style={{ color: '#EF4444' }}>{error}</p>}
        </div>

        <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: '#0C1D34' }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
          <button onClick={handleSave} disabled={isSaving}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: '#B20000', opacity: isSaving ? 0.5 : 1 }}>
            {isSaving ? 'Saving…' : 'Save Test'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, type = 'text', value, onChange, placeholder, step }: {
  label: string; type?: string; value: string; onChange: (v: string) => void
  placeholder?: string; step?: string
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)}
             placeholder={placeholder} step={step}
             className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
             style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34',
                      colorScheme: type === 'date' ? 'dark' : undefined }} />
    </div>
  )
}
