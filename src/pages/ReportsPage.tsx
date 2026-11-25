import { useState, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTeamGames, gameEntries } from '../hooks/useTeamGames'
import { useTeamPractice } from '../hooks/useTeamPractice'
import { useTeamShooting } from '../hooks/useTeamShooting'
import { useCollegeTargets } from '../hooks/useCollegeTargets'

const TEAM_ID = 'ves-basketball'

// ─── Date helpers ─────────────────────────────────────────────────────────────
function todayISO() { return new Date().toISOString().slice(0, 10) }

function mostRecentMonday(): string {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const dow = today.getDay()           // 0=Sun
  const daysBack = dow === 0 ? 6 : dow - 1
  const mon = new Date(today); mon.setDate(today.getDate() - daysBack)
  return mon.toISOString().slice(0, 10)
}

function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

function fmtRange(start: string, end: string): string {
  const f = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
  const g = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return `${f.format(new Date(start + 'T12:00:00'))} – ${g.format(new Date(end + 'T12:00:00'))}`
}

function inRange(iso: string, start: string, end: string): boolean {
  const d = iso.slice(0, 10)
  return d >= start && d <= end
}

function pct(n: number, d: number) {
  if (d === 0) return '—'
  return `${Math.round(n / d * 100)}%`
}

function htmlEsc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')
}

// ─── Snapshot stat cell ───────────────────────────────────────────────────────
function SnapCell({ label, value, color = '#fff' }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex-1 text-center py-3">
      <p className="text-lg font-black" style={{ color }}>{value}</p>
      <p className="text-xs font-bold tracking-wider mt-0.5" style={{ color: '#6B7280' }}>{label}</p>
    </div>
  )
}
function SnapDiv() {
  return <div className="w-px self-stretch my-3" style={{ background: '#1F2937' }} />
}

// ─── Note card ────────────────────────────────────────────────────────────────
function NoteCard({ icon, color, title, placeholder, value, onChange }: {
  icon: string; color: string; title: string; placeholder: string
  value: string; onChange: (v: string) => void
}) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
      <div className="px-4 py-3 flex items-center justify-between border-b" style={{ borderColor: '#1F2937' }}>
        <div className="flex items-center gap-2">
          <span className="text-sm">{icon}</span>
          <span className="text-xs font-bold tracking-wider" style={{ color: '#6B7280' }}>{title}</span>
        </div>
        <span className="text-xs font-semibold" style={{ color: '#374151' }}>OPTIONAL</span>
      </div>
      <textarea
        value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} rows={3}
        className="w-full px-4 py-3 text-sm text-white bg-transparent outline-none resize-none"
        style={{ caretColor: color }}
      />
    </div>
  )
}

