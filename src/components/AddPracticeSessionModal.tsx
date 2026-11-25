import { useState } from 'react'
import { collection, doc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import type { PracticeStat, PracticeType, Player } from '../types'

const PRACTICE_TYPES: PracticeType[] = ['Full Contact', 'Some Contact', 'Non-Contact']

function currentSeason() {
  const now = new Date()
  const y = now.getFullYear()
  return now.getMonth() >= 10 ? `${y}-${y + 1}` : `${y - 1}-${y}`
}

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

interface PlayerRow {
  playerId: string
  included: boolean
  pts: string; fgm: string; fga: string
  fgm3: string; fga3: string; ftm: string; fta: string
  layupsMade: string; layupsAtt: string
  oreb: string; dreb: string; ast: string; stl: string; blk: string; to: string
  charges: string; w: string; l: string
  bay: string; nftm: string; ninetyS: string
  effortRating: string
  isPlayerOfDay: boolean
  coachNotes: string
}

function emptyRow(playerId: string): PlayerRow {
  return {
    playerId, included: true,
    pts: '', fgm: '', fga: '',
    fgm3: '', fga3: '', ftm: '', fta: '',
    layupsMade: '', layupsAtt: '',
    oreb: '', dreb: '', ast: '', stl: '', blk: '', to: '',
    charges: '', w: '', l: '',
    bay: '', nftm: '', ninetyS: '',
    effortRating: '', isPlayerOfDay: false, coachNotes: '',
  }
}

function n(val: string): number { return parseInt(val) || 0 }
function f(val: string): number { return parseFloat(val) || 0 }

export default function AddPracticeSessionModal({ teamId, players, onSaved, onClose }: {
  teamId: string
  players: Player[]
  onSaved: () => void
  onClose: () => void
}) {
  const [sessionName, setSessionName] = useState('')
  const [date, setDate]               = useState(todayISO())
  const [season, setSeason]           = useState(currentSeason())
  const [practiceType, setType]       = useState<PracticeType>('Full Contact')
  const [practiceLevel, setLevel]     = useState<string>('')
  const [rows, setRows]               = useState<PlayerRow[]>(() => players.map(p => emptyRow(p.id)))
  const [isSaving, setIsSaving]       = useState(false)
  const [error, setError]             = useState('')
  const [expanded, setExpanded]       = useState<string | null>(null)

  function updateRow(playerId: string, field: keyof PlayerRow, value: any) {
    setRows(prev => prev.map(r => r.playerId === playerId ? { ...r, [field]: value } : r))
  }

  function togglePOTD(playerId: string) {
    setRows(prev => prev.map(r => ({
      ...r,
      isPlayerOfDay: r.playerId === playerId ? !r.isPlayerOfDay : false,
    })))
  }

  async function handleSave() {
    if (!sessionName.trim()) { setError('Session name is required'); return }
    setError('')
    setIsSaving(true)
    try {
      const batch = writeBatch(db)
      const included = rows.filter(r => r.included)
      for (const row of included) {
        const ref = doc(collection(db, 'practiceStats'))
        const stat: Omit<PracticeStat, 'id'> = {
          playerId: row.playerId,
          teamId,
          date: new Date(date + 'T12:00:00').toISOString(),
          season,
          sessionName: sessionName.trim(),
          practiceType,
          fgm: n(row.fgm), fga: n(row.fga),
          fgm3: n(row.fgm3), fga3: n(row.fga3),
          ftm: n(row.ftm), fta: n(row.fta),
          layupsMade: n(row.layupsMade), layupsAtt: n(row.layupsAtt),
          t3fgm: 0, t3fga: 0,
          pts: n(row.pts),
          oreb: n(row.oreb), dreb: n(row.dreb),
          ast: n(row.ast), stl: n(row.stl), blk: n(row.blk), to: n(row.to),
          charges: n(row.charges),
          w: n(row.w), l: n(row.l),
          bay: n(row.bay), nftm: n(row.nftm), ninetyS: n(row.ninetyS),
          practiceLevel: practiceLevel ? parseInt(practiceLevel) : undefined,
          effortRating: row.effortRating ? parseInt(row.effortRating) : undefined,
          coachNotes: row.coachNotes.trim() || undefined,
          isPlayerOfDay: row.isPlayerOfDay,
        }
        batch.set(ref, stat)
      }
      await batch.commit()
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Save failed')
    } finally {
      setIsSaving(false)
    }
  }

  const includedCount = rows.filter(r => r.included).length

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-2xl max-h-[94vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: '#0C1D34' }}>
          <h2 className="text-lg font-black text-white">Enter Practice Session</h2>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">
          {/* Session Info */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>SESSION NAME</label>
              <input value={sessionName} onChange={e => setSessionName(e.target.value)}
                     placeholder="e.g. Wednesday Practice, Morning Shootaround"
                     className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>DATE</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)}
                       className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                       style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34', colorScheme: 'dark' }} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>SEASON</label>
                <input value={season} onChange={e => setSeason(e.target.value)}
                       className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                       style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>PRACTICE TYPE</label>
                <select value={practiceType} onChange={e => setType(e.target.value as PracticeType)}
                        className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                        style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}>
                  {PRACTICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>PRACTICE LEVEL (1–5)</label>
                <select value={practiceLevel} onChange={e => setLevel(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                        style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}>
                  <option value="">— not set —</option>
                  <option value="5">5 — Elite (Championship Standard)</option>
                  <option value="4">4 — Strong (Winning Effort)</option>
                  <option value="3">3 — Average (Up and Down)</option>
                  <option value="2">2 — Below Std (Missed Opportunity)</option>
                  <option value="1">1 — Unacceptable (Reset Required)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Player rows */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>
                PLAYER STATS ({includedCount} included)
              </span>
            </div>

            <div className="space-y-2">
              {rows.map((row, i) => {
                const player = players[i]
                const isOpen = expanded === row.playerId
                return (
                  <div key={row.playerId} className="rounded-xl overflow-hidden"
                       style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34',
                                opacity: row.included ? 1 : 0.4 }}>
                    {/* Row header */}
                    <div className="flex items-center gap-3 px-3 py-2">
                      <input type="checkbox" checked={row.included}
                             onChange={e => updateRow(row.playerId, 'included', e.target.checked)}
                             className="w-4 h-4 accent-green-500 shrink-0" />
                      <span className="text-xs font-mono w-5 text-center" style={{ color: 'var(--text-dim)' }}>
                        #{player?.number}
                      </span>
                      <span className="text-sm font-semibold text-white flex-1 truncate">{player?.name}</span>
                      {row.isPlayerOfDay && (
                        <span className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                              style={{ background: '#B2000022', color: '#B20000' }}>POTD</span>
                      )}
                      <button onClick={() => setExpanded(isOpen ? null : row.playerId)}
                              disabled={!row.included}
                              className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                              style={{ background: '#0C1D34', color: 'var(--text-muted)' }}>
                        {isOpen ? 'Collapse' : 'Enter Stats'}
                      </button>
                    </div>

                    {/* Expanded stats */}
                    {isOpen && row.included && (
                      <div className="px-3 pb-3 space-y-3 border-t" style={{ borderColor: '#0C1D34' }}>
                        {/* Scrimmage */}
                        <div>
                          <p className="text-xs font-bold tracking-wider mt-3 mb-2" style={{ color: 'var(--text-dim)' }}>SCRIMMAGE</p>
                          <div className="grid grid-cols-5 gap-2">
                            {(['pts','ast','stl','to','charges'] as const).map(f => (
                              <StatInput key={f} label={f.toUpperCase()} value={row[f]}
                                         onChange={v => updateRow(row.playerId, f, v)} />
                            ))}
                          </div>
                          <div className="grid grid-cols-5 gap-2 mt-2">
                            {(['oreb','dreb','blk','w','l'] as const).map(f => (
                              <StatInput key={f} label={f.toUpperCase()} value={row[f]}
                                         onChange={v => updateRow(row.playerId, f, v)} />
                            ))}
                          </div>
                        </div>

                        {/* Shooting */}
                        <div>
                          <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>SHOOTING</p>
                          <div className="grid grid-cols-4 gap-2">
                            <StatInput label="FGM" value={row.fgm} onChange={v => updateRow(row.playerId, 'fgm', v)} />
                            <StatInput label="FGA" value={row.fga} onChange={v => updateRow(row.playerId, 'fga', v)} />
                            <StatInput label="3PM" value={row.fgm3} onChange={v => updateRow(row.playerId, 'fgm3', v)} />
                            <StatInput label="3PA" value={row.fga3} onChange={v => updateRow(row.playerId, 'fga3', v)} />
                            <StatInput label="FTM" value={row.ftm} onChange={v => updateRow(row.playerId, 'ftm', v)} />
                            <StatInput label="FTA" value={row.fta} onChange={v => updateRow(row.playerId, 'fta', v)} />
                            <StatInput label="LAY M" value={row.layupsMade} onChange={v => updateRow(row.playerId, 'layupsMade', v)} />
                            <StatInput label="LAY A" value={row.layupsAtt} onChange={v => updateRow(row.playerId, 'layupsAtt', v)} />
                          </div>
                        </div>

                        {/* Skill dev */}
                        <div>
                          <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>SKILL DEVELOPMENT</p>
                          <div className="grid grid-cols-3 gap-2">
                            <StatInput label="BAYLOR/75" value={row.bay} onChange={v => updateRow(row.playerId, 'bay', v)} />
                            <StatInput label="NFTM/20" value={row.nftm} onChange={v => updateRow(row.playerId, 'nftm', v)} />
                            <StatInput label="90-SEC/20" value={row.ninetyS} onChange={v => updateRow(row.playerId, 'ninetyS', v)} />
                          </div>
                        </div>

                        {/* Coach eval */}
                        <div>
                          <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>COACH EVALUATION</p>
                          <div className="grid grid-cols-2 gap-2">
                            <StatInput label="EFFORT (1–10)" value={row.effortRating}
                                       onChange={v => updateRow(row.playerId, 'effortRating', v)} />
                            <div className="flex items-center gap-2 px-3 py-2 rounded-lg"
                                 style={{ background: '#05101F' }}>
                              <input type="checkbox" id={`potd-${row.playerId}`}
                                     checked={row.isPlayerOfDay}
                                     onChange={() => togglePOTD(row.playerId)}
                                     className="w-4 h-4 accent-red-600" />
                              <label htmlFor={`potd-${row.playerId}`} className="text-xs font-semibold text-white cursor-pointer">
                                Player of Day
                              </label>
                            </div>
                          </div>
                          <input value={row.coachNotes} onChange={e => updateRow(row.playerId, 'coachNotes', e.target.value)}
                                 placeholder="Coach notes (optional)"
                                 className="w-full mt-2 px-3 py-2 rounded-lg text-sm text-white outline-none"
                                 style={{ background: '#05101F', border: '1px solid #0C1D34' }} />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {error && <p className="text-sm text-center" style={{ color: '#EF4444' }}>{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: '#0C1D34' }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>
            Cancel
          </button>
          <button onClick={handleSave} disabled={isSaving}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: '#10B981', opacity: isSaving ? 0.5 : 1 }}>
            {isSaving ? 'Saving…' : `Save ${includedCount} Players`}
          </button>
        </div>
      </div>
    </div>
  )
}

function StatInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-xs font-bold tracking-wider block mb-1" style={{ color: 'var(--text-dim)' }}>{label}</label>
      <input type="number" min="0" value={value} onChange={e => onChange(e.target.value)}
             placeholder="0"
             className="w-full px-2 py-2 rounded-lg text-sm text-white text-center outline-none"
             style={{ background: '#05101F', border: '1px solid #0C1D34' }} />
    </div>
  )
}
