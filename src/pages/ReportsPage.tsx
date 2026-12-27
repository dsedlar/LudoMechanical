import { useState, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTeamGames } from '../hooks/useTeamGames'
import { useGameReports, toLudoStats } from '../hooks/useGameReports'
import { useTeamPractice } from '../hooks/useTeamPractice'
import { useTeamShooting } from '../hooks/useTeamShooting'
import { useCollegeTargets } from '../hooks/useCollegeTargets'
import type { ShootingWorkout } from '../types'

const TEAM_ID = 'ves-basketball'

// ─── Date helpers ─────────────────────────────────────────────────────────────
function todayISO() { return new Date().toISOString().slice(0, 10) }

function mostRecentMonday(): string {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const daysBack = today.getDay() === 0 ? 6 : today.getDay() - 1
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

function workoutMakesAttempts(w: ShootingWorkout): { made: number; att: number } {
  if (w.workoutType === 'Baylor')      return { made: w.baylorMakes ?? 0, att: w.baylorAttempts ?? 0 }
  if (w.workoutType === 'Free Throws') return { made: w.ftMakes ?? 0,     att: w.ftAttempts ?? 0 }
  return { made: (w.hcFg2Made ?? 0) + (w.hcFg3Made ?? 0), att: (w.hcFg2Att ?? 0) + (w.hcFg3Att ?? 0) }
}

// ─── UI components ────────────────────────────────────────────────────────────
function SnapCell({ label, value, color = 'var(--text)' }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex-1 text-center py-3">
      <p className="text-lg font-black" style={{ color }}>{value}</p>
      <p className="text-xs font-bold tracking-wider mt-0.5" style={{ color: 'var(--text-dim)' }}>{label}</p>
    </div>
  )
}
function SnapDiv() {
  return <div className="w-px self-stretch my-3" style={{ background: 'var(--border)' }} />
}

function NoteCard({ icon, color, title, placeholder, value, onChange }: {
  icon: string; color: string; title: string; placeholder: string
  value: string; onChange: (v: string) => void
}) {
  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="px-4 py-3 flex items-center justify-between border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2">
          <span className="text-sm">{icon}</span>
          <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{title}</span>
        </div>
        <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>OPTIONAL</span>
      </div>
      <textarea
        value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} rows={3}
        className="w-full px-4 py-3 text-sm bg-transparent outline-none resize-none"
        style={{ caretColor: color, color: 'var(--text)' }}
      />
    </div>
  )
}

// ─── In-app leaderboard preview ───────────────────────────────────────────────
interface ShootingRow  { name: string; sessions: number; made: number; att: number }
interface PracticeRow  { name: string; sessions: number; avgEffort: number | null; potd: number }
interface GamesRow     { name: string; gp: number; pts: number; ppg: number }

