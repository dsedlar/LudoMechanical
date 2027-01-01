import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useStrength } from '../hooks/useStrength'
import { useJv, type JvSession } from '../hooks/useJv'
import { teamCompletion, shortDay } from '../lib/strength'
import { useGCalendar } from '../hooks/useGCalendar'
import { gamesFor, opponentOf, isAway, tipOff } from '../lib/schedule'
import { isStaff } from '../types'
import GradeTrendChart from '../components/GradeTrendChart'
import JvPlayers, { rateColor } from '../components/JvPlayers'

const HDG = "'Oswald', sans-serif", NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const BRAND = '#B20000', BORDER = '#E8E3D8', MUTED = '#9CA3AF', TEXT = '#111827', SUB = '#6B7280', GREEN = '#16A34A', YELLOW = '#EAB308'
const card: React.CSSProperties = { background: '#fff', border: `1px solid ${BORDER}`, borderRadius: 5, padding: '16px 20px', minWidth: 0 }
const title: React.CSSProperties = { fontFamily: HDG, fontSize: 15, fontWeight: 700, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }
const input: React.CSSProperties = { border: `1px solid ${BORDER}`, borderRadius: 4, padding: '7px 10px', fontSize: 13, minWidth: 0, background: '#fff', color: TEXT }
const button: React.CSSProperties = { fontFamily: HDG, fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '8px 18px', borderRadius: 3, cursor: 'pointer', border: `1px solid ${BRAND}`, background: BRAND, color: '#fff' }
const link: React.CSSProperties = { background: 'none', border: 'none', color: BRAND, cursor: 'pointer', fontSize: 11, padding: 0 }

const localToday = () => new Date().toLocaleDateString('en-CA')
const gradeColor = (v: number) => (v > 4 ? GREEN : v >= 3 ? YELLOW : BRAND)
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const NAMES = { practice: 'Practice', lift: 'Lift session' } as const

/** Score, attendance and a note for one date. */
function Entry({ kind, date, players, saved, onSaved }: {
  kind: JvSession['kind']; date: string; players: { id: string; name: string }[]; saved?: JvSession; onSaved: () => Promise<void>
}) {
  const [grade, setGrade] = useState(0)
  const [note, setNote] = useState('')
  const [present, setPresent] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setGrade(saved?.grade ?? 0); setNote(saved?.note ?? ''); setPresent(saved?.present ?? [])
  }, [saved, date])
  useEffect(() => { setMessage('') }, [date])

  async function save() {
    setBusy(true); setMessage('')
    const { error } = await supabase.from('jv_sessions').upsert(
      { session_date: date, kind, grade, note: note.trim() || null, present, updated_at: new Date().toISOString() },
      { onConflict: 'session_date,kind' })
    if (!error) await onSaved()
    setBusy(false)
    setMessage(error ? `Not saved: ${error.message}` : 'Saved.')
  }

  return (
    <div style={card}>
      <div style={title}>{NAMES[kind]} score</div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} type="button" onClick={() => setGrade(n)} aria-pressed={grade === n}
            style={{ flex: 1, fontFamily: NUM, fontSize: 24, fontWeight: 900, padding: '6px 0', borderRadius: 4, cursor: 'pointer',
              border: `1px solid ${grade === n ? BRAND : BORDER}`, background: grade === n ? BRAND : '#fff', color: grade === n ? '#fff' : TEXT }}>{n}</button>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: SUB, marginBottom: 4 }}>
        <span>Who was there? {present.length} of {players.length}</span>
        <button type="button" style={link} onClick={() => setPresent(players.every(p => present.includes(p.id)) ? [] : players.map(p => p.id))}>
          {players.every(p => present.includes(p.id)) ? 'Clear' : 'Select all'}
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 4, marginBottom: 12 }}>
        {players.map(p => (
          <label key={p.id} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={present.includes(p.id)}
              onChange={e => setPresent(e.target.checked ? [...present, p.id] : present.filter(id => id !== p.id))} />
            {p.name}
          </label>
        ))}
      </div>
      <input style={{ ...input, width: '100%', boxSizing: 'border-box', marginBottom: 10 }} value={note} onChange={e => setNote(e.target.value)}
        placeholder="One-line note (optional)" aria-label={`${NAMES[kind]} note`} maxLength={200} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button type="button" style={{ ...button, opacity: !grade || busy ? 0.5 : 1 }} disabled={!grade || busy} onClick={save}>
          {saved ? 'Update' : 'Save'}
        </button>
        <span style={{ fontSize: 12, color: message.startsWith('Not') ? BRAND : GREEN }}>{message}</span>
      </div>
    </div>
  )
}

