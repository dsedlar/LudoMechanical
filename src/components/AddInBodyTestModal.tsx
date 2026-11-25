import { useState } from 'react'
import { supabase } from '../lib/supabase'
import type { InBodyTest, SegmentalData, Player } from '../types'

function todayISO() { return new Date().toISOString().slice(0, 10) }
function f(v: string, fallback = 0): number { return parseFloat(v) || fallback }
function i(v: string, fallback = 0): number { return parseInt(v) || fallback }

function emptySegStr() { return { mass: '', pct: '' } }

export default function AddInBodyTestModal({ teamId, players, onSaved, onClose }: {
  teamId: string; players: Player[]
  onSaved: () => void; onClose: () => void
}) {
  const [playerId, setPlayerId] = useState(players[0]?.id ?? '')
  const [date, setDate]         = useState(todayISO())

  // Core
  const [weight, setWeight]         = useState('')
  const [smm, setSmm]               = useState('')
  const [bodyFatMass, setBFM]       = useState('')
  const [pbf, setPbf]               = useState('')
  const [leanBodyMass, setLBM]      = useState('')
  const [dryLeanMass, setDLM]       = useState('')
  const [totalBodyWater, setTBW]    = useState('')
  const [icw, setIcw]               = useState('')
  const [ecw, setEcw]               = useState('')
  const [bmi, setBmi]               = useState('')
  const [ecwTbw, setEcwTbw]         = useState('')
  const [bmr, setBmr]               = useState('')
  const [visceralFat, setVisceral]  = useState('')
  const [smi, setSmi]               = useState('')

  // Segmental (mass lbs + % norm)
  const [rArm, setRArm] = useState(emptySegStr())
  const [lArm, setLArm] = useState(emptySegStr())
  const [trunk, setTrunk] = useState(emptySegStr())
  const [rLeg, setRLeg] = useState(emptySegStr())
  const [lLeg, setLLeg] = useState(emptySegStr())

  const [notes, setNotes]       = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError]       = useState('')

  function seg(s: { mass: string; pct: string }): SegmentalData {
    return { mass: f(s.mass), percentage: f(s.pct) }
  }

  async function handleSave() {
    if (!playerId) { setError('Select a player'); return }
    if (!weight)   { setError('Weight is required'); return }
    setError(''); setIsSaving(true)
    try {
      const { error: sbErr } = await supabase.from('inbody_tests').insert({
        player_id:            playerId,
        team_id:              teamId,
        date,
        weight:               f(weight),
        skeletal_muscle_mass: f(smm),
        body_fat_mass:        f(bodyFatMass),
        pbf:                  f(pbf),
        lean_body_mass:       f(leanBodyMass),
        dry_lean_mass:        f(dryLeanMass),
        total_body_water:     f(totalBodyWater),
        intracellular_water:  f(icw),
        extracellular_water:  f(ecw),
        bmi:                  f(bmi),
        ecw_tbw_ratio:        f(ecwTbw),
        basal_metabolic_rate: i(bmr),
        visceral_fat_level:   i(visceralFat),
        smi:                  f(smi),
        right_arm_mass:       f(rArm.mass), right_arm_pct: f(rArm.pct),
        left_arm_mass:        f(lArm.mass), left_arm_pct:  f(lArm.pct),
        trunk_mass:           f(trunk.mass), trunk_pct:    f(trunk.pct),
        right_leg_mass:       f(rLeg.mass), right_leg_pct: f(rLeg.pct),
        left_leg_mass:        f(lLeg.mass), left_leg_pct:  f(lLeg.pct),
        notes:                notes.trim() || null,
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
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: '#0C1D34' }}>
          <h2 className="text-lg font-black text-white">Add InBody Test</h2>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">
          {/* Player + Date */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>PLAYER</label>
              <select value={playerId} onChange={e => setPlayerId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                      style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}>
                {players.map(p => <option key={p.id} value={p.id}>#{p.number} {p.name}</option>)}
              </select>
            </div>
            <NField label="DATE" type="date" value={date} onChange={setDate} />
          </div>

          {/* Body composition */}
          <Section label="BODY COMPOSITION">
            <div className="grid grid-cols-2 gap-3">
              <NField label="WEIGHT (lbs) *" value={weight} onChange={setWeight} placeholder="e.g. 182.4" />
              <NField label="BODY FAT % *"   value={pbf}    onChange={setPbf}    placeholder="e.g. 12.3" />
              <NField label="SMM (lbs)"       value={smm}    onChange={setSmm}    placeholder="e.g. 86.1" />
              <NField label="FAT MASS (lbs)"  value={bodyFatMass} onChange={setBFM} placeholder="e.g. 22.4" />
              <NField label="LEAN MASS (lbs)" value={leanBodyMass} onChange={setLBM} placeholder="e.g. 160.0" />
              <NField label="DRY LEAN (lbs)"  value={dryLeanMass}  onChange={setDLM} placeholder="e.g. 100.0" />
            </div>
          </Section>

          {/* Water */}
          <Section label="HYDRATION">
            <div className="grid grid-cols-2 gap-3">
              <NField label="TOTAL BODY WATER (lbs)" value={totalBodyWater} onChange={setTBW} />
              <NField label="ICW (lbs)"               value={icw}           onChange={setIcw} />
              <NField label="ECW (lbs)"               value={ecw}           onChange={setEcw} />
              <NField label="ECW/TBW RATIO"           value={ecwTbw}        onChange={setEcwTbw} placeholder="e.g. 0.382" />
            </div>
          </Section>

          {/* Other */}
          <Section label="METABOLISM & OTHER">
            <div className="grid grid-cols-2 gap-3">
              <NField label="BMI"              value={bmi}         onChange={setBmi}       placeholder="e.g. 22.4" />
              <NField label="SMI (kg/m²)"      value={smi}         onChange={setSmi}       placeholder="e.g. 11.2" />
              <NField label="BMR (kcal)"        value={bmr}         onChange={setBmr}       placeholder="e.g. 2100" />
              <NField label="VISCERAL FAT LVL" value={visceralFat} onChange={setVisceral}  placeholder="e.g. 7" />
            </div>
          </Section>

          {/* Segmental */}
          <Section label="SEGMENTAL LEAN MASS (lbs + % of norm)">
            <div className="space-y-3">
              {([
                ['Right Arm', rArm, setRArm],
                ['Left Arm',  lArm, setLArm],
                ['Trunk',     trunk, setTrunk],
                ['Right Leg', rLeg, setRLeg],
                ['Left Leg',  lLeg, setLLeg],
              ] as const).map(([label, val, setter]: any) => (
                <div key={label} className="grid grid-cols-2 gap-2">
                  <NField label={`${label} — MASS (lbs)`} value={val.mass}
                          onChange={(v: string) => setter((s: any) => ({ ...s, mass: v }))} />
                  <NField label={`${label} — % NORM`} value={val.pct}
                          onChange={(v: string) => setter((s: any) => ({ ...s, pct: v }))}
                          placeholder="e.g. 103" />
                </div>
              ))}
            </div>
          </Section>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>NOTES (optional)</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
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
                  style={{ background: '#3B82F6', opacity: isSaving ? 0.5 : 1 }}>
            {isSaving ? 'Saving…' : 'Save Test'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>{label}</p>
      {children}
    </div>
  )
}

function NField({ label, type = 'number', value, onChange, placeholder, step }: {
  label: string; type?: string; value: string; onChange: (v: string) => void
  placeholder?: string; step?: string
}) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)}
             placeholder={placeholder} step={step ?? '0.1'}
             className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
             style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34',
                      colorScheme: type === 'date' ? 'dark' : undefined }} />
    </div>
  )
}