// ─── Report HTML builder ──────────────────────────────────────────────────────
function buildReportHTML(opts: {
  rangeLabel: string
  genDate: string
  snapshot: {
    activePlayers: number; totalPlayers: number
    shootingSessions: number; practiceSessions: number
    wins: number; losses: number; offers: number
  }
  shooting: { sessions: number; fg3Made: number; fg3Att: number; ftMade: number; ftAtt: number }
  practice: { sessions: number; avgEffort: number | null; avgLevel: number | null; fgPct: number; ftPct: number }
  games: { entries: Array<{date:string;opponent:string;result:'W'|'L';teamScore:number;oppScore:number;location:string;gameType:string}>; fg3Pct: number; ftPct: number; topScorer: string; topPts: number }
  recruiting: { pursuing: number; interested: number; offers: number; d1: number; d2: number; d3: number }
  notes: { shooting: string; practice: string; games: string; recruiting: string; general: string }
}) {
  const { rangeLabel, genDate, snapshot, shooting, practice, games, recruiting, notes } = opts

  const css = `
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; background:#fff; color:#111827; }
    .page { width:816px; min-height:1056px; padding:48px 56px; page-break-after:always; display:flex; flex-direction:column; }
    @media print { .page { page-break-after:always; } }
    .cover-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:32px; }
    .shield { display:inline-flex; align-items:center; justify-content:center; width:52px; height:60px; background:#BE123C; color:#fff; font-size:18px; font-weight:900; clip-path:polygon(10% 0%,90% 0%,100% 20%,100% 70%,50% 100%,0% 70%,0% 20%); letter-spacing:1px; }
    .cover-logo { display:flex; align-items:center; gap:14px; }
    .cover-program { font-size:22px; font-weight:900; color:#111827; letter-spacing:1px; }
    .cover-sub { font-size:11px; color:#6B7280; font-weight:600; letter-spacing:1.5px; margin-top:3px; }
    .cover-title { font-size:28px; font-weight:900; color:#111827; }
    .cover-week { font-size:14px; color:#6B7280; font-weight:600; margin-top:4px; }
    .stat-grid { display:grid; gap:12px; margin-bottom:20px; }
    .stat-grid.five { grid-template-columns:repeat(5,1fr); }
    .stat-grid.four { grid-template-columns:repeat(4,1fr); }
    .stat-grid.three { grid-template-columns:repeat(3,1fr); }
    .stat-cell { background:#F9FAFB; border-radius:12px; padding:16px 12px; text-align:center; border:1px solid #E5E7EB; }
    .stat-val { font-size:28px; font-weight:900; }
    .stat-lbl { font-size:9px; font-weight:700; color:#6B7280; letter-spacing:1.5px; margin-top:4px; }
    .section-label { font-size:10px; font-weight:700; color:#6B7280; letter-spacing:2px; margin-bottom:10px; padding-bottom:6px; border-bottom:2px solid #E5E7EB; }
    .section-label.red { border-color:#BE123C; }
    .narrative { font-size:13.5px; color:#374151; line-height:1.75; margin-bottom:20px; }
    .page-header { display:flex; align-items:center; gap:14px; margin-bottom:24px; padding-bottom:16px; border-bottom:2px solid #E5E7EB; }
    .page-icon { font-size:32px; }
    .page-title { font-size:22px; font-weight:900; color:#111827; }
    .page-sub { font-size:11px; color:#6B7280; font-weight:600; letter-spacing:1px; margin-top:3px; }
    .page-num { margin-left:auto; font-size:11px; color:#9CA3AF; font-weight:600; }
    table { width:100%; border-collapse:collapse; margin-bottom:16px; }
    thead th { font-size:9px; font-weight:700; color:#6B7280; letter-spacing:1.5px; padding:8px 10px; background:#F9FAFB; border-bottom:1px solid #E5E7EB; text-align:left; }
    tbody td { font-size:12px; color:#374151; padding:8px 10px; border-bottom:1px solid #F3F4F6; }
    td.center { text-align:center; }
    td.bold { font-weight:700; }
    .rank-badge { display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; border-radius:50%; font-size:10px; font-weight:800; background:#E5E7EB; color:#374151; }
    .rank-badge.gold { background:#F59E0B; color:#fff; }
    .rank-badge.silver { background:#9CA3AF; color:#fff; }
    .rank-badge.bronze { background:#CD7F32; color:#fff; }
    .inline-bar { background:#E5E7EB; border-radius:4px; height:6px; overflow:hidden; }
    .inline-bar-fill { height:100%; border-radius:4px; }
    .game-row { display:flex; align-items:center; gap:14px; padding:10px 14px; border-bottom:1px solid #F3F4F6; }
    .game-badge { font-size:11px; font-weight:800; padding:3px 10px; border-radius:20px; }
    .game-badge.w { background:#D1FAE5; color:#065F46; }
    .game-badge.l { background:#FEE2E2; color:#991B1B; }
    .game-opp { font-size:14px; font-weight:700; color:#111827; }
    .game-meta { font-size:11px; color:#6B7280; margin-top:2px; }
    .game-score { margin-left:auto; font-size:16px; font-weight:900; color:#111827; }
    .alert { padding:12px 16px; border-radius:10px; font-size:12.5px; font-weight:600; margin-bottom:16px; }
    .alert.green { background:#D1FAE5; color:#065F46; border:1px solid #6EE7B7; }
    .alert.amber { background:#FEF3C7; color:#92400E; border:1px solid #FCD34D; }
    .alert.red { background:#FEE2E2; color:#991B1B; border:1px solid #FCA5A5; }
    .cover-footer { margin-top:auto; padding-top:16px; border-top:1px solid #E5E7EB; display:flex; justify-content:space-between; font-size:10px; color:#9CA3AF; }
    .note-box { background:#F9FAFB; border:1px solid #E5E7EB; border-radius:10px; padding:14px 16px; margin-top:14px; }
    .note-box-label { font-size:9px; font-weight:700; color:#9CA3AF; letter-spacing:1.5px; margin-bottom:6px; }
    .note-box-text { font-size:13px; color:#374151; line-height:1.6; }
    .num-badge { display:inline-block; font-size:10px; color:#9CA3AF; font-weight:600; }
    .mt { margin-top:20px; }
    .empty { font-size:13px; color:#9CA3AF; font-style:italic; padding:12px 0; }
  `

  function rankBadge(i: number) {
    if (i === 1) return '<span class="rank-badge gold">1</span>'
    if (i === 2) return '<span class="rank-badge silver">2</span>'
    if (i === 3) return '<span class="rank-badge bronze">3</span>'
    return `<span class="rank-badge">${i}</span>`
  }

  function statCell(label: string, value: string, color: string) {
    return `<div class="stat-cell"><div class="stat-val" style="color:${color}">${value}</div><div class="stat-lbl">${label}</div></div>`
  }

  function noteBlock(text: string) {
    if (!text.trim()) return ''
    return `<div class="note-box"><div class="note-box-label">COACH NOTES</div><div class="note-box-text">${htmlEsc(text)}</div></div>`
  }

  const { wins, losses } = games.entries.reduce((a, g) => {
    if (g.result === 'W') a.wins++; else a.losses++; return a
  }, { wins: 0, losses: 0 })

  // Cover
  const coverPage = `
  <div class="page">
    <div class="cover-header">
      <div class="cover-logo">
        <div class="shield">VES</div>
        <div>
          <div class="cover-program">VES BASKETBALL</div>
          <div class="cover-sub">VARSITY PROGRAM — INTERNAL REPORT</div>
        </div>
      </div>
      <div style="text-align:right">
        <div class="cover-title">PROGRAM REPORT</div>
        <div class="cover-week">${rangeLabel}</div>
      </div>
    </div>

    <div class="stat-grid five">
      ${statCell('ACTIVE PLAYERS', `${snapshot.activePlayers}/${snapshot.totalPlayers}`,
        snapshot.activePlayers === snapshot.totalPlayers ? '#059669' : '#D97706')}
      ${statCell('SHOOTING SESSIONS', `${snapshot.shootingSessions}`, '#3B82F6')}
      ${statCell('PRACTICE SESSIONS', `${snapshot.practiceSessions}`, '#059669')}
      ${statCell('RECORD', wins + losses > 0 ? `${wins}–${losses}` : 'No Games',
        wins > losses ? '#059669' : wins < losses ? '#DC2626' : '#374151')}
      ${statCell('OFFERS', `${snapshot.offers}`, snapshot.offers > 0 ? '#D97706' : '#6B7280')}
    </div>

    <div class="section-label red">EXECUTIVE SUMMARY</div>
    <div class="narrative">
      This report covers program activity for <strong>${rangeLabel}</strong>, generated on ${genDate}.
      ${snapshot.activePlayers} of ${snapshot.totalPlayers} players logged activity.
      The team recorded ${snapshot.shootingSessions} shooting session${snapshot.shootingSessions !== 1 ? 's' : ''},
      ${snapshot.practiceSessions} practice session${snapshot.practiceSessions !== 1 ? 's' : ''},
      and a ${wins}–${losses} record in competition.
      ${snapshot.offers > 0 ? `There are currently ${snapshot.offers} college offer${snapshot.offers !== 1 ? 's' : ''} on the board.` : ''}
      ${notes.general ? `<br><br>${htmlEsc(notes.general)}` : ''}
    </div>

    <div class="cover-footer">
      <span>VES Basketball · Generated ${genDate} · Confidential — Internal Use Only</span>
      <span>Page 1</span>
    </div>
  </div>`

  // Shooting page
  const fg3PctStr = pct(shooting.fg3Made, shooting.fg3Att)
  const ftPctStr  = pct(shooting.ftMade, shooting.ftAtt)
  const fg3PctColor = shooting.fg3Att > 0 ? (shooting.fg3Made / shooting.fg3Att >= 0.35 ? '#059669' : shooting.fg3Made / shooting.fg3Att >= 0.28 ? '#D97706' : '#DC2626') : '#6B7280'
  const ftPctColor  = shooting.ftAtt  > 0 ? (shooting.ftMade  / shooting.ftAtt  >= 0.75 ? '#059669' : shooting.ftMade  / shooting.ftAtt  >= 0.60 ? '#D97706' : '#DC2626') : '#6B7280'

  const shootingPage = `
  <div class="page">
    <div class="page-header">
      <div class="page-icon">🎯</div>
      <div>
        <div class="page-title">SHOOTING WORKOUTS</div>
        <div class="page-sub">Baylor Drill · Free Throws · HomeCourt+</div>
      </div>
      <div class="page-num">Page 2</div>
    </div>
    <div class="stat-grid four">
      ${statCell('SESSIONS', `${shooting.sessions}`, '#3B82F6')}
      ${statCell('3FG MAKES', `${shooting.fg3Made}/${shooting.fg3Att}`, '#3B82F6')}
      ${statCell('3FG %', fg3PctStr, fg3PctColor)}
      ${statCell('FT %', ftPctStr, ftPctColor)}
    </div>
    <div class="narrative" style="margin-top:16px">
      ${shooting.sessions === 0
        ? 'No shooting workouts were logged during this period.'
        : `The team completed <strong>${shooting.sessions}</strong> shooting workout${shooting.sessions !== 1 ? 's' : ''} this period.
           Team 3-point shooting: <strong>${fg3PctStr}</strong> (${shooting.fg3Made}/${shooting.fg3Att}).
           Free throw shooting: <strong>${ftPctStr}</strong> (${shooting.ftMade}/${shooting.ftAtt}).`
      }
    </div>
    ${noteBlock(notes.shooting)}
  </div>`

  // Practice page
  const practicePage = `
  <div class="page">
    <div class="page-header">
      <div class="page-icon">🏀</div>
      <div>
        <div class="page-title">PRACTICE &amp; DEVELOPMENT</div>
        <div class="page-sub">Sessions · Energy Level · Team Stats</div>
      </div>
      <div class="page-num">Page 3</div>
    </div>
    <div class="stat-grid four">
      ${statCell('SESSIONS', `${practice.sessions}`, '#059669')}
      ${statCell('AVG EFFORT', practice.avgEffort !== null ? `${practice.avgEffort.toFixed(1)}/10` : '—',
        practice.avgEffort !== null ? (practice.avgEffort >= 8 ? '#059669' : practice.avgEffort >= 6 ? '#D97706' : '#DC2626') : '#6B7280')}
      ${statCell('3FG %', practice.fgPct > 0 ? `${Math.round(practice.fgPct * 100)}%` : '—',
        practice.fgPct >= 0.35 ? '#059669' : practice.fgPct >= 0.28 ? '#D97706' : practice.fgPct > 0 ? '#DC2626' : '#6B7280')}
      ${statCell('FT %', practice.ftPct > 0 ? `${Math.round(practice.ftPct * 100)}%` : '—',
        practice.ftPct >= 0.75 ? '#059669' : practice.ftPct >= 0.60 ? '#D97706' : practice.ftPct > 0 ? '#DC2626' : '#6B7280')}
    </div>
    <div class="narrative" style="margin-top:16px">
      ${practice.sessions === 0
        ? 'No practice sessions were recorded during this period.'
        : `The team held <strong>${practice.sessions}</strong> practice session${practice.sessions !== 1 ? 's' : ''}.
           ${practice.avgEffort !== null ? `Average player effort rating: <strong>${practice.avgEffort.toFixed(1)}/10</strong>.` : ''}
           ${practice.avgLevel !== null ? ` Average practice intensity level: <strong>${practice.avgLevel.toFixed(1)}/5</strong>.` : ''}`
      }
    </div>
    ${noteBlock(notes.practice)}
  </div>`

  // Games page
  const gameRows = games.entries.map((g, i) => {
    const score = g.teamScore > 0 || g.oppScore > 0 ? `${g.teamScore}–${g.oppScore}` : '—'
    const dateStr = new Date(g.date + (g.date.includes('T') ? '' : 'T12:00:00')).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return `<tr>
      <td>${rankBadge(i + 1)}</td>
      <td><strong>vs ${htmlEsc(g.opponent)}</strong><br><span class="num-badge">${dateStr} · ${g.location} · ${g.gameType}</span></td>
      <td class="center"><span class="game-badge ${g.result === 'W' ? 'w' : 'l'}">${g.result}</span></td>
      <td class="center bold">${score}</td>
    </tr>`
  }).join('')

  const gFG3PctColor = games.fg3Pct >= 0.35 ? '#059669' : games.fg3Pct >= 0.28 ? '#D97706' : games.fg3Pct > 0 ? '#DC2626' : '#6B7280'
  const gFTPctColor  = games.ftPct  >= 0.75 ? '#059669' : games.ftPct  >= 0.60 ? '#D97706' : games.ftPct  > 0 ? '#DC2626' : '#6B7280'

  const gamesPage = `
  <div class="page">
    <div class="page-header">
      <div class="page-icon">🏆</div>
      <div>
        <div class="page-title">COMPETITION</div>
        <div class="page-sub">Game Results · Team Metrics</div>
      </div>
      <div class="page-num">Page 4</div>
    </div>
    <div class="stat-grid four">
      ${statCell('RECORD', wins + losses > 0 ? `${wins}–${losses}` : '—',
        wins > losses ? '#059669' : wins < losses ? '#DC2626' : '#374151')}
      ${statCell('GAMES PLAYED', `${games.entries.length}`, '#374151')}
      ${statCell('TEAM 3FG %', games.fg3Pct > 0 ? `${Math.round(games.fg3Pct * 100)}%` : '—', gFG3PctColor)}
      ${statCell('TEAM FT %',  games.ftPct  > 0 ? `${Math.round(games.ftPct  * 100)}%` : '—', gFTPctColor)}
    </div>
    ${games.entries.length === 0
      ? '<p class="empty">No games were played during this period.</p>'
      : `<div class="section-label mt">GAME LOG</div>
         <table>
           <thead><tr><th>#</th><th>OPPONENT</th><th>RESULT</th><th>SCORE</th></tr></thead>
           <tbody>${gameRows}</tbody>
         </table>`
    }
    ${games.topScorer ? `<div class="narrative">Leading scorer: <strong>${games.topScorer}</strong> (${games.topPts} pts).</div>` : ''}
    ${noteBlock(notes.games)}
  </div>`

  // Recruiting page
  const recruitingPage = `
  <div class="page">
    <div class="page-header">
      <div class="page-icon">🎓</div>
      <div>
        <div class="page-title">COLLEGE RECRUITING</div>
        <div class="page-sub">Program-Wide Recruiting Overview</div>
      </div>
      <div class="page-num">Page 5</div>
    </div>
    <div class="stat-grid four">
      ${statCell('PURSUING', `${recruiting.pursuing}`, '#3B82F6')}
      ${statCell('INTERESTED', `${recruiting.interested}`, '#059669')}
      ${statCell('OFFERS', `${recruiting.offers}`, recruiting.offers > 0 ? '#D97706' : '#6B7280')}
      ${statCell('TOTAL SCHOOLS', `${recruiting.pursuing + recruiting.interested}`, '#374151')}
    </div>
    ${(recruiting.d1 + recruiting.d2 + recruiting.d3) > 0 ? `
    <div class="stat-grid three mt">
      ${statCell('D1 SCHOOLS', `${recruiting.d1}`, '#BE123C')}
      ${statCell('D2 SCHOOLS', `${recruiting.d2}`, '#3B82F6')}
      ${statCell('D3 SCHOOLS', `${recruiting.d3}`, '#8B5CF6')}
    </div>` : ''}
    <div class="narrative" style="margin-top:16px">
      ${recruiting.pursuing + recruiting.interested === 0
        ? 'No recruiting activity has been recorded.'
        : `The program has <strong>${recruiting.pursuing + recruiting.interested}</strong> college targets on the board,
           with <strong>${recruiting.pursuing}</strong> schools being actively pursued and <strong>${recruiting.interested}</strong> schools of interest.
           ${recruiting.offers > 0 ? `There are currently <strong>${recruiting.offers}</strong> offer${recruiting.offers !== 1 ? 's' : ''} on the table.` : 'No offers have been received yet.'}`
      }
    </div>
    ${noteBlock(notes.recruiting)}
  </div>`

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
  <title>VES Basketball Program Report — ${rangeLabel}</title>
  <style>${css}</style></head><body>
  ${coverPage}${shootingPage}${practicePage}${gamesPage}${recruitingPage}
  </body></html>`
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function ReportsPage() {
  const { currentUser } = useAuth()
  const teamId = currentUser?.teamId ?? TEAM_ID

  const [mode, setMode]           = useState<'week' | 'custom'>('week')
  const [weekStart, setWeekStart] = useState(mostRecentMonday)
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() - 1)
    return d.toISOString().slice(0, 10)
  })
  const [customEnd, setCustomEnd] = useState(todayISO)

  // Notes
  const [noteGeneral,   setGeneral]   = useState('')
  const [noteShooting,  setShooting]  = useState('')
  const [notePractice,  setPractice]  = useState('')
  const [noteGames,     setGames]     = useState('')
  const [noteRecruiting, setRecruiting] = useState('')

  const rangeStart = mode === 'week' ? weekStart : customStart
  const rangeEnd   = mode === 'week' ? addDays(weekStart, 6) : customEnd
  const rangeLabel = fmtRange(rangeStart, rangeEnd)

  const prevWeek = () => setWeekStart(w => addDays(w, -7))
  const nextWeek = () => {
    const next = addDays(weekStart, 7)
    if (next <= todayISO()) setWeekStart(next)
  }
  const canGoForward = addDays(weekStart, 7) <= todayISO()

  // Data hooks
  const { allStats: gameStats, games: allGames, isLoading: gLoad } = useTeamGames(teamId)
  const { sessions: practiceSessions, isLoading: pLoad }           = useTeamPractice(teamId)
  const { workouts: shootingWorkouts, isLoading: sLoad }           = useTeamShooting(teamId)
  const { targets, isLoading: cLoad }                              = useCollegeTargets(teamId)

  const isLoading = gLoad || pLoad || sLoad || cLoad

  // Filter to range
  const rangeGames = useMemo(() =>
    allGames.filter(g => inRange(g.date, rangeStart, rangeEnd)), [allGames, rangeStart, rangeEnd])

  const rangeGameStats = useMemo(() =>
    gameStats.filter(s => inRange(s.date, rangeStart, rangeEnd)), [gameStats, rangeStart, rangeEnd])

  const rangePractice = useMemo(() =>
    practiceSessions.filter(s => inRange(s.date, rangeStart, rangeEnd)), [practiceSessions, rangeStart, rangeEnd])

  const rangeShooting = useMemo(() =>
    shootingWorkouts.filter(w => inRange(w.date, rangeStart, rangeEnd)), [shootingWorkouts, rangeStart, rangeEnd])

  // Snapshot computations
  const wins   = rangeGames.filter(g => g.result === 'W').length
  const losses = rangeGames.filter(g => g.result === 'L').length

  const fg3Made = rangeShooting.reduce((a, w) => a + (w.hcFg3Made ?? 0), 0)
  const fg3Att  = rangeShooting.reduce((a, w) => a + (w.hcFg3Att ?? 0), 0)
  const ftMade  = rangeShooting.reduce((a, w) => a + (w.ftMakes ?? 0), 0)
  const ftAtt   = rangeShooting.reduce((a, w) => a + (w.ftAttempts ?? 0), 0)

  const avgEffort = rangePractice.length > 0
    ? rangePractice.reduce((a, s) => a + (s.avgEffort ?? 0), 0) / rangePractice.filter(s => s.avgEffort != null).length || null
    : null
  const avgLevel = rangePractice.length > 0
    ? rangePractice.reduce((a, s) => a + (s.practiceLevel ?? 0), 0) / rangePractice.filter(s => s.practiceLevel != null).length || null
    : null

  const pracFG3Made = rangePractice.reduce((a, s) => a + s.rawStats.reduce((b, r) => b + r.fgm3, 0), 0)
  const pracFG3Att  = rangePractice.reduce((a, s) => a + s.rawStats.reduce((b, r) => b + r.fga3, 0), 0)
  const pracFTMade  = rangePractice.reduce((a, s) => a + s.rawStats.reduce((b, r) => b + r.ftm, 0), 0)
  const pracFTAtt   = rangePractice.reduce((a, s) => a + s.rawStats.reduce((b, r) => b + r.fta, 0), 0)

  const gameFG3Made = rangeGameStats.reduce((a, s) => a + s.fgm3, 0)
  const gameFG3Att  = rangeGameStats.reduce((a, s) => a + s.fga3, 0)
  const gameFTMade  = rangeGameStats.reduce((a, s) => a + s.ftm, 0)
  const gameFTAtt   = rangeGameStats.reduce((a, s) => a + s.fta, 0)

  // Top scorer
  const ptsById: Record<string, { pts: number; name?: string }> = {}
  for (const s of rangeGameStats) {
    if (!ptsById[s.playerId]) ptsById[s.playerId] = { pts: 0 }
    ptsById[s.playerId].pts += s.pts
  }
  const topScorerEntry = Object.entries(ptsById).sort((a, b) => b[1].pts - a[1].pts)[0]
  const topPts = topScorerEntry?.[1].pts ?? 0

  // Unique active players in range
  const activePlayers = new Set([
    ...rangeShooting.map(w => w.playerId),
    ...rangePractice.flatMap(s => s.rawStats.map(r => r.playerId)),
    ...rangeGameStats.map(s => s.playerId),
  ]).size

  const offers = targets.filter(t => t.offerReceived).length

  function handleGenerate() {
    const html = buildReportHTML({
      rangeLabel,
      genDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      snapshot: {
        activePlayers, totalPlayers: 0,
        shootingSessions: rangeShooting.length,
        practiceSessions: rangePractice.length,
        wins, losses, offers,
      },
      shooting: { sessions: rangeShooting.length, fg3Made, fg3Att, ftMade, ftAtt },
      practice: {
        sessions: rangePractice.length,
        avgEffort: avgEffort ?? null,
        avgLevel: avgLevel ?? null,
        fgPct: pracFG3Att > 0 ? pracFG3Made / pracFG3Att : 0,
        ftPct: pracFTAtt  > 0 ? pracFTMade  / pracFTAtt  : 0,
      },
      games: {
        entries: rangeGames,
        fg3Pct: gameFG3Att > 0 ? gameFG3Made / gameFG3Att : 0,
        ftPct:  gameFTAtt  > 0 ? gameFTMade  / gameFTAtt  : 0,
        topScorer: '', topPts,
      },
      recruiting: {
        pursuing:   targets.filter(t => t.interestType === 'Pursuing').length,
        interested: targets.filter(t => t.interestType === 'Interested').length,
        offers,
        d1: targets.filter(t => t.division === 'D1').length,
        d2: targets.filter(t => t.division === 'D2').length,
        d3: targets.filter(t => t.division === 'D3').length,
      },
      notes: { general: noteGeneral, shooting: noteShooting, practice: notePractice, games: noteGames, recruiting: noteRecruiting },
    })
    const win = window.open('', '_blank')
    if (win) {
      win.document.write(html)
      win.document.close()
      setTimeout(() => win.print(), 600)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
      <div>
        <h1 className="text-2xl font-black text-white">Program Report</h1>
        <p className="text-sm mt-1" style={{ color: '#6B7280' }}>Generate a printable PDF report for any date range</p>
      </div>

      {/* Date range card */}
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
        {/* Mode toggle */}
        <div className="p-3">
          <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--bg-raised)' }}>
            {(['week', 'custom'] as const).map(m => (
              <button key={m} onClick={() => setMode(m)}
                      className="flex-1 py-2 rounded-lg text-sm font-bold"
                      style={{ background: mode === m ? '#BE123C' : 'transparent', color: mode === m ? '#fff' : '#6B7280' }}>
                {m === 'week' ? 'This Week' : 'Custom Range'}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t" style={{ borderColor: '#1F2937' }} />

        {mode === 'week' ? (
          <div className="flex items-center gap-4 px-5 py-4">
            <button onClick={prevWeek} className="w-9 h-9 flex items-center justify-center rounded-full text-sm font-black"
                    style={{ background: '#1F2937', color: '#BE123C' }}>‹</button>
            <div className="flex-1 text-center">
              <p className="text-sm font-black text-white">{rangeLabel}</p>
              <p className="text-xs mt-0.5" style={{ color: '#6B7280' }}>Mon – Sun</p>
            </div>
            <button onClick={nextWeek} disabled={!canGoForward}
                    className="w-9 h-9 flex items-center justify-center rounded-full text-sm font-black"
                    style={{ background: '#1F2937', color: canGoForward ? '#BE123C' : '#374151' }}>›</button>
          </div>
        ) : (
          <div className="divide-y" style={{ '--tw-divide-opacity': 1 } as any}>
            {[
              { label: 'From', value: customStart, set: setCustomStart },
              { label: 'To',   value: customEnd,   set: setCustomEnd   },
            ].map(({ label, value, set }) => (
              <div key={label} className="flex items-center justify-between px-5 py-4"
                   style={{ borderColor: '#1F2937' }}>
                <span className="text-sm font-semibold" style={{ color: '#9CA3AF' }}>{label}</span>
                <input type="date" value={value} onChange={e => set(e.target.value)}
                       max={todayISO()}
                       className="bg-transparent text-sm font-semibold text-white outline-none"
                       style={{ colorScheme: 'dark' }} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Snapshot */}
      <div className="rounded-2xl" style={{ background: 'var(--bg-card)', border: '1px solid #1F2937' }}>
        <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: '#1F2937' }}>
          <span className="text-xs font-bold tracking-wider" style={{ color: '#6B7280' }}>RANGE SNAPSHOT</span>
          {isLoading && (
            <div className="w-3.5 h-3.5 border-2 rounded-full animate-spin"
                 style={{ borderColor: '#BE123C', borderTopColor: 'transparent' }} />
          )}
        </div>
        <div className="flex">
          <SnapCell label="SHOOTING" value={String(rangeShooting.length)} color="#3B82F6" />
          <SnapDiv />
          <SnapCell label="PRACTICE" value={String(rangePractice.length)} color="#059669" />
          <SnapDiv />
          <SnapCell label="RECORD" value={wins + losses > 0 ? `${wins}–${losses}` : '—'}
                    color={wins > losses ? '#34D399' : wins < losses ? '#EF4444' : '#fff'} />
          <SnapDiv />
          <SnapCell label="OFFERS" value={String(offers)} color={offers > 0 ? '#F59E0B' : '#fff'} />
        </div>
      </div>

      {/* Section notes */}
      <div className="space-y-3">
        <p className="text-xs font-bold tracking-wider" style={{ color: '#6B7280' }}>SECTION NOTES</p>
        <NoteCard icon="📋" color="#BE123C" title="GENERAL — EXECUTIVE SUMMARY"
                  placeholder="Overall program state, key themes, priorities…"
                  value={noteGeneral} onChange={setGeneral} />
        <NoteCard icon="🎯" color="#3B82F6" title="SHOOTING — NOTES"
                  placeholder="Shooting habits, improvements, areas to address…"
                  value={noteShooting} onChange={setShooting} />
        <NoteCard icon="🏀" color="#059669" title="PRACTICE — NOTES"
                  placeholder="Energy, focus, technical improvements, standouts…"
                  value={notePractice} onChange={setPractice} />
        <NoteCard icon="🏆" color="#F59E0B" title="COMPETITION — NOTES"
                  placeholder="Game highlights, adjustments, team performance…"
                  value={noteGames} onChange={setGames} />
        <NoteCard icon="🎓" color="#8B5CF6" title="RECRUITING — NOTES"
                  placeholder="Outreach, visits, interest levels, timeline…"
                  value={noteRecruiting} onChange={setRecruiting} />
      </div>

      {/* Generate button */}
      <button onClick={handleGenerate} disabled={isLoading}
              className="w-full py-4 rounded-2xl text-base font-black text-white flex items-center justify-center gap-3"
              style={{ background: isLoading ? '#374151' : '#BE123C' }}>
        <span>📄</span>
        {isLoading ? 'Loading data…' : 'Generate PDF Report'}
      </button>

      <p className="text-center text-xs" style={{ color: '#4B5563' }}>
        Opens a print preview — use your browser's Print → Save as PDF
      </p>
    </div>
  )
}
