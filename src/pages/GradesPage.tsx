import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { useTeamGrades, type GradeRecord } from '../hooks/useTeamGrades'
import { parseGradebook, dateFromFileName, nameKey, type Gradebook, type Squad } from '../lib/gradebook'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF', dark: '#181818', amber: '#D97706',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"
const SQUADS: Squad[] = ['Varsity', 'JV']

const START = 75 // average needed to start
const PLAY  = 70 // average needed to play

const cardStyle = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '16px 20px' }
const titleStyle = { fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase' as const, letterSpacing: '0.05em', marginBottom: 10 }
const cell = { padding: '9px 12px 9px 0', borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.sub }

const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const localISO = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10)

function counts(rows: GradeRecord[]) {
  return {
    start:  rows.filter(r => r.gradePct >= START).length,
    play:   rows.filter(r => r.gradePct >= PLAY && r.gradePct < START).length,
    inelig: rows.filter(r => r.gradePct < PLAY).length,
  }
}

function Status({ pct }: { pct: number }) {
  if (pct >= START) return <span style={{ fontSize: 11, color: C.sub }}>Start</span>
  const style = pct < PLAY
    ? { background: C.brand, color: '#fff' }
    : { border: `1.5px solid ${C.amber}`, color: C.amber }
  return <span style={{ ...style, borderRadius: 3, padding: '2px 8px', fontSize: 10, fontFamily: HDG_FONT }}>{pct < PLAY ? 'Ineligible' : 'Play only'}</span>
}

