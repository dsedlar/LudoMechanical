import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useArcClub } from '../hooks/useArcClub'
import { useTeamGrades } from '../hooks/useTeamGrades'
import { TIERS, parseHomeCourt, weekFromFileName, weekOf, type ArcRow } from '../lib/arc'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000',
  border: '#E8E3D8', phaseBg: '#EDE8DB',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

const card: React.CSSProperties = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px', minWidth: 0 }
const title: React.CSSProperties = { fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, letterSpacing: '0.08em', textTransform: 'uppercase' }
const th: React.CSSProperties = { padding: '8px 10px', textAlign: 'left', fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', whiteSpace: 'nowrap' }
const td: React.CSSProperties = { padding: '8px 10px', fontSize: 12, color: C.text, whiteSpace: 'nowrap' }
const num: React.CSSProperties = { ...td, fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14 }
const input: React.CSSProperties = { width: 70, border: `1px solid ${C.border}`, borderRadius: 3, padding: '3px 6px', fontSize: 12, color: C.text, background: '#fff' }

type Filter = 'ALL' | 'VARSITY' | 'JV'

const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const fmt = (n: number) => n.toLocaleString('en-US')
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
const mean = (list: (number | null)[]) => {
  const n = list.filter((v): v is number => v != null)
  return n.length ? `${Math.round(sum(n) / n.length)}%` : '—'
}

function GoalInput({ value, onSave, label }: { value: number | null; onSave: (v: number | null) => void; label: string }) {
  return (
    <input key={value ?? ''} type="number" min={1} defaultValue={value ?? ''} aria-label={label} placeholder="—" style={input}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
      onBlur={e => { const v = Math.round(Number(e.target.value)) > 0 ? Math.round(Number(e.target.value)) : null; if (v !== value) onSave(v) }} />
  )
}

export default function ArcClubPage() {
  const { currentUser } = useAuth()
  const role = currentUser?.role
  const canEdit = role === 'admin' || role === 'coach'
  const teamId = canEdit ? currentUser?.teamId ?? '' : ''
  const { players, weeks, cam, goals, minimum, isLoading, error, importWeek, saveGoal } = useArcClub(teamId)
  const { records: grades } = useTeamGrades(teamId)

  const [filter, setFilter]   = useState<Filter>('ALL')
  const [pending, setPending] = useState<{ file: string; rows: ArcRow[] } | null>(null)
  const [week, setWeek]       = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy]       = useState(false)

  async function pick(file: File | undefined) {
    if (!file) return
    setMessage('')
    try {
      const rows = parseHomeCourt(await file.text())
      setWeek(weekFromFileName(file.name) ?? new Date().toISOString().slice(0, 10))
      setPending({ file: file.name, rows })
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not read that file') }
  }

  async function save() {
    if (!pending || !week) return
    setBusy(true)
    try { setMessage(await importWeek(pending.rows, week)); setPending(null) }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Could not save') }
    setBusy(false)
  }

  if (!canEdit) return <p style={{ padding: 24, fontSize: 13, color: C.sub }}>The Arc Club board is managed by coaches.</p>

  // Squad comes from each player's latest grade check
  const squads = new Map(grades.filter(g => g.playerId).map(g => [g.playerId as string, g.squad]))
  const shown = players.filter(p => filter === 'ALL' || squads.get(p.id)?.toUpperCase() === filter)
  const ids = new Set(shown.map(p => p.id))
  const myWeeks = weeks.filter(w => ids.has(w.player_id))
  const myCam = cam.filter(c => ids.has(c.player_id))

  // Makes per player per week, HomeCourt and Shot Cam together
  const totals = new Map<string, number>()
  const add = (player: string, wk: string, makes: number) => totals.set(`${player}|${wk}`, (totals.get(`${player}|${wk}`) ?? 0) + makes)
  myWeeks.forEach(w => add(w.player_id, w.week_start, w.makes))
  myCam.forEach(c => add(c.player_id, weekOf(c.workout_date), c.makes))
  const allWeeks = [...new Set([...weeks.map(w => w.week_start), ...cam.map(c => weekOf(c.workout_date))])].sort()
  const latest = allWeeks.at(-1) ?? ''
  const previous = allWeeks.at(-2) ?? ''
  const made = (player: string, wk: string) => totals.get(`${player}|${wk}`) ?? 0
  const programWeek = (wk: string) => sum(shown.map(p => made(p.id, wk)))

  const rows = shown.map(p => {
    const mine = weeks.filter(w => w.player_id === p.id)
    const now = mine.find(w => w.week_start === latest)
    const goal = goals.get(p.id) ?? null
    const target = Math.max(goal ?? 0, minimum ?? 0)
    const thisWeek = made(p.id, latest)
    const status = !latest || !target ? null
      : thisWeek >= target ? { label: 'Met goal', bg: '#16A34A' }
      : minimum && thisWeek >= minimum ? { label: 'Met minimum', bg: '#B45309' }
      : { label: minimum ? 'Below minimum' : 'Below goal', bg: C.brand }
    return {
      ...p, goal, thisWeek, status,
      season: sum(allWeeks.map(w => made(p.id, w))),
      streak: now?.streak ?? 0,
      best: Math.max(0, ...mine.map(w => w.streak)),
    }
  }).sort((a, b) => b.season - a.season || a.name.localeCompare(b.name))

  // The week each player passed each tier
  const milestones = shown.flatMap(p => {
    let running = 0
    return allWeeks.flatMap(wk => {
      const before = running
      running += made(p.id, wk)
      return TIERS.filter(t => before < t && running >= t).map(t => ({ key: `${p.id}-${t}`, name: p.name, tier: t, week: wk }))
    })
  }).sort((a, b) => b.week.localeCompare(a.week) || b.tier - a.tier).slice(0, 6)

  const recent = allWeeks.slice(-8)
  const maxWeek = Math.max(1, ...recent.map(programWeek))
  const latestRows = myWeeks.filter(w => w.week_start === latest)
  const camMakes = sum(myCam.map(c => c.makes))
  const courtMakes = sum(myWeeks.map(w => w.makes))
  const change = previous ? programWeek(latest) - programWeek(previous) : null
  const metCount = rows.filter(r => r.status?.label === 'Met goal').length
  const belowCount = rows.filter(r => minimum && latest && r.thisWeek < minimum).length
  const idle = latest ? rows.filter(r => r.thisWeek === 0) : []

  return (
    <div style={{ background: C.cream, minHeight: '100vh', padding: '20px 24px', fontFamily: 'var(--font-grotesque)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4 }}>
            Ludo Arc · Every phase, all year · Makes outside of practice
          </div>
          <h1 style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 36, color: C.brand, textTransform: 'uppercase', lineHeight: 1, margin: 0 }}>The Arc Club</h1>
          <p style={{ fontStyle: 'italic', fontSize: 13, color: C.sub, marginTop: 4 }}>Build the habit, one make at a time. Shooters are made when nobody is watching.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {(['ALL', 'VARSITY', 'JV'] as Filter[]).map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{ padding: '5px 14px', borderRadius: 4, fontSize: 11, fontFamily: HDG_FONT, fontWeight: 700, border: 'none', cursor: 'pointer', background: filter === f ? C.brand : C.phaseBg, color: filter === f ? '#fff' : C.sub }}>{f}</button>
          ))}
          {canEdit && (
            <label style={{ background: C.brand, color: '#fff', borderRadius: 4, padding: '7px 14px', fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
              UPLOAD HOMECOURT WEEK
              <input type="file" accept=".csv" style={{ display: 'none' }} onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          )}
        </div>
      </div>

      {pending && (
        <div style={{ ...card, marginBottom: 12, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', fontSize: 13, color: C.text }}>
          <span>{pending.file} · {pending.rows.length} players</span>
          <label>Week starting <input type="date" value={week} onChange={e => setWeek(e.target.value)} style={{ ...input, width: 140 }} /></label>
          <button onClick={save} disabled={busy || !week} style={{ background: C.brand, color: '#fff', border: 'none', borderRadius: 3, padding: '6px 14px', fontFamily: HDG_FONT, fontSize: 11, cursor: 'pointer' }}>{busy ? 'SAVING…' : 'SAVE WEEK'}</button>
          <button onClick={() => setPending(null)} style={{ background: 'none', border: 'none', color: C.sub, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
        </div>
      )}
      {(message || error) && <div style={{ ...card, marginBottom: 12, fontSize: 13, color: C.text }}>{message || error}</div>}

      <div style={{ ...card, marginBottom: 12, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={title}>Program minimum</span>
        {canEdit
          ? <GoalInput value={minimum} onSave={v => saveGoal(null, v)} label="Program minimum makes per week" />
          : <b style={{ fontFamily: NUM_FONT, fontSize: 18 }}>{minimum ?? '—'}</b>}
        <span style={{ fontSize: 12, color: C.sub }}>makes per week for everyone. Set a higher goal for any player in the leaderboard.</span>
      </div>

      {isLoading ? <p style={{ fontSize: 13, color: C.sub }}>Loading…</p> : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
            {[
              { label: 'Program makes', value: fmt(sum(rows.map(r => r.season))), sub: 'this season' },
              { label: '5K tier', value: rows.filter(r => r.season >= 5000).length, sub: 'reached 5,000' },
              { label: 'Makes this week', value: fmt(programWeek(latest)), sub: change == null ? (latest ? `week of ${shortDay(latest)}` : 'no weeks yet') : `${change >= 0 ? '▲' : '▼'} ${fmt(Math.abs(change))} vs prior week` },
              { label: 'Met weekly goal', value: latest ? metCount : '—', sub: `of ${rows.length} players` },
              { label: 'Below minimum', value: minimum && latest ? belowCount : '—', sub: minimum ? `under ${fmt(minimum)} makes` : 'set a program minimum' },
              { label: 'Streaks 7+ days', value: rows.filter(r => r.streak >= 7).length, sub: `of ${rows.length} players` },
            ].map(t => (
              <div key={t.label} style={card}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.muted, marginBottom: 4 }}>{t.label}</div>
                <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 28, color: C.text, lineHeight: 1 }}>{t.value}</div>
                <div style={{ fontSize: 10, color: C.muted, marginTop: 4 }}>{t.sub}</div>
              </div>
            ))}
          </div>

          <div style={{ ...card, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
              <span style={title}>Leaderboard</span>
              <span style={{ fontSize: 11, color: C.muted }}>Season makes · tiers at 1K, 2.5K and 5K{latest ? ` · latest week ${shortDay(latest)}` : ''}</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr>{['#', 'PLAYER', 'PROGRESS THROUGH THE TIERS', 'SEASON', 'THIS WEEK', 'WEEKLY GOAL', 'STATUS', 'STREAK', 'BEST'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} style={{ borderTop: `1px solid ${C.border}` }}>
                      <td style={{ ...num, color: C.muted }}>{i + 1}</td>
                      <td style={{ ...num, color: C.brand }}>{r.name}</td>
                      <td style={{ ...td, width: 220 }}>
                        <div style={{ position: 'relative', height: 8, minWidth: 140, background: C.phaseBg, borderRadius: 4 }}>
                          <div style={{ width: `${Math.min(r.season / 50, 100)}%`, height: '100%', borderRadius: 4, background: r.season >= 5000 ? '#16A34A' : C.brand }} />
                          {[20, 50].map(p => <div key={p} style={{ position: 'absolute', left: `${p}%`, top: -2, width: 2, height: 12, background: C.text, opacity: 0.4 }} />)}
                        </div>
                      </td>
                      <td style={num}>{fmt(r.season)}</td>
                      <td style={num}>{latest ? fmt(r.thisWeek) : '—'}</td>
                      <td style={td}>{canEdit ? <GoalInput value={r.goal} onSave={v => saveGoal(r.id, v)} label={`Weekly goal for ${r.name}`} /> : r.goal ?? '—'}</td>
                      <td style={td}>{r.status ? <span style={{ padding: '3px 8px', borderRadius: 3, fontSize: 10, fontFamily: HDG_FONT, fontWeight: 700, background: r.status.bg, color: '#fff' }}>{r.status.label}</span> : '—'}</td>
                      <td style={td}>{r.streak ? `${r.streak} days` : '—'}</td>
                      <td style={{ ...td, color: C.muted }}>{r.best ? `${r.best} days` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {recent.length === 0 ? (
            <div style={{ ...card, fontSize: 13, color: C.sub }}>No makes recorded this season yet. {canEdit ? 'Upload a HomeCourt+ weekly export to start.' : ''}</div>
          ) : (
            <>
              <div style={{ ...card, marginBottom: 16 }}>
                <div style={{ ...title, marginBottom: 6 }}>Habit board</div>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 8 }}>Days shot each week, from HomeCourt+</div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ borderCollapse: 'collapse' }}>
                    <thead><tr><th style={th}>PLAYER</th>{recent.map(w => <th key={w} style={{ ...th, textAlign: 'center' }}>{shortDay(w)}</th>)}</tr></thead>
                    <tbody>
                      {rows.map(r => (
                        <tr key={r.id} style={{ borderTop: `1px solid ${C.border}` }}>
                          <td style={td}>{r.name}</td>
                          {recent.map(w => {
                            const days = myWeeks.find(x => x.player_id === r.id && x.week_start === w)?.days
                            return (
                              <td key={w} style={{ padding: 3, textAlign: 'center' }}>
                                <div style={{ minWidth: 44, borderRadius: 3, padding: '3px 0', fontSize: 11, fontWeight: 700, background: days ? `rgba(92,12,12,${0.25 + 0.75 * days / 7})` : C.phaseBg, color: days ? '#fff' : C.muted }}>
                                  {days ?? '—'}
                                </div>
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
                <div style={card}>
                  <div style={{ ...title, marginBottom: 14 }}>Program makes by week</div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 130 }}>
                    {recent.map(w => (
                      <div key={w} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                        <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 10, color: w === latest ? C.brand : C.sub }}>{fmt(programWeek(w))}</span>
                        <div style={{ width: '100%', height: `${programWeek(w) / maxWeek * 70}%`, background: w === latest ? C.brand : '#E2D9CE', borderRadius: '3px 3px 0 0' }} />
                        <span style={{ fontSize: 8, color: C.muted, whiteSpace: 'nowrap' }}>{shortDay(w)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ background: '#1A0A0A', borderRadius: 5, padding: '14px 16px' }}>
                  <div style={{ ...title, color: '#fff', marginBottom: 12 }}>#BeLikeMitch · Milestones</div>
                  {milestones.length === 0 && <p style={{ fontSize: 12, color: '#9CA3AF' }}>No one has reached 1,000 makes yet.</p>}
                  {milestones.map(m => (
                    <div key={m.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
                      <div>
                        <div style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: '#fff' }}>{m.name}</div>
                        <div style={{ fontSize: 11, color: '#9CA3AF' }}>reached {fmt(m.tier)} makes</div>
                      </div>
                      <div style={{ fontSize: 11, color: '#6B7280', whiteSpace: 'nowrap' }}>week of {shortDay(m.week)}</div>
                    </div>
                  ))}
                </div>

                <div style={card}>
                  <div style={{ ...title, marginBottom: 12 }}>How they get shots up</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {[
                      { label: 'HomeCourt+', value: fmt(courtMakes), sub: 'makes this season' },
                      { label: 'Ludo Arc camera', value: fmt(camMakes), sub: 'makes this season' },
                      { label: '2-point %', value: mean(latestRows.map(w => w.fg2)), sub: 'player average, latest week' },
                      { label: '3-point %', value: mean(latestRows.map(w => w.fg3)), sub: 'player average, latest week' },
                      { label: 'Workouts', value: fmt(sum(latestRows.map(w => w.workouts))), sub: 'HomeCourt+, latest week' },
                      { label: 'Minutes', value: fmt(sum(latestRows.map(w => w.minutes))), sub: 'HomeCourt+, latest week' },
                    ].map(s => (
                      <div key={s.label} style={{ background: C.phaseBg, borderRadius: 4, padding: '10px 12px' }}>
                        <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', marginBottom: 2 }}>{s.label}</div>
                        <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 22, color: C.text, lineHeight: 1 }}>{s.value}</div>
                        <div style={{ fontSize: 9, color: C.muted, marginTop: 2 }}>{s.sub}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={card}>
                  <div style={{ ...title, marginBottom: 12 }}>No makes this week</div>
                  {idle.length === 0 && <p style={{ fontSize: 12, color: C.sub }}>Everyone got shots up.</p>}
                  {idle.map(r => (
                    <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12 }}>
                      <span style={{ fontWeight: 700, color: C.text }}>{r.name}</span>
                      <span style={{ color: C.muted }}>{squads.get(r.id) ?? ''}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