export default function JvPage() {
  const { currentUser } = useAuth()
  const jv = useJv()
  const strength = useStrength(currentUser?.teamId ?? '')
  const calendar = useGCalendar()
  const [can, setCan] = useState({ practice: false, lift: false })
  const [date, setDate] = useState(localToday())
  const [game, setGame] = useState({ date: localToday(), opponent: '', us: '', them: '' })
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (!currentUser) return
    if (currentUser.role === 'admin') { setCan({ practice: true, lift: true }); return }
    supabase.from('jv_staff').select('practice,lift').eq('profile_id', currentUser.id).maybeSingle()
      .then(({ data }) => setCan({ practice: !!data?.practice, lift: !!data?.lift }))
  }, [currentUser?.id])

  if (currentUser && !isStaff(currentUser.role)) return <Navigate to="/" replace />
  if (jv.isLoading || strength.isLoading) return <p style={{ padding: 20, fontSize: 13, color: SUB }}>Loading…</p>

  const players = strength.players.filter(p => jv.jvIds.has(p.id)).sort((a, b) => a.name.localeCompare(b.name))
  const of = (kind: JvSession['kind']) => jv.sessions.filter(s => s.kind === kind)
  const avg = (kind: JvSession['kind']) => mean(of(kind).map(s => s.grade))
  const completion = teamCompletion(strength.lifts)
  const lifting = mean(players.flatMap(p => { const r = completion.rateFor(p.id); return r ? [r.pct] : [] }))
  const turnout = mean(of('practice').filter(s => s.present.length && players.length).map(s => s.present.length / players.length * 100))
  const wins = jv.games.filter(g => g.our_score > g.opp_score).length
  const losses = jv.games.filter(g => g.our_score < g.opp_score).length
  const points = (kind: JvSession['kind']) => of(kind).map(s => ({ label: s.session_date, value: s.grade }))

  const tiles = [
    { label: 'Record', value: jv.games.length ? `${wins}-${losses}` : '—', color: wins >= losses ? GREEN : BRAND, note: `${jv.games.length} games` },
    { label: 'Practice grade', value: avg('practice')?.toFixed(1) ?? '—', color: gradeColor(avg('practice') ?? 0), note: 'Goal above 4.0' },
    { label: 'Strength grade', value: avg('lift')?.toFixed(1) ?? '—', color: gradeColor(avg('lift') ?? 0), note: 'Goal above 4.0' },
    { label: 'Lift completion', value: lifting == null ? '—' : `${Math.round(lifting)}%`, color: rateColor(lifting ?? 0), note: 'Season' },
    { label: 'Practice attendance', value: turnout == null ? '—' : `${Math.round(turnout)}%`, color: rateColor(turnout ?? 0), note: 'Season' },
  ]

  async function change(run: PromiseLike<{ error: { message: string } | null }>) {
    setProblem('')
    const { error } = await run
    if (error) setProblem(error.message)
    await jv.reload()
    return !error
  }

  async function addGame(e: React.FormEvent) {
    e.preventDefault()
    const ok = await change(supabase.from('jv_games').insert({ game_date: game.date, opponent: game.opponent.trim(), our_score: Number(game.us), opp_score: Number(game.them) }))
    if (ok) setGame({ ...game, opponent: '', us: '', them: '' })
  }

  const log = [...jv.sessions].reverse()

  // Calendar games that don't have a score yet
  const now = new Date()
  const seasonStart = `${now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1}-07-01`
  const scored = new Set(jv.games.map(g => g.game_date))
  const unscored = gamesFor(calendar.events, 'JV').filter(e => e.date >= seasonStart && !scored.has(e.date))
  const waiting = unscored.filter(e => e.date <= localToday()).reverse()
  const upcoming = unscored.filter(e => e.date > localToday())
  const schedule = (list: typeof unscored, enter: boolean) => list.map(e => (
    <div key={e.id + e.date} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '7px 0', borderBottom: `1px solid ${BORDER}`, fontSize: 13, flexWrap: 'wrap' }}>
      <span style={{ width: 60, fontWeight: 700 }}>{shortDay(e.date)}</span>
      <span style={{ flex: 1, minWidth: 140 }}>{isAway(e) ? 'at' : 'vs'} {opponentOf(e)}</span>
      <span style={{ color: SUB, fontSize: 12 }}>{tipOff(e.time)}</span>
      {enter && can.practice && (
        <button type="button" style={link} onClick={() => { setGame({ date: e.date, opponent: opponentOf(e), us: '', them: '' }); document.getElementById('jv-score')?.focus() }}>Enter score</button>
      )}
    </div>
  ))
  const subhead: React.CSSProperties = { fontFamily: HDG, fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: MUTED, margin: '14px 0 2px' }

  return (
    <div style={{ background: '#F5F0E8', minHeight: '100vh', padding: '16px 20px 32px', fontFamily: "'Instrument Sans', sans-serif", display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h1 style={{ fontFamily: NUM, fontWeight: 900, fontSize: 'clamp(40px, 5vw, 60px)', color: BRAND, textTransform: 'uppercase', lineHeight: 1, margin: 0 }}>Junior Varsity</h1>
      {(jv.error || strength.error || problem) && <div style={{ ...card, color: BRAND, fontSize: 13 }}>{jv.error || strength.error || problem}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
        {tiles.map(t => (
          <div key={t.label} style={{ ...card, padding: '12px 14px' }}>
            <div style={{ fontFamily: HDG, fontSize: 9, letterSpacing: '0.12em', color: MUTED, textTransform: 'uppercase' }}>{t.label}</div>
            <div style={{ fontFamily: NUM, fontWeight: 900, fontSize: 36, lineHeight: 1.15, color: t.value === '—' ? MUTED : t.color }}>{t.value}</div>
            <div style={{ fontSize: 10, color: MUTED }}>{t.note}</div>
          </div>
        ))}
      </div>

      {(can.practice || can.lift) && (
        <>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: HDG, fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: SUB }}>
            Enter scores for
            <input type="date" style={input} value={date} max={localToday()} onChange={e => e.target.value && setDate(e.target.value)} />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 12 }}>
            {(['practice', 'lift'] as const).filter(k => can[k]).map(k => (
              <Entry key={k} kind={k} date={date} players={players} saved={of(k).find(s => s.session_date === date)} onSaved={jv.reload} />
            ))}
          </div>
        </>
      )}

      <div style={card}>
        <div style={title}>Grade trend</div>
        <GradeTrendChart series={[{ name: 'Practice', color: BRAND, points: points('practice') }, { name: 'Strength training', color: '#2563EB', dotted: true, points: points('lift') }]} />
      </div>

      <div style={card}>
        <div style={title}>Players</div>
        <JvPlayers players={players} grades={jv.grades} lifts={strength.lifts} sessions={jv.sessions} />
      </div>

      <div style={card}>
        <div style={title}>Session log</div>
        {!log.length ? <p style={{ fontSize: 12, color: MUTED }}>No scores entered yet.</p> : log.map(s => (
          <div key={s.session_date + s.kind} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '7px 0', borderBottom: `1px solid ${BORDER}`, fontSize: 13, flexWrap: 'wrap' }}>
            <span style={{ width: 60, fontWeight: 700 }}>{shortDay(s.session_date)}</span>
            <span style={{ width: 90, color: SUB }}>{NAMES[s.kind]}</span>
            <span style={{ fontFamily: NUM, fontSize: 20, fontWeight: 900, color: gradeColor(s.grade) }}>{s.grade}</span>
            <span style={{ color: SUB, fontSize: 12 }}>{s.present.length ? `${s.present.length} there` : ''}</span>
            <span style={{ flex: 1, minWidth: 120 }}>{s.note}</span>
            {can[s.kind] && (
              <>
                <button type="button" style={link} onClick={() => { setDate(s.session_date); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Edit</button>
                <button type="button" style={link} onClick={() => window.confirm(`Remove the ${NAMES[s.kind].toLowerCase()} score for ${shortDay(s.session_date)}?`)
                  && change(supabase.from('jv_sessions').delete().eq('session_date', s.session_date).eq('kind', s.kind))}>Remove</button>
              </>
            )}
          </div>
        ))}
      </div>

      <div style={card}>
        <div style={title}>Games</div>
        {can.practice && (
          <form onSubmit={addGame} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            <input type="date" required style={input} value={game.date} onChange={e => setGame({ ...game, date: e.target.value })} aria-label="Game date" />
            <input required style={{ ...input, flex: 1, minWidth: 140 }} placeholder="Opponent" value={game.opponent} onChange={e => setGame({ ...game, opponent: e.target.value })} />
            <input id="jv-score" required type="number" min={0} style={{ ...input, width: 80 }} placeholder="Us" value={game.us} onChange={e => setGame({ ...game, us: e.target.value })} />
            <input required type="number" min={0} style={{ ...input, width: 80 }} placeholder="Them" value={game.them} onChange={e => setGame({ ...game, them: e.target.value })} />
            <button type="submit" style={button}>Add game</button>
          </form>
        )}
        {!jv.games.length ? <p style={{ fontSize: 12, color: MUTED }}>No scores entered yet.</p> : [...jv.games].reverse().map(g => (
          <div key={g.id} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '7px 0', borderBottom: `1px solid ${BORDER}`, fontSize: 13 }}>
            <span style={{ width: 60, fontWeight: 700 }}>{shortDay(g.game_date)}</span>
            <span style={{ flex: 1 }}>{g.opponent}</span>
            <span style={{ fontFamily: NUM, fontSize: 20, fontWeight: 900, color: g.our_score > g.opp_score ? GREEN : BRAND }}>
              {g.our_score > g.opp_score ? 'W' : g.our_score < g.opp_score ? 'L' : 'T'} {g.our_score}-{g.opp_score}
            </span>
            {can.practice && <button type="button" style={link} onClick={() => window.confirm(`Remove the ${g.opponent} game?`) && change(supabase.from('jv_games').delete().eq('id', g.id))}>Remove</button>}
          </div>
        ))}
        {waiting.length > 0 && <><div style={subhead}>Needs a score</div>{schedule(waiting, true)}</>}
        <div style={subhead}>Upcoming</div>
        {upcoming.length ? schedule(upcoming, false) : <p style={{ fontSize: 12, color: MUTED }}>{calendar.isLoading ? 'Loading the schedule…' : calendar.error ? 'Could not load the calendar.' : 'No upcoming JV games on the calendar.'}</p>}
      </div>
    </div>
  )
}
