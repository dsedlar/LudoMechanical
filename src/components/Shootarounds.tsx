import { useEffect, useState } from 'react'
import { getSeasonData } from '../lib/ludolytics/load'
import { SHOOTING_DRILLS } from '../lib/ludolytics/config'
import { filterSeasonInput, seasonsIn } from '../lib/ludolytics/season'
import type { SeasonInput } from '../lib/ludolytics/seasonData'

const HDG = "'Oswald', sans-serif"
const NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const GREEN = '#16A34A', RED = '#DC2626', TEXT = '#111827', MUTED = '#9CA3AF', BRAND = '#B20000', BORDER = '#E8E3D8'
const head: React.CSSProperties = { fontFamily: HDG, fontSize: 9, fontWeight: 400, letterSpacing: '0.08em', color: MUTED, padding: '0 4px 6px', borderBottom: `2px solid ${BORDER}`, textAlign: 'center', whiteSpace: 'nowrap' }
const cell: React.CSSProperties = { fontSize: 12, color: TEXT, padding: '7px 4px', borderBottom: `1px solid ${BORDER}`, textAlign: 'center', whiteSpace: 'nowrap' }

const SHOTS = [
  { key: 'transition', label: 'Transition 3s', goal: 0.33 },
  { key: 'thespian', label: 'Thespian 3s', goal: 0.33 },
  { key: 'baylor', label: 'Baylor', goal: 0.75 },
  { key: 'ninetys', label: '90-Second', goal: 0.75 },
  { key: 'ft', label: 'Free Throw Drill', goal: 0.8 },
]

type Line = { m: number; a: number }
const pct = (l: Line) => (l.a ? `${Math.round(l.m / l.a * 100)}%` : '—')
const day = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
const add = (ls: Line[]) => ls.reduce((t, l) => ({ m: t.m + l.m, a: t.a + l.a }), { m: 0, a: 0 })

/** Makes and attempts for one shootaround, for the team or one player. */
function lines(input: SeasonInput, id: string, playerId?: string): Record<string, Line> {
  const mine = <T extends { practice_id: string; player_id: string }>(r: T) => r.practice_id === id && (!playerId || r.player_id === playerId)
  const events = input.events.filter(mine)
  const drills = input.drills.filter(mine)
  return Object.fromEntries(SHOTS.map(({ key }) => {
    const def = SHOOTING_DRILLS.find(d => d.key === key)
    if (def) {
      const done = drills.filter(d => d.drill === key)
      return [key, { m: done.reduce((t, d) => t + Number(d.makes), 0), a: done.length * def.denominator! }]
    }
    const shots = events.filter(e => e.segment === key && e.type === 'fg3')
    return [key, { m: shots.filter(e => e.made).length, a: shots.length }]
  }))
}

