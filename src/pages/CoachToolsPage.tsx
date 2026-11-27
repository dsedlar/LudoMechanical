import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Shield, BookOpen, ClipboardList, Target, Trophy, BarChart2,
  FileText, ListChecks, AlertTriangle, XCircle, CheckCircle2,
  Check, CalendarDays, Lock, Users, ChevronRight, ChevronUp,
  UserPlus, Pencil, MessageSquare, Film, Dumbbell, PlaneTakeoff, MapPin,
  type LucideIcon,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { isStaff, EVENT_TYPE_META, TODO_PRIORITY_META } from '../types'
import type {
  ShootingWorkout, GameStat, PracticeSession, LudoPrompt, TeamTodo, TodoPriority,
} from '../types'
import { useTeamGames, gameEntries } from '../hooks/useTeamGames'
import type { GameEntry } from '../hooks/useTeamGames'
import { useTeamPractice } from '../hooks/useTeamPractice'
import { useTeamShooting } from '../hooks/useTeamShooting'
import { useLudoPrompt } from '../hooks/useLudoPrompt'
import { useNextEvent } from '../hooks/useNextEvent'
import { useTeamTodos } from '../hooks/useTeamTodos'
import { useTeamGrades } from '../hooks/useTeamGrades'

const TEAM_ID = 'ves-basketball'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function deriveSeason() {
  const now = new Date()
  const y   = now.getFullYear()
  return now.getMonth() >= 10 ? `${y}-${y + 1}` : `${y - 1}-${y}`
}

function fmt1(n: number) { return n.toFixed(1) }
function pct(n: number)  { return n > 0 ? `${Math.round(n * 100)}%` : '—' }

function gradeLabel(effort: number): { letter: string; color: string } {
  if (effort >= 9) return { letter: 'A', color: '#34D399' }
  if (effort >= 7) return { letter: 'B', color: '#3B82F6' }
  if (effort >= 5) return { letter: 'C', color: '#F59E0B' }
  if (effort >= 3) return { letter: 'D', color: '#F97316' }
  return { letter: 'F', color: '#EF4444' }
}

function workoutTotals(workouts: ShootingWorkout[]): { makes: number; attempts: number } {
  return workouts.reduce((acc, w) => {
    if (w.workoutType === 'Baylor') {
      return { makes: acc.makes + (w.baylorMakes ?? 0), attempts: acc.attempts + (w.baylorAttempts ?? 0) }
    }
    if (w.workoutType === 'Free Throws') {
      return { makes: acc.makes + (w.ftMakes ?? 0), attempts: acc.attempts + (w.ftAttempts ?? 0) }
    }
    return {
      makes:    acc.makes    + (w.hcFg2Made ?? 0) + (w.hcFg3Made ?? 0),
      attempts: acc.attempts + (w.hcFg2Att  ?? 0) + (w.hcFg3Att  ?? 0),
    }
  }, { makes: 0, attempts: 0 })
}

// ─── Greeting Header ──────────────────────────────────────────────────────────
function GreetingHeader({ name }: { name: string }) {
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const initials = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className="flex items-start justify-between pt-1">
      <div>
        <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>{greeting}</p>
        <h1 className="text-3xl font-black mt-0.5" style={{ color: 'var(--text)' }}>{name}</h1>
      </div>
      <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 font-black text-sm text-white"
           style={{ background: '#B20000' }}>
        {initials}
      </div>
    </div>
  )
}

// ─── Ludo Prompt Card ─────────────────────────────────────────────────────────
function SetPromptModal({ teamId, current, authorName, onClose }: {
  teamId: string; current: LudoPrompt | null; authorName: string; onClose: () => void
}) {
  const [text, setText]         = useState(current?.text ?? '')
  const [isSaving, setSaving]   = useState(false)
  const [error, setError]       = useState('')

  async function handleSave() {
    if (!text.trim() || isSaving) return
    setSaving(true); setError('')
    try {
      const today = new Date().toISOString().slice(0, 10)
      if (current) {
        const { error: sbErr } = await supabase.from('ludo_prompts').update({ text: text.trim() }).eq('id', current.id)
        if (sbErr) throw sbErr
      } else {
        const { error: sbErr } = await supabase.from('ludo_prompts').insert({
          team_id: teamId, text: text.trim(), author: authorName, date: today, pinned: false,
        })
        if (sbErr) throw sbErr
      }
      onClose()
    } catch (e: any) {
      setError(e.message ?? 'Failed to save')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-6 space-y-4"
           style={{ background: 'var(--bg-card)' }}>
        <h2 className="text-lg font-black" style={{ color: 'var(--text)', fontFamily: 'var(--font-compressed)' }}>TODAY'S PROMPT</h2>
        <textarea value={text} onChange={e => setText(e.target.value)} rows={4}
                  placeholder="Enter a motivational thought, challenge, or reflection for the team…"
                  className="w-full px-3 py-2.5 rounded-xl text-sm resize-none outline-none"
                  style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text)' }} />
        {error && <p className="text-xs" style={{ color: '#EF4444' }}>{error}</p>}
        <div className="flex gap-3">
          <button onClick={onClose}
                  className="flex-1 py-3 rounded-xl text-sm font-semibold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>Cancel</button>
          <button onClick={handleSave} disabled={!text.trim() || isSaving}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: '#EC4899', opacity: !text.trim() || isSaving ? 0.5 : 1 }}>
            {isSaving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

function LudoPromptCard({ teamId, authorName, canEdit }: {
  teamId: string; authorName: string; canEdit: boolean
}) {
  const { prompt, isLoading } = useLudoPrompt(teamId)
  const [showSet, setShowSet] = useState(false)

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2">
          <BookOpen size={13} style={{ color: '#EC4899' }} />
          <span className="text-xs font-bold tracking-widest" style={{ color: '#EC4899' }}>LUDO PROMPT OF THE DAY</span>
        </div>
        {canEdit && (
          <button onClick={() => setShowSet(true)} className="text-xs font-semibold" style={{ color: '#EC4899' }}>
            {prompt ? 'Change' : 'Set Prompt'}
          </button>
        )}
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <div className="w-4 h-4 border-2 rounded-full animate-spin"
               style={{ borderColor: '#EC4899', borderTopColor: 'transparent' }} />
        </div>
      ) : prompt ? (
        <div className="px-4 py-4 space-y-3">
          <p className="text-base font-medium leading-relaxed" style={{ color: 'var(--text)' }}>{prompt.text}</p>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>Set by {prompt.author}</span>
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
              {new Date(prompt.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center py-8 gap-3">
          <BookOpen size={28} strokeWidth={1.25} style={{ color: 'var(--text-dim)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--text-dim)' }}>No prompt set for today</p>
          {canEdit && (
            <button onClick={() => setShowSet(true)}
                    className="px-4 py-2 rounded-full text-sm font-semibold text-white"
                    style={{ background: '#EC4899' }}>
              Set Today's Prompt
            </button>
          )}
        </div>
      )}
      {showSet && (
        <SetPromptModal teamId={teamId} current={prompt} authorName={authorName} onClose={() => setShowSet(false)} />
      )}
    </div>
  )
}

// ─── Next Event Card ──────────────────────────────────────────────────────────
const EVENT_ICON: Record<string, LucideIcon> = {
  practice: ClipboardList,
  game:     Trophy,
  workout:  Dumbbell,
  film:     Film,
  meeting:  Users,
  travel:   PlaneTakeoff,
  other:    MapPin,
}

