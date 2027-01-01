import { Fragment, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { getSeasonData } from '../lib/ludolytics/load'
import { SHOOTING_DRILLS } from '../lib/ludolytics/config'
import { filterSeasonInput, seasonsIn } from '../lib/ludolytics/season'
import type { SeasonInput } from '../lib/ludolytics/seasonData'
import { shortDay } from '../lib/strength'
import TrendChart from '../components/TrendChart'

const HDG = "'Oswald', sans-serif"
const NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const GREEN = '#16A34A', RED = '#DC2626', TEXT = '#111827', SUB = '#6B7280', MUTED = '#9CA3AF', BRAND = '#B20000', BORDER = '#E8E3D8'
const card: React.CSSProperties = { background: '#fff', border: `1px solid ${BORDER}`, borderRadius: 5, padding: '16px 20px', minWidth: 0 }
const title: React.CSSProperties = { fontFamily: HDG, fontSize: 15, fontWeight: 700, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }
const head: React.CSSProperties = { fontFamily: HDG, fontSize: 9, fontWeight: 400, letterSpacing: '0.08em', color: MUTED, padding: '0 0 6px 12px', borderBottom: `2px solid ${BORDER}`, textAlign: 'right', whiteSpace: 'nowrap' }
const cell: React.CSSProperties = { fontSize: 13, color: TEXT, padding: '9px 0 9px 12px', borderBottom: `1px solid ${BORDER}`, textAlign: 'right', whiteSpace: 'nowrap' }
const left: React.CSSProperties = { textAlign: 'left', paddingLeft: 0 }

const DRILLS: Record<string, { name: string; goal: number; about: string }> = {
  transition: { name: 'Transition Shooting', goal: 0.33, about: 'Threes made and attempted in the Transition drill' },
  thespian:   { name: 'Thespian',            goal: 0.33, about: 'Threes made and attempted in Thespian' },
  baylor:     { name: 'Baylor',              goal: 0.75, about: 'Makes out of 75' },
  ninetys:    { name: '90-Second Drill',     goal: 0.75, about: 'Makes out of 20' },
  ft:         { name: 'Free Throw Drill',    goal: 0.8,  about: 'Makes out of 20' },
}
const MIN_ATTEMPTS = 10 // fewer shots than this in Transition or Thespian is too few to rank

/** One player's result in one session. */
interface Line { pid: string; player: string; date: string; session: string; m: number; a: number; to: number }

function linesFor(input: SeasonInput, key: string): Line[] {
  const date = new Map(input.practices.map(p => [p.id, p.practice_date]))
  const names = new Map(input.roster.map(r => [r.player_id, r.name]))
  const out = new Map<string, Line>()
  const at = (pid: string, session: string) => {
    const k = `${pid}|${session}`
    if (!out.has(k)) out.set(k, { pid, player: names.get(pid) ?? '—', session, date: date.get(session)!, m: 0, a: 0, to: 0 })
    return out.get(k)!
  }
  const def = SHOOTING_DRILLS.find(d => d.key === key)
  if (def) {
    for (const d of input.drills) if (d.drill === key) { const l = at(d.player_id, d.practice_id); l.m += Number(d.makes); l.a += def.denominator! }
  } else {
    for (const e of input.events) {
      if (e.segment !== key) continue
      if (e.type === 'fg3') { const l = at(e.player_id, e.practice_id); l.a += 1; if (e.made) l.m += 1 }
      if (e.type === 'to') at(e.player_id, e.practice_id).to += 1
    }
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date))
}

const sum = (ls: Line[], f: (l: Line) => number) => ls.reduce((a, l) => a + f(l), 0)
const share = (ls: Line[]) => { const a = sum(ls, l => l.a); return a ? sum(ls, l => l.m) / a : null }
const pct = (v: number | null) => (v == null ? '—' : `${Math.round(v * 100)}%`)

const Arrow = ({ change }: { change: number | null }) =>
  change == null || Math.abs(change) <= 0.02 ? null
    : <span style={{ fontSize: 12, marginLeft: 3, color: change > 0 ? GREEN : RED }}>{change > 0 ? '▲' : '▼'}</span>

