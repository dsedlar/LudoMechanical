import { useState } from 'react'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000',
  border: '#E8E3D8', phaseBg: '#EDE8DB',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

type Filter = 'ALL' | 'VARSITY' | 'JV'
type Day = 'm' | 'x' | 'o' // made · missed · off-day

const WEEK_HEADERS = ['M','T','W','T','F','S','S','M','T','W','T','F','S','S']

const PLAYERS = [
  { num: '23', team: 'Varsity', makes: 5040, streak: 23,  best: 23, thisWeek: 410,  pace: 'tier'   as const, last: 'Today',      days: ['m','m','m','m','m','o','m','m','m','m','m','m','o','m'] as Day[] },
  { num: '07', team: 'Varsity', makes: 2560, streak: 14,  best: 14, thisWeek: 240,  pace: 'behind' as const, last: 'Today',      days: ['m','m','m','m','m','o','m','m','m','m','m','m','o','m'] as Day[] },
  { num: '11', team: 'Varsity', makes: 4410, streak: 12,  best: 19, thisWeek: 380,  pace: 'on'     as const, last: 'Yesterday',  days: ['x','m','m','m','m','o','m','m','m','m','m','m','o','m'] as Day[] },
  { num: '03', team: 'Varsity', makes: 3820, streak: 9,   best: 14, thisWeek: 290,  pace: 'on'     as const, last: 'Today',      days: ['x','x','m','x','m','o','m','m','m','m','m','x','o','m'] as Day[] },
  { num: '01', team: 'Varsity', makes: 3300, streak: 6,   best: 11, thisWeek: 260,  pace: 'on'     as const, last: 'Yesterday',  days: ['x','x','x','x','m','o','m','x','m','m','m','m','o','m'] as Day[] },
  { num: '27', team: 'JV',      makes: 2210, streak: 4,   best: 9,  thisWeek: 220,  pace: 'behind' as const, last: 'Yesterday',  days: ['x','x','m','x','x','o','m','x','x','m','m','m','o','m'] as Day[] },
  { num: '14', team: 'Varsity', makes: 2610, streak: 0,   best: 8,  thisWeek: 180,  pace: 'on'     as const, last: '2 days ago', days: ['m','x','x','x','m','o','x','m','x','m','x','x','o','x'] as Day[] },
  { num: '05', team: 'Varsity', makes: 1950, streak: 0,   best: 6,  thisWeek: 60,   pace: 'behind' as const, last: '6 days ago', days: ['x','x','x','m','x','o','x','x','x','x','x','m','o','x'] as Day[] },
  { num: '31', team: 'JV',      makes: 1180, streak: 0,   best: 5,  thisWeek: 140,  pace: 'behind' as const, last: '3 days ago', days: ['x','x','x','x','x','o','x','x','m','x','x','x','o','x'] as Day[] },
  { num: '18', team: 'JV',      makes: 640,  streak: 0,   best: 4,  thisWeek: 0,    pace: 'behind' as const, last: '9 days ago', days: ['x','x','x','x','x','o','x','x','x','x','x','x','o','x'] as Day[] },
]

const WEEKLY = [
  { week: 'Oct 5',  makes: 1820 },
  { week: 'Oct 12', makes: 2140 },
  { week: 'Oct 19', makes: 2460 },
  { week: 'Oct 26', makes: 2310 },
  { week: 'Nov 2',  makes: 2050 },
  { week: 'Nov 9',  makes: 2720 },
  { week: 'Nov 16', makes: 2980 },
  { week: 'Nov 23', makes: 3420, current: true },
]

const MILESTONES = [
  { player: 'Player 23', milestone: 'reached the 5K tier',  date: 'Nov 27' },
  { player: 'Player 07', milestone: 'reached the 2.5K tier', date: 'Nov 26' },
  { player: 'Player 14', milestone: 'reached the 2.5K tier', date: 'Nov 24' },
  { player: 'Player 31', milestone: 'reached the 1K tier',   date: 'Nov 22' },
]

const INACTIVE = [
  { player: 'Player 18', team: 'JV',      days: 9 },
  { player: 'Player 05', team: 'Varsity',  days: 6 },
  { player: 'Player 35', team: 'JV',      days: 5 },
]

const ZONE_BREAKDOWN = [
  { zone: 'Corner 3s',         pct: 24, made: '41%' },
  { zone: 'Wing and top 3s',   pct: 29, made: '37%' },
  { zone: 'Mid-range',         pct: 21, made: '46%' },
  { zone: 'Free throws',       pct: 18, made: '76%' },
  { zone: 'Finishing at rim',  pct:  8, made: '62%' },
]

function paceBadge(pace: 'tier' | 'on' | 'behind') {
  if (pace === 'tier')   return { label: '5K tier', bg: C.brand,    text: '#fff'     }
  if (pace === 'on')     return { label: 'On pace', bg: C.brand,    text: '#fff'     }
  return                        { label: 'Behind',  bg: '#B45309',  text: '#fff'     }
}

