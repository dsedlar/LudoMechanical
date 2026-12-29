import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useGCalendar, buildMonthGrid } from '../hooks/useGCalendar'
import { supabase } from '../lib/supabase'
import { promptFor, type PromptTheme } from '../lib/dailyPrompts'

const HDG = "'Oswald', sans-serif"
const COLORS: Record<PromptTheme, string> = { RED: '#FF8A8A', YELLOW: '#EAB308', GREEN: '#22C55E', GAME: '#fff', ANY: '#D1D5DB' }
const NAMES: Record<PromptTheme, string> = { RED: 'RED DAY', YELLOW: 'YELLOW DAY', GREEN: 'GREEN DAY', GAME: 'GAME DAY', ANY: 'EVERY DAY' }

/** Today's line follows the calendar's day colour. The admin can replace it for the day. */
export default function DailyPrompt() {
  const { currentUser } = useAuth()
  const isAdmin = currentUser?.role === 'admin'
  const { events, isLoading } = useGCalendar()
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  const theme = useMemo<PromptTheme>(() => {
    const day = buildMonthGrid(now.getFullYear(), now.getMonth(), events).find(c => c?.date === today)?.dayType
    return day === 'RED' || day === 'YELLOW' || day === 'GREEN' || day === 'GAME' ? day : 'ANY'
  }, [events, today])

  const [custom, setCustom] = useState<string | null>(null)
  const [draft, setDraft] = useState<string | null>(null) // set while editing
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('ludo_prompts').select('text').eq('date', today).limit(1)
      .then(({ data }) => setCustom(data?.[0]?.text ?? null))
  }, [today])

  /** An empty line goes back to the automatic one. */
  async function save(text: string) {
    const teamId = currentUser?.teamId ?? ''
    const { error } = text
      ? await supabase.from('ludo_prompts').upsert({ team_id: teamId, date: today, text, author: currentUser?.displayName ?? 'Coach', pinned: false }, { onConflict: 'team_id,date' })
      : await supabase.from('ludo_prompts').delete().eq('team_id', teamId).eq('date', today)
    if (error) { setError(error.message); return }
    setError(''); setCustom(text || null); setDraft(null)
  }

  const line = custom ?? (isLoading ? '' : promptFor(today, theme))
  const small: React.CSSProperties = { fontFamily: HDG, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.1em' }
  const button: React.CSSProperties = { ...small, background: 'none', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: 3, padding: '6px 10px', cursor: 'pointer' }

  return (
    <div style={{ background: '#3C0019', borderRadius: 5, padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', borderLeft: `4px solid ${COLORS[theme]}` }}>
      <div style={{ flexShrink: 0 }}>
        <div style={{ ...small, color: 'rgba(255,255,255,0.75)', marginBottom: 3 }}>
          Ludo prompt of the day · {now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
        </div>
        <div style={{ ...small, fontWeight: 700, color: COLORS[theme] }}>{NAMES[theme]}{custom && ' · set by Coach Sedlar'}</div>
      </div>
      {draft === null ? (
        <p style={{ flex: 1, minWidth: 220, fontFamily: "'Barlow Condensed', 'Oswald', sans-serif", fontSize: 20, fontWeight: 700, color: '#fff', margin: 0, lineHeight: 1.3 }}>
          {line && `"${line}"`}
        </p>
      ) : (
        <form style={{ flex: 1, minWidth: 220, display: 'flex', gap: 8, flexWrap: 'wrap' }} onSubmit={e => { e.preventDefault(); save(draft.trim()) }}>
          <input autoFocus value={draft} onChange={e => setDraft(e.target.value)} maxLength={200} aria-label="Today's prompt"
            style={{ flex: 1, minWidth: 200, fontSize: 14, padding: '6px 8px', borderRadius: 3, border: 'none', background: '#fff', color: '#111827' }} />
          <button type="submit" style={button}>Save</button>
          {custom && <button type="button" onClick={() => save('')} style={button}>Use automatic</button>}
          <button type="button" onClick={() => { setDraft(null); setError('') }} style={button}>Cancel</button>
        </form>
      )}
      {isAdmin && draft === null && <button type="button" onClick={() => setDraft(line)} style={button}>Edit</button>}
      {error && <p role="alert" style={{ width: '100%', margin: 0, fontSize: 11, color: '#FCA5A5' }}>{error}</p>}
    </div>
  )
}