function NextEventCard({ teamId, onClick }: { teamId: string; onClick: () => void }) {
  const { event, isLoading } = useNextEvent(teamId)
  if (isLoading) return null

  const daysUntil = event
    ? Math.ceil((new Date(event.date).getTime() - Date.now()) / 86400000)
    : null

  return (
    <button onClick={onClick}
            className="w-full text-left rounded-2xl p-4 flex items-center gap-4"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
      <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
           style={{ background: '#3B82F622' }}>
        {(() => { const I = event ? (EVENT_ICON[event.type] ?? MapPin) : CalendarDays; return <I size={22} strokeWidth={1.5} style={{ color: '#3B82F6' }} /> })()}
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-xs font-bold tracking-widest block mb-0.5" style={{ color: 'var(--text-dim)' }}>NEXT EVENT</span>
        {event ? (
          <>
            <p className="font-bold text-sm truncate" style={{ color: 'var(--text)' }}>{event.title}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {new Date(event.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              {event.location ? ` · ${event.location}` : ''}
            </p>
          </>
        ) : (
          <p className="font-bold text-sm" style={{ color: 'var(--text)' }}>No upcoming events</p>
        )}
      </div>
      {daysUntil !== null && (
        <div className="flex flex-col items-center shrink-0">
          <span className="text-2xl font-black" style={{ color: '#3B82F6' }}>
            {daysUntil === 0 ? 'Today' : `${daysUntil}`}
          </span>
          {daysUntil !== 0 && (
            <span className="text-xs font-bold tracking-wider" style={{ color: 'var(--text-dim)' }}>DAYS</span>
          )}
        </div>
      )}
    </button>
  )
}

// ─── Season Record Card ───────────────────────────────────────────────────────
function SeasonRecordCard({
  allStats, allGames, isLoading, teamId, canAdmin, onClick,
}: {
  allStats: GameStat[]; allGames: GameEntry[]; isLoading: boolean
  teamId: string; canAdmin: boolean; onClick: () => void
}) {
  const [stateRank, setStateRank]   = useState('')
  const [editingRank, setEditRank]  = useState(false)
  const [rankDraft, setRankDraft]   = useState('')
  const [savingRank, setSavingRank] = useState(false)

  useEffect(() => {
    supabase.from('teams').select('state_rank').eq('id', teamId).maybeSingle()
      .then(({ data }) => { if (data) setStateRank(data.state_rank ?? '') })
  }, [teamId])

  async function saveRank() {
    setSavingRank(true)
    try {
      await supabase.from('teams').update({ state_rank: rankDraft.trim() }).eq('id', teamId)
      setStateRank(rankDraft.trim())
      setEditRank(false)
    } finally { setSavingRank(false) }
  }
  const currentSeason = useMemo(() => {
    const seasons = Array.from(new Set(allGames.map(g => g.season))).sort().reverse()
    return seasons[0] ?? deriveSeason()
  }, [allGames])

  const { games, wins, losses, bracWins, bracLosses, toPerGame, fg3Pct, ftPct, pppAvg } = useMemo(() => {
    const games = gameEntries(allStats).filter(g => g.season === currentSeason)
    const stats = allStats.filter(s => s.season === currentSeason)
    const wins   = games.filter(g => g.result === 'W').length
    const losses = games.length - wins
    const bracGames = games.filter(g => g.gameType === 'BRAC Conference')
    const bracWins  = bracGames.filter(g => g.result === 'W').length
    const totFga3 = stats.reduce((a, s) => a + s.fga3, 0)
    const totFgm3 = stats.reduce((a, s) => a + s.fgm3, 0)
    const totFta  = stats.reduce((a, s) => a + s.fta, 0)
    const totFtm  = stats.reduce((a, s) => a + s.ftm, 0)
    const fg3Pct  = totFga3 > 0 ? totFgm3 / totFga3 : 0
    const ftPct   = totFta  > 0 ? totFtm  / totFta  : 0
    const toByGame = new Map<string, number>()
    for (const s of stats) {
      const k = `${s.date}-${s.opponent}`
      toByGame.set(k, (toByGame.get(k) ?? 0) + s.to)
    }
    const toVals   = [...toByGame.values()]
    const toPerGame = toVals.length > 0 ? toVals.reduce((a, b) => a + b, 0) / toVals.length : 0
    const pppByGame = new Map<string, number>()
    for (const s of stats.filter(s => (s.teamPPP ?? 0) > 0)) {
      pppByGame.set(`${s.date}-${s.opponent}`, s.teamPPP!)
    }
    const pppVals = [...pppByGame.values()]
    const pppAvg  = pppVals.length > 0 ? pppVals.reduce((a, b) => a + b, 0) / pppVals.length : 0
    return { games, wins, losses, bracWins, bracLosses: bracGames.length - bracWins, toPerGame, fg3Pct, ftPct, pppAvg }
  }, [allStats, currentSeason])

  if (isLoading) {
    return (
      <div className="rounded-2xl flex items-center justify-center py-10" style={{ background: 'var(--bg-card)' }}>
        <div className="w-5 h-5 border-2 rounded-full animate-spin"
             style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
      </div>
    )
  }
  if (games.length === 0) return null

  const toColor  = toPerGame > 18 ? '#EF4444' : toPerGame > 14 ? '#F59E0B' : '#34D399'
  const fg3Color = fg3Pct >= 0.35 ? '#34D399' : fg3Pct >= 0.28 ? '#F59E0B' : fg3Pct > 0 ? '#EF4444' : 'var(--text-dim)'
  const ftColor  = ftPct  >= 0.70 ? '#34D399' : ftPct  >= 0.55 ? '#F59E0B' : ftPct  > 0 ? '#EF4444' : 'var(--text-dim)'
  const pppColor = pppAvg >= 1.00 ? '#34D399' : pppAvg >= 0.90 ? '#F59E0B' : pppAvg > 0 ? '#EF4444' : 'var(--text-dim)'

  return (
    <button onClick={onClick} className="w-full text-left rounded-2xl overflow-hidden"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>
          SEASON RECORD · {currentSeason}
        </span>
        <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>Full Stats ›</span>
      </div>
      <div className="flex border-t border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex-1 flex flex-col items-center py-4">
          <span className="text-xs font-bold tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>OVERALL</span>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-black" style={{ color: 'var(--text)' }}>{wins}</span>
            <span className="text-xl font-bold" style={{ color: 'var(--text-dim)' }}>–</span>
            <span className="text-3xl font-black" style={{ color: 'var(--text)' }}>{losses}</span>
          </div>
          <span className="text-xs font-semibold mt-1" style={{ color: 'var(--text-dim)' }}>
            {games.length > 0 ? `${Math.round(wins / games.length * 100)}% WIN` : ''}
          </span>
        </div>
        <div className="w-px self-stretch" style={{ background: 'var(--border)' }} />
        <div className="flex-1 flex flex-col items-center py-4">
          <span className="text-xs font-bold tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>BRAC</span>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-black" style={{ color: 'var(--text)' }}>{bracWins}</span>
            <span className="text-xl font-bold" style={{ color: 'var(--text-dim)' }}>–</span>
            <span className="text-3xl font-black" style={{ color: 'var(--text)' }}>{bracLosses}</span>
          </div>
          <span className="text-xs font-semibold mt-1" style={{ color: 'var(--text-dim)' }}>CONFERENCE</span>
        </div>
        <div className="w-px self-stretch" style={{ background: 'var(--border)' }} />
        <div className="flex-1 flex flex-col items-center py-4">
          <span className="text-xs font-bold tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>PPP</span>
          <span className="text-3xl font-black" style={{ color: pppColor }}>
            {pppAvg > 0 ? pppAvg.toFixed(2) : '—'}
          </span>
          <span className="text-xs font-semibold mt-1" style={{ color: 'var(--text-dim)' }}>PTS/POSS</span>
        </div>
        <div className="w-px self-stretch" style={{ background: 'var(--border)' }} />
        {/* State Rank */}
        <div className="flex-1 flex flex-col items-center py-4">
          <span className="text-xs font-bold tracking-widest mb-1" style={{ color: 'var(--text-dim)' }}>STATE</span>
          {editingRank ? (
            <div className="flex flex-col items-center gap-1 px-1">
              <input autoFocus value={rankDraft} onChange={e => setRankDraft(e.target.value)}
                     onKeyDown={e => e.key === 'Enter' && saveRank()}
                     placeholder="#5" className="w-full text-center text-sm font-bold rounded-lg px-2 py-1 outline-none"
                     style={{ background: 'var(--bg-raised)', border: '1px solid #B20000', color: 'var(--text)' }} />
              <div className="flex gap-1">
                <button onClick={() => setEditRank(false)}
                        className="text-xs px-2 py-0.5 rounded" style={{ color: 'var(--text-dim)' }}>✕</button>
                <button onClick={saveRank} disabled={savingRank}
                        className="text-xs px-2 py-0.5 rounded font-bold text-white"
                        style={{ background: '#B20000' }}>{savingRank ? '…' : '✓'}</button>
              </div>
            </div>
          ) : (
            <button onClick={() => { if (canAdmin) { setRankDraft(stateRank); setEditRank(true) } }}
                    className="flex flex-col items-center">
              <span className="text-3xl font-black" style={{ color: stateRank ? 'var(--text)' : 'var(--text-dim)' }}>
                {stateRank || '—'}
              </span>
              {canAdmin && (
                <span className="text-xs font-semibold mt-1" style={{ color: 'var(--text-dim)' }}>tap to edit</span>
              )}
            </button>
          )}
        </div>
      </div>
      <div className="flex">
        {[
          { label: 'TO/G', value: toPerGame > 0 ? fmt1(toPerGame) : '—', color: toColor },
          { label: '3FG%', value: pct(fg3Pct), color: fg3Color },
          { label: 'FT%',  value: pct(ftPct),  color: ftColor  },
        ].map((item, i) => (
          <div key={item.label} className="flex-1 flex flex-col items-center py-3 relative">
            {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
            <span className="text-xl font-black" style={{ color: item.color }}>{item.value}</span>
            <span className="text-xs font-bold tracking-wider mt-0.5" style={{ color: 'var(--text-dim)' }}>{item.label}</span>
          </div>
        ))}
      </div>
    </button>
  )
}

// ─── Practice Pulse Card ──────────────────────────────────────────────────────
function PracticePulseCard({
  sessions, isLoading, onClick,
}: { sessions: PracticeSession[]; isLoading: boolean; onClick: () => void }) {
  const { total, last30, avgEffort } = useMemo(() => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 30)
    const cutoffStr = cutoff.toISOString().slice(0, 10)
    const last30    = sessions.filter(s => s.date >= cutoffStr).length
    const efforts   = sessions.filter(s => s.avgEffort !== null).map(s => s.avgEffort!)
    const avgEffort = efforts.length > 0 ? efforts.reduce((a, b) => a + b, 0) / efforts.length : null
    return { total: sessions.length, last30, avgEffort }
  }, [sessions])
  const grade = avgEffort !== null ? gradeLabel(avgEffort) : null

  return (
    <button onClick={onClick}
            className="flex-1 flex flex-col rounded-2xl overflow-hidden text-left"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <div className="w-7 h-7 rounded-lg flex items-center justify-center"
             style={{ background: '#B2000022' }}>
          <ClipboardList size={14} strokeWidth={1.75} style={{ color: '#B20000' }} />
        </div>
        <span className="text-xs font-bold tracking-wider" style={{ color: '#B20000' }}>PRACTICE</span>
      </div>
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className="w-4 h-4 border-2 rounded-full animate-spin"
               style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
        </div>
      ) : (
        <div className="px-3 pb-3 space-y-2 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black" style={{ color: 'var(--text)' }}>{total}</span>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>sessions</span>
          </div>
          <div className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>{last30} in last 30 days</div>
          {grade && (
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-lg font-black" style={{ color: grade.color }}>{grade.letter}</span>
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>effort ({fmt1(avgEffort!)} avg)</span>
            </div>
          )}
        </div>
      )}
      <div className="px-3 py-2 border-t text-xs font-semibold text-right"
           style={{ borderColor: 'var(--border)', color: 'var(--text-dim)' }}>View →</div>
    </button>
  )
}