function LeaderboardCard({ icon, title, color, rows, cols }: {
  icon: string; title: string; color: string
  rows: Array<Record<string, string | number>>
  cols: Array<{ key: string; label: string }>
}) {
  if (rows.length === 0) return (
    <div className="rounded p-4" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="flex items-center gap-2 mb-3">
        <span>{icon}</span>
        <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{title}</span>
      </div>
      <p className="text-xs text-center py-3" style={{ color: '#4B5563' }}>No data for this period</p>
    </div>
  )
  return (
    <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="px-4 py-3 flex items-center gap-2 border-b" style={{ borderColor: 'var(--border)' }}>
        <span>{icon}</span>
        <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>{title}</span>
      </div>
      <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-2.5">
            <span className="text-xs font-black w-4 text-center" style={{ color: i === 0 ? color : 'var(--text-dim)' }}>
              {i + 1}
            </span>
            <span className="text-sm font-semibold flex-1 truncate" style={{ color: 'var(--text)' }}>{row.name}</span>
            <div className="flex gap-3 shrink-0">
              {cols.map(col => (
                <div key={col.key} className="text-right">
                  <div className="text-xs font-black" style={{ color: i === 0 ? color : 'var(--text-muted)' }}>{row[col.key]}</div>
                  <div style={{ color: 'var(--text-dim)', fontSize: 9 }} className="font-semibold tracking-wide">{col.label}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── PDF report builder ───────────────────────────────────────────────────────
function buildReportHTML(opts: {
  rangeLabel: string; genDate: string
  snapshot: {
    activePlayers: number; totalPlayers: number
    shootingSessions: number; practiceSessions: number
    wins: number; losses: number; offers: number
  }
  shooting: { sessions: number; fg3Made: number; fg3Att: number; ftMade: number; ftAtt: number; baylorMade: number; baylorAtt: number }
  practice: { sessions: number; avgEffort: number | null; avgLevel: number | null; fgPct: number; ftPct: number }
  games: { entries: Array<{date:string;opponent:string;result:'W'|'L';teamScore:number;oppScore:number;location:string;gameType:string}>; fg3Pct: number; ftPct: number; topScorer: string; topPts: number }
  recruiting: { pursuing: number; interested: number; offers: number; d1: number; d2: number; d3: number }
  notes: { shooting: string; practice: string; games: string; recruiting: string; general: string }
  leaderboards: {
    shooting: ShootingRow[]
    practice: PracticeRow[]
    games:    GamesRow[]
  }
}) {
  const { rangeLabel, genDate, snapshot, shooting, practice, games, recruiting, notes, leaderboards } = opts

  const css = `
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; background:#fff; color:#05101F; }
    .page { width:816px; min-height:1056px; padding:48px 56px; page-break-after:always; display:flex; flex-direction:column; }
    @media print { .page { page-break-after:always; } }
    .cover-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:32px; }
    .shield { display:inline-flex; align-items:center; justify-content:center; width:52px; height:60px; background:#B20000; color:#fff; font-size:18px; font-weight:900; clip-path:polygon(10% 0%,90% 0%,100% 20%,100% 70%,50% 100%,0% 70%,0% 20%); letter-spacing:1px; }
    .cover-logo { display:flex; align-items:center; gap:14px; }
    .cover-program { font-size:22px; font-weight:900; color:#05101F; letter-spacing:1px; }
    .cover-sub { font-size:11px; color:var(--text-dim); font-weight:600; letter-spacing:1.5px; margin-top:3px; }
    .cover-title { font-size:28px; font-weight:900; color:#05101F; }
    .cover-week { font-size:14px; color:var(--text-dim); font-weight:600; margin-top:4px; }
    .stat-grid { display:grid; gap:12px; margin-bottom:20px; }
    .stat-grid.five { grid-template-columns:repeat(5,1fr); }
    .stat-grid.four { grid-template-columns:repeat(4,1fr); }
    .stat-grid.three { grid-template-columns:repeat(3,1fr); }
    .stat-cell { background:#F9FAFB; border-radius:12px; padding:16px 12px; text-align:center; border:1px solid #E5E7EB; }
    .stat-val { font-size:28px; font-weight:900; }
    .stat-lbl { font-size:9px; font-weight:700; color:var(--text-dim); letter-spacing:1.5px; margin-top:4px; }
    .section-label { font-size:10px; font-weight:700; color:var(--text-dim); letter-spacing:2px; margin-bottom:10px; padding-bottom:6px; border-bottom:2px solid #E5E7EB; }
    .section-label.red { border-color:#B20000; }
    .narrative { font-size:13.5px; color:#132340; line-height:1.75; margin-bottom:20px; }
    .page-header { display:flex; align-items:center; gap:14px; margin-bottom:24px; padding-bottom:16px; border-bottom:2px solid #E5E7EB; }
    .page-icon { font-size:32px; }
    .page-title { font-size:22px; font-weight:900; color:#05101F; }
    .page-sub { font-size:11px; color:var(--text-dim); font-weight:600; letter-spacing:1px; margin-top:3px; }
    .page-num { margin-left:auto; font-size:11px; color:var(--text-muted); font-weight:600; }
    table { width:100%; border-collapse:collapse; margin-bottom:16px; }
    thead th { font-size:9px; font-weight:700; color:var(--text-dim); letter-spacing:1.5px; padding:8px 10px; background:#F9FAFB; border-bottom:1px solid #E5E7EB; text-align:left; }
    tbody td { font-size:12px; color:#132340; padding:8px 10px; border-bottom:1px solid #F3F4F6; }
    td.center { text-align:center; }
    td.bold { font-weight:700; }
    .rank-badge { display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; border-radius:50%; font-size:10px; font-weight:800; background:#E5E7EB; color:#132340; }
    .rank-badge.gold { background:#F59E0B; color:#fff; }
    .rank-badge.silver { background:var(--text-muted); color:#fff; }
    .rank-badge.bronze { background:#CD7F32; color:#fff; }
    .game-badge { font-size:11px; font-weight:800; padding:3px 10px; border-radius:20px; }
    .game-badge.w { background:#D1FAE5; color:#065F46; }
    .game-badge.l { background:#FEE2E2; color:#991B1B; }
    .num-badge { font-size:10px; color:var(--text-muted); font-weight:600; }
    .cover-footer { margin-top:auto; padding-top:16px; border-top:1px solid #E5E7EB; display:flex; justify-content:space-between; font-size:10px; color:var(--text-muted); }
    .note-box { background:#F9FAFB; border:1px solid #E5E7EB; border-radius:10px; padding:14px 16px; margin-top:14px; }
    .note-box-label { font-size:9px; font-weight:700; color:var(--text-muted); letter-spacing:1.5px; margin-bottom:6px; }
    .note-box-text { font-size:13px; color:#132340; line-height:1.6; }
    .mt { margin-top:20px; }
    .empty { font-size:13px; color:var(--text-muted); font-style:italic; padding:12px 0; }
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

  function leaderTable(headers: string[], rows: string[][]): string {
    if (rows.length === 0) return ''
    const ths = headers.map(h => `<th>${h}</th>`).join('')
    const trs = rows.map((row, _i) => {
      const tds = row.map((cell, j) => `<td class="${j > 0 ? 'center' : ''}">${cell}</td>`).join('')
      return `<tr>${tds}</tr>`
    }).join('')
    return `<div class="section-label mt">PLAYER LEADERBOARD</div>
            <table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
  }

  const { wins, losses } = games.entries.reduce(
    (a, g) => { if (g.result === 'W') a.wins++; else a.losses++; return a },
    { wins: 0, losses: 0 }
  )

  // Cover page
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
      ${statCell('ACTIVE PLAYERS', `${snapshot.activePlayers}${snapshot.totalPlayers ? '/'+snapshot.totalPlayers : ''}`,
        snapshot.activePlayers > 0 ? '#059669' : 'var(--text-dim)')}
      ${statCell('SHOOTING SESSIONS', `${snapshot.shootingSessions}`, '#3B82F6')}
      ${statCell('PRACTICE SESSIONS', `${snapshot.practiceSessions}`, '#059669')}
      ${statCell('RECORD', wins + losses > 0 ? `${wins}–${losses}` : 'No Games',
        wins > losses ? '#059669' : wins < losses ? '#DC2626' : '#132340')}
      ${statCell('OFFERS', `${snapshot.offers}`, snapshot.offers > 0 ? '#D97706' : 'var(--text-dim)')}
    </div>
    <div class="section-label red">EXECUTIVE SUMMARY</div>
    <div class="narrative">
      This report covers program activity for <strong>${rangeLabel}</strong>, generated on ${genDate}.
      ${snapshot.activePlayers} player${snapshot.activePlayers !== 1 ? 's' : ''} logged activity.
      The team recorded ${snapshot.shootingSessions} shooting session${snapshot.shootingSessions !== 1 ? 's' : ''},
      ${snapshot.practiceSessions} practice session${snapshot.practiceSessions !== 1 ? 's' : ''},
      and a ${wins}–${losses} competition record.
      ${snapshot.offers > 0 ? `There are currently ${snapshot.offers} college offer${snapshot.offers !== 1 ? 's' : ''} on the board.` : ''}
      ${notes.general ? `<br><br>${htmlEsc(notes.general)}` : ''}
    </div>
    <div class="cover-footer">
      <span>VES Basketball · Generated ${genDate} · Confidential — Internal Use Only</span>
      <span>Page 1</span>
    </div>
  </div>`

  // Shooting page
  const fg3PctStr  = pct(shooting.fg3Made, shooting.fg3Att)
  const ftPctStr   = pct(shooting.ftMade, shooting.ftAtt)
  const baylorStr  = shooting.baylorAtt > 0 ? `${shooting.baylorMade}/${shooting.baylorAtt}` : '—'
  const fg3Color   = shooting.fg3Att > 0 ? (shooting.fg3Made / shooting.fg3Att >= 0.35 ? '#059669' : shooting.fg3Made / shooting.fg3Att >= 0.28 ? '#D97706' : '#DC2626') : 'var(--text-dim)'
  const ftColor    = shooting.ftAtt  > 0 ? (shooting.ftMade  / shooting.ftAtt  >= 0.80 ? '#059669' : shooting.ftMade  / shooting.ftAtt  >= 0.68 ? '#D97706' : '#DC2626') : 'var(--text-dim)'

  const shootLdrRows = leaderboards.shooting.map((r, i) => [
    rankBadge(i + 1),
    htmlEsc(r.name),
    String(r.sessions),
    r.att > 0 ? `${r.made}/${r.att}` : `${r.made}`,
    r.att > 0 ? pct(r.made, r.att) : '—',
  ])

  const shootingPage = `
  <div class="page">
    <div class="page-header">
      <div class="page-icon">🎯</div>
      <div>
        <div class="page-title">SHOOTING WORKOUTS</div>
        <div class="page-sub">Baylor Drill · Free Throws · Ludo Arc</div>
      </div>
      <div class="page-num">Page 2</div>
    </div>
    <div class="stat-grid four">
      ${statCell('SESSIONS', `${shooting.sessions}`, '#3B82F6')}
      ${statCell('3FG %', fg3PctStr, fg3Color)}
      ${statCell('FT %', ftPctStr, ftColor)}
      ${statCell('BAYLOR', baylorStr, '#F97316')}
    </div>
    <div class="narrative" style="margin-top:16px">
      ${shooting.sessions === 0
        ? 'No shooting workouts were logged during this period.'
        : `The team completed <strong>${shooting.sessions}</strong> shooting workout${shooting.sessions !== 1 ? 's' : ''}.
           HC+ 3-point: <strong>${fg3PctStr}</strong> (${shooting.fg3Made}/${shooting.fg3Att}).
           Free throws: <strong>${ftPctStr}</strong> (${shooting.ftMade}/${shooting.ftAtt}).
           ${shooting.baylorAtt > 0 ? `Baylor drill: <strong>${shooting.baylorMade}/${shooting.baylorAtt}</strong>.` : ''}`
      }
    </div>
    ${leaderTable(['#', 'PLAYER', 'SESSIONS', 'MAKES/ATT', 'FG%'], shootLdrRows)}
    ${noteBlock(notes.shooting)}
  </div>`

  // Practice page
  const pracLdrRows = leaderboards.practice.map((r, i) => [
    rankBadge(i + 1),
    htmlEsc(r.name),
    String(r.sessions),
    r.avgEffort != null ? r.avgEffort.toFixed(1) : '—',
    String(r.potd),
  ])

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
        practice.avgEffort !== null ? (practice.avgEffort >= 8 ? '#059669' : practice.avgEffort >= 6 ? '#D97706' : '#DC2626') : 'var(--text-dim)')}
      ${statCell('3FG %', practice.fgPct > 0 ? `${Math.round(practice.fgPct * 100)}%` : '—',
        practice.fgPct >= 0.35 ? '#059669' : practice.fgPct >= 0.28 ? '#D97706' : practice.fgPct > 0 ? '#DC2626' : 'var(--text-dim)')}
      ${statCell('FT %', practice.ftPct > 0 ? `${Math.round(practice.ftPct * 100)}%` : '—',
        practice.ftPct >= 0.70 ? '#059669' : practice.ftPct >= 0.60 ? '#D97706' : practice.ftPct > 0 ? '#DC2626' : 'var(--text-dim)')}
    </div>
    <div class="narrative" style="margin-top:16px">
      ${practice.sessions === 0
        ? 'No practice sessions were recorded during this period.'
        : `The team held <strong>${practice.sessions}</strong> practice session${practice.sessions !== 1 ? 's' : ''}.
           ${practice.avgEffort !== null ? `Average player effort: <strong>${practice.avgEffort.toFixed(1)}/10</strong>.` : ''}
           ${practice.avgLevel !== null ? ` Average practice level: <strong>${practice.avgLevel.toFixed(1)}/5</strong>.` : ''}`
      }
    </div>
    ${leaderTable(['#', 'PLAYER', 'SESSIONS', 'AVG EFFORT', 'POTD'], pracLdrRows)}
    ${noteBlock(notes.practice)}
  </div>`

  // Games page
  const gameRows = games.entries.map((g, i) => {
    const score   = g.teamScore > 0 || g.oppScore > 0 ? `${g.teamScore}–${g.oppScore}` : '—'
    const dateStr = new Date(g.date + (g.date.includes('T') ? '' : 'T12:00:00'))
      .toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return `<tr>
      <td>${rankBadge(i + 1)}</td>
      <td><strong>vs ${htmlEsc(g.opponent)}</strong><br><span class="num-badge">${dateStr} · ${[g.location, g.gameType].filter(Boolean).join(' · ')}</span></td>
      <td class="center"><span class="game-badge ${g.result === 'W' ? 'w' : 'l'}">${g.result}</span></td>
      <td class="center bold">${score}</td>
    </tr>`
  }).join('')

  const gFG3Color = games.fg3Pct >= 0.35 ? '#059669' : games.fg3Pct >= 0.28 ? '#D97706' : games.fg3Pct > 0 ? '#DC2626' : 'var(--text-dim)'
  const gFTColor  = games.ftPct  >= 0.70 ? '#059669' : games.ftPct  >= 0.60 ? '#D97706' : games.ftPct  > 0 ? '#DC2626' : 'var(--text-dim)'

  const gameLdrRows = leaderboards.games.map((r, i) => [
    rankBadge(i + 1),
    htmlEsc(r.name),
    String(r.gp),
    String(r.pts),
    r.ppg.toFixed(1),
  ])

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
        wins > losses ? '#059669' : wins < losses ? '#DC2626' : '#132340')}
      ${statCell('GAMES PLAYED', `${games.entries.length}`, '#132340')}
      ${statCell('TEAM 3FG %', games.fg3Pct > 0 ? `${Math.round(games.fg3Pct * 100)}%` : '—', gFG3Color)}
      ${statCell('TEAM FT %',  games.ftPct  > 0 ? `${Math.round(games.ftPct  * 100)}%` : '—', gFTColor)}
    </div>
    ${games.entries.length === 0
      ? '<p class="empty">No games were played during this period.</p>'
      : `<div class="section-label mt">GAME LOG</div>
         <table>
           <thead><tr><th>#</th><th>OPPONENT</th><th>RESULT</th><th>SCORE</th></tr></thead>
           <tbody>${gameRows}</tbody>
         </table>`
    }
    ${leaderTable(['#', 'PLAYER', 'GP', 'PTS', 'PPG'], gameLdrRows)}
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
      ${statCell('PURSUING',   `${recruiting.pursuing}`,   '#3B82F6')}
      ${statCell('INTERESTED', `${recruiting.interested}`, '#059669')}
      ${statCell('OFFERS',     `${recruiting.offers}`,     recruiting.offers > 0 ? '#D97706' : 'var(--text-dim)')}
      ${statCell('TOTAL SCHOOLS', `${recruiting.pursuing + recruiting.interested}`, '#132340')}
    </div>
    ${(recruiting.d1 + recruiting.d2 + recruiting.d3) > 0 ? `
    <div class="stat-grid three mt">
      ${statCell('D1 SCHOOLS', `${recruiting.d1}`, '#B20000')}
      ${statCell('D2 SCHOOLS', `${recruiting.d2}`, '#3B82F6')}
      ${statCell('D3 SCHOOLS', `${recruiting.d3}`, '#8B5CF6')}
    </div>` : ''}
    <div class="narrative" style="margin-top:16px">
      ${recruiting.pursuing + recruiting.interested === 0
        ? 'No recruiting activity has been recorded.'
        : `The program has <strong>${recruiting.pursuing + recruiting.interested}</strong> college targets on the board,
           with <strong>${recruiting.pursuing}</strong> actively pursued and <strong>${recruiting.interested}</strong> of interest.
           ${recruiting.offers > 0 ? `There are currently <strong>${recruiting.offers}</strong> offer${recruiting.offers !== 1 ? 's' : ''} on the table.` : 'No offers received yet.'}`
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

  const [mode, setMode]               = useState<'week' | 'custom'>('week')
  const [weekStart, setWeekStart]     = useState(mostRecentMonday)
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() - 1)
    return d.toISOString().slice(0, 10)
  })
  const [customEnd, setCustomEnd]     = useState(todayISO)

  const [noteGeneral,   setGeneral]   = useState('')
  const [noteShooting,  setShooting]  = useState('')
  const [notePractice,  setPractice]  = useState('')
  const [noteGames,     setGames]     = useState('')
  const [noteRecruiting, setRecruiting] = useState('')

  const rangeStart = mode === 'week' ? weekStart : customStart
  const rangeEnd   = mode === 'week' ? addDays(weekStart, 6) : customEnd
  const rangeLabel = fmtRange(rangeStart, rangeEnd)

  const prevWeek     = () => setWeekStart(w => addDays(w, -7))
  const nextWeek     = () => { const n = addDays(weekStart, 7); if (n <= todayISO()) setWeekStart(n) }
  const canGoForward = addDays(weekStart, 7) <= todayISO()

  // Data hooks — all three already fetch the players map
  const { allStats: oldStats, games: oldGames, players: roster, isLoading: gLoad } = useTeamGames(teamId)
  const reports = useGameReports()
  const { sessions: practiceSessions, players: practicePlayersMap, isLoading: pLoad } = useTeamPractice(teamId)
  const { workouts: shootingWorkouts, players: shootingPlayers, isLoading: sLoad }   = useTeamShooting(teamId)
  const { targets, isLoading: cLoad }                                                 = useCollegeTargets(teamId)

  const isLoading = gLoad || pLoad || sLoad || cLoad || reports.isLoading

  // The Game Reports app owns its active season; earlier seasons stay in game_stats
  const gameStats = useMemo(() => [
    ...toLudoStats(reports.allStats, reports.players, roster),
    ...oldStats.filter(s => s.season !== reports.season),
  ], [reports.allStats, reports.players, reports.season, oldStats, roster])
  const allGames = useMemo(() => [
    ...reports.games.map(g => ({ ...g, location: '' })),
    ...oldGames.filter(g => g.season !== reports.season),
  ], [reports.games, reports.season, oldGames])

  // Filter to range
  const rangeGames = useMemo(() =>
    allGames.filter(g => inRange(g.date, rangeStart, rangeEnd)), [allGames, rangeStart, rangeEnd])

  const rangeGameStats = useMemo(() =>
    gameStats.filter(s => inRange(s.date, rangeStart, rangeEnd)), [gameStats, rangeStart, rangeEnd])

  const rangePractice = useMemo(() =>
    practiceSessions.filter(s => inRange(s.date, rangeStart, rangeEnd)), [practiceSessions, rangeStart, rangeEnd])

  const rangeShooting = useMemo(() =>
    shootingWorkouts.filter(w => inRange(w.date, rangeStart, rangeEnd)), [shootingWorkouts, rangeStart, rangeEnd])

  // ── Snapshot ──
  const wins   = rangeGames.filter(g => g.result === 'W').length
  const losses = rangeGames.filter(g => g.result === 'L').length
  const offers = targets.filter(t => t.offerReceived).length

  const activePlayers = new Set([
    ...rangeShooting.map(w => w.playerId),
    ...rangePractice.flatMap(s => s.rawStats.map(r => r.playerId)),
    ...rangeGameStats.map(s => s.playerId),
  ]).size

  // ── Shooting aggregates (all workout types) ──
  const fg3Made     = rangeShooting.reduce((a, w) => a + (w.hcFg3Made ?? 0), 0)
  const fg3Att      = rangeShooting.reduce((a, w) => a + (w.hcFg3Att ?? 0), 0)
  const ftMade      = rangeShooting.reduce((a, w) => a + (w.ftMakes ?? 0), 0)
  const ftAtt       = rangeShooting.reduce((a, w) => a + (w.ftAttempts ?? 0), 0)
  const baylorMade  = rangeShooting.reduce((a, w) => a + (w.baylorMakes ?? 0), 0)
  const baylorAtt   = rangeShooting.reduce((a, w) => a + (w.baylorAttempts ?? 0), 0)

  // ── Practice aggregates (fixed avgEffort) ──
  const effortSessions = rangePractice.filter(s => s.avgEffort != null)
  const avgEffort = effortSessions.length > 0
    ? effortSessions.reduce((a, s) => a + s.avgEffort!, 0) / effortSessions.length
    : null

  const levelSessions = rangePractice.filter(s => s.practiceLevel != null)
  const avgLevel = levelSessions.length > 0
    ? levelSessions.reduce((a, s) => a + s.practiceLevel!, 0) / levelSessions.length
    : null

  const pracFG3Made = rangePractice.reduce((a, s) => a + s.rawStats.reduce((b, r) => b + r.fgm3, 0), 0)
  const pracFG3Att  = rangePractice.reduce((a, s) => a + s.rawStats.reduce((b, r) => b + r.fga3, 0), 0)
  const pracFTMade  = rangePractice.reduce((a, s) => a + s.rawStats.reduce((b, r) => b + r.ftm, 0), 0)
  const pracFTAtt   = rangePractice.reduce((a, s) => a + s.rawStats.reduce((b, r) => b + r.fta, 0), 0)

  // ── Game aggregates ──
  const gameFG3Made = rangeGameStats.reduce((a, s) => a + s.fgm3, 0)
  const gameFG3Att  = rangeGameStats.reduce((a, s) => a + s.fga3, 0)
  const gameFTMade  = rangeGameStats.reduce((a, s) => a + s.ftm, 0)
  const gameFTAtt   = rangeGameStats.reduce((a, s) => a + s.fta, 0)

  // ── Per-player leaderboards ──
  const shootingLeaderboard = useMemo<ShootingRow[]>(() => {
    const byPlayer = new Map<string, ShootingRow>()
    for (const w of rangeShooting) {
      const name = shootingPlayers.get(w.playerId)?.name ?? 'Unknown'
      const { made, att } = workoutMakesAttempts(w)
      const cur = byPlayer.get(w.playerId) ?? { name, sessions: 0, made: 0, att: 0 }
      byPlayer.set(w.playerId, { name, sessions: cur.sessions + 1, made: cur.made + made, att: cur.att + att })
    }
    return [...byPlayer.values()].sort((a, b) => b.sessions - a.sessions).slice(0, 5)
  }, [rangeShooting, shootingPlayers])

  const practiceLeaderboard = useMemo<PracticeRow[]>(() => {
    const byPlayer = new Map<string, { sessions: number; effortSum: number; effortCnt: number; potd: number }>()
    for (const session of rangePractice) {
      for (const stat of session.rawStats) {
        const cur = byPlayer.get(stat.playerId) ?? { sessions: 0, effortSum: 0, effortCnt: 0, potd: 0 }
        byPlayer.set(stat.playerId, {
          sessions:   cur.sessions + 1,
          effortSum:  cur.effortSum + (stat.effortRating ?? 0),
          effortCnt:  cur.effortCnt + (stat.effortRating != null ? 1 : 0),
          potd:       cur.potd + (stat.isPlayerOfDay ? 1 : 0),
        })
      }
    }
    return [...byPlayer.entries()]
      .map(([pid, v]) => ({
        name:       practicePlayersMap.get(pid)?.name ?? 'Unknown',
        sessions:   v.sessions,
        avgEffort:  v.effortCnt > 0 ? v.effortSum / v.effortCnt : null,
        potd:       v.potd,
      }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 5)
  }, [rangePractice, practicePlayersMap])

  const gamesLeaderboard = useMemo<GamesRow[]>(() => {
    const byPlayer = new Map<string, { pts: number; gp: number }>()
    for (const s of rangeGameStats) {
      const cur = byPlayer.get(s.playerId) ?? { pts: 0, gp: 0 }
      byPlayer.set(s.playerId, { pts: cur.pts + s.pts, gp: cur.gp + 1 })
    }
    const rosterMap = new Map(roster.map(p => [p.id, p.name]))
    return [...byPlayer.entries()]
      .map(([pid, v]) => ({ name: rosterMap.get(pid) ?? reports.players.find(p => `jersey-${p.id}` === pid)?.name ?? 'Unknown', ...v, ppg: v.gp > 0 ? v.pts / v.gp : 0 }))
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 5)
  }, [rangeGameStats, roster, reports.players])

  function handleGenerate() {
    const html = buildReportHTML({
      rangeLabel,
      genDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      snapshot: {
        activePlayers, totalPlayers: roster.length,
        shootingSessions: rangeShooting.length,
        practiceSessions: rangePractice.length,
        wins, losses, offers,
      },
      shooting: { sessions: rangeShooting.length, fg3Made, fg3Att, ftMade, ftAtt, baylorMade, baylorAtt },
      practice: {
        sessions: rangePractice.length,
        avgEffort, avgLevel,
        fgPct: pracFG3Att > 0 ? pracFG3Made / pracFG3Att : 0,
        ftPct: pracFTAtt  > 0 ? pracFTMade  / pracFTAtt  : 0,
      },
      games: {
        entries: rangeGames,
        fg3Pct: gameFG3Att > 0 ? gameFG3Made / gameFG3Att : 0,
        ftPct:  gameFTAtt  > 0 ? gameFTMade  / gameFTAtt  : 0,
        topScorer: '', topPts: 0,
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
      leaderboards: { shooting: shootingLeaderboard, practice: practiceLeaderboard, games: gamesLeaderboard },
    })
    const win = window.open('', '_blank')
    if (win) { win.document.write(html); win.document.close(); setTimeout(() => win.print(), 600) }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>
      <div style={{ paddingTop: 12 }}>
        <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0 }}>PROGRAM REPORT</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-dim)' }}>Generate a printable 5-page PDF for any date range</p>
      </div>

      {/* Date range card */}
      <div className="rounded overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="p-3">
          <div className="flex gap-1 p-1 rounded" style={{ background: 'var(--bg-raised)' }}>
            {(['week', 'custom'] as const).map(m => (
              <button key={m} onClick={() => setMode(m)}
                      className="flex-1 py-2 rounded text-sm font-bold"
                      style={{ background: mode === m ? '#B20000' : 'transparent', color: mode === m ? '#fff' : 'var(--text-dim)' }}>
                {m === 'week' ? 'This Week' : 'Custom Range'}
              </button>
            ))}
          </div>
        </div>
        <div className="border-t" style={{ borderColor: 'var(--border)' }} />
        {mode === 'week' ? (
          <div className="flex items-center gap-4 px-5 py-4">
            <button onClick={prevWeek} className="w-9 h-9 flex items-center justify-center rounded-full text-sm font-black"
                    style={{ background: 'var(--bg-raised)', color: '#B20000', border: '1px solid var(--border)' }}>‹</button>
            <div className="flex-1 text-center">
              <p className="text-sm font-black" style={{ color: 'var(--text)' }}>{rangeLabel}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>Mon – Sun</p>
            </div>
            <button onClick={nextWeek} disabled={!canGoForward}
                    className="w-9 h-9 flex items-center justify-center rounded-full text-sm font-black"
                    style={{ background: 'var(--bg-raised)', color: canGoForward ? '#B20000' : 'var(--text-dim)', border: '1px solid var(--border)' }}>›</button>
          </div>
        ) : (
          <div>
            {[
              { label: 'From', value: customStart, set: setCustomStart },
              { label: 'To',   value: customEnd,   set: setCustomEnd   },
            ].map(({ label, value, set }, i) => (
              <div key={label} className={`flex items-center justify-between px-5 py-4${i > 0 ? ' border-t' : ''}`}
                   style={{ borderColor: 'var(--border)' }}>
                <span className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>{label}</span>
                <input type="date" value={value} onChange={e => set(e.target.value)}
                       max={todayISO()}
                       className="bg-transparent text-sm font-semibold outline-none"
                       style={{ colorScheme: 'light', color: 'var(--text)' }} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Snapshot */}
      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>RANGE SNAPSHOT</span>
          {isLoading && (
            <div className="w-3.5 h-3.5 border-2 rounded-full animate-spin"
                 style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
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
          <SnapCell label="ACTIVE" value={String(activePlayers)} color={activePlayers > 0 ? '#34D399' : '#fff'} />
        </div>
      </div>

      {/* Live leaderboard preview */}
      {!isLoading && (shootingLeaderboard.length > 0 || practiceLeaderboard.length > 0 || gamesLeaderboard.length > 0) && (
        <div className="space-y-3">
          <p className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>PERIOD LEADERBOARDS</p>
          {shootingLeaderboard.length > 0 && (
            <LeaderboardCard
              icon="🎯" title="SHOOTING — SESSIONS" color="#3B82F6"
              rows={shootingLeaderboard.map(r => ({
                name: r.name,
                sessions: r.sessions,
                makes: r.att > 0 ? `${r.made}/${r.att}` : String(r.made),
                pct: r.att > 0 ? `${Math.round(r.made / r.att * 100)}%` : '—',
              }))}
              cols={[
                { key: 'sessions', label: 'SESS' },
                { key: 'makes',    label: 'M/A' },
                { key: 'pct',      label: 'FG%' },
              ]}
            />
          )}
          {practiceLeaderboard.length > 0 && (
            <LeaderboardCard
              icon="🏀" title="PRACTICE — ATTENDANCE" color="#059669"
              rows={practiceLeaderboard.map(r => ({
                name: r.name,
                sessions: r.sessions,
                effort: r.avgEffort != null ? r.avgEffort.toFixed(1) : '—',
                potd: r.potd > 0 ? `⭐×${r.potd}` : '—',
              }))}
              cols={[
                { key: 'sessions', label: 'SESS' },
                { key: 'effort',   label: 'EFFORT' },
                { key: 'potd',     label: 'POTD' },
              ]}
            />
          )}
          {gamesLeaderboard.length > 0 && (
            <LeaderboardCard
              icon="🏆" title="GAMES — SCORING" color="#B20000"
              rows={gamesLeaderboard.map(r => ({
                name: r.name,
                gp:   r.gp,
                pts:  r.pts,
                ppg:  r.ppg.toFixed(1),
              }))}
              cols={[
                { key: 'gp',  label: 'GP' },
                { key: 'pts', label: 'PTS' },
                { key: 'ppg', label: 'PPG' },
              ]}
            />
          )}
        </div>
      )}

      {/* Section notes */}
      <div className="space-y-3">
        <p className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>SECTION NOTES</p>
        <NoteCard icon="📋" color="#B20000" title="GENERAL — EXECUTIVE SUMMARY"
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

      {/* Generate */}
      <button onClick={handleGenerate} disabled={isLoading}
              className="w-full py-4 rounded text-base font-black text-white flex items-center justify-center gap-3"
              style={{ background: isLoading ? '#8C0000' : '#B20000' }}>
        <span>📄</span>
        {isLoading ? 'Loading data…' : 'Generate PDF Report'}
      </button>

      <p className="text-center text-xs" style={{ color: '#4B5563' }}>
        Opens a print preview · use browser Print → Save as PDF
      </p>
    </div>
  )
}
