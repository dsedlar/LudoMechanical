import { useState } from 'react'
import type { Recruiting, Recruit } from '../../hooks/useRecruiting'
import { shortDay } from '../../lib/strength'
import { nameKey } from '../../lib/gradebook'
import { C, HDG, card, title, small } from '../PlayerOverview'
import { pill } from '../PlayerStrength'
import { RATING, today, field, button, Label, Saved, CoachSelect, coachName, health, Dot, History, Sheet } from './shared'

export const STAGES: [string, string][] = [
  ['identified', 'Identified'], ['in_contact', 'In contact'], ['inquired', 'Inquired'], ['visited', 'Visited'],
  ['applied', 'Applied'], ['accepted', 'Accepted'], ['enrolled', 'Enrolled'], ['not_coming', 'Not coming'],
]
const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C']
const RATINGS = ['1 · Participant', '2 · Developing', '3 · Varsity contributor', '4 · Impact starter', '5 · Program-defining']
const RESIDENCY = ['Day', 'Boarding', 'International']

/** The calendar year the current school year ends in. */
const seasonEnd = () => { const now = new Date(); return now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0) }
const classYears = () => [0, 1, 2, 3, 4, 5].map(i => seasonEnd() + i)
const daysIn = (since: string) => Math.max(0, Math.round((Date.parse(today()) - Date.parse(since)) / 86400000))

function Options({ values, empty }: { values: (string | number)[]; empty: string }) {
  return <><option value="">{empty}</option>{values.map(v => <option key={v}>{v}</option>)}</>
}

export default function ComingIn({ data }: { data: Recruiting }) {
  const [view, setView] = useState<'board' | 'needs'>('board')
  const [open, setOpen] = useState<string | null>(null)
  const [name, setName] = useState('')
  const selected = data.recruits.find(r => r.id === open)

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <button onClick={() => setView('board')} style={pill(view === 'board')}>Pipeline</button>
          <button onClick={() => setView('needs')} style={pill(view === 'needs')}>What we're missing</button>
        </div>
        <form style={{ display: 'flex', gap: 8 }} onSubmit={async e => {
          e.preventDefault()
          if (name.trim() && await data.add('recruits', { name: name.trim() })) setName('')
        }}>
          <input value={name} onChange={e => setName(e.target.value)} required placeholder="New recruit's name" aria-label="New recruit's name" style={{ ...field, width: 220 }} />
          <button type="submit" style={button}>+ Add recruit</button>
        </form>
      </div>

      {view === 'board' ? <Board data={data} onOpen={setOpen} /> : <Needs data={data} />}

      {selected && <Detail key={selected.id} data={data} r={selected} onClose={() => setOpen(null)} />}
    </>
  )
}