// ─── Shooting Pulse Card ──────────────────────────────────────────────────────
function ShootingPulseCard({
  workouts, isLoading, onClick,
}: { workouts: ShootingWorkout[]; isLoading: boolean; onClick: () => void }) {
  const { total, last30, makes, attempts, fgPct } = useMemo(() => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 30)
    const cutoffStr = cutoff.toISOString().slice(0, 10)
    const last30    = workouts.filter(w => w.date >= cutoffStr).length
    const { makes, attempts } = workoutTotals(workouts)
    const fgPct = attempts > 0 ? makes / attempts : 0
    return { total: workouts.length, last30, makes, attempts, fgPct }
  }, [workouts])
  const fgColor = fgPct >= 0.45 ? '#34D399' : fgPct >= 0.35 ? '#F59E0B' : fgPct > 0 ? '#EF4444' : 'var(--text-dim)'

  return (
    <button onClick={onClick}
            className="flex-1 flex flex-col rounded-2xl overflow-hidden text-left"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <div className="w-7 h-7 rounded-lg flex items-center justify-center"
             style={{ background: '#8B5CF622' }}>
          <Target size={14} strokeWidth={1.75} style={{ color: '#8B5CF6' }} />
        </div>
        <span className="text-xs font-bold tracking-wider" style={{ color: '#8B5CF6' }}>SHOOTING</span>
      </div>
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className="w-4 h-4 border-2 rounded-full animate-spin"
               style={{ borderColor: '#8B5CF6', borderTopColor: 'transparent' }} />
        </div>
      ) : (
        <div className="px-3 pb-3 space-y-2 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black" style={{ color: 'var(--text)' }}>{total}</span>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>workouts</span>
          </div>
          <div className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>{last30} in last 30 days</div>
          {attempts > 0 && (
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-lg font-black" style={{ color: fgColor }}>{pct(fgPct)}</span>
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>FG% ({makes}/{attempts})</span>
            </div>
          )}
        </div>
      )}
      <div className="px-3 py-2 border-t text-xs font-semibold text-right"
           style={{ borderColor: 'var(--border)', color: 'var(--text-dim)' }}>View →</div>
    </button>
  )
}

// ─── Team Grades Card ─────────────────────────────────────────────────────────
function GradeImportModal({ teamId, onClose }: { teamId: string; onClose: () => void }) {
  const [csv, setCsv]           = useState('')
  const [isSaving, setSaving]   = useState(false)
  const [error, setError]       = useState('')
  const [preview, setPreview]   = useState<{ name: string; pct: number; gpa: number }[]>([])

  function parseCsv(raw: string) {
    const rows: { name: string; pct: number; gpa: number }[] = []
    for (const line of raw.trim().split('\n').filter(l => l.trim())) {
      const cols = line.split(',').map(c => c.trim())
      if (cols.length < 3) continue
      const name = cols[0]; const pct = parseFloat(cols[1]); const gpa = parseFloat(cols[2])
      if (name && !isNaN(pct) && !isNaN(gpa)) rows.push({ name, pct, gpa })
    }
    return rows
  }

  function handleChange(val: string) { setCsv(val); setPreview(parseCsv(val)); setError('') }

  async function handleSave() {
    const rows = parseCsv(csv)
    if (rows.length === 0) { setError('No valid rows found. Expected: Name, Grade%, GPA'); return }
    setSaving(true); setError('')
    try {
      const today  = new Date().toISOString().slice(0, 10)
      const yr     = new Date().getFullYear()
      const season = new Date().getMonth() >= 10 ? `${yr}-${yr + 1}` : `${yr - 1}-${yr}`
      const { error: sbErr } = await supabase.from('team_grades').insert(
        rows.map(r => ({
          team_id:     teamId,
          player_id:   r.name.toLowerCase().replace(/\s+/g, '-'),
          player_name: r.name,
          grade_pct:   r.pct,
          gpa:         r.gpa,
          import_date: today,
          season,
        }))
      )
      if (sbErr) throw sbErr
      onClose()
    } catch (e: any) {
      setError(e.message ?? 'Failed to save')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
           style={{ background: 'var(--bg-card)' }}>
        <div>
          <h2 className="text-lg font-black" style={{ color: 'var(--text)', fontFamily: 'var(--font-compressed)' }}>IMPORT GRADES</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-dim)' }}>
            Paste CSV: <span className="font-mono" style={{ color: 'var(--text-muted)' }}>Name, Grade%, GPA</span> — one player per line.
          </p>
        </div>
        <textarea value={csv} onChange={e => handleChange(e.target.value)} rows={8}
                  placeholder={"John Smith, 88.5, 3.2\nJane Doe, 72.1, 2.8"}
                  className="w-full px-3 py-2.5 rounded-xl text-sm font-mono resize-none outline-none"
                  style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text)' }} />
        {preview.length > 0 && (
          <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
            <div className="px-3 py-1.5 text-xs font-bold tracking-widest"
                 style={{ color: 'var(--text-dim)', background: 'var(--bg-raised)' }}>
              PREVIEW — {preview.length} players
            </div>
            {preview.slice(0, 5).map((r, i) => (
              <div key={i} className="flex justify-between px-3 py-2 border-t text-xs"
                   style={{ borderColor: 'var(--border)' }}>
                <span className="font-semibold" style={{ color: 'var(--text)' }}>{r.name}</span>
                <span style={{ color: r.pct >= 80 ? '#34D399' : r.pct >= 70 ? '#F59E0B' : '#EF4444' }}>
                  {r.pct}% · {r.gpa.toFixed(2)} GPA
                </span>
              </div>
            ))}
            {preview.length > 5 && (
              <div className="px-3 py-2 text-xs" style={{ color: 'var(--text-dim)' }}>+{preview.length - 5} more…</div>
            )}
          </div>
        )}
        {error && <p className="text-xs" style={{ color: '#EF4444' }}>{error}</p>}
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-dim)' }}>Cancel</button>
          <button onClick={handleSave} disabled={preview.length === 0 || isSaving}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: '#3B82F6', opacity: preview.length === 0 || isSaving ? 0.5 : 1 }}>
            {isSaving ? 'Saving…' : `Save ${preview.length} Players`}
          </button>
        </div>
      </div>
    </div>
  )
}

