import { useNavigate } from 'react-router-dom'
import type { JvSession } from '../hooks/useJv'
import type { LiftRow, RosterPlayer } from '../hooks/useStrength'
import { teamCompletion, daysBefore } from '../lib/strength'

const HDG = "'Oswald', sans-serif", NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const head: React.CSSProperties = { fontFamily: HDG, fontSize: 9, fontWeight: 400, letterSpacing: '0.08em', color: '#9CA3AF', padding: '0 0 6px 12px', borderBottom: '2px solid #E8E3D8', textAlign: 'right', whiteSpace: 'nowrap' }
const cell: React.CSSProperties = { fontSize: 13, color: '#111827', padding: '8px 0 8px 12px', borderBottom: '1px solid #E8E3D8', textAlign: 'right', whiteSpace: 'nowrap' }

export const rateColor = (pct: number) => (pct >= 80 ? '#16A34A' : pct >= 60 ? '#EAB308' : '#DC2626')

// Above 75 to start, above 70 to play, as on Eligibility Watch
const status = (v: number) => (v >= 75 ? { label: 'CAN START', color: '#16A34A', text: '#fff' }
  : v >= 70 ? { label: 'PLAY ONLY', color: '#EAB308', text: '#111827' }
  : { label: 'CAN’T PLAY', color: '#DC2626', text: '#fff' })

/** Each JV player's grades, lifting and attendance. `since` limits it to recent days. */
export default function JvPlayers({ players, grades, lifts, sessions, since = '' }: { players: RosterPlayer[]; grades: Map<string, number>; lifts: LiftRow[]; sessions: JvSession[]; since?: string }) {
  const navigate = useNavigate()
  const today = new Date().toISOString().slice(0, 10)
  const season = teamCompletion(lifts)
  const completed = since ? teamCompletion(lifts, 7) : season
  const recent = teamCompletion(lifts, 28)
  const attended = (id: string, kind: JvSession['kind']) => {
    const mine = sessions.filter(s => s.kind === kind && s.session_date >= since && s.present.length)
    return mine.length ? `${mine.filter(s => s.present.includes(id)).length} of ${mine.length}` : '—'
  }
  const rate = (r: { done: number; of: number; pct: number } | null) =>
    r ? <span style={{ fontFamily: NUM, fontSize: 18, fontWeight: 400, color: rateColor(r.pct) }} title={`${r.done} of ${r.of}`}>{r.pct}%</span> : '—'

  if (!players.length) return <p style={{ fontSize: 12, color: '#9CA3AF' }}>No JV players yet. JV comes from the latest grade upload.</p>

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ ...head, textAlign: 'left', paddingLeft: 0 }}>PLAYER</th>
            <th style={head}>GPA</th><th style={head}>STATUS</th>
            <th style={head}>{since ? 'LIFTS · PAST WEEK' : 'LIFT COMPLETION'}</th>
            <th style={head}>LAST 4 WEEKS</th><th style={head}>DAYS LIFTED</th>
            <th style={head}>PRACTICES ATTENDED</th><th style={head}>LIFT SESSIONS ATTENDED</th>
          </tr>
        </thead>
        <tbody>
          {[...players].sort((a, b) => a.name.localeCompare(b.name)).map(p => {
            const grade = grades.get(p.id)
            const s = grade == null ? null : status(grade)
            return (
            <tr key={p.id} onClick={() => navigate(`/player/${p.id}`)} style={{ cursor: 'pointer' }}>
              <td style={{ ...cell, textAlign: 'left', paddingLeft: 0, fontWeight: 700 }}>{p.name}</td>
              <td style={{ ...cell, fontFamily: NUM, fontSize: 18, fontWeight: 400, color: grade == null ? '#9CA3AF' : grade >= 90 ? '#16A34A' : grade >= 85 ? '#EAB308' : '#DC2626' }}>{grade?.toFixed(2) ?? '—'}</td>
              <td style={cell}>{s ? <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 3, background: s.color, color: s.text, fontFamily: HDG, fontSize: 10, fontWeight: 700, letterSpacing: '0.04em' }}>{s.label}</span> : '—'}</td>
              <td style={cell}>{rate(completed.rateFor(p.id))}</td>
              <td style={cell}>{rate(recent.rateFor(p.id))}</td>
              <td style={cell}>{lifts.filter(l => l.player_id === p.id && l.date >= (since || daysBefore(today, 365))).length || '—'}</td>
              <td style={cell}>{attended(p.id, 'practice')}</td>
              <td style={cell}>{attended(p.id, 'lift')}</td>
            </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