/** Shootaround shooting, kept apart from practice stats. With `playerId`, that player's own. */
export default function Shootarounds({ playerId }: { playerId?: string }) {
  const [input, setInput] = useState<SeasonInput | null>(null)
  const [error, setError] = useState('')
  const [sortBy, setSortBy] = useState('all')
  useEffect(() => {
    getSeasonData('shootaround').then(
      all => setInput(filterSeasonInput(all, seasonsIn(all.practices.map(p => p.practice_date))[0] ?? '')),
      e => setError(e.message))
  }, [])

  const heading = <div style={{ fontFamily: HDG, fontSize: 13, fontWeight: 700, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Shootarounds · Season</div>
  const note = (text: string) => <div>{heading}<p style={{ fontSize: 12, color: MUTED, margin: 0 }}>{text}</p></div>
  if (error) return note(error)
  if (!input) return note('Loading…')

  // Newest first; a player's list holds only the shootarounds they shot in
  const sessions = [...input.practices].reverse()
    .map(p => ({ id: p.id, date: p.practice_date, lines: lines(input, p.id, playerId) }))
    .filter(s => Object.values(s.lines).some(l => l.a))
  if (!sessions.length) return note('No shootaround shooting recorded yet.')

  const totals = SHOTS.map(s => ({ ...s, total: add(sessions.map(x => x.lines[s.key])) })).filter(s => s.total.a)

  // Team view only: every player who shot, best first in the chosen column
  const names = new Map(input.roster.map(r => [r.player_id, r.name]))
  const score = (l: Line) => (l.a ? l.m / l.a : -1)
  const ranking = playerId ? [] : [...names].map(([id, name]) => {
    const each = input.practices.map(p => lines(input, p.id, id))
    const by: Record<string, Line> = Object.fromEntries(totals.map(s => [s.key, add(each.map(x => x[s.key]))]))
    by.all = add(Object.values(by))
    return { id, name, by }
  }).filter(r => r.by.all.a)
    .sort((a, b) => score(b.by[sortBy]) - score(a.by[sortBy]) || b.by[sortBy].a - a.by[sortBy].a)
  const columns = [{ key: 'all', label: 'Overall', goal: null as number | null }, ...totals]

  return (
    <div>
      {heading}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, marginBottom: 12 }}>
        {totals.map(s => {
          const share = s.total.m / s.total.a
          // Trend: the latest shootaround with this shot against the season
          const last = sessions.find(x => x.lines[s.key].a)!.lines[s.key]
          const change = last.m / last.a - share
          return (
            <div key={s.key} style={{ border: `1px solid ${BORDER}`, borderRadius: 4, padding: '10px 12px', textAlign: 'center' }}>
              <div style={{ fontFamily: HDG, fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.1em' }}>{s.label}</div>
              <div style={{ fontFamily: NUM, fontWeight: 900, fontSize: 26, color: share >= s.goal ? GREEN : RED }}>
                {pct(s.total)}
                {Math.abs(change) > 0.02 && <span style={{ fontSize: 12, marginLeft: 3, color: change > 0 ? GREEN : RED }}>{change > 0 ? '▲' : '▼'}</span>}
              </div>
              <div style={{ fontSize: 10, color: MUTED }}>{s.total.m}-{s.total.a}</div>
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <div style={{ flex: '1 1 420px', minWidth: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...head, textAlign: 'left', paddingLeft: 0 }}>DATE</th>
              {totals.map(s => <th key={s.key} style={head}>{s.label.toUpperCase()}</th>)}
            </tr>
          </thead>
          <tbody>
            {sessions.map(x => (
              <tr key={x.id}>
                <td style={{ ...cell, textAlign: 'left', paddingLeft: 0, fontWeight: 700 }}>{day(x.date)}</td>
                {totals.map(s => {
                  const l = x.lines[s.key]
                  return <td key={s.key} style={cell}>{l.a ? <>{pct(l)} <span style={{ color: MUTED, fontSize: 10 }}>{l.m}-{l.a}</span></> : '—'}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ranking.length > 0 && (
        <div style={{ flex: '1 1 420px', minWidth: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...head, textAlign: 'left', paddingLeft: 0 }}>PLAYER RANKING</th>
                {columns.map(c => (
                  <th key={c.key} style={head}>
                    <button type="button" onClick={() => setSortBy(c.key)} aria-pressed={sortBy === c.key}
                      style={{ font: 'inherit', letterSpacing: 'inherit', textTransform: 'uppercase', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: sortBy === c.key ? BRAND : MUTED }}>
                      {c.label}{sortBy === c.key && ' ▼'}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ranking.map((r, i) => (
                <tr key={r.id}>
                  <td style={{ ...cell, textAlign: 'left', paddingLeft: 0, fontWeight: 700 }}><span style={{ color: MUTED, fontWeight: 400, display: 'inline-block', width: 18 }}>{r.by[sortBy].a ? i + 1 : ''}</span>{r.name}</td>
                  {columns.map(c => {
                    const l = r.by[c.key]
                    return <td key={c.key} title={l.a ? `${l.m}-${l.a}` : undefined} style={{ ...cell, color: !l.a ? MUTED : c.goal == null ? TEXT : l.m / l.a >= c.goal ? GREEN : RED }}>{pct(l)}</td>
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
      <p style={{ fontSize: 10, color: MUTED, margin: '8px 0 0' }}>
        Not counted in practice stats or records. Arrow: latest shootaround against the season.
        {ranking.length > 0 && ' Overall is all makes over all attempts. Tap a column to rank by it.'}
      </p>
    </div>
  )
}