function TeamGradesCard({ teamId }: { teamId: string }) {
  const { stats, isLoading } = useTeamGrades(teamId)
  const [showImport, setShowImport] = useState(false)
  const pctColor = (p: number) => p >= 80 ? '#34D399' : p >= 70 ? '#F59E0B' : '#EF4444'

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2">
          <span style={{ color: '#3B82F6' }}>📚</span>
          <span className="text-xs font-bold tracking-widest" style={{ color: '#3B82F6' }}>TEAM ACADEMICS</span>
        </div>
        <button onClick={() => setShowImport(true)} className="text-xs font-semibold" style={{ color: '#3B82F6' }}>
          {stats ? 'Update' : 'Import'}
        </button>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <div className="w-4 h-4 border-2 rounded-full animate-spin"
               style={{ borderColor: '#3B82F6', borderTopColor: 'transparent' }} />
        </div>
      ) : stats ? (
        <div>
          <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="flex-1 flex flex-col items-center py-4">
              <span className="text-3xl font-black" style={{ color: pctColor(stats.avgPct) }}>
                {stats.avgPct.toFixed(1)}%
              </span>
              <span className="text-xs font-semibold mt-1" style={{ color: 'var(--text-dim)' }}>
                {stats.avgGPA.toFixed(2)} GPA
              </span>
              <span className="text-xs font-bold tracking-widest mt-0.5" style={{ color: 'var(--text-dim)' }}>TEAM AVG</span>
            </div>
            <div className="w-px self-stretch" style={{ background: 'var(--border)' }} />
            <div className="flex-1 flex flex-col justify-center px-4 py-3 gap-1.5">
              {[
                { label: 'Eligible',     value: stats.playerCount - stats.cantStart, color: '#34D399' },
                { label: "Can't Start",  value: stats.cantStart - stats.notEligible, color: stats.cantStart > stats.notEligible ? '#F59E0B' : 'var(--text-dim)' },
                { label: 'Not Eligible', value: stats.notEligible, color: stats.notEligible > 0 ? '#EF4444' : 'var(--text-dim)' },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-center">
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{row.label}</span>
                  <span className="text-sm font-bold" style={{ color: row.color }}>{row.value}</span>
                </div>
              ))}
            </div>
          </div>
          {stats.notEligible > 0 && (
            <div className="flex items-center gap-2 px-4 py-2.5 border-b"
                 style={{ borderColor: 'var(--border)', background: '#EF444410' }}>
              <XCircle size={14} strokeWidth={1.75} style={{ color: '#EF4444', flexShrink: 0 }} />
              <span className="text-xs font-semibold" style={{ color: '#EF4444' }}>
                {stats.notEligible} player{stats.notEligible > 1 ? 's' : ''} NOT ELIGIBLE — below 70%
              </span>
            </div>
          )}
          {stats.cantStart - stats.notEligible > 0 && (
            <div className="flex items-center gap-2 px-4 py-2.5 border-b"
                 style={{ borderColor: 'var(--border)', background: '#F59E0B10' }}>
              <AlertTriangle size={14} strokeWidth={1.75} style={{ color: '#F59E0B', flexShrink: 0 }} />
              <span className="text-xs font-semibold" style={{ color: '#F59E0B' }}>
                {stats.cantStart - stats.notEligible} player{stats.cantStart - stats.notEligible > 1 ? 's' : ''} cannot start — below 75%
              </span>
            </div>
          )}
          {stats.notEligible === 0 && stats.cantStart === 0 && (
            <div className="flex items-center gap-2 px-4 py-2.5" style={{ background: '#34D39910' }}>
              <CheckCircle2 size={14} strokeWidth={1.75} style={{ color: '#34D399', flexShrink: 0 }} />
              <span className="text-xs font-semibold" style={{ color: '#34D399' }}>All players academically eligible</span>
            </div>
          )}
          <div className="px-4 py-2 text-right">
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
              Updated {new Date(stats.lastImportDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center py-8 gap-2">
          <ListChecks size={28} strokeWidth={1.25} style={{ color: 'var(--text-dim)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--text-dim)' }}>No grade data yet</p>
          <button onClick={() => setShowImport(true)}
                  className="mt-1 px-4 py-2 rounded-full text-sm font-semibold text-white"
                  style={{ background: '#3B82F6' }}>
            Import Grades
          </button>
        </div>
      )}
      {showImport && <GradeImportModal teamId={teamId} onClose={() => setShowImport(false)} />}
    </div>
  )
}

