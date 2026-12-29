import { useState } from 'react'
import type { Recruiting, Athlete } from '../../hooks/useRecruiting'
import type { GradeRecord } from '../../hooks/useTeamGrades'
import { nameKey } from '../../lib/gradebook'
import { shortDay } from '../../lib/strength'
import type { Player } from '../../types'
import { C, card, title, small } from '../PlayerOverview'
import { Tile, tiles } from '../PlayerStrength'
import PlayerCollege from '../PlayerCollege'
import { RATING, field, Label, Saved, CoachSelect, coachName, health, Dot, History, Sheet } from './shared'

const LEVELS = ['D1', 'D2', 'D3', 'NAIA', 'JUCO', 'Prep year', 'Club']

/** Players who want to play in college: flagged, or with a plan or a school list. */
export const goingOut = (data: Recruiting) => data.athletes.filter(p =>
  p.pursuing_college || data.plans.some(x => x.player_id === p.id) || data.targets.some(t => t.player_id === p.id))

export default function GoingOut({ data, teamId, grades }: { data: Recruiting; teamId: string; grades: GradeRecord[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const players = goingOut(data)
  const others = data.athletes.filter(p => !players.includes(p))
  const gradeOf = (p: Athlete) => grades.filter(r => r.playerId === p.id || nameKey(r.playerName) === nameKey(p.name)).at(-1)

  const rows = players.map(p => {
    const list = data.targets.filter(t => t.player_id === p.id)
    const state = health(data, { player_id: p.id })
    return {
      p, list, plan: data.plans.find(x => x.player_id === p.id), grade: gradeOf(p),
      state: p.college_destination ? { ...state, color: RATING.good, why: 'Committed' } : state,
    }
  }).sort((a, b) => [RATING.off, RATING.close, RATING.good].indexOf(a.state.color) - [RATING.off, RATING.close, RATING.good].indexOf(b.state.color) || a.p.name.localeCompare(b.p.name))

  const count = (color: string) => rows.filter(r => r.state.color === color).length
  const selected = rows.find(r => r.p.id === open)

  async function addPlayer(id: string) {
    if (await data.savePlan(id, {})) await data.change('players', 'id', id, { pursuing_college: true })
  }

  const th: React.CSSProperties = { ...small, textAlign: 'left', padding: '6px 8px', borderBottom: `1px solid ${C.brand}`, whiteSpace: 'nowrap', textTransform: 'uppercase' }
  const td: React.CSSProperties = { padding: '9px 8px', borderBottom: `1px solid ${C.border}`, fontSize: 13, whiteSpace: 'nowrap' }

  return (
    <>
      <div style={tiles}>
        <Tile label="Players" value={String(rows.length)} note="Want to play in college" />
        <Tile label="Stalled" value={String(count(RATING.off))} color={count(RATING.off) ? RATING.off : C.muted} note="Overdue or 30 days quiet" />
        <Tile label="Needs attention" value={String(count(RATING.close))} color={count(RATING.close) ? RATING.close : C.muted} note="No recent contact or next step" />
        <Tile label="On track" value={String(count(RATING.good))} color={count(RATING.good) ? RATING.good : C.muted} />
        <Tile label="Offers" value={String(data.targets.filter(t => t.offer_received && players.some(p => p.id === t.player_id)).length)} />
      </div>

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          <div style={title}>Our players going to college</div>
          <select value="" onChange={e => e.target.value && addPlayer(e.target.value)} aria-label="Add a player" style={{ ...field, width: 'auto' }}>
            <option value="">+ Add a player…</option>
            {others.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {!rows.length ? <p style={small}>No players yet. Use "Add a player" to start.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['Player', 'Status', 'Level', 'Schools', 'Contacted', 'Replied', 'Visits', 'Offers', 'GPA', 'SAT / ACT', 'Film', 'Eligibility', 'Lead coach', 'Last contact', 'Next step'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map(({ p, list, plan, grade, state }) => (
                  <tr key={p.id} onClick={() => setOpen(p.id)} style={{ cursor: 'pointer' }}>
                    <td style={td}><button onClick={() => setOpen(p.id)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontWeight: 700, color: C.brand, fontSize: 13 }}>{p.name}</button></td>
                    <td style={td}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Dot color={state.color} label={state.why} /> {state.why}</span></td>
                    <td style={td}>{plan?.target_level ?? '—'}</td>
                    <td style={td}>{list.length}</td>
                    <td style={td}>{list.filter(t => t.contacted).length}</td>
                    <td style={td}>{list.filter(t => t.responded).length}</td>
                    <td style={td}>{list.filter(t => t.official_visit).length}</td>
                    <td style={td}>{list.filter(t => t.offer_received).length}</td>
                    <td style={td}>{grade ? grade.gpa.toFixed(2) : '—'}</td>
                    <td style={td}>{plan?.sat ?? '—'} / {plan?.act ?? '—'}</td>
                    <td style={td}>{plan?.film_url ? '✓' : '—'}</td>
                    <td style={td}>{plan?.eligibility_registered ? '✓' : '—'}</td>
                    <td style={td}>{coachName(data, plan?.lead_coach ?? null) ?? '—'}</td>
                    <td style={td}>{state.last ? shortDay(state.last) : '—'}</td>
                    <td style={{ ...td, whiteSpace: 'normal', minWidth: 150 }}>{state.next?.task ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (() => {
        const { p, plan, grade, state } = selected
        const save = (values: object) => data.savePlan(p.id, values)
        return (
          <Sheet name={p.name} note={state.why} onClose={() => { setOpen(null); data.reload() }}>
            <div style={card}>
              <div style={{ ...title, marginBottom: 8 }}>The plan <span style={small}>coaches only</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                <Label name="Level aiming for">
                  <select value={plan?.target_level ?? ''} onChange={e => save({ target_level: e.target.value || null })} style={field}>
                    <option value="">Not decided</option>
                    {LEVELS.map(l => <option key={l}>{l}</option>)}
                  </select>
                </Label>
                <Label name="Lead coach"><CoachSelect data={data} value={plan?.lead_coach ?? null} onChange={id => save({ lead_coach: id })} /></Label>
                <Label name="SAT"><Saved type="number" value={plan?.sat ?? null} onSave={v => save({ sat: v && Number(v) })} /></Label>
                <Label name="ACT"><Saved type="number" value={plan?.act ?? null} onSave={v => save({ act: v && Number(v) })} /></Label>
                <Label name="Highlight film link" wide><Saved type="url" value={plan?.film_url ?? null} onSave={v => save({ film_url: v })} /></Label>
                <Label name="Committed to" wide><Saved value={p.college_destination} onSave={v => data.change('players', 'id', p.id, { college_destination: v })} /></Label>
                <Label name="Coach notes (players never see these)" wide><Saved rows={3} value={plan?.notes ?? null} onSave={v => save({ notes: v })} /></Label>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 10, fontSize: 13 }}>
                {([['eligibility_registered', 'Registered with the NCAA Eligibility Center'], ['transcript_sent', 'Transcript sent to schools']] as const).map(([key, text]) => (
                  <label key={key} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input type="checkbox" checked={!!plan?.[key]} onChange={e => save({ [key]: e.target.checked })} /> {text}
                  </label>
                ))}
              </div>
              {plan?.film_url && /^https?:\/\//i.test(plan.film_url) && <a href={plan.film_url} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 8, fontSize: 13, color: C.brand, fontWeight: 700 }}>Open film ↗</a>}
            </div>
            <History data={data} who={{ player_id: p.id }} />
            <PlayerCollege player={{ id: p.id, name: p.name, number: p.jersey ?? '', collegeDestination: p.college_destination ?? undefined } as Player}
              teamId={teamId} canEdit average={grade?.gradePct} gpa={grade?.gpa} />
          </Sheet>
        )
      })()}
    </>
  )
}
