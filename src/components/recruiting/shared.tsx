import { useEffect, useState, type ReactNode } from 'react'
import type { Recruiting, Followup, Contact } from '../../hooks/useRecruiting'
import { daysBefore, shortDay } from '../../lib/strength'
import { C, HDG, card, title, small } from '../PlayerOverview'
import { pill } from '../PlayerStrength'

export const RATING = { good: '#059669', close: '#D97706', off: '#B20000' }

export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const field: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: `1px solid ${C.border}`, borderRadius: 4, padding: '8px 9px', fontSize: 13, color: C.text, background: '#fff', colorScheme: 'light' }
export const button: React.CSSProperties = { ...pill(false), background: C.brand, color: '#fff', border: `1px solid ${C.brand}`, padding: '9px 14px' }

export function Label({ name, children, wide }: { name: string; children: ReactNode; wide?: boolean }) {
  return (
    <label style={{ display: 'block', gridColumn: wide ? '1 / -1' : undefined, minWidth: 0 }}>
      <span style={{ ...small, display: 'block', marginBottom: 3 }}>{name}</span>
      {children}
    </label>
  )
}

/** A text box that saves when you leave it. */
export function Saved({ value, onSave, type = 'text', rows }: { value: string | number | null; onSave: (v: string | null) => void; type?: string; rows?: number }) {
  const props = {
    defaultValue: value ?? '', style: { ...field, resize: 'vertical' as const },
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = e.target.value.trim()
      if (next !== String(value ?? '')) onSave(next || null)
    },
  }
  return rows ? <textarea key={String(value)} rows={rows} {...props} /> : <input key={String(value)} type={type} {...props} />
}

export function CoachSelect({ data, value, onChange }: { data: Recruiting; value: string | null; onChange: (id: string | null) => void }) {
  return (
    <select value={value ?? ''} onChange={e => onChange(e.target.value || null)} style={field}>
      <option value="">No coach yet</option>
      {data.coaches.map(c => <option key={c.id} value={c.id}>{c.display_name}</option>)}
    </select>
  )
}

export const coachName = (data: Recruiting, id: string | null) => data.coaches.find(c => c.id === id)?.display_name ?? null

type Who = { recruit_id: string } | { player_id: string }
const about = <T extends Followup | Contact>(rows: T[], who: Who) =>
  rows.filter(r => ('recruit_id' in who ? r.recruit_id === who.recruit_id : r.player_id === who.player_id))

/** Red: a follow-up is overdue or nobody has made contact in 30 days. Yellow: no contact logged, none in 14 days, or nothing planned. */
export function health(data: Recruiting, who: Who) {
  const open = about(data.followups, who).filter(f => !f.done_at)
  const last = about(data.contacts, who)[0]?.contact_date ?? null
  const next = [...open].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))[0] ?? null
  const now = today()
  const [color, why] = open.some(f => f.due && f.due < now) ? [RATING.off, 'Follow-up overdue']
    : last && last < daysBefore(now, 30) ? [RATING.off, 'No contact in 30 days']
    : !last ? [RATING.close, 'No contact logged']
    : last < daysBefore(now, 14) ? [RATING.close, 'No contact in 14 days']
    : !open.length ? [RATING.close, 'No next step']
    : [RATING.good, 'On track']
  return { color, why, last, next }
}

export function Dot({ color, label }: { color: string; label: string }) {
  return <span role="img" aria-label={label} title={label} style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 5, background: color, flexShrink: 0 }} />
}

function FollowupRow({ data, f, name }: { data: Recruiting; f: Followup; name?: string }) {
  const late = !f.done_at && !!f.due && f.due < today()
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: `1px solid ${C.border}`, fontSize: 13 }}>
      <input type="checkbox" checked={!!f.done_at} aria-label={`Done: ${f.task}`}
        onChange={() => data.change('recruiting_followups', 'id', f.id, { done_at: f.done_at ? null : new Date().toISOString() })} />
      <div style={{ flex: 1, minWidth: 0, textDecoration: f.done_at ? 'line-through' : 'none' }}>
        {name && <strong>{name}: </strong>}{f.task}
        <div style={small}>{coachName(data, f.coach_id) ?? 'No coach assigned'}</div>
      </div>
      <span style={{ ...small, color: late ? RATING.off : C.sub, fontWeight: late ? 700 : 400, whiteSpace: 'nowrap' }}>{f.due ? `${late ? 'Overdue ' : ''}${shortDay(f.due)}` : 'No date'}</span>
      <button onClick={() => data.remove('recruiting_followups', f.id)} aria-label={`Delete: ${f.task}`} style={{ background: 'none', border: 'none', color: C.muted, cursor: 'pointer', fontSize: 16 }}>×</button>
    </div>
  )
}