function Board({ data, onOpen }: { data: Recruiting; onOpen: (id: string) => void }) {
  return (
    <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 8, alignItems: 'flex-start' }}>
      {STAGES.map(([stage, label]) => {
        const list = data.recruits.filter(r => r.stage === stage).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.name.localeCompare(b.name))
        return (
          <div key={stage} style={{ width: 210, flexShrink: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', background: stage === 'not_coming' ? C.sub : C.deep, color: '#fff', padding: '7px 10px', fontFamily: HDG, fontSize: 13, textTransform: 'uppercase', borderRadius: '5px 5px 0 0' }}>
              <span>{label}</span><span>{list.length}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6 }}>
              {list.map(r => {
                const closed = stage === 'enrolled' || stage === 'not_coming'
                const state = health(data, { recruit_id: r.id })
                return (
                  <button key={r.id} onClick={() => onOpen(r.id)} style={{ ...card, padding: 10, textAlign: 'left', cursor: 'pointer', color: C.text, borderLeft: `4px solid ${closed ? C.border : state.color}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <strong style={{ fontSize: 13 }}>{r.name}</strong>
                      {r.rating && <span style={{ ...small, fontWeight: 700 }}>{r.rating}{r.confidence && ` · ${r.confidence}`}</span>}
                    </div>
                    <div style={small}>{[r.position, r.height, r.grad_year && `Class of ${r.grad_year}`].filter(Boolean).join(' · ') || 'No details yet'}</div>
                    <div style={small}>{coachName(data, r.lead_coach) ?? 'No lead coach'} · {daysIn(r.stage_since)}d in step</div>
                    {!closed && <div style={{ ...small, color: state.color, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}><Dot color={state.color} label={state.why} /> {state.why}</div>}
                    {state.next && <div style={small}>Next: {state.next.task}{state.next.due && ` (${shortDay(state.next.due)})`}</div>}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Detail({ data, r, onClose }: { data: Recruiting; r: Recruit; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const save = (values: object) => data.change('recruits', 'id', r.id, values)
  const select = (key: 'position' | 'grad_year' | 'residency' | 'confidence', values: (string | number)[]) => (
    <select value={r[key] ?? ''} onChange={e => save({ [key]: e.target.value || null })} style={field}><Options values={values} empty="—" /></select>
  )
  return (
    <Sheet name={r.name} note={`${STAGES.find(s => s[0] === r.stage)?.[1]} for ${daysIn(r.stage_since)} days`} onClose={onClose}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {STAGES.map(([stage, label]) => (
          <button key={stage} onClick={() => stage !== r.stage && save({ stage, stage_since: today() })} style={pill(stage === r.stage)}>{label}</button>
        ))}
      </div>
      <History data={data} who={{ recruit_id: r.id }} />
      <div style={card}>
        <div style={{ ...title, marginBottom: 8 }}>Profile</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <Label name="Name"><Saved value={r.name} onSave={v => v && save({ name: v })} /></Label>
          <Label name="Lead coach"><CoachSelect data={data} value={r.lead_coach} onChange={id => save({ lead_coach: id })} /></Label>
          <Label name="Position">{select('position', POSITIONS)}</Label>
          <Label name="Height"><Saved value={r.height} onSave={v => save({ height: v })} /></Label>
          <Label name="Class of">{select('grad_year', classYears())}</Label>
          <Label name="Entering (year and grade)"><Saved value={r.entry_year} onSave={v => save({ entry_year: v })} /></Label>
          <Label name="Current school"><Saved value={r.current_school} onSave={v => save({ current_school: v })} /></Label>
          <Label name="Day or boarding">{select('residency', RESIDENCY)}</Label>
          <Label name="Rating">
            <select value={r.rating ?? ''} onChange={e => save({ rating: e.target.value ? Number(e.target.value) : null })} style={field}>
              <option value="">Not rated</option>
              {RATINGS.map((text, i) => <option key={text} value={i + 1}>{text}</option>)}
            </select>
          </Label>
          <Label name="Confidence in rating">{select('confidence', ['A', 'B', 'C'])}</Label>
          <Label name="Family contact" wide><Saved value={r.family_contact} onSave={v => save({ family_contact: v })} /></Label>
          <Label name="Financial aid status" wide><Saved value={r.financial_aid} onSave={v => save({ financial_aid: v })} /></Label>
          <Label name="Film / stats link" wide><Saved type="url" value={r.film_url} onSave={v => save({ film_url: v })} /></Label>
          <Label name="Coach notes" wide><Saved rows={3} value={r.notes} onSave={v => save({ notes: v })} /></Label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {r.film_url && /^https?:\/\//i.test(r.film_url) ? <a href={r.film_url} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: C.brand, fontWeight: 700 }}>Open film ↗</a> : <span />}
          {confirm ? (
            <span style={{ display: 'flex', gap: 6 }}>
              <button onClick={async () => { if (await data.remove('recruits', r.id)) onClose() }} style={{ ...pill(false), color: C.brand }}>Yes, delete for good</button>
              <button onClick={() => setConfirm(false)} style={pill(false)}>Keep</button>
            </span>
          ) : <button onClick={() => setConfirm(true)} style={pill(false)}>Delete recruit</button>}
        </div>
      </div>
    </Sheet>
  )
}

function Needs({ data }: { data: Recruiting }) {
  const [position, setPosition] = useState('PG')
  const [year, setYear] = useState(seasonEnd() + 1)
  const [needed, setNeeded] = useState(1)
  const [priority, setPriority] = useState('High')
  const seasons = [0, 1, 2].map(i => seasonEnd() + i)
  const coming = data.recruits.filter(r => r.stage === 'accepted' || r.stage === 'enrolled')
  const unknown = data.athletes.filter(p => !p.position || !p.graduation_year)

  /** Who plays a position in a season: current players not yet graduated, plus recruits who are in.
      Recruits join from next season, and are skipped once they are on the roster. */
  const depth = (pos: string, season: number) => [
    ...data.athletes.filter(p => p.position === pos && p.graduation_year && p.graduation_year >= season).map(p => ({ name: p.name, in: false })),
    ...coming.filter(r => r.position === pos && r.grad_year && r.grad_year >= season && season > seasonEnd()
      && !data.athletes.some(p => nameKey(p.name) === nameKey(r.name))).map(r => ({ name: r.name, in: true })),
  ]
  const th: React.CSSProperties = { ...small, textAlign: 'left', padding: '6px 8px', borderBottom: `1px solid ${C.brand}`, textTransform: 'uppercase' }
  const td: React.CSSProperties = { padding: '8px', borderBottom: `1px solid ${C.border}`, fontSize: 13, verticalAlign: 'top' }

  return (
    <>
      <div style={card}>
        <div style={{ ...title, marginBottom: 8 }}>Depth by position</div>
        {unknown.length > 0 && <p style={{ ...small, color: RATING.close, fontWeight: 700 }}>{unknown.length} current player{unknown.length === 1 ? ' is' : 's are'} missing a position or class year, so {unknown.length === 1 ? 'is' : 'are'} not counted. Fill them in below.</p>}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>Position</th>{seasons.map(s => <th key={s} style={th}>{s - 1}-{String(s).slice(2)}</th>)}</tr></thead>
            <tbody>
              {POSITIONS.map(pos => (
                <tr key={pos}>
                  <td style={{ ...td, fontWeight: 700 }}>{pos}</td>
                  {seasons.map(s => {
                    const list = depth(pos, s)
                    return (
                      <td key={s} style={{ ...td, background: list.length === 0 ? '#FEF2F2' : list.length === 1 ? '#FFFBEB' : undefined }}>
                        <strong style={{ color: list.length === 0 ? RATING.off : list.length === 1 ? RATING.close : RATING.good }}>{list.length}</strong>
                        {list.map(x => <div key={x.name} style={{ ...small, color: x.in ? RATING.good : C.sub }}>{x.in ? '+ ' : ''}{x.name}</div>)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ ...small, marginTop: 6 }}>Green names with + are recruits who are accepted or enrolled.</div>
      </div>

      <div style={card}>
        <div style={{ ...title, marginBottom: 8 }}>Program needs</div>
        {data.needs.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['Position', 'Class of', 'Priority', 'Needed', 'In pipeline', 'Accepted', 'Still open', ''].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {data.needs.map(n => {
                  const match = data.recruits.filter(r => r.position === n.position && r.grad_year === n.class_year && r.stage !== 'not_coming')
                  const got = coming.filter(r => r.position === n.position && r.grad_year === n.class_year).length
                  const left = Math.max(0, n.needed - got)
                  return (
                    <tr key={n.id}>
                      <td style={{ ...td, fontWeight: 700 }}>{n.position}</td><td style={td}>{n.class_year}</td><td style={td}>{n.priority}</td>
                      <td style={td}>{n.needed}</td><td style={td}>{match.length - got}</td><td style={td}>{got}</td>
                      <td style={{ ...td, fontWeight: 700, color: left === 0 ? RATING.good : match.length >= n.needed ? RATING.close : RATING.off }}>{left}</td>
                      <td style={td}><button onClick={() => data.remove('recruit_needs', n.id)} style={pill(false)}>Remove</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <form style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'flex-end' }} onSubmit={e => { e.preventDefault(); data.add('recruit_needs', { position, class_year: year, needed, priority }) }}>
          <div><Label name="Position"><select value={position} onChange={e => setPosition(e.target.value)} style={field}>{POSITIONS.map(p => <option key={p}>{p}</option>)}</select></Label></div>
          <div><Label name="Class of"><select value={year} onChange={e => setYear(Number(e.target.value))} style={field}>{classYears().map(y => <option key={y}>{y}</option>)}</select></Label></div>
          <div><Label name="How many"><input type="number" min={1} max={9} value={needed} onChange={e => setNeeded(Number(e.target.value) || 1)} style={{ ...field, width: 80 }} /></Label></div>
          <div><Label name="Priority"><select value={priority} onChange={e => setPriority(e.target.value)} style={field}>{['High', 'Medium', 'Low'].map(p => <option key={p}>{p}</option>)}</select></Label></div>
          <button type="submit" style={button}>Add need</button>
        </form>
      </div>

      <div style={card}>
        <div style={{ ...title, marginBottom: 8 }}>Current players' position and class</div>
        {data.athletes.map(p => (
          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', borderBottom: `1px solid ${C.border}` }}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 13 }}>{p.name}</span>
            <select value={p.position ?? ''} aria-label={`Position for ${p.name}`} onChange={e => data.change('players', 'id', p.id, { position: e.target.value || null })} style={{ ...field, width: 90 }}><Options values={POSITIONS} empty="—" /></select>
            <select value={p.graduation_year ?? ''} aria-label={`Class of, for ${p.name}`} onChange={e => data.change('players', 'id', p.id, { graduation_year: e.target.value ? Number(e.target.value) : null })} style={{ ...field, width: 100 }}><Options values={classYears()} empty="Class" /></select>
          </div>
        ))}
      </div>
    </>
  )
}
