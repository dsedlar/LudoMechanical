import { useEffect, useState } from 'react'
import { selectAll } from '../lib/ludolytics/load'
import { COACHES } from '../lib/ludolytics/config'
import type { SeasonInput, TeamRecord } from '../lib/ludolytics/seasonData'

const HDG = "'Oswald', sans-serif"
const NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const GREEN = '#16A34A', RED = '#DC2626', TEXT = '#111827', MUTED = '#9CA3AF', BRAND = '#B20000'
const head: React.CSSProperties = { fontFamily: HDG, fontSize: 9, fontWeight: 400, letterSpacing: '0.08em', color: MUTED, padding: '0 0 6px 8px', borderBottom: '2px solid #E8E3D8', textAlign: 'right' }
const cell: React.CSSProperties = { fontFamily: NUM, fontSize: 18, fontWeight: 400, color: TEXT, padding: '7px 0 7px 8px', borderBottom: '1px solid #E8E3D8', textAlign: 'right', whiteSpace: 'nowrap' }

interface Shot { coach_key: string; practice_id: string | null; made: boolean }

const Arrow = ({ up }: { up: boolean }) => <span style={{ fontSize: 11, marginLeft: 3, color: up ? GREEN : RED }}>{up ? '▲' : '▼'}</span>

/** Coaches' 3-point shooting and team records, worked out like the Coaches screen in the practice app. */
export default function CoachStats({ input, teams }: { input: SeasonInput; teams: TeamRecord[] }) {
  const [shots, setShots] = useState<Shot[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    selectAll<Shot>('coach_shots', 'id, coach_key, practice_id, made').then(setShots, e => setError(e.message))
  }, [])

  const dateOf = new Map(input.practices.map(p => [p.id, p.practice_date]))
  const rows = COACHES.map(c => {
    const mine = (shots ?? []).filter(s => s.coach_key === c.key && dateOf.has(s.practice_id ?? ''))
    const made = mine.filter(s => s.made).length
    const pct = mine.length ? made / mine.length : null
    // Trend: the latest day they shot against their season percentage
    const last = mine.reduce((max, s) => { const d = dateOf.get(s.practice_id!)!; return d > max ? d : max }, '')
    const latest = mine.filter(s => dateOf.get(s.practice_id!) === last)
    const change = pct == null ? 0 : latest.filter(s => s.made).length / latest.length - pct
    const team = teams.find(t => t.name === c.team)
    return { ...c, made, att: mine.length, pct, change, team, w: team?.w ?? 0, l: team?.l ?? 0 }
  })

  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ fontFamily: HDG, fontSize: 13, fontWeight: 700, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Coaches · Season</div>
      {error ? <p style={{ fontSize: 12, color: RED }}>{error}</p> : !shots ? <p style={{ fontSize: 12, color: MUTED }}>Loading…</p> : (
        <>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...head, textAlign: 'left', paddingLeft: 0 }}>COACH</th>
                <th style={head}>RECORD</th><th style={head}>STREAK</th><th style={head}>3FG</th><th style={{ ...head, textAlign: 'center' }}>3FG%</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key}>
                  <td style={{ ...cell, textAlign: 'left', paddingLeft: 0, fontFamily: HDG, fontSize: 13, fontWeight: 700 }}>
                    {r.name}
                    <div style={{ fontSize: 9, fontWeight: 400, letterSpacing: '0.08em', color: MUTED, textTransform: 'uppercase' }}>{r.team?.name ?? COACHES.find(c => c.key === r.key)!.team}</div>
                  </td>
                  <td style={{ ...cell, color: r.w > r.l ? GREEN : r.l > r.w ? RED : TEXT }}>{r.w}-{r.l}</td>
                  <td style={cell}>{r.team?.streakType ? <>{r.team.streakType}{r.team.streakCount}<Arrow up={r.team.streakType === 'W'} /></> : '—'}</td>
                  <td style={{ ...cell, color: MUTED, fontSize: 14 }}>{r.att ? `${r.made}-${r.att}` : '—'}</td>
                  <td style={{ ...cell, textAlign: 'center', color: r.pct == null ? MUTED : r.pct >= 0.33 ? GREEN : RED }}>
                    {r.pct == null ? '—' : `${Math.round(r.pct * 100)}%`}
                    {r.pct != null && (Math.abs(r.change) < 0.001
                      ? <span style={{ fontSize: 11, marginLeft: 3, color: MUTED }}>▶</span>
                      : <Arrow up={r.change > 0} />)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ fontSize: 10, color: MUTED, margin: '8px 0 0' }}>
            Coaches share their team's record. 3FG arrow: latest day shooting against the season. Streak arrow: winning or losing.
          </p>
        </>
      )}
    </div>
  )
}
