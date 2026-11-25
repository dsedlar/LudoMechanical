import { useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Player } from '../types'

interface Props {
  teamId: string
  players: Player[]
  onSaved: () => void
  onClose: () => void
}

function currentSeason() {
  const now = new Date()
  const y = now.getFullYear()
  return now.getMonth() >= 10 ? `${y}-${y + 1}` : `${y - 1}-${y}`
}

type Result   = 'W' | 'L'
type Location = 'Home' | 'Away' | 'Neutral'
type GameType = 'Non-Conference' | 'BRAC Conference' | 'Tournament' | 'Playoff'

interface PlayerInput {
  included: boolean; expanded: boolean
  minutes: string; pts: string
  fgm: string; fga: string; fgm2: string; fga2: string; fgm3: string; fga3: string
  ftm: string; fta: string
  oreb: string; dreb: string
  ast: string; stl: string; blk: string; to: string
  fouls: string; charges: string; deflections: string; plusMinus: string
  casperAward: boolean; lockAward: boolean
}

function emptyInput(): PlayerInput {
  return {
    included: true, expanded: false,
    minutes: '', pts: '',
    fgm: '', fga: '', fgm2: '', fga2: '', fgm3: '', fga3: '',
    ftm: '', fta: '',
    oreb: '', dreb: '',
    ast: '', stl: '', blk: '', to: '',
    fouls: '', charges: '', deflections: '', plusMinus: '',
    casperAward: false, lockAward: false,
  }
}

function n(s: string) { return parseInt(s) || 0 }

// ─── Stat field input ─────────────────────────────────────────────────────────
function StatInput({ label, value, onChange, wide }: {
  label: string; value: string; onChange: (v: string) => void; wide?: boolean
}) {
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <div className="text-xs text-center mb-1 font-semibold" style={{ color: 'var(--text-dim)' }}>{label}</div>
      <input value={value} onChange={e => onChange(e.target.value)}
             type="number" min="0" inputMode="numeric"
             className="w-full text-center py-1.5 rounded-lg text-sm font-bold text-white outline-none"
             style={{ background: '#000A18', border: '1px solid #0C1D34' }} />
    </div>
  )
}