function TierBar({ makes, goal = 5000 }: { makes: number; goal?: number }) {
  const pct = Math.min(makes / goal * 100, 100)
  const tier1 = 1000 / goal * 100
  const tier2 = 2500 / goal * 100

  const barColor = makes >= goal ? '#16A34A'
                 : makes >= 2500 ? C.brand
                 : makes >= 1000 ? '#B45309'
                 : '#6B7280'

  return (
    <div style={{ position: 'relative', height: 8, background: C.phaseBg, borderRadius: 4, minWidth: 120 }}>
      <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: `${pct}%`, background: barColor, borderRadius: 4, transition: 'width 0.4s' }} />
      {[tier1, tier2].map((p, i) => (
        <div key={i} style={{ position: 'absolute', left: `${p}%`, top: -2, width: 2, height: 12, background: C.text, borderRadius: 1, opacity: 0.4 }} />
      ))}
    </div>
  )
}

export default function ArcClubPage() {
  const [filter, setFilter] = useState<Filter>('ALL')

  const players = PLAYERS.filter(p => filter === 'ALL' || p.team.toUpperCase() === filter)
  const totalMakes = players.reduce((s, p) => s + p.makes, 0)
  const onPace     = players.filter(p => p.pace !== 'behind').length
  const behind     = players.filter(p => p.pace === 'behind').length
  const activeStrk = players.filter(p => p.streak >= 7).length
  const thisWeekTotal = players.reduce((s, p) => s + p.thisWeek, 0)
  const tierPlayers   = players.filter(p => p.makes >= 5000).length
  const maxWeekly     = Math.max(...WEEKLY.map(w => w.makes))

  return (
    <div style={{ background: C.cream, minHeight: '100vh', padding: '20px 24px', fontFamily: 'var(--font-grotesque)' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 4 }}>
            Ludo Arc · Every phase, all year · Makes outside of practice
          </div>
          <h1 style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 36, color: C.brand, letterSpacing: '0.03em', textTransform: 'uppercase', lineHeight: 1, margin: 0 }}>
            The Arc Club
          </h1>
          <p style={{ fontStyle: 'italic', fontSize: 13, color: C.sub, marginTop: 4 }}>
            Build the habit, one make at a time. Shooters are made when nobody is watching.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
          {(['ALL','VARSITY','JV'] as Filter[]).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              style={{
                padding: '5px 14px', borderRadius: 4, fontSize: 11, fontFamily: HDG_FONT, fontWeight: 700,
                letterSpacing: '0.08em', border: 'none', cursor: 'pointer',
                background: filter === f ? C.brand : C.phaseBg,
                color: filter === f ? '#fff' : C.sub,
              }}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* ── KPI Tiles ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr 1fr', gap: 10, marginBottom: 20 }}>
        {/* Big program makes tile */}
        <div style={{ background: C.brand, borderRadius: 5, padding: '14px 16px', color: '#fff' }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.8, marginBottom: 4 }}>Program Makes</div>
          <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 32, lineHeight: 1 }}>{totalMakes.toLocaleString()}</div>
          <div style={{ fontSize: 10, opacity: 0.7, marginTop: 4 }}>this phase</div>
        </div>

        {[
          { label: '5K Tier',              value: tierPlayers,   sub: 'reached the 5K tier' },
          { label: 'On Pace',              value: onPace,        sub: `of ${players.length} players` },
          { label: 'Behind Pace',          value: behind,        sub: 'shows on parent page' },
          { label: 'Makes This Week',      value: thisWeekTotal.toLocaleString(), arrow: true, sub: 'vs prior week' },
          { label: 'Active Streaks 7+ Days', value: activeStrk, sub: `of ${players.length} players` },
        ].map((tile) => (
          <div key={tile.label} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px' }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.muted, marginBottom: 4 }}>{tile.label}</div>
            <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 28, color: C.text, lineHeight: 1 }}>
              {tile.value}
              {tile.arrow && <span style={{ fontSize: 13, marginLeft: 4, color: '#16A34A' }}>▲</span>}
            </div>
            <div style={{ fontSize: 10, color: C.muted, marginTop: 4 }}>{tile.sub}</div>
          </div>
        ))}
      </div>

      {/* ── Habit Board ── */}
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', borderBottom: `1px solid ${C.border}` }}>
          <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Habit Board</span>
          <span style={{ fontSize: 11, color: C.muted }}>Show up every day; the makes take care of themselves · a day counts with 50+ makes</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 0 }}>
          {/* Streak Stats */}
          <div style={{ padding: '14px 16px', borderRight: `1px solid ${C.border}` }}>
            <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Streak Stats</div>
            {[
              { label: 'Longest active',         value: '23 days', note: 'Player 23' },
              { label: 'Season best',            value: '23 days', note: 'Player 23' },
              { label: 'Shot 5+ days this week', value: '4 of 10', note: 'players' },
              { label: 'Team shooting days',     value: '78%',     note: 'of possible days this month' },
            ].map(s => (
              <div key={s.label} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 10, color: C.muted }}>{s.label}</div>
                <div style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 15, color: C.text }}>{s.value}</div>
                <div style={{ fontSize: 9, color: C.muted }}>{s.note}</div>
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                  <th style={{ textAlign: 'left', padding: '8px 12px', fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', fontWeight: 700 }}>PLAYER</th>
                  {WEEK_HEADERS.map((d, i) => (
                    <th key={i} style={{ textAlign: 'center', padding: '8px 3px', fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.06em', fontWeight: 700, width: 20 }}>{d}</th>
                  ))}
                  <th style={{ textAlign: 'right', padding: '8px 12px', fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', fontWeight: 700 }}>STREAK</th>
                  <th style={{ textAlign: 'right', padding: '8px 12px', fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', fontWeight: 700 }}>BEST</th>
                </tr>
              </thead>
              <tbody>
                {players.map(p => (
                  <tr key={p.num} style={{ borderBottom: `1px solid ${C.border}` }}>
                    <td style={{ padding: '8px 12px', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: C.brand }}>
                      Player {p.num}
                    </td>
                    {p.days.map((d, i) => (
                      <td key={i} style={{ textAlign: 'center', padding: '8px 3px' }}>
                        <div style={{
                          width: 14, height: 14, borderRadius: 2, margin: '0 auto',
                          background: d === 'm' ? '#5C0C0C' : d === 'o' ? '#16A34A33' : C.phaseBg,
                          border: d === 'o' ? '1px solid #16A34A55' : d === 'x' ? `1px solid ${C.border}` : 'none',
                        }} />
                      </td>
                    ))}
                    <td style={{ textAlign: 'right', padding: '8px 12px', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: p.streak > 0 ? C.text : C.muted }}>
                      {p.streak > 0 ? `${p.streak} days` : '0'}
                    </td>
                    <td style={{ textAlign: 'right', padding: '8px 12px', fontFamily: NUM_FONT, fontSize: 13, color: C.muted }}>
                      {p.best} days
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Legend */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '8px 12px', borderTop: `1px solid ${C.border}` }}>
              {[
                { color: '#5C0C0C', label: 'Shot 50+ makes' },
                { color: C.phaseBg, label: 'Missed day', border: `1px solid ${C.border}` },
                { color: '#16A34A33', label: 'Team off day, does not break a streak', border: '1px solid #16A34A55' },
              ].map(l => (
                <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: l.color, border: l.border }} />
                  <span style={{ fontSize: 9, color: C.muted }}>{ l.label }</span>
                </div>
              ))}
              <span style={{ fontSize: 9, color: C.muted, marginLeft: 'auto' }}>Nov 16 to Nov 29</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Leaderboard ── */}
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', borderBottom: `1px solid ${C.border}` }}>
          <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Leaderboard</span>
          <span style={{ fontSize: 11, color: C.muted }}>Season makes · tiers at 1K, 2.5K and 5K · pace line = this phase's goal</span>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${C.border}` }}>
              {['#','PLAYER','TEAM','PROGRESS THROUGH THE TIERS','MAKES','STREAK','THIS WEEK','PACE','LAST SESSION'].map((h, i) => (
                <th key={h} style={{
                  padding: '8px 12px', textAlign: i < 3 || i === 8 ? 'left' : 'center',
                  fontFamily: HDG_FONT, fontSize: 9, color: C.muted, letterSpacing: '0.08em', fontWeight: 700,
                }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players
              .slice()
              .sort((a, b) => b.makes - a.makes)
              .map((p, i) => {
                const badge = paceBadge(p.pace)
                return (
                  <tr key={p.num} style={{ borderBottom: `1px solid ${C.border}` }}>
                    <td style={{ padding: '10px 12px', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: C.muted, width: 28 }}>{i + 1}</td>
                    <td style={{ padding: '10px 12px', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: C.brand }}>Player {p.num}</td>
                    <td style={{ padding: '10px 12px', fontSize: 11, color: C.sub }}>{p.team}</td>
                    <td style={{ padding: '10px 24px 10px 12px', width: 240 }}>
                      <TierBar makes={p.makes} />
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: C.text }}>{p.makes.toLocaleString()}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: 12, color: p.streak > 0 ? C.text : C.muted }}>
                      {p.streak > 0 ? `${p.streak} days` : 'None'}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center', fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: '#16A34A' }}>
                      {p.thisWeek > 0 ? `+${p.thisWeek}` : '+0'}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                      <span style={{ padding: '3px 8px', borderRadius: 3, fontSize: 10, fontFamily: HDG_FONT, fontWeight: 700, background: badge.bg, color: badge.text }}>
                        {badge.label}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: 11, color: C.sub }}>{p.last}</td>
                  </tr>
                )
              })}
          </tbody>
        </table>

        {/* Bar legend */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '8px 12px', borderTop: `1px solid ${C.border}` }}>
          <span style={{ fontSize: 9, color: C.muted }}>| Where he should be today</span>
          {[
            { color: C.brand,   label: '5K tier reached' },
            { color: C.brand,   label: 'On pace' },
            { color: '#B45309', label: 'Behind pace' },
          ].map(l => (
            <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: l.color }} />
              <span style={{ fontSize: 9, color: C.muted }}>{l.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Bottom Row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16, marginBottom: 16 }}>
        {/* Weekly Chart */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px' }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 14 }}>
            Program Makes by Week
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 120 }}>
            {WEEKLY.map(w => {
              const h = Math.round((w.makes / maxWeekly) * 100)
              return (
                <div key={w.week} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 10, color: w.current ? C.brand : C.sub }}>{w.makes.toLocaleString()}</span>
                  <div style={{ width: '100%', height: `${h}%`, background: w.current ? C.brand : '#E2D9CE', borderRadius: '3px 3px 0 0' }} />
                  <span style={{ fontSize: 8, color: C.muted, whiteSpace: 'nowrap' }}>{w.week}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Milestones */}
        <div style={{ background: '#1A0A0A', borderRadius: 5, padding: '14px 16px' }}>
          <div style={{ fontSize: 9, fontFamily: HDG_FONT, color: '#9CA3AF', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 2 }}>#BeLikeMitch · Milestones</div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: '#fff', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>Recent Milestones</div>
          {MILESTONES.map(m => (
            <div key={m.player + m.date} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <div>
                <div style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: '#fff' }}>{m.player}</div>
                <div style={{ fontSize: 11, color: '#9CA3AF' }}>{m.milestone}</div>
              </div>
              <div style={{ fontSize: 11, color: '#6B7280', whiteSpace: 'nowrap', marginLeft: 12, marginTop: 2 }}>{m.date}</div>
            </div>
          ))}
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #2D1A1A', fontSize: 10, color: '#6B7280', lineHeight: 1.5 }}>
            Sent automatically to the parent page, Locker Room Wall and the Ludo Mechanical Minute.
          </div>
        </div>
      </div>

      {/* ── Stats Row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
        {/* Where makes come from */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px' }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 2 }}>Where the Makes Come From</div>
          <div style={{ fontSize: 10, color: C.muted, marginBottom: 12 }}>Program, this phase · Ludo Arc zones</div>
          {ZONE_BREAKDOWN.map(z => (
            <div key={z.zone} style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                <span style={{ fontSize: 11, color: C.text }}>{z.zone}</span>
                <span style={{ fontSize: 11, color: C.muted, fontFamily: NUM_FONT, fontWeight: 600 }}>{z.pct}% of makes · {z.made} made</span>
              </div>
              <div style={{ height: 4, background: C.phaseBg, borderRadius: 2 }}>
                <div style={{ height: '100%', width: `${z.pct * 3}%`, background: C.brand, borderRadius: 2 }} />
              </div>
            </div>
          ))}
        </div>

        {/* How they get shots up */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px' }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 12 }}>How They Get Shots Up</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
            {[
              { label: 'Ludo Arc Solo',   value: '58%', sub: 'of makes' },
              { label: 'The Gun',         value: '31%', sub: 'of makes' },
              { label: 'AM Skill Sessions', value: '11%', sub: 'of makes' },
              { label: 'Sessions This Week', value: '96', sub: 'avg 36 makes each' },
            ].map(s => (
              <div key={s.label} style={{ background: C.phaseBg, borderRadius: 4, padding: '10px 12px' }}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>{s.label}</div>
                <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 24, color: C.text, lineHeight: 1 }}>{s.value}</div>
                <div style={{ fontSize: 9, color: C.muted, marginTop: 2 }}>{s.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Inactive */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px' }}>
          <div style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 12 }}>Haven't Shot in 5+ Days</div>
          {INACTIVE.map(p => (
            <div key={p.player} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: `1px solid ${C.border}` }}>
              <div>
                <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 13, color: C.text }}>{p.player}</span>
                <span style={{ fontSize: 11, color: C.muted, marginLeft: 6 }}>· {p.team}</span>
              </div>
              <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: '#DC2626' }}>{p.days} days</span>
            </div>
          ))}
          <div style={{ marginTop: 12, fontSize: 11, color: C.muted }}>
            Mentor coach gets a nudge to "Get your boy."
          </div>
        </div>
      </div>

    </div>
  )
}
