import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { useTeamGrades, type GradeRecord } from '../hooks/useTeamGrades'
import { parseGradebook, dateFromFileName, nameKey, type Gradebook, type Squad, START_AVERAGE, PLAY_AVERAGE } from '../lib/gradebook'
import GradeDetail from '../components/GradeDetail'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF', amber: '#D97706', green: '#059669',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"
const SQUADS: Squad[] = ['Varsity', 'JV']
const CHOICES: GradeRecord['squad'][] = [...SQUADS, 'Manager']

const START = START_AVERAGE
const PLAY  = PLAY_AVERAGE

const cardStyle = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px' }
const titleStyle = { fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase' as const, letterSpacing: '0.05em', marginBottom: 10 }
const cell = { padding: '9px 12px 9px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.sub }

const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const localISO = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10)

const isPlayer = (r: GradeRecord) => r.squad !== 'Manager'

// Overall averages: 90 and up green, 85 to 89.99 yellow, below 85 red (judged on the number as shown)
const averageColor = (v: number) => (Number(v.toFixed(2)) >= 90 ? '#16A34A' : Number(v.toFixed(2)) >= 85 ? '#EAB308' : C.brand)

// Eligibility applies to players only; managers still count toward averages and GPA
function counts(all: GradeRecord[]) {
  const rows = all.filter(isPlayer)
  return {
    players: rows.length,
    start:  rows.filter(r => r.gradePct >= START).length,
    play:   rows.filter(r => r.gradePct >= PLAY && r.gradePct < START).length,
    inelig: rows.filter(r => r.gradePct < PLAY).length,
  }
}

function Status({ pct }: { pct: number }) {
  if (pct >= START) return <span style={{ background: C.green, color: '#fff', borderRadius: 3, padding: '2px 8px', fontSize: 10, fontFamily: HDG_FONT }}>Start</span>
  const style = pct < PLAY
    ? { background: C.brand, color: '#fff' }
    : { border: `1.5px solid ${C.amber}`, color: C.amber }
  return <span style={{ ...style, borderRadius: 3, padding: '2px 8px', fontSize: 10, fontFamily: HDG_FONT }}>{pct < PLAY ? 'Ineligible' : 'Play only'}</span>
}

const NEAR = 2 // points above a cutoff that still count as close
const DROP = 3 // fall since the last check worth a look

/** Why someone needs attention, worst first; empty when they do not. Managers are flagged on the same
    lines, without the eligibility wording. */
function concerns(r: GradeRecord, before: number | undefined) {
  const list: { text: string; level: number }[] = []
  if (!isPlayer(r)) {
    if (r.gradePct < START + NEAR) list.push({ text: `Average at ${r.gradePct.toFixed(2)}`, level: r.gradePct < PLAY ? 3 : r.gradePct < START ? 2 : 1 })
  } else if (r.gradePct < PLAY) list.push({ text: `Ineligible at ${r.gradePct.toFixed(2)}`, level: 3 })
  else if (r.gradePct < START) list.push({ text: `Cannot start at ${r.gradePct.toFixed(2)}`, level: 2 })
  else if (r.gradePct < START + NEAR) list.push({ text: `Close to ${START}: ${r.gradePct.toFixed(2)}`, level: 1 })
  for (const c of r.courses.filter(c => c.grade < PLAY)) list.push({ text: `${c.course} at ${c.grade}`, level: 2 })
  if (before !== undefined && before - r.gradePct >= DROP) list.push({ text: `Down ${(before - r.gradePct).toFixed(2)} since last check`, level: 1 })
  return list.sort((a, b) => b.level - a.level)
}

type SortKey = 'name' | 'average' | 'gpa'

const nameButton: React.CSSProperties = {
  background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 'inherit', fontFamily: 'inherit',
  fontWeight: 700, color: C.text, textDecoration: 'underline', textDecorationColor: C.border, textUnderlineOffset: 3,
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

function SquadSummary({ squad, rows }: { squad: Squad | 'Manager'; rows: GradeRecord[] }) {
  const c = counts(rows)
  const figures = [
    { label: 'AVERAGE',     value: mean(rows.map(r => r.gradePct)).toFixed(2), color: averageColor(mean(rows.map(r => r.gradePct))) },
    { label: 'GPA',         value: mean(rows.map(r => r.gpa)).toFixed(2),      color: C.text },
    ...(squad === 'Manager' ? [] : [
      { label: 'START',       value: c.start,  color: C.green },
      { label: 'PLAY ONLY',   value: c.play,   color: C.amber },
      { label: 'INELIGIBLE',  value: c.inelig, color: C.brand },
    ]),
  ]
  return (
    <div style={{ ...cardStyle, flex: '1 1 320px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <div style={titleStyle}>{squad === 'Manager' ? 'Managers' : squad}</div>
        <span style={{ fontSize: 11, color: C.sub }}>
          {squad === 'Manager' ? `${rows.length} managers` : `${c.start} of ${c.players} start-eligible`}
          {squad === 'Varsity' && rows.length > c.players ? ' · averages include managers' : ''}
        </span>
      </div>
      {squad !== 'Manager' && (
      <div style={{ display: 'flex', height: 10, borderRadius: 2, overflow: 'hidden', marginBottom: 12 }}>
        <div style={{ width: `${c.start / (c.players || 1) * 100}%`, background: C.green }} />
        <div style={{ width: `${c.play / (c.players || 1) * 100}%`, background: C.amber }} />
        <div style={{ width: `${c.inelig / (c.players || 1) * 100}%`, background: C.brand }} />
      </div>
      )}
      <div style={{ display: 'flex', justifyContent: squad === 'Manager' ? 'flex-start' : 'space-between', gap: squad === 'Manager' ? 32 : 8, flexWrap: 'wrap' }}>
        {figures.map(f => (
          <div key={f.label}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em' }}>{f.label}</div>
            <div style={{ fontFamily: NUM_FONT, fontSize: 28, fontWeight: 900, color: f.color, lineHeight: 1.1 }}>{f.value}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function GradesPage() {
  const { currentUser } = useAuth()
  const canEdit = currentUser ? isStaff(currentUser.role) : false
  const { records, isLoading, error, importGradebook } = useTeamGrades(currentUser?.teamId ?? '')

  const [pending, setPending] = useState<{ book: Gradebook; fileName: string; date: string; choices: Record<string, GradeRecord['squad']> } | null>(null)
  const [message, setMessage] = useState('')
  const [saving, setSaving]   = useState(false)
  const [open, setOpen]       = useState<string | null>(null) // name of the person whose detail is showing
  const [sort, setSort]       = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'average', dir: 1 })

  // Clicking the current column reverses it; numbers start highest first
  const sortBy = (key: SortKey) =>
    setSort(s => ({ key, dir: s.key === key ? (-s.dir as 1 | -1) : key === 'name' ? 1 : -1 }))

  const compare = (a: GradeRecord, b: GradeRecord) => sort.dir * (
    sort.key === 'name' ? a.playerName.localeCompare(b.playerName)
    : sort.key === 'gpa' ? a.gpa - b.gpa || a.gradePct - b.gradePct
    : a.gradePct - b.gradePct)

  async function chooseFile(file: File | undefined) {
    if (!file) return
    setMessage('')
    try {
      const book = parseGradebook(await file.text())
      if (book.players.length === 0) throw new Error('No basketball players with grades were found in this file.')
      // Start from the file, then keep what was chosen on earlier uploads
      const saved = new Map(records.filter(r => r.courses.length > 0).map(r => [nameKey(r.playerName), r.squad]))
      const choices = Object.fromEntries(book.players.map(x => [nameKey(x.name), saved.get(nameKey(x.name)) ?? x.squad]))
      setPending({ book, choices, fileName: file.name, date: dateFromFileName(file.name) ?? localISO(file.lastModified) })
    } catch (e) {
      setPending(null)
      setMessage(e instanceof Error ? e.message : 'Could not read that file')
    }
  }

  async function confirmImport() {
    if (!pending) return
    setSaving(true)
    const err = await importGradebook(pending.book, pending.date, pending.choices)
    setSaving(false)
    setMessage(err ?? `Saved ${Object.values(pending.choices).filter(v => v !== 'Manager').length} players for ${fmtDate(pending.date)}.`)
    if (!err) setPending(null)
  }

  const view = useMemo(() => {
    const playing = records.filter(isPlayer)
    const dates = [...new Set(records.map(r => r.importDate))].sort()
    const latestDate = dates.at(-1) ?? ''
    const season = records.find(r => r.importDate === latestDate)?.season
    const latest = records.filter(r => r.importDate === latestDate)
    const previous = new Map<string, number>() // most recent earlier average per player
    for (const r of records) {
      if (r.season === season && r.importDate < latestDate) previous.set(nameKey(r.playerName), r.gradePct)
    }
    const history = dates
      .map(d => ({ date: d, rows: playing.filter(r => r.importDate === d) }))
      .filter(h => h.rows[0]?.season === season)
      .slice(-8)
      .map(h => ({ date: h.date, ...counts(h.rows) }))

    const courseCounts = new Map<string, number>()
    for (const r of latest.filter(isPlayer)) {
      for (const name of new Set(r.courses.filter(c => c.grade < START).map(c => c.course))) {
        courseCounts.set(name, (courseCounts.get(name) ?? 0) + 1)
      }
    }
    return {
      latestDate, latest, previous, history,
      courses: [...courseCounts].sort((a, b) => b[1] - a[1]).slice(0, 5),
    }
  }, [records])

  const watch = view.latest
    .map(r => ({ r, why: concerns(r, view.previous.get(nameKey(r.playerName))) }))
    .filter(x => x.why.length > 0)
    .sort((a, b) => b.why[0].level - a.why[0].level || a.r.gradePct - b.r.gradePct)
  const history = open ? records.filter(r => nameKey(r.playerName) === open) : []

  const total = counts(view.latest)
  const average = view.latest.length ? view.latest.reduce((a, r) => a + r.gradePct, 0) / view.latest.length : null
  const kpis = [
    { label: `START-ELIGIBLE · ${START}+`,   value: total.start,  sub: `${total.players} players`, color: C.text },
    { label: `PLAY ONLY · ${PLAY} TO ${START}`, value: total.play, sub: 'Cannot start',                  color: C.amber },
    { label: `INELIGIBLE · BELOW ${PLAY}`,   value: total.inelig, sub: 'Cannot play',                   color: C.brand },
    { label: 'PROGRAM AVERAGE', value: average === null ? '—' : average.toFixed(2), sub: 'Course average', color: average === null ? C.text : averageColor(average) },
  ]

  return (
    <div style={{ background: C.cream, padding: '0 20px 32px', fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', padding: '14px 0 12px', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: C.muted, marginBottom: 2 }}>
            {view.latestDate ? `LAST GRADE CHECK · ${fmtDate(view.latestDate)}` : 'NO GRADE CHECKS YET'}
          </div>
          <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(44px, 5.5vw, 64px)', fontWeight: 900, color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 1 }}>
            GRADES
          </h1>
        </div>
        {canEdit && (
          <label style={{ background: C.brand, color: '#fff', borderRadius: 3, padding: '9px 18px', fontFamily: HDG_FONT, fontSize: 12, letterSpacing: '0.08em', cursor: 'pointer' }}>
            UPLOAD CSV
            <input type="file" accept=".csv,text/csv" hidden
                   onChange={e => { chooseFile(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        )}
      </div>

      {(message || error) && <div style={{ ...cardStyle, marginBottom: 16, fontSize: 13, color: C.text }}>{message || error}</div>}

      {pending && (
        <div style={{ ...cardStyle, marginBottom: 16, borderColor: C.brand }}>
          <div style={titleStyle}>Check before saving · {pending.fileName}</div>
          <p style={{ fontSize: 13, color: C.text, margin: '0 0 6px' }}>
            {CHOICES.map(q => `${q}: ${Object.values(pending.choices).filter(v => v === q).length}`).join(' · ')}
          </p>
          <p style={{ fontSize: 12, color: C.sub, margin: '0 0 8px' }}>Choose a team for each person. Managers get their own section. Their grades count toward Varsity and overall averages, not eligibility.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '6px 20px', marginBottom: 10 }}>
            {[...pending.book.players].sort((a, b) => a.name.localeCompare(b.name)).map(x => (
              <label key={x.name} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: C.text }}>
                {x.name}
                <select value={pending.choices[nameKey(x.name)]}
                        onChange={e => setPending({ ...pending, choices: { ...pending.choices, [nameKey(x.name)]: e.target.value as GradeRecord['squad'] } })}
                        style={{ border: `1px solid ${C.border}`, borderRadius: 3, padding: '3px 6px', fontSize: 12, color: C.text, background: C.card }}>
                  {CHOICES.map(q => <option key={q} value={q}>{q}</option>)}
                </select>
              </label>
            ))}
          </div>
          {pending.book.onBoth.length > 0 && (
            <p style={{ fontSize: 12, color: C.sub, margin: '0 0 4px' }}>Listed on both teams in the file: {pending.book.onBoth.join(', ')}</p>
          )}
          {pending.book.noGrades.length > 0 && (
            <p style={{ fontSize: 12, color: C.sub, margin: '0 0 4px' }}>No grades yet, left out: {pending.book.noGrades.join(', ')}</p>
          )}
          {pending.book.otherStudents > 0 && (
            <p style={{ fontSize: 12, color: C.sub, margin: '0 0 4px' }}>{pending.book.otherStudents} students not on a basketball team are ignored.</p>
          )}
          {records.some(r => r.importDate === pending.date) && (
            <p style={{ fontSize: 12, color: C.brand, margin: '0 0 4px' }}>
              This replaces the {records.filter(r => r.importDate === pending.date).length} records already saved for {fmtDate(pending.date)}.
            </p>
          )}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
            <label style={{ fontSize: 12, color: C.sub }}>
              Grade check date{' '}
              <input type="date" value={pending.date} onChange={e => setPending({ ...pending, date: e.target.value })}
                     style={{ border: `1px solid ${C.border}`, borderRadius: 3, padding: '4px 8px', color: C.text }} />
            </label>
            <button onClick={confirmImport} disabled={saving || !pending.date}
                    style={{ background: C.brand, color: '#fff', border: 'none', borderRadius: 3, padding: '7px 16px', cursor: 'pointer', fontSize: 12 }}>
              {saving ? 'Saving…' : 'Save grades'}
            </button>
            <button onClick={() => setPending(null)}
                    style={{ background: C.card, color: C.sub, border: `1px solid ${C.border}`, borderRadius: 3, padding: '7px 16px', cursor: 'pointer', fontSize: 12 }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {isLoading ? <p style={{ color: C.sub, fontSize: 13 }}>Loading grades…</p> : view.latest.length === 0 ? (
        <div style={{ ...cardStyle, fontSize: 13, color: C.sub }}>Upload your gradebook export to see Varsity and JV grades.</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 16 }}>
            {kpis.map(k => (
              <div key={k.label} style={{ ...cardStyle, padding: '14px 18px' }}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.sub, marginBottom: 4 }}>{k.label}</div>
                <div style={{ fontFamily: NUM_FONT, fontSize: 44, fontWeight: 900, color: k.color, lineHeight: 1 }}>{k.value}</div>
                <div style={{ fontSize: 11, color: C.sub, marginTop: 4 }}>{k.sub}</div>
              </div>
            ))}
          </div>

          <div style={{ ...cardStyle, marginBottom: 16 }}>
            <div style={titleStyle}>Watch list</div>
            {watch.length === 0 && (
              <p style={{ fontSize: 12, color: C.sub, margin: 0 }}>
                No one is below {START + NEAR}, has a course below {PLAY}, or dropped {DROP} points or more.
              </p>
            )}
            {watch.map(({ r, why }) => (
              <div key={r.id} style={{ display: 'flex', gap: 12, alignItems: 'baseline', flexWrap: 'wrap', padding: '6px 0', borderTop: `1px solid ${C.border}` }}>
                <button onClick={() => setOpen(nameKey(r.playerName))} style={{ ...nameButton, minWidth: 160, textAlign: 'left' }}>{r.playerName}</button>
                <span style={{ fontSize: 11, color: C.muted, minWidth: 50 }}>{r.squad}</span>
                {why.map(w => (
                  <span key={w.text} style={{ fontSize: 12, fontWeight: w.level > 1 ? 700 : 400, color: w.level > 1 ? C.brand : C.amber }}>{w.text}</span>
                ))}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 16, alignItems: 'stretch', marginBottom: 20, flexWrap: 'wrap' }}>
            <div style={{ ...cardStyle, flex: '2 1 360px' }}>
              <div style={titleStyle}>Eligibility by grade check</div>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', height: 180 }}>
                {view.history.map(h => {
                  const n = h.start + h.play + h.inelig
                  return (
                    <div key={h.date} style={{ flex: 1, maxWidth: 56, textAlign: 'center' }}
                         title={`${h.start} start · ${h.play} play only · ${h.inelig} ineligible`}>
                      <div style={{ display: 'flex', flexDirection: 'column', height: 160 }}>
                        <div style={{ height: `${h.start / n * 100}%`, background: C.green }} />
                        <div style={{ height: `${h.play / n * 100}%`, background: C.amber }} />
                        <div style={{ height: `${h.inelig / n * 100}%`, background: C.brand }} />
                      </div>
                      <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, marginTop: 4 }}>{fmtDate(h.date)}</div>
                    </div>
                  )
                })}
              </div>
              <div style={{ display: 'flex', gap: 20, marginTop: 10 }}>
                {[[C.green, 'Start-eligible'], [C.amber, 'Play only'], [C.brand, 'Ineligible']].map(([color, label]) => (
                  <span key={label} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: C.sub }}>
                    <span style={{ width: 10, height: 10, background: color }} />{label}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ ...cardStyle, flex: '1 1 220px' }}>
              <div style={titleStyle}>Courses to watch</div>
              {view.courses.length === 0 && <p style={{ fontSize: 12, color: C.sub }}>No course below {START}.</p>}
              {view.courses.map(([name, n]) => (
                <div key={name} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 12, color: C.text }}>{name}</span>
                  <span style={{ fontFamily: HDG_FONT, fontSize: 12, fontWeight: 700, color: C.brand, whiteSpace: 'nowrap' }}>{n} under {START}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
            {CHOICES.map(squad => {
              const rows = view.latest.filter(r => r.squad === squad || (squad === 'Varsity' && !isPlayer(r)))
              return rows.length > 0 && <SquadSummary key={squad} squad={squad} rows={rows} />
            })}
          </div>

          {CHOICES.map(squad => {
            const rows = view.latest.filter(r => r.squad === squad).sort(compare)
            if (rows.length === 0) return null
            return (
              <div key={squad} style={{ ...cardStyle, marginBottom: 16, overflowX: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <div style={titleStyle}>{squad === 'Manager' ? 'Managers' : squad}</div>
                  <span style={{ fontSize: 11, color: C.sub }}>{rows.length} {squad === 'Manager' ? 'managers' : 'players'}</span>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {([[squad === 'Manager' ? 'MANAGER' : 'PLAYER', 'name'], ['STATUS'], ['AVERAGE', 'average'], ['GPA', 'gpa'], ['TREND'], ['LOWEST COURSE']] as [string, SortKey?][])
                        .filter(([h]) => squad !== 'Manager' || h !== 'STATUS')
                        .map(([h, key]) => (
                        <th key={h} style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', fontWeight: 400, borderBottom: `2px solid ${C.border}`, padding: '0 12px 6px 0', textAlign: 'left' }}>
                          {key ? (
                            <button onClick={() => sortBy(key)} title={`Sort by ${h.toLowerCase()}`}
                                    style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', letterSpacing: 'inherit', cursor: 'pointer', color: sort.key === key ? C.brand : C.sub }}>
                              {h} {sort.key === key ? (sort.dir === 1 ? '▲' : '▼') : '↕'}
                            </button>
                          ) : h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(r => {
                      const before = view.previous.get(nameKey(r.playerName))
                      const diff = before === undefined ? null : r.gradePct - before
                      const low = [...r.courses].sort((a, b) => a.grade - b.grade)[0]
                      return (
                        <tr key={r.id}>
                          <td style={cell}>
                            <button onClick={() => setOpen(nameKey(r.playerName))} style={nameButton}>{r.playerName}</button>
                            {r.courses.some(c => c.grade < PLAY) && (
                              <span style={{ marginLeft: 8, border: `1px solid ${C.brand}`, color: C.brand, borderRadius: 3, padding: '1px 6px', fontSize: 9, fontFamily: HDG_FONT, whiteSpace: 'nowrap' }}>
                                COURSE BELOW {PLAY}
                              </span>
                            )}
                          </td>
                          {squad !== 'Manager' && <td style={cell}><Status pct={r.gradePct} /></td>}
                          <td style={{ ...cell, fontFamily: NUM_FONT, fontSize: 15, fontWeight: 700, color: C.text }}>{r.gradePct.toFixed(2)}</td>
                          <td style={cell}>{r.gpa.toFixed(2)}</td>
                          <td style={{ ...cell, fontWeight: 700, color: diff === null || Math.abs(diff) < 0.005 ? C.muted : diff > 0 ? '#059669' : C.brand }}>
                            {diff === null ? '—' : Math.abs(diff) < 0.005 ? 'Flat' : `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(2)}`}
                          </td>
                          <td style={{ ...cell, color: low && low.grade < START ? C.brand : C.sub }}>
                            {low ? `${low.course} · ${low.grade}` : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )
          })}
        </>
      )}

      {history.length > 0 && <GradeDetail history={history} onClose={() => setOpen(null)} />}

      <div style={{ paddingTop: 12, fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em' }}>
        NON-NEGOTIABLE · {PLAY}+ TO PLAY · {START}+ TO START · STAFF VIEW ONLY
      </div>
    </div>
  )
}