function NewFollowup({ data, who, people }: { data: Recruiting; who?: Who; people?: { key: string; label: string; who: Who }[] }) {
  const [task, setTask] = useState('')
  const [due, setDue] = useState('')
  const [coach, setCoach] = useState<string | null>(null)
  const [person, setPerson] = useState('')
  const target = who ?? people?.find(p => p.key === person)?.who
  return (
    <form style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}
      onSubmit={async e => {
        e.preventDefault()
        if (!target || !task.trim()) return
        if (await data.add('recruiting_followups', { ...target, task: task.trim(), due: due || null, coach_id: coach })) { setTask(''); setDue('') }
      }}>
      {people && (
        <select value={person} onChange={e => setPerson(e.target.value)} required aria-label="Player" style={{ ...field, width: 'auto', flex: 1, minWidth: 140 }}>
          <option value="">Player…</option>
          {people.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
      )}
      <input value={task} onChange={e => setTask(e.target.value)} required placeholder="Next step" aria-label="Next step" style={{ ...field, width: 'auto', flex: 2, minWidth: 170 }} />
      <div style={{ flex: 1, minWidth: 140 }}><CoachSelect data={data} value={coach} onChange={setCoach} /></div>
      <input type="date" value={due} onChange={e => setDue(e.target.value)} aria-label="Due date" style={{ ...field, width: 150 }} />
      <button type="submit" style={button}>Assign</button>
    </form>
  )
}

/** The follow-up list across both sides. */
export function Followups({ data, myId, people }: { data: Recruiting; myId: string; people: { key: string; label: string; who: Who }[] }) {
  const [mine, setMine] = useState(false)
  const open = data.followups.filter(f => !f.done_at && (!mine || f.coach_id === myId))
  const late = open.filter(f => f.due && f.due < today()).length
  const nameOf = (f: Followup) => data.recruits.find(r => r.id === f.recruit_id)?.name ?? data.athletes.find(p => p.id === f.player_id)?.name
  return (
    <div style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={title}>Follow-ups <span style={{ ...small, fontFamily: 'inherit' }}>{open.length} open{late > 0 && <strong style={{ color: RATING.off }}> · {late} overdue</strong>}</span></div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button onClick={() => setMine(false)} style={pill(!mine)}>All coaches</button>
          <button onClick={() => setMine(true)} style={pill(mine)}>Mine</button>
        </div>
      </div>
      <div style={{ maxHeight: 280, overflowY: 'auto' }}>
        {open.map(f => <FollowupRow key={f.id} data={data} f={f} name={nameOf(f)} />)}
        {!open.length && <p style={small}>Nothing open.</p>}
      </div>
      <NewFollowup data={data} people={people} />
    </div>
  )
}

/** Follow-ups and contact history for one person. */
export function History({ data, who }: { data: Recruiting; who: Who }) {
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today())
  const followups = about(data.followups, who)
  const contacts = about(data.contacts, who)
  return (
    <>
      <div style={card}>
        <div style={title}>Next steps</div>
        {followups.map(f => <FollowupRow key={f.id} data={data} f={f} />)}
        {!followups.length && <p style={small}>Nothing assigned yet.</p>}
        <NewFollowup data={data} who={who} />
      </div>
      <div style={card}>
        <div style={title}>Contact history</div>
        <form style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0' }}
          onSubmit={async e => {
            e.preventDefault()
            if (note.trim() && await data.add('recruiting_contacts', { ...who, contact_date: date, note: note.trim() })) setNote('')
          }}>
          <input type="date" value={date} max={today()} onChange={e => setDate(e.target.value)} aria-label="Contact date" style={{ ...field, width: 150 }} />
          <input value={note} onChange={e => setNote(e.target.value)} required placeholder="What happened?" aria-label="What happened" style={{ ...field, width: 'auto', flex: 1, minWidth: 180 }} />
          <button type="submit" style={button}>Log contact</button>
        </form>
        {contacts.map(c => (
          <div key={c.id} style={{ display: 'flex', gap: 10, padding: '6px 0', borderBottom: `1px solid ${C.border}`, fontSize: 13 }}>
            <span style={{ ...small, whiteSpace: 'nowrap' }}>{shortDay(c.contact_date)}</span>
            <div style={{ flex: 1, minWidth: 0 }}>{c.note}<div style={small}>{coachName(data, c.coach_id)}</div></div>
            <button onClick={() => data.remove('recruiting_contacts', c.id)} aria-label={`Delete contact from ${shortDay(c.contact_date)}`} style={{ background: 'none', border: 'none', color: C.muted, cursor: 'pointer' }}>×</button>
          </div>
        ))}
      </div>
    </>
  )
}

/** A full-height panel over the page for one person. */
export function Sheet({ name, note, onClose, children }: { name: string; note?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'flex-end' }}>
      <div role="dialog" aria-label={name} style={{ width: '100%', maxWidth: 760, background: '#F5F1E8', color: C.text, display: 'flex', flexDirection: 'column' }}>
        <div style={{ background: C.deep, color: '#fff', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <div style={{ fontFamily: HDG, fontSize: 24, textTransform: 'uppercase', color: '#fff' }}>{name}</div>
            {note && <div style={{ fontSize: 12, opacity: 0.75 }}>{note}</div>}
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', color: '#fff', fontSize: 28, cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>{children}</div>
      </div>
    </div>
  )
}