/** Everything about one shooting drill: team trend, player ranking and session log. */
export default function DrillPage() {
  const { key = '' } = useParams()
  const navigate = useNavigate()
  const drill = DRILLS[key]
  const fixed = SHOOTING_DRILLS.find(d => d.key === key)
  const [kind, setKind] = useState<'practice' | 'shootaround'>('practice')
  const [data, setData] = useState<{ kind: string; input: SeasonInput } | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState('')

  useEffect(() => {
    let current = true
    setError('')
    getSeasonData(kind).then(
      all => current && setData({ kind, input: filterSeasonInput(all, seasonsIn(all.practices.map(p => p.practice_date))[0] ?? '') }),
      e => current && setError(e.message))
    return () => { current = false }
  }, [kind])

  if (!drill) return <Navigate to="/practice" replace />

  const noun = kind === 'practice' ? 'practice' : 'shootaround'
  const lines = data?.kind === kind ? linesFor(data.input, key) : null
  const color = (v: number | null) => (v == null ? MUTED : v >= drill.goal ? GREEN : RED)

  const sessions = lines ? [...new Set(lines.map(l => l.session))]
    .map(id => {
      const ls = lines.filter(l => l.session === id)
      const best = [...ls].filter(l => l.a).sort((a, b) => b.m / b.a - a.m / a.a || b.m - a.m)[0]
      return { id, date: ls[0].date, ls, best, pct: share(ls) }
    })
    .filter(s => s.pct != null)
    .sort((a, b) => a.date.localeCompare(b.date)) : []

  const players = lines ? [...new Set(lines.map(l => l.pid))].map(pid => {
    const mine = lines.filter(l => l.pid === pid && l.a)
    const season = share(mine)
    const last = mine.at(-1)
    return {
      pid, mine, season, last, name: lines.find(l => l.pid === pid)!.player,
      made: sum(mine, l => l.m), taken: sum(mine, l => l.a), to: sum(lines.filter(l => l.pid === pid), l => l.to),
      best: mine.length ? Math.max(...mine.map(l => (fixed ? l.m : l.m / l.a))) : null,
      // Trend: the last three sessions against everything before them
      change: mine.length > 3 ? share(mine.slice(-3))! - share(mine.slice(0, -3))! : mine.length > 1 ? share(mine.slice(-1))! - share(mine.slice(0, -1))! : null,
      ranked: fixed ? mine.length > 0 : sum(mine, l => l.a) >= MIN_ATTEMPTS,
    }
  }).filter(p => p.taken || p.to)
    .sort((a, b) => Number(b.ranked) - Number(a.ranked) || (b.season ?? -1) - (a.season ?? -1) || b.made - a.made) : []

  const all = lines ?? []
  const team = share(all)
  const latest = sessions.at(-1)
  const earlier = all.filter(l => l.session !== latest?.id)
  const leader = players.find(p => p.ranked)
  const riser = [...players].filter(p => p.ranked && (p.change ?? 0) > 0.02).sort((a, b) => b.change! - a.change!)[0]

  const tiles = lines && sessions.length ? [
    { label: 'Season', value: pct(team), color: color(team), note: `${sum(all, l => l.m)}-${sum(all, l => l.a)} · goal ${pct(drill.goal)}` },
    { label: `Last ${noun}`, value: pct(latest!.pct), color: color(latest!.pct), note: shortDay(latest!.date), change: share(earlier) == null ? null : latest!.pct! - share(earlier)! },
    fixed
      ? { label: 'Average makes', value: (sum(all, l => l.m) / all.filter(l => l.a).length).toFixed(1), color: TEXT, note: `of ${fixed.denominator}` }
      : { label: 'Turnovers', value: String(sum(all, l => l.to)), color: TEXT, note: `${(sum(all, l => l.to) / all.length).toFixed(2)} per player` },
    { label: 'Top shooter', value: leader?.name ?? '—', color: TEXT, note: leader ? pct(leader.season) : `Needs ${MIN_ATTEMPTS} attempts` },
    { label: 'Most improved', value: riser?.name ?? '—', color: TEXT, note: riser ? `Up ${Math.round(riser.change! * 100)} points lately` : 'No one is up yet' },
  ] : []

  return (
    <div style={{ background: '#F5F0E8', minHeight: '100vh', padding: '12px 20px 32px', fontFamily: "'Instrument Sans', sans-serif", display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Link to="/practice" style={{ fontFamily: HDG, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', color: BRAND, textDecoration: 'none' }}>‹ Practice</Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: NUM, fontWeight: 900, fontSize: 'clamp(40px, 5vw, 60px)', color: BRAND, textTransform: 'uppercase', lineHeight: 1, margin: 0 }}>{drill.name}</h1>
          <div style={{ fontSize: 11, color: SUB, marginTop: 4 }}>{drill.about} · this season</div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {Object.entries(DRILLS).map(([k, d]) => (
            <button key={k} onClick={() => { setOpen(''); navigate(`/practice/drill/${k}`, { replace: true }) }} aria-pressed={k === key}
              style={{ fontFamily: HDG, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '5px 12px', borderRadius: 3, cursor: 'pointer',
                border: `1px solid ${k === key ? BRAND : BORDER}`, background: k === key ? BRAND : '#fff', color: k === key ? '#fff' : SUB }}>{d.name}</button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        {(['practice', 'shootaround'] as const).map(k => (
          <button key={k} onClick={() => { setOpen(''); setKind(k) }} aria-pressed={k === kind}
            style={{ fontFamily: HDG, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '5px 12px', borderRadius: 3, cursor: 'pointer',
              border: `1px solid ${k === kind ? '#3C0019' : BORDER}`, background: k === kind ? '#3C0019' : '#fff', color: k === kind ? '#fff' : SUB }}>{k}s</button>
        ))}
      </div>

      {error ? <div style={{ ...card, color: RED, fontSize: 13 }}>{error}</div>
        : !lines ? <p style={{ fontSize: 13, color: SUB }}>Loading…</p>
        : !sessions.length ? <div style={{ ...card, color: SUB, fontSize: 13 }}>Nothing recorded for {drill.name} in {noun}s this season.</div>
        : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
              {tiles.map(t => (
                <div key={t.label} style={{ ...card, padding: '12px 14px' }}>
                  <div style={{ fontFamily: HDG, fontSize: 9, letterSpacing: '0.12em', color: MUTED, textTransform: 'uppercase' }}>{t.label}</div>
                  <div style={{ fontFamily: NUM, fontWeight: 900, fontSize: 28, lineHeight: 1.15, color: t.color }}>{t.value}{'change' in t && <Arrow change={t.change!} />}</div>
                  <div style={{ fontSize: 10, color: MUTED }}>{t.note}</div>
                </div>
              ))}
            </div>

            <div style={card}>
              <div style={title}>Team trend · make % by {noun}</div>
              <TrendChart digits={0} height={180} points={sessions.map(s => ({ label: shortDay(s.date), value: s.pct! * 100 }))} />
            </div>

            <div style={{ ...card, overflowX: 'auto' }}>
              <div style={title}>Player ranking</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ ...head, ...left }}>RANK</th><th style={{ ...head, textAlign: 'left' }}>PLAYER</th>
                    <th style={head}>MAKE %</th><th style={head}>MADE-ATT</th>
                    {fixed ? <th style={head}>AVG MAKES</th> : <th style={head}>TURNOVERS</th>}
                    <th style={head}>BEST</th><th style={head}>LAST</th><th style={head}>SESSIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p, i) => (
                    <Fragment key={p.pid}>
                      <tr onClick={() => setOpen(open === p.pid ? '' : p.pid)} style={{ cursor: 'pointer', background: open === p.pid ? '#FBF9F4' : undefined }}>
                        <td style={{ ...cell, ...left, fontFamily: NUM, fontSize: 18, fontWeight: 900, color: p.ranked && i < 3 ? BRAND : MUTED }}>{p.ranked ? i + 1 : '—'}</td>
                        <td style={{ ...cell, textAlign: 'left', fontWeight: 700 }}>{p.name} <span style={{ color: MUTED }}>{open === p.pid ? '▾' : '›'}</span></td>
                        <td style={{ ...cell, fontFamily: NUM, fontSize: 18, fontWeight: 900, color: color(p.season) }}>{pct(p.season)}<Arrow change={p.change} /></td>
                        <td style={{ ...cell, color: SUB }}>{p.made}-{p.taken}</td>
                        <td style={cell}>{fixed ? (p.mine.length ? (p.made / p.mine.length).toFixed(1) : '—') : p.to}</td>
                        <td style={cell}>{p.best == null ? '—' : fixed ? p.best : pct(p.best)}</td>
                        <td style={cell}>{p.last ? <>{fixed ? p.last.m : `${p.last.m}-${p.last.a}`} <span style={{ color: MUTED, fontSize: 10 }}>{shortDay(p.last.date)}</span></> : '—'}</td>
                        <td style={cell}>{p.mine.length}</td>
                      </tr>
                      {open === p.pid && (
                        <tr>
                          <td colSpan={8} style={{ padding: '10px 0 14px', borderBottom: `1px solid ${BORDER}` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, color: SUB, marginBottom: 6 }}>
                              <span>{p.name}: {fixed ? 'makes' : 'make %'} by {noun}</span>
                              <button type="button" onClick={() => navigate(`/player/${p.pid}`)} style={{ background: 'none', border: 'none', color: BRAND, cursor: 'pointer', fontFamily: HDG, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Full profile ›</button>
                            </div>
                            {p.mine.length ? <TrendChart digits={0} height={130} points={p.mine.map(l => ({ label: shortDay(l.date), value: fixed ? l.m : l.m / l.a * 100, note: fixed ? undefined : `${l.m}-${l.a}` }))} /> : <div style={{ fontSize: 12, color: MUTED }}>No shots recorded.</div>}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
              <p style={{ fontSize: 10, color: MUTED, margin: '8px 0 0' }}>
                Ranked by make percentage{fixed ? '' : `, with at least ${MIN_ATTEMPTS} attempts`}. Arrow: recent sessions against earlier ones. Click a player for their trend.
              </p>
            </div>

            <div style={{ ...card, overflowX: 'auto' }}>
              <div style={title}>{noun} log</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={{ ...head, ...left }}>DATE</th><th style={head}>SHOOTERS</th><th style={head}>MADE-ATT</th><th style={head}>TEAM %</th><th style={head}>BEST SHOOTER</th></tr></thead>
                <tbody>
                  {[...sessions].reverse().map(s => (
                    <tr key={s.id}>
                      <td style={{ ...cell, ...left, fontWeight: 700 }}>{new Date(s.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</td>
                      <td style={cell}>{s.ls.filter(l => l.a).length}</td>
                      <td style={{ ...cell, color: SUB }}>{sum(s.ls, l => l.m)}-{sum(s.ls, l => l.a)}</td>
                      <td style={{ ...cell, fontFamily: NUM, fontSize: 17, fontWeight: 900, color: color(s.pct) }}>{pct(s.pct)}</td>
                      <td style={cell}>{s.best ? `${s.best.player} · ${s.best.m}-${s.best.a}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
    </div>
  )
}
