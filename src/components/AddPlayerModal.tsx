import { useState } from 'react'
import { supabase } from '../lib/supabase'

interface Props {
  teamId: string
  onSaved: () => void
  onClose: () => void
}

function currentSeason() {
  const now = new Date()
  const y = now.getFullYear()
  return now.getMonth() >= 10 ? `${y}-${y + 1}` : `${y - 1}-${y}`
}

const POSITIONS  = ['PG', 'SG', 'SF', 'PF', 'C']
const CLASS_YEARS = [
  { label: 'FR', value: 'Freshman' },
  { label: 'SO', value: 'Sophomore' },
  { label: 'JR', value: 'Junior' },
  { label: 'SR', value: 'Senior' },
  { label: 'ALU', value: 'Alumni' },
]

export default function AddPlayerModal({ teamId, onSaved, onClose }: Props) {
  const [name,       setName]       = useState('')
  const [number,     setNumber]     = useState('')
  const [position,   setPosition]   = useState('PG')
  const [classYear,  setClassYear]  = useState('Freshman')
  const [height,     setHeight]     = useState('')
  const [weight,     setWeight]     = useState('')
  const [college,    setCollege]    = useState('')
  const [isSaving,   setIsSaving]   = useState(false)
  const [error,      setError]      = useState<string | null>(null)

  const isAlumni = classYear === 'Alumni'
  const canSave  = name.trim() !== '' && number.trim() !== ''

  async function handleSave() {
    if (!canSave) return
    setIsSaving(true)
    setError(null)
    try {
      const { error: sbErr } = await supabase.from('players').insert({
        team_id:             teamId,
        name:                name.trim(),
        number:              number.trim(),
        position,
        class_year:          classYear,
        height:              height.trim(),
        weight:              weight.trim(),
        college_destination: college.trim() || null,
        is_active:           !isAlumni,
        is_alumni:           isAlumni,
        pursuing_college:    false,
        parent_user_ids:     [],
        active_seasons:      [currentSeason()],
        profile_photo_url:   '',
      })
      if (sbErr) throw sbErr
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Failed to save player')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
         onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="w-full md:max-w-lg rounded-t-2xl md:rounded-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
           style={{ background: 'var(--bg)' }}>
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1 md:hidden">
          <div className="w-10 h-1 rounded-full" style={{ background: 'var(--border)' }} />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b"
             style={{ borderColor: 'var(--border)' }}>
          <h2 className="font-black text-lg text-[color:var(--text)]">Add Player</h2>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="px-5 py-5 space-y-5">
          {/* Name + Number */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-1.5">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>FULL NAME *</label>
              <input value={name} onChange={e => setName(e.target.value)}
                     placeholder="e.g. Marcus Johnson"
                     className="w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--text)] outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>JERSEY # *</label>
              <input value={number} onChange={e => setNumber(e.target.value)}
                     placeholder="0–99" type="number" min="0" max="99"
                     className="w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--text)] outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }} />
            </div>
          </div>

          {/* Position */}
          <div className="space-y-2">
            <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>POSITION</label>
            <div className="flex gap-2">
              {POSITIONS.map(p => (
                <button key={p} onClick={() => setPosition(p)}
                        className="flex-1 py-2.5 rounded-xl text-sm font-bold transition-colors"
                        style={position === p
                          ? { background: '#B20000', color: '#fff' }
                          : { background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Class Year */}
          <div className="space-y-2">
            <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>CLASS YEAR</label>
            <div className="flex gap-2">
              {CLASS_YEARS.map(c => (
                <button key={c.value} onClick={() => setClassYear(c.value)}
                        className="flex-1 py-2.5 rounded-xl text-sm font-bold transition-colors"
                        style={classYear === c.value
                          ? { background: c.value === 'Alumni' ? '#F59E0B' : '#B20000', color: '#fff' }
                          : { background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Alumni college destination */}
          {isAlumni && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>COLLEGE / NEXT LEVEL</label>
              <input value={college} onChange={e => setCollege(e.target.value)}
                     placeholder="e.g. UVA — D1"
                     className="w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--text)] outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }} />
            </div>
          )}

          {/* Measurements */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>HEIGHT</label>
              <input value={height} onChange={e => setHeight(e.target.value)}
                     placeholder='e.g. 6&apos;2"'
                     className="w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--text)] outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>WEIGHT (lbs)</label>
              <input value={weight} onChange={e => setWeight(e.target.value)}
                     placeholder="e.g. 185" type="number"
                     className="w-full px-3 py-2.5 rounded-xl text-sm text-[color:var(--text)] outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)' }} />
            </div>
          </div>

          {error && <p className="text-sm" style={{ color: '#EF4444' }}>{error}</p>}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button onClick={onClose}
                    className="flex-1 py-3 rounded-xl font-bold text-sm"
                    style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>
              Cancel
            </button>
            <button onClick={handleSave} disabled={!canSave || isSaving}
                    className="flex-1 py-3 rounded-xl font-bold text-sm text-white transition-opacity"
                    style={{ background: '#B20000', opacity: !canSave || isSaving ? 0.5 : 1 }}>
              {isSaving ? 'Saving…' : 'Add Player'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