// ─── Coach Todo Card ──────────────────────────────────────────────────────────
function TodoRow({
  todo, canDelete, onToggle, onDelete, dimmed = false,
}: {
  todo: TeamTodo; canDelete: boolean; onToggle: () => void; onDelete: () => void; dimmed?: boolean
}) {
  const isOverdue    = todo.dueDate && todo.dueDate < new Date().toISOString().slice(0, 10) && !todo.isCompleted
  const priorityMeta = TODO_PRIORITY_META[todo.priority]
  return (
    <div className="flex items-start gap-3 px-4 py-3"
         style={{ opacity: dimmed ? 0.5 : 1, borderTop: '1px solid var(--border)' }}>
      <button onClick={onToggle}
              className="mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0"
              style={{
                borderColor: todo.isCompleted ? '#34D399' : priorityMeta.color,
                background:  todo.isCompleted ? '#34D39920' : 'transparent',
              }}>
        {todo.isCompleted && <Check size={9} strokeWidth={2.5} style={{ color: '#34D399' }} />}
      </button>
      <div className="flex-1 min-w-0">
        <span className="text-sm"
              style={{ textDecoration: todo.isCompleted ? 'line-through' : 'none', color: 'var(--text)' }}>
          {todo.text}
        </span>
        <div className="flex gap-2 mt-1 flex-wrap">
          {todo.dueDate && (
            <span className="flex items-center gap-1 text-xs" style={{ color: isOverdue ? '#EF4444' : 'var(--text-dim)' }}>
              <CalendarDays size={10} strokeWidth={1.75} />
              {new Date(todo.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          )}
          <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-dim)' }}>
            {todo.isPersonal
              ? <><Lock size={10} strokeWidth={1.75} /> Just me</>
              : <><Users size={10} strokeWidth={1.75} /> Team</>}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {todo.priority !== 'normal' && !todo.isCompleted && (
          <div className="w-2 h-2 rounded-full" style={{ background: priorityMeta.color }} />
        )}
        {canDelete && (
          <button onClick={onDelete} className="text-xs px-2 py-1 rounded-lg"
                  style={{ color: 'var(--text-dim)', background: 'var(--bg-raised)' }}>✕</button>
        )}
      </div>
    </div>
  )
}

function CoachTodoCard({
  teamId, userId, canManage,
}: { teamId: string; userId: string; canManage: boolean }) {
  const { todos, isLoading, addTodo, toggleTodo, deleteTodo } = useTeamTodos(teamId, userId)
  const [showAdd, setShowAdd]       = useState(false)
  const [newText, setNewText]       = useState('')
  const [priority, setPriority]     = useState<TodoPriority>('normal')
  const [isPersonal, setPersonal]   = useState(false)
  const [dueDate, setDueDate]       = useState('')
  const [isSaving, setSaving]       = useState(false)

  const myTodos  = todos.filter(t => t.isPersonal ? t.creatorId === userId : true)
  const pending  = myTodos.filter(t => !t.isCompleted).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const completed = myTodos.filter(t => t.isCompleted).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))

  async function handleAdd() {
    if (!newText.trim() || isSaving) return
    setSaving(true)
    try {
      await addTodo({ text: newText.trim(), priority, isPersonal, assignedRoles: [], assignedUserIds: [], dueDate: dueDate || undefined })
      setNewText(''); setPriority('normal'); setPersonal(false); setDueDate(''); setShowAdd(false)
    } finally { setSaving(false) }
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2">
          <span style={{ color: '#8B5CF6' }}>✅</span>
          <span className="text-xs font-bold tracking-widest" style={{ color: '#8B5CF6' }}>TO-DO</span>
          {pending.length > 0 && (
            <span className="text-xs font-bold px-1.5 py-0.5 rounded-full text-white"
                  style={{ background: '#B20000' }}>{pending.length}</span>
          )}
        </div>
        <button onClick={() => setShowAdd(v => !v)}
                className="text-xl leading-none" style={{ color: showAdd ? 'var(--text-dim)' : '#8B5CF6' }}>
          {showAdd ? '×' : '+'}
        </button>
      </div>

      {showAdd && (
        <div className="px-4 py-3 space-y-3 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
          <div className="flex gap-2">
            <input value={newText} onChange={e => setNewText(e.target.value)}
                   onKeyDown={e => e.key === 'Enter' && handleAdd()}
                   placeholder="What needs to get done?"
                   className="flex-1 px-3 py-2 rounded-xl text-sm outline-none"
                   style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text)' }} />
            <button onClick={handleAdd} disabled={!newText.trim() || isSaving}
                    className="px-3 py-2 rounded-xl text-sm font-bold text-white"
                    style={{ background: '#8B5CF6', opacity: !newText.trim() ? 0.4 : 1 }}>
              Add
            </button>
          </div>
          <div className="flex gap-2 flex-wrap">
            {(['normal', 'high', 'urgent'] as TodoPriority[]).map(p => (
              <button key={p} onClick={() => setPriority(p)}
                      className="px-3 py-1 rounded-full text-xs font-bold"
                      style={{
                        background: priority === p ? TODO_PRIORITY_META[p].color : 'var(--bg-raised)',
                        color:      priority === p ? '#fff' : 'var(--text-dim)',
                        border:     `1px solid ${priority === p ? TODO_PRIORITY_META[p].color : 'var(--border)'}`,
                      }}>
                {TODO_PRIORITY_META[p].label}
              </button>
            ))}
            <button onClick={() => setPersonal(v => !v)}
                    className="px-3 py-1 rounded-full text-xs font-bold"
                    style={{
                      background: isPersonal ? 'var(--text-dim)' : 'var(--bg-raised)',
                      color:      isPersonal ? '#fff' : 'var(--text-dim)',
                      border:     `1px solid ${isPersonal ? 'var(--text-dim)' : 'var(--border)'}`,
                    }}>
              {isPersonal
                ? <span className="flex items-center gap-1"><Lock size={11} strokeWidth={1.75} /> Just me</span>
                : <span className="flex items-center gap-1"><Users size={11} strokeWidth={1.75} /> Team</span>}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>Due:</span>
            <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                   className="px-2 py-1 rounded-lg text-xs outline-none"
                   style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text)', colorScheme: 'light' }} />
            {dueDate && (
              <button onClick={() => setDueDate('')} className="text-xs" style={{ color: 'var(--text-dim)' }}>clear</button>
            )}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <div className="w-4 h-4 border-2 rounded-full animate-spin"
               style={{ borderColor: '#8B5CF6', borderTopColor: 'transparent' }} />
        </div>
      ) : myTodos.length === 0 ? (
        <div className="flex flex-col items-center py-8 gap-2">
          <ListChecks size={28} strokeWidth={1.25} style={{ color: 'var(--text-dim)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--text-dim)' }}>All clear — no tasks yet</p>
        </div>
      ) : (
        <div>
          {pending.map(todo => (
            <TodoRow key={todo.id} todo={todo}
                     canDelete={canManage || todo.creatorId === userId}
                     onToggle={() => toggleTodo(todo)}
                     onDelete={() => deleteTodo(todo.id)} />
          ))}
          {completed.length > 0 && (
            <>
              <div className="px-4 py-2" style={{ background: 'var(--bg-raised)', borderTop: '1px solid var(--border)' }}>
                <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>
                  COMPLETED ({completed.length})
                </span>
              </div>
              <TodoRow todo={completed[0]} dimmed
                       canDelete={canManage || completed[0].creatorId === userId}
                       onToggle={() => toggleTodo(completed[0])}
                       onDelete={() => deleteTodo(completed[0].id)} />
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Weekly Report Card ───────────────────────────────────────────────────────
function WeeklyReportCard({
  allStats, games, sessions, workouts, players, currentSeason,
}: {
  allStats: GameStat[]
  games: GameEntry[]
  sessions: PracticeSession[]
  workouts: ShootingWorkout[]
  players: { id: string; name: string }[]
  currentSeason: string
}) {
  const [expanded, setExpanded] = useState(false)

  const weekStart = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - d.getDay())
    return d.toISOString().slice(0, 10)
  }, [])

  const weekSessions = sessions.filter(s => s.date >= weekStart)
  const weekWorkouts = workouts.filter(w => w.date >= weekStart)
  const seasonGames  = games.filter(g => g.season === currentSeason)
  const wins         = seasonGames.filter(g => g.result === 'W').length
  const losses       = seasonGames.length - wins

  const topPlayers = useMemo(() => {
    const seasonStats = allStats.filter(s => s.season === currentSeason)
    const nameMap     = new Map(players.map(p => [p.id, p.name]))
    const perByPlayer = new Map<string, { name: string; total: number; count: number }>()
    for (const s of seasonStats) {
      const per      = s.pts + (s.oreb + s.dreb) + s.ast * 1.5 + s.stl * 2 + s.blk * 2 - s.to * 1.5
      const existing = perByPlayer.get(s.playerId)
      if (existing) { existing.total += per; existing.count++ }
      else perByPlayer.set(s.playerId, { name: nameMap.get(s.playerId) ?? s.playerId, total: per, count: 1 })
    }
    return [...perByPlayer.entries()]
      .map(([id, v]) => ({ id, name: v.name, avgPer: v.total / v.count }))
      .sort((a, b) => b.avgPer - a.avgPer)
      .slice(0, 3)
  }, [allStats, players, currentSeason])

  const { makes: wkMakes, attempts: wkAtt } = workoutTotals(weekWorkouts)
  const wkFgPct = wkAtt > 0 ? wkMakes / wkAtt : 0

  return (
    <div className="rounded-2xl overflow-hidden"
         style={{ background: 'var(--bg-card)', border: '1.5px solid #B2000033' }}>
      <button onClick={() => setExpanded(v => !v)}
              className="w-full flex items-center justify-between px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
               style={{ background: '#B2000022' }}>
            <FileText size={20} strokeWidth={1.5} style={{ color: '#B20000' }} />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold tracking-widest" style={{ color: '#B20000' }}>WEEKLY REPORT</span>
              <span style={{ color: '#B20000', fontSize: 10 }}>✦</span>
            </div>
            <span className="text-sm font-bold" style={{ color: 'var(--text)' }}>Week Summary</span>
          </div>
        </div>
        {expanded
          ? <ChevronUp size={18} strokeWidth={1.75} style={{ color: 'var(--text-dim)' }} />
          : <ChevronRight size={18} strokeWidth={1.75} style={{ color: 'var(--text-dim)' }} />}
      </button>

      {expanded && (
        <div className="border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>
              SEASON · {currentSeason}
            </span>
            <div className="mt-2 flex gap-4 items-baseline">
              <div>
                <span className="text-2xl font-black" style={{ color: 'var(--text)' }}>{wins}–{losses}</span>
                <span className="text-xs ml-2 font-semibold" style={{ color: 'var(--text-dim)' }}>Record</span>
              </div>
              {seasonGames.length > 0 && (
                <div>
                  <span className="text-2xl font-black"
                        style={{ color: wins / seasonGames.length >= 0.5 ? '#34D399' : '#EF4444' }}>
                    {Math.round(wins / seasonGames.length * 100)}%
                  </span>
                  <span className="text-xs ml-1 font-semibold" style={{ color: 'var(--text-dim)' }}>Win%</span>
                </div>
              )}
            </div>
          </div>
          <div className="px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>THIS WEEK</span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[
                { label: 'Practices', value: String(weekSessions.length), color: '#B20000' },
                { label: 'Workouts',  value: String(weekWorkouts.length), color: '#8B5CF6' },
                { label: 'Shoot FG%',
                  value: wkAtt > 0 ? `${Math.round(wkFgPct * 100)}%` : '—',
                  color: wkFgPct >= 0.45 ? '#34D399' : wkFgPct > 0 ? '#F59E0B' : 'var(--text-dim)' },
              ].map(item => (
                <div key={item.label} className="rounded-xl p-2 flex flex-col items-center"
                     style={{ background: 'var(--bg-raised)' }}>
                  <span className="text-xl font-black" style={{ color: item.color }}>{item.value}</span>
                  <span className="text-xs font-bold tracking-wide"
                        style={{ color: 'var(--text-dim)', fontSize: 9 }}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
          {topPlayers.length > 0 && (
            <div className="px-4 py-3">
              <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>
                TOP PERFORMERS · PER
              </span>
              <div className="mt-2 space-y-2">
                {topPlayers.map((p, i) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <span className="text-sm font-black w-4 text-right"
                          style={{ color: i === 0 ? '#F59E0B' : 'var(--text-dim)' }}>
                      {i + 1}
                    </span>
                    <span className="flex-1 text-sm font-semibold" style={{ color: 'var(--text)' }}>{p.name}</span>
                    <span className="text-sm font-black"
                          style={{ color: p.avgPer >= 15 ? '#34D399' : 'var(--text-muted)' }}>
                      {p.avgPer.toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Team Metrics Card (iOS-style dense 3-section) ───────────────────────────
function TeamMetricsCard({
  sessions, workouts, allStats, allGames,
  onPractice, onShooting, onGames,
}: {
  sessions: PracticeSession[]
  workouts: ShootingWorkout[]
  allStats: GameStat[]
  allGames: GameEntry[]
  onPractice: () => void
  onShooting: () => void
  onGames: () => void
}) {
  const currentSeason = useMemo(() => {
    const s = Array.from(new Set(allGames.map(g => g.season))).sort().reverse()
    return s[0] ?? deriveSeason()
  }, [allGames])

  // ── Practice metrics ──────────────────────────────────────────────────────
  const practiceMetrics = useMemo(() => {
    if (sessions.length === 0) return null
    const levels  = sessions.filter(s => s.practiceLevel !== null).map(s => s.practiceLevel!)
    const avgLevel = levels.length > 0 ? levels.reduce((a, b) => a + b, 0) / levels.length : null
    const allRaw  = sessions.flatMap(s => s.rawStats)
    const totFga3 = allRaw.reduce((a, r) => a + r.fga3, 0)
    const totFgm3 = allRaw.reduce((a, r) => a + r.fgm3, 0)
    const totFta  = allRaw.reduce((a, r) => a + r.fta, 0)
    const totFtm  = allRaw.reduce((a, r) => a + r.ftm, 0)
    const totTo   = allRaw.reduce((a, r) => a + r.to, 0)
    return {
      avgLevel,
      fg3Pct:    totFga3 > 0 ? totFgm3 / totFga3 : 0,
      ftPct:     totFta  > 0 ? totFtm  / totFta  : 0,
      toPerSess: sessions.length > 0 ? totTo / sessions.length : 0,
    }
  }, [sessions])

  // ── This-week shooting metrics ────────────────────────────────────────────
  const shootingMetrics = useMemo(() => {
    const d = new Date(); d.setDate(d.getDate() - d.getDay())
    const weekStart  = d.toISOString().slice(0, 10)
    const wkWorkouts = workouts.filter(w => w.date >= weekStart)
    const { makes: wkMakes, attempts: wkAtt } = workoutTotals(wkWorkouts)
    const { makes: allMakes, attempts: allAtt } = workoutTotals(workouts)
    return {
      wkWorkouts: wkWorkouts.length,
      wkMakes, wkAtt,
      wkFgPct:  wkAtt  > 0 ? wkMakes  / wkAtt  : 0,
      allFgPct: allAtt > 0 ? allMakes / allAtt : 0,
      total:    workouts.length,
    }
  }, [workouts])

  // ── Season game metrics ───────────────────────────────────────────────────
  const gameMetrics = useMemo(() => {
    const games = gameEntries(allStats).filter(g => g.season === currentSeason)
    const stats = allStats.filter(s => s.season === currentSeason)
    const wins  = games.filter(g => g.result === 'W').length
    const totFga3 = stats.reduce((a, s) => a + s.fga3, 0)
    const totFgm3 = stats.reduce((a, s) => a + s.fgm3, 0)
    const totFta  = stats.reduce((a, s) => a + s.fta, 0)
    const totFtm  = stats.reduce((a, s) => a + s.ftm, 0)
    const toByGame = new Map<string, number>()
    for (const s of stats) {
      const k = `${s.date}-${s.opponent}`
      toByGame.set(k, (toByGame.get(k) ?? 0) + s.to)
    }
    const toVals = [...toByGame.values()]
    const pppByGame = new Map<string, number>()
    for (const s of stats.filter(s => (s.teamPPP ?? 0) > 0))
      pppByGame.set(`${s.date}-${s.opponent}`, s.teamPPP!)
    const pppVals = [...pppByGame.values()]
    return {
      record:  `${wins}–${games.length - wins}`,
      winPct:  games.length > 0 ? wins / games.length : 0,
      fg3Pct:  totFga3 > 0 ? totFgm3 / totFga3 : 0,
      ftPct:   totFta  > 0 ? totFtm  / totFta  : 0,
      toPerGame: toVals.length > 0 ? toVals.reduce((a, b) => a + b, 0) / toVals.length : 0,
      ppp:     pppVals.length > 0 ? pppVals.reduce((a, b) => a + b, 0) / pppVals.length : 0,
      hasData: games.length > 0,
    }
  }, [allStats, currentSeason])

  function mCell(label: string, value: string, color: string) {
    return (
      <div key={label} className="flex-1 flex flex-col items-center py-2.5">
        <span className="text-lg font-black leading-tight" style={{ color }}>{value}</span>
        <span className="text-xs font-bold tracking-wide mt-0.5"
              style={{ color: 'var(--text-dim)', fontSize: 9 }}>{label}</span>
      </div>
    )
  }
  function mDiv() {
    return <div className="w-px self-stretch my-2" style={{ background: 'var(--border)' }} />
  }
  function gradePct(v: number, t1: number, t2: number) {
    if (v <= 0) return 'var(--text-dim)'
    return v >= t1 ? '#34D399' : v >= t2 ? '#F59E0B' : '#EF4444'
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <BarChart2 size={13} strokeWidth={1.75} style={{ color: '#B20000' }} />
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>TEAM METRICS</span>
      </div>

      {/* PRACTICE row */}
      <button onClick={onPractice} className="w-full text-left border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-4 pt-2.5 pb-0.5">
          <span className="flex items-center gap-1.5 text-xs font-bold tracking-widest" style={{ color: '#B20000', fontSize: 9 }}>
            <ClipboardList size={10} strokeWidth={2} /> PRACTICE
          </span>
          <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>Details ›</span>
        </div>
        {practiceMetrics ? (
          <div className="flex">
            {mCell('LEVEL', practiceMetrics.avgLevel !== null ? fmt1(practiceMetrics.avgLevel) : '—',
              practiceMetrics.avgLevel !== null
                ? practiceMetrics.avgLevel >= 4 ? '#34D399' : practiceMetrics.avgLevel >= 3 ? '#F59E0B' : '#EF4444'
                : 'var(--text-dim)')}
            {mDiv()}
            {mCell('3FG%', pct(practiceMetrics.fg3Pct), gradePct(practiceMetrics.fg3Pct, 0.35, 0.28))}
            {mDiv()}
            {mCell('TO/SESS', practiceMetrics.toPerSess > 0 ? fmt1(practiceMetrics.toPerSess) : '—',
              practiceMetrics.toPerSess > 0
                ? practiceMetrics.toPerSess <= 10 ? '#34D399' : practiceMetrics.toPerSess <= 14 ? '#F59E0B' : '#EF4444'
                : 'var(--text-dim)')}
            {mDiv()}
            {mCell('FT%', pct(practiceMetrics.ftPct), gradePct(practiceMetrics.ftPct, 0.70, 0.55))}
          </div>
        ) : (
          <p className="text-xs px-4 py-3" style={{ color: 'var(--text-dim)' }}>No practice data yet</p>
        )}
      </button>

      {/* SHOOTING row */}
      <button onClick={onShooting} className="w-full text-left border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-4 pt-2.5 pb-0.5">
          <span className="flex items-center gap-1.5 text-xs font-bold tracking-widest" style={{ color: '#8B5CF6', fontSize: 9 }}>
            <Target size={10} strokeWidth={2} /> SHOOTING · THIS WEEK
          </span>
          <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>Details ›</span>
        </div>
        <div className="flex">
          {mCell('WK MAKES', String(shootingMetrics.wkMakes), '#fff')}
          {mDiv()}
          {mCell('WK FG%', shootingMetrics.wkAtt > 0 ? pct(shootingMetrics.wkFgPct) : '—',
            gradePct(shootingMetrics.wkFgPct, 0.45, 0.35))}
          {mDiv()}
          {mCell('SEASON FG%', shootingMetrics.total > 0 ? pct(shootingMetrics.allFgPct) : '—',
            gradePct(shootingMetrics.allFgPct, 0.45, 0.35))}
          {mDiv()}
          {mCell('WK WKTS', String(shootingMetrics.wkWorkouts), '#8B5CF6')}
        </div>
      </button>

      {/* GAMES row */}
      <button onClick={onGames} className="w-full text-left">
        <div className="flex items-center justify-between px-4 pt-2.5 pb-0.5">
          <span className="flex items-center gap-1.5 text-xs font-bold tracking-widest" style={{ color: '#F59E0B', fontSize: 9 }}>
            <Trophy size={10} strokeWidth={2} /> GAMES · {currentSeason}
          </span>
          <span className="text-xs font-semibold" style={{ color: 'var(--text-dim)' }}>Details ›</span>
        </div>
        {gameMetrics.hasData ? (
          <div className="overflow-x-auto">
            <div className="flex" style={{ minWidth: 340 }}>
              {mCell('RECORD', gameMetrics.record,
                gameMetrics.winPct >= 0.5 ? '#34D399' : '#EF4444')}
              {mDiv()}
              {mCell('PPP', gameMetrics.ppp > 0 ? gameMetrics.ppp.toFixed(2) : '—',
                gameMetrics.ppp >= 1.0 ? '#34D399' : gameMetrics.ppp >= 0.9 ? '#F59E0B' : gameMetrics.ppp > 0 ? '#EF4444' : 'var(--text-dim)')}
              {mDiv()}
              {mCell('3FG%', pct(gameMetrics.fg3Pct), gradePct(gameMetrics.fg3Pct, 0.35, 0.28))}
              {mDiv()}
              {mCell('FT%', pct(gameMetrics.ftPct), gradePct(gameMetrics.ftPct, 0.70, 0.55))}
              {mDiv()}
              {mCell('TO/G', gameMetrics.toPerGame > 0 ? fmt1(gameMetrics.toPerGame) : '—',
                gameMetrics.toPerGame > 0
                  ? gameMetrics.toPerGame <= 14 ? '#34D399' : gameMetrics.toPerGame <= 18 ? '#F59E0B' : '#EF4444'
                  : 'var(--text-dim)')}
            </div>
          </div>
        ) : (
          <p className="text-xs px-4 py-3" style={{ color: 'var(--text-dim)' }}>No game stats yet this season</p>
        )}
      </button>
    </div>
  )
}

// ─── Roster Summary Strip (admin only) ───────────────────────────────────────
function RosterSummaryStrip({ players, onClick }: { players: { classYear?: string }[]; onClick: () => void }) {
  const counts = useMemo(() => {
    const yr = new Date().getFullYear()
    const map: Record<string, number> = { Fr: 0, So: 0, Jr: 0, Sr: 0 }
    for (const p of players) {
      const cy = (p.classYear ?? '').replace(/\D/g, '')
      const grade = Number(cy)
      if (grade === 9  || cy === '9')  map.Fr++
      else if (grade === 10 || cy === '10') map.So++
      else if (grade === 11 || cy === '11') map.Jr++
      else if (grade === 12 || cy === '12') map.Sr++
    }
    return map
  }, [players])

  if (players.length === 0) return null

  return (
    <button onClick={onClick}
            className="w-full text-left rounded-2xl overflow-hidden flex"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      {/* Total */}
      <div className="flex flex-col items-center py-3 px-4 border-r" style={{ borderColor: 'var(--border)' }}>
        <span className="text-2xl font-black" style={{ color: 'var(--text)' }}>{players.length}</span>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)', fontSize: 9 }}>ROSTER</span>
      </div>
      {/* Class breakdown */}
      <div className="flex flex-1">
        {(['Fr', 'So', 'Jr', 'Sr'] as const).map((cls, i) => (
          <div key={cls} className="flex-1 flex flex-col items-center py-3 relative">
            {i > 0 && <div className="absolute left-0 top-3 bottom-3 w-px" style={{ background: 'var(--border)' }} />}
            <span className="text-xl font-black" style={{ color: counts[cls] > 0 ? 'var(--text)' : 'var(--text-dim)' }}>
              {counts[cls]}
            </span>
            <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)', fontSize: 9 }}>{cls}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center px-3 border-l" style={{ borderColor: 'var(--border)' }}>
        <span style={{ color: 'var(--text-dim)' }}>›</span>
      </div>
    </button>
  )
}

// ─── Action Card ──────────────────────────────────────────────────────────────
function ActionCard({ icon: Icon, title, description, onClick, color = '#B20000' }: {
  icon: LucideIcon; title: string; description: string; onClick: () => void; color?: string
}) {
  return (
    <button onClick={onClick}
            className="w-full text-left rounded-2xl p-4 flex items-start gap-4"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
           style={{ background: color + '22' }}>
        <Icon size={18} strokeWidth={1.75} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-bold text-sm" style={{ color: 'var(--text)' }}>{title}</div>
        <div className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{description}</div>
      </div>
      <ChevronRight size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" style={{ color: 'var(--text-dim)' }} />
    </button>
  )
}

// ─── Team Settings Form ───────────────────────────────────────────────────────
function TeamSettingsCard({ teamId }: { teamId: string }) {
  const [season, setSeason]     = useState(deriveSeason())
  const [teamName, setTeamName] = useState('VES Boys Basketball')
  const [stateRank, setRank]    = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved]       = useState(false)

  async function handleSave() {
    if (!teamId) return
    setIsSaving(true)
    try {
      await supabase.from('teams').update({
        current_season: season,
        name:           teamName,
        state_rank:     stateRank || null,
      }).eq('id', teamId)
      setSaved(true); setTimeout(() => setSaved(false), 2000)
    } finally { setIsSaving(false) }
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-card)' }}>
      <div className="px-4 pt-4 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <span className="text-xs font-bold tracking-widest" style={{ color: 'var(--text-dim)' }}>TEAM SETTINGS</span>
      </div>
      <div className="p-4 space-y-4">
        {[
          { label: 'CURRENT SEASON', value: season,    onChange: setSeason,    placeholder: '2025-26' },
          { label: 'TEAM NAME',      value: teamName,  onChange: setTeamName,  placeholder: 'VES Boys Basketball' },
          { label: 'STATE RANK',     value: stateRank, onChange: setRank,      placeholder: 'e.g. #3 in VAIS' },
        ].map(f => (
          <div key={f.label} className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wider" style={{ color: 'var(--text-dim)' }}>{f.label}</label>
            <input value={f.value} onChange={e => f.onChange(e.target.value)} placeholder={f.placeholder}
                   className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                   style={{ background: 'var(--bg-raised)', border: '1px solid var(--border)', color: 'var(--text)' }} />
          </div>
        ))}
        <button onClick={handleSave} disabled={isSaving}
                className="w-full py-3 rounded-xl font-bold text-sm text-white"
                style={{ background: saved ? '#10B981' : '#B20000', opacity: isSaving ? 0.5 : 1 }}>
          {saved ? '✓ Saved' : isSaving ? 'Saving…' : 'Save Settings'}
        </button>
      </div>
    </div>
  )
}

// ─── Quick Actions ────────────────────────────────────────────────────────────
function QuickActions({ navigate }: { navigate: (to: string) => void }) {
  return (
    <>
      <div className="space-y-2">
        <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: 'var(--text-dim)' }}>ROSTER</h2>
        <ActionCard icon={UserPlus} title="Add Player"  color="#B20000"
                    description="Create a new player profile on the roster"
                    onClick={() => navigate('/roster')} />
        <ActionCard icon={Pencil} title="Edit Roster" color="#8B5CF6"
                    description="Update player info, jersey numbers, and positions"
                    onClick={() => navigate('/roster')} />
      </div>
      <div className="space-y-2">
        <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: 'var(--text-dim)' }}>STATS ENTRY</h2>
        <ActionCard icon={Trophy} title="Enter Game Stats"      color="#F59E0B"
                    description="Manually enter per-player box scores for a game"
                    onClick={() => navigate('/games')} />
        <ActionCard icon={ClipboardList} title="Enter Practice Stats"  color="#B20000"
                    description="Log a practice session for the whole team"
                    onClick={() => navigate('/practice')} />
        <ActionCard icon={Target} title="Log Shooting Workout"  color="#8B5CF6"
                    description="Record individual shooting workout makes / attempts"
                    onClick={() => navigate('/shooting')} />
      </div>
      <div className="space-y-2">
        <h2 className="text-xs font-bold tracking-widest px-1" style={{ color: 'var(--text-dim)' }}>REPORTS</h2>
        <ActionCard icon={BarChart2} title="Season Report" color="#6366F1"
                    description="View team-wide stats, trends, and player rankings"
                    onClick={() => navigate('/reports')} />
        <ActionCard icon={MessageSquare} title="Messages"      color="#3B82F6"
                    description="Post announcements and updates to the team"
                    onClick={() => navigate('/messages')} />
      </div>
    </>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function CoachToolsPage() {
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const teamId   = currentUser?.teamId ?? TEAM_ID
  const canAdmin = currentUser?.role === 'admin'
  const canEdit  = currentUser?.role === 'admin' || currentUser?.role === 'coach'

  // Lifted hooks — shared across cards to avoid duplicate Firestore listeners
  const { allStats, games: allGames, players, isLoading: gamesLoading } = useTeamGames(teamId)
  const { sessions, isLoading: practiceLoading }                         = useTeamPractice(teamId)
  const { workouts, isLoading: shootingLoading }                         = useTeamShooting(teamId)

  const currentSeason = useMemo(() => {
    const seasons = Array.from(new Set(allGames.map(g => g.season))).sort().reverse()
    return seasons[0] ?? deriveSeason()
  }, [allGames])

  if (!currentUser || !isStaff(currentUser.role)) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <p style={{ color: 'var(--text-dim)' }}>Access restricted to coaches and admins.</p>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>

      {/* Greeting — always full width */}
      <div className="mb-5 max-w-2xl lg:max-w-none">
        <GreetingHeader name={currentUser.displayName} />
      </div>

      {/* Two-column on desktop, single stack on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">

        {/* ── Left column: stats & data (2/3) ── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Season record */}
          <SeasonRecordCard
            allStats={allStats} allGames={allGames} isLoading={gamesLoading}
            teamId={teamId} canAdmin={canAdmin}
            onClick={() => navigate('/games')}
          />

          {/* Admin: dense team metrics; non-admin: two mini pulse cards */}
          {canAdmin ? (
            <TeamMetricsCard
              sessions={sessions} workouts={workouts}
              allStats={allStats} allGames={allGames}
              onPractice={() => navigate('/practice')}
              onShooting={() => navigate('/shooting')}
              onGames={() => navigate('/games')}
            />
          ) : (
            <div className="flex gap-3">
              <PracticePulseCard sessions={sessions} isLoading={practiceLoading} onClick={() => navigate('/practice')} />
              <ShootingPulseCard workouts={workouts} isLoading={shootingLoading} onClick={() => navigate('/shooting')} />
            </div>
          )}

          {/* Admin: roster summary strip */}
          {canAdmin && players.length > 0 && (
            <RosterSummaryStrip players={players} onClick={() => navigate('/roster')} />
          )}

          {/* Team Grades */}
          <TeamGradesCard teamId={teamId} />

          {/* Weekly Report — admin only */}
          {canAdmin && (
            <WeeklyReportCard
              allStats={allStats}
              games={allGames}
              sessions={sessions}
              workouts={workouts}
              players={players}
              currentSeason={currentSeason}
            />
          )}

          {/* Quick Actions — hidden on desktop in favour of right-col shortcuts */}
          <div className="lg:hidden space-y-4">
            <QuickActions navigate={navigate} />
          </div>

          {/* Footer */}
          <div className="pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
            <p className="text-xs text-center" style={{ color: 'var(--text-dim)' }}>
              Signed in as <span className="font-semibold" style={{ color: 'var(--text)' }}>{currentUser.displayName}</span>
              {' '}·{' '}
              <span className="capitalize" style={{ color: '#B20000' }}>{currentUser.role}</span>
            </p>
          </div>
        </div>

        {/* ── Right column: context & actions (1/3) ── */}
        <div className="space-y-5">

          {/* Ludo Prompt */}
          <LudoPromptCard teamId={teamId} authorName={currentUser.displayName} canEdit={canEdit} />

          {/* Next Event */}
          <NextEventCard teamId={teamId} onClick={() => navigate('/calendar')} />

          {/* Coach Todo */}
          <CoachTodoCard teamId={teamId} userId={currentUser.id} canManage={canEdit} />

          {/* Quick Actions — desktop right col */}
          <div className="hidden lg:block space-y-4">
            <QuickActions navigate={navigate} />
          </div>

        </div>
      </div>
    </div>
  )
}