export default function GradesPage() {
  const { currentUser } = useAuth()
  const canEdit = currentUser ? isStaff(currentUser.role) : false
  const { records, isLoading, error, importGradebook } = useTeamGrades(currentUser?.teamId ?? '')

  const [pending, setPending] = useState<{ book: Gradebook; fileName: string; date: string; managers: Set<string> } | null>(null)
  const [message, setMessage] = useState('')
  const [saving, setSaving]   = useState(false)

  async function chooseFile(file: File | undefined) {
    if (!file) return
    setMessage('')
    try {
      const book = parseGradebook(await file.text())
      if (book.players.length === 0) throw new Error('No basketball players with grades were found in this file.')
      // Anyone marked as a manager last time stays one
      const lastSquad = new Map(records.map(r => [nameKey(r.playerName), r.squad]))
      const managers = new Set(book.players.map(x => nameKey(x.name)).filter(k => lastSquad.get(k) === 'Manager'))
      setPending({ book, managers, fileName: file.name, date: dateFromFileName(file.name) ?? localISO(file.lastModified) })
    } catch (e) {
      setPending(null)
      setMessage(e instanceof Error ? e.message : 'Could not read that file')
    }
  }

  async function confirmImport() {
    if (!pending) return
    setSaving(true)
    const err = await importGradebook(pending.book, pending.date, pending.managers)
    setSaving(false)
    setMessage(err ?? `Saved ${pending.book.players.length - pending.managers.size} players for ${fmtDate(pending.date)}.`)
    if (!err) setPending(null)
  }

  function toggleManager(name: string) {
    if (!pending) return
    const managers = new Set(pending.managers)
    if (!managers.delete(nameKey(name))) managers.add(nameKey(name))
    setPending({ ...pending, managers })
  }

  const view = useMemo(() => {
    const playing = records.filter(r => r.squad !== 'Manager')
    const dates = [...new Set(records.map(r => r.importDate))].sort()
    const latestDate = dates.at(-1) ?? ''
    const season = records.find(r => r.importDate === latestDate)?.season
    const latest = playing.filter(r => r.importDate === latestDate)
    const previous = new Map<string, number>() // most recent earlier average per player
    for (const r of playing) {
      if (r.season === season && r.importDate < latestDate) previous.set(nameKey(r.playerName), r.gradePct)
    }
    const history = dates
      .map(d => ({ date: d, rows: playing.filter(r => r.importDate === d) }))
      .filter(h => h.rows[0]?.season === season)
      .slice(-8)
      .map(h => ({ date: h.date, ...counts(h.rows) }))

    const courseCounts = new Map<string, number>()
    for (const r of latest) {
      for (const name of new Set(r.courses.filter(c => c.grade < START).map(c => c.course))) {
        courseCounts.set(name, (courseCounts.get(name) ?? 0) + 1)
      }
    }
    return {
      latestDate, latest, previous, history,
      courses: [...courseCounts].sort((a, b) => b[1] - a[1]).slice(0, 5),
    }
  }, [records])

  const total = counts(view.latest)
  const average = view.latest.length ? view.latest.reduce((a, r) => a + r.gradePct, 0) / view.latest.length : null
  const kpis = [
    { label: `START-ELIGIBLE · ${START}+`,   value: total.start,  sub: `${view.latest.length} players`, color: C.text },
    { label: `PLAY ONLY · ${PLAY} TO ${START}`, value: total.play, sub: 'Cannot start',                  color: C.amber },
    { label: `INELIGIBLE · BELOW ${PLAY}`,   value: total.inelig, sub: 'Cannot play',                   color: C.brand },
    { label: 'PROGRAM AVERAGE', value: average === null ? '—' : average.toFixed(1), sub: 'Course average', color: C.brand },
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
            {SQUADS.map(q => `${q}: ${pending.book.players.filter(x => x.squad === q && !pending.managers.has(nameKey(x.name))).length}`).join(' · ')}
            {` · Managers: ${pending.managers.size}`}
          </p>
          <p style={{ fontSize: 12, color: C.sub, margin: '0 0 8px' }}>Tick anyone who is a manager. They are left out of the counts.</p>
          {SQUADS.map(q => (
            <div key={q} style={{ marginBottom: 8 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.1em', marginBottom: 4 }}>{q.toUpperCase()}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 4 }}>
                {pending.book.players.filter(x => x.squad === q).map(x => (
                  <label key={x.name} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, color: C.text, cursor: 'pointer' }}>
                    <input type="checkbox" checked={pending.managers.has(nameKey(x.name))} onChange={() => toggleManager(x.name)} />
                    {x.name}
                  </label>
                ))}
              </div>
            </div>
          ))}
          {pending.book.onBoth.length > 0 && (
            <p style={{ fontSize: 12, color: C.sub, margin: '0 0 4px' }}>On both teams, counted as Varsity: {pending.book.onBoth.join(', ')}</p>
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
                        <div style={{ height: `${h.start / n * 100}%`, background: C.dark }} />
                        <div style={{ height: `${h.play / n * 100}%`, background: C.amber }} />
                        <div style={{ height: `${h.inelig / n * 100}%`, background: C.brand }} />
                      </div>
                      <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, marginTop: 4 }}>{fmtDate(h.date)}</div>
                    </div>
                  )
                })}
              </div>
              <div style={{ display: 'flex', gap: 20, marginTop: 10 }}>
                {[[C.dark, 'Start-eligible'], [C.amber, 'Play only'], [C.brand, 'Ineligible']].map(([color, label]) => (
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

          {SQUADS.map(squad => {
            const rows = view.latest.filter(r => r.squad === squad).sort((a, b) => a.gradePct - b.gradePct)
            if (rows.length === 0) return null
            const c = counts(rows)
            return (
              <div key={squad} style={{ ...cardStyle, marginBottom: 16, overflowX: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <div style={titleStyle}>{squad}</div>
                  <span style={{ fontSize: 11, color: C.sub }}>{c.start} of {rows.length} start-eligible</span>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['PLAYER', 'STATUS', 'AVERAGE', 'GPA', 'TREND', 'LOWEST COURSE'].map(h => (
                        <th key={h} style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', fontWeight: 400, borderBottom: `2px solid ${C.border}`, padding: '0 12px 6px 0', textAlign: 'left' }}>{h}</th>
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
                          <td style={{ ...cell, color: C.text, fontWeight: 700 }}>{r.playerName}</td>
                          <td style={cell}><Status pct={r.gradePct} /></td>
                          <td style={{ ...cell, fontFamily: NUM_FONT, fontSize: 15, fontWeight: 700, color: C.text }}>{r.gradePct.toFixed(1)}</td>
                          <td style={cell}>{r.gpa.toFixed(1)}</td>
                          <td style={{ ...cell, fontWeight: 700, color: diff === null || Math.abs(diff) < 0.05 ? C.muted : diff > 0 ? '#059669' : C.brand }}>
                            {diff === null ? '—' : Math.abs(diff) < 0.05 ? 'Flat' : `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(1)}`}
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

      <div style={{ paddingTop: 12, fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em' }}>
        NON-NEGOTIABLE · {PLAY}+ TO PLAY · {START}+ TO START · STAFF VIEW ONLY
      </div>
    </div>
  )
}