// ─── Segment control ──────────────────────────────────────────────────────────
function Segment<T extends string>({ options, value, onChange, colors }: {
  options: T[]; value: T; onChange: (v: T) => void
  colors?: Partial<Record<T, string>>
}) {
  return (
    <div className="flex rounded-xl overflow-hidden border" style={{ borderColor: '#0C1D34' }}>
      {options.map(opt => (
        <button key={opt} onClick={() => onChange(opt)}
                className="flex-1 py-2.5 text-sm font-bold transition-colors"
                style={value === opt
                  ? { background: colors?.[opt] ?? '#3B82F6', color: '#fff' }
                  : { background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>
          {opt}
        </button>
      ))}
    </div>
  )
}

export default function AddGameModal({ teamId, players, onSaved, onClose }: Props) {
  const sorted = [...players].sort((a, b) => Number(a.number) - Number(b.number))

  // ── Step 1: Game info ─────────────────────────────────────────────────────
  const [step,      setStep]      = useState<1 | 2>(1)
  const [opponent,  setOpponent]  = useState('')
  const [gameDate,  setGameDate]  = useState(new Date().toISOString().slice(0, 10))
  const [season,    setSeason]    = useState(currentSeason())
  const [result,    setResult]    = useState<Result>('W')
  const [teamScore, setTeamScore] = useState('')
  const [oppScore,  setOppScore]  = useState('')
  const [location,  setLocation]  = useState<Location>('Home')
  const [gameType,  setGameType]  = useState<GameType>('Non-Conference')

  // ── Step 2: Player stats ──────────────────────────────────────────────────
  const [inputs,    setInputs]    = useState<Record<string, PlayerInput>>(() =>
    Object.fromEntries(sorted.map(p => [p.id, emptyInput()]))
  )
  const [isSaving,  setIsSaving]  = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  function update(playerId: string, patch: Partial<PlayerInput>) {
    setInputs(prev => ({ ...prev, [playerId]: { ...prev[playerId], ...patch } }))
  }

  async function handleSave() {
    if (!teamId) return
    setIsSaving(true)
    setError(null)
    try {
      const rows = sorted.filter(p => inputs[p.id]?.included)
      const gameRows = rows.map(p => {
        const inp = inputs[p.id]
        return {
          player_id:    p.id,
          team_id:      teamId,
          season,
          opponent:     opponent.trim(),
          date:         gameDate,
          result,
          team_score:   n(teamScore),
          opp_score:    n(oppScore),
          location,
          game_type:    gameType,
          minutes:      n(inp.minutes),
          pts:          n(inp.pts),
          fgm:          n(inp.fgm),  fga:  n(inp.fga),
          fgm2:         n(inp.fgm2), fga2: n(inp.fga2),
          fgm3:         n(inp.fgm3), fga3: n(inp.fga3),
          ftm:          n(inp.ftm),  fta:  n(inp.fta),
          oreb:         n(inp.oreb), dreb: n(inp.dreb),
          ast:          n(inp.ast),  stl:  n(inp.stl),
          blk:          n(inp.blk),  to:   n(inp.to),
          fouls:        n(inp.fouls), charges: n(inp.charges),
          deflections:  n(inp.deflections),
          plus_minus:   n(inp.plusMinus),
          casper_award: inp.casperAward,
          lock_award:   inp.lockAward,
        }
      })
      const { error: sbErr } = await supabase.from('game_stats').insert(gameRows)
      if (sbErr) throw sbErr
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Failed to save game')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
         onClick={e => { if (e.target === e.currentTarget && step === 1) onClose() }}>
      <div className="w-full md:max-w-2xl rounded-t-2xl md:rounded-2xl overflow-hidden flex flex-col"
           style={{ background: 'var(--bg)', maxHeight: '92vh' }}>
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1 md:hidden shrink-0">
          <div className="w-10 h-1 rounded-full" style={{ background: '#132340' }} />
        </div>

        {/* Header */}
        <div className="flex items-center gap-3 px-5 pt-4 pb-3 border-b shrink-0"
             style={{ borderColor: '#0C1D34' }}>
          {step === 2 && (
            <button onClick={() => setStep(1)} className="text-sm font-semibold" style={{ color: '#B20000' }}>
              ← Back
            </button>
          )}
          <h2 className="font-black text-lg text-white flex-1">
            {step === 1 ? 'Game Info' : `vs ${opponent}`}
          </h2>
          {step === 1 && (
            <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
          )}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="overflow-y-auto flex-1 px-5 py-5 space-y-5">
            {/* Opponent */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>OPPONENT *</label>
              <input value={opponent} onChange={e => setOpponent(e.target.value)}
                     placeholder="e.g. Lincoln Charter"
                     className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }} />
            </div>

            {/* Date + Season */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>DATE</label>
                <input type="date" value={gameDate} onChange={e => setGameDate(e.target.value)}
                       className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                       style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34',
                                colorScheme: 'dark' }} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>SEASON</label>
                <input value={season} onChange={e => setSeason(e.target.value)}
                       placeholder="2025-26"
                       className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                       style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }} />
              </div>
            </div>

            {/* Result */}
            <div className="space-y-2">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>RESULT</label>
              <Segment<Result>
                options={['W', 'L']}
                value={result}
                onChange={setResult}
                colors={{ W: '#10B981', L: '#EF4444' }}
              />
            </div>

            {/* Score */}
            <div className="space-y-2">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>SCORE</label>
              <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: 'var(--bg-raised)' }}>
                <div className="flex-1 text-center">
                  <div className="text-xs font-bold mb-2" style={{ color: '#B20000' }}>VES</div>
                  <input value={teamScore} onChange={e => setTeamScore(e.target.value)}
                         type="number" min="0" inputMode="numeric"
                         className="w-full text-center text-3xl font-black text-white bg-transparent outline-none"
                         style={{ WebkitAppearance: 'none' }} />
                </div>
                <span className="text-2xl font-black" style={{ color: '#132340' }}>–</span>
                <div className="flex-1 text-center">
                  <div className="text-xs font-bold mb-2" style={{ color: 'var(--text-dim)' }}>OPP</div>
                  <input value={oppScore} onChange={e => setOppScore(e.target.value)}
                         type="number" min="0" inputMode="numeric"
                         className="w-full text-center text-3xl font-black outline-none bg-transparent"
                         style={{ color: 'var(--text-dim)', WebkitAppearance: 'none' }} />
                </div>
              </div>
            </div>

            {/* Location */}
            <div className="space-y-2">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>LOCATION</label>
              <Segment<Location> options={['Home', 'Away', 'Neutral']} value={location} onChange={setLocation} />
            </div>

            {/* Game Type */}
            <div className="space-y-2">
              <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>GAME TYPE</label>
              <div className="grid grid-cols-2 gap-2">
                {(['Non-Conference','BRAC Conference','Tournament','Playoff'] as GameType[]).map(t => (
                  <button key={t} onClick={() => setGameType(t)}
                          className="py-2.5 rounded-xl text-sm font-semibold"
                          style={gameType === t
                            ? { background: '#3B82F6', color: '#fff' }
                            : { background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <button onClick={() => { if (opponent.trim()) setStep(2) }}
                    disabled={!opponent.trim()}
                    className="w-full py-3.5 rounded-xl font-bold text-white mt-2"
                    style={{ background: '#3B82F6', opacity: !opponent.trim() ? 0.4 : 1 }}>
              Next → Enter Player Stats
            </button>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <>
            {/* Game banner */}
            <div className="px-4 py-3 flex items-center justify-between shrink-0"
                 style={{ background: 'var(--bg-card)' }}>
              <div>
                <span className="font-bold text-white text-sm">vs {opponent}</span>
                <span className="text-xs ml-2" style={{ color: 'var(--text-dim)' }}>{gameDate} · {location}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg" style={{ color: result === 'W' ? '#10B981' : '#EF4444' }}>
                  {n(teamScore)}–{n(oppScore)}
                </span>
                <span className="text-xs font-black px-1.5 py-0.5 rounded"
                      style={{ background: result === 'W' ? '#10B98120' : '#EF444420',
                               color: result === 'W' ? '#10B981' : '#EF4444' }}>
                  {result}
                </span>
              </div>
            </div>

            <p className="px-4 py-2 text-xs shrink-0" style={{ color: 'var(--text-dim)' }}>
              Tap a player row to expand stats. Uncheck to exclude from this game.
            </p>

            {/* Player rows */}
            <div className="overflow-y-auto flex-1 divide-y" style={{ borderColor: '#0C1D34' }}>
              {sorted.map(p => {
                const inp = inputs[p.id] ?? emptyInput()
                return (
                  <div key={p.id} style={{ borderColor: '#0C1D34' }} className="border-b last:border-0">
                    {/* Player header row */}
                    <div className="flex items-center gap-3 px-4 py-3">
                      <input type="checkbox" checked={inp.included}
                             onChange={e => update(p.id, { included: e.target.checked })}
                             className="w-4 h-4 rounded accent-crimson"
                             style={{ accentColor: '#B20000' }} />
                      <button className="flex-1 flex items-center gap-2 text-left"
                              onClick={() => inp.included && update(p.id, { expanded: !inp.expanded })}>
                        <span className="font-black text-sm w-6 text-center" style={{ color: '#B20000' }}>
                          #{p.number}
                        </span>
                        <span className="font-semibold text-white text-sm flex-1">{p.name}</span>
                        {inp.pts && (
                          <span className="text-sm font-black" style={{ color: '#3B82F6' }}>{inp.pts} pts</span>
                        )}
                        <span style={{ color: 'var(--text-dim)' }}>{inp.included ? (inp.expanded ? '▾' : '›') : ''}</span>
                      </button>
                    </div>

                    {/* Expanded stats */}
                    {inp.included && inp.expanded && (
                      <div className="px-4 pb-4 space-y-4"
                           style={{ background: '#000A1880' }}>
                        {/* Row: MIN + PTS */}
                        <div className="grid grid-cols-6 gap-2">
                          <StatInput label="MIN" value={inp.minutes} onChange={v => update(p.id, { minutes: v })} />
                          <StatInput label="PTS" value={inp.pts} onChange={v => update(p.id, { pts: v })} />
                          <StatInput label="OREB" value={inp.oreb} onChange={v => update(p.id, { oreb: v })} />
                          <StatInput label="DREB" value={inp.dreb} onChange={v => update(p.id, { dreb: v })} />
                          <StatInput label="AST" value={inp.ast} onChange={v => update(p.id, { ast: v })} />
                          <StatInput label="TO" value={inp.to} onChange={v => update(p.id, { to: v })} />
                        </div>
                        {/* Row: FG */}
                        <div className="grid grid-cols-6 gap-2">
                          <StatInput label="FGM" value={inp.fgm} onChange={v => update(p.id, { fgm: v })} />
                          <StatInput label="FGA" value={inp.fga} onChange={v => update(p.id, { fga: v })} />
                          <StatInput label="2PM" value={inp.fgm2} onChange={v => update(p.id, { fgm2: v })} />
                          <StatInput label="2PA" value={inp.fga2} onChange={v => update(p.id, { fga2: v })} />
                          <StatInput label="3PM" value={inp.fgm3} onChange={v => update(p.id, { fgm3: v })} />
                          <StatInput label="3PA" value={inp.fga3} onChange={v => update(p.id, { fga3: v })} />
                        </div>
                        {/* Row: FT + defense */}
                        <div className="grid grid-cols-6 gap-2">
                          <StatInput label="FTM" value={inp.ftm} onChange={v => update(p.id, { ftm: v })} />
                          <StatInput label="FTA" value={inp.fta} onChange={v => update(p.id, { fta: v })} />
                          <StatInput label="STL" value={inp.stl} onChange={v => update(p.id, { stl: v })} />
                          <StatInput label="BLK" value={inp.blk} onChange={v => update(p.id, { blk: v })} />
                          <StatInput label="FOULS" value={inp.fouls} onChange={v => update(p.id, { fouls: v })} />
                          <StatInput label="+/-" value={inp.plusMinus} onChange={v => update(p.id, { plusMinus: v })} />
                        </div>
                        {/* Awards (wins only) */}
                        {result === 'W' && (
                          <div className="flex gap-3 pt-1">
                            {[
                              { key: 'casperAward' as const, label: '👐 Casper Award', color: '#F59E0B' },
                              { key: 'lockAward'   as const, label: '🔒 Lock Award',   color: '#6366F1' },
                            ].map(a => (
                              <button key={a.key} onClick={() => update(p.id, { [a.key]: !inp[a.key] })}
                                      className="flex-1 py-2 rounded-xl text-xs font-bold"
                                      style={inp[a.key]
                                        ? { background: a.color + '33', color: a.color, border: `1px solid ${a.color}66` }
                                        : { background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>
                                {a.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t shrink-0 space-y-2" style={{ borderColor: '#0C1D34' }}>
              {error && <p className="text-sm text-center" style={{ color: '#EF4444' }}>{error}</p>}
              <button onClick={handleSave} disabled={isSaving}
                      className="w-full py-3.5 rounded-xl font-bold text-white"
                      style={{ background: '#3B82F6', opacity: isSaving ? 0.5 : 1 }}>
                {isSaving ? 'Saving…' : `Save Game (${sorted.filter(p => inputs[p.id]?.included).length} players)`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
