import { useState, useEffect } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '../firebase'
import type { PracticeStat, PracticeSession, PracticeType, Player } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

function normalizeStat(raw: any): PracticeStat {
  return { ...raw, date: toIso(raw.date) } as PracticeStat
}

function startOfDayTs(isoDate: string): number {
  const d = new Date(isoDate)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function groupIntoSessions(stats: PracticeStat[]): PracticeSession[] {
  const groups = new Map<string, PracticeStat[]>()
  for (const s of stats) {
    const key = `${s.sessionName}|${startOfDayTs(s.date)}`
    const arr = groups.get(key) ?? []
    arr.push(s)
    groups.set(key, arr)
  }

  const sessions: PracticeSession[] = []
  for (const [key, group] of groups.entries()) {
    const totalFGM = group.reduce((n, s) => n + (s.fgm ?? 0), 0)
    const totalFGA = group.reduce((n, s) => n + (s.fga ?? 0), 0)
    const totalFTM = group.reduce((n, s) => n + (s.ftm ?? 0), 0)
    const totalFTA = group.reduce((n, s) => n + (s.fta ?? 0), 0)
    const efforts  = group.map(s => s.effortRating).filter((x): x is number => x != null)
    const first    = group[0]

    sessions.push({
      id: key,
      date: first.date,
      sessionName: first.sessionName,
      practiceType: first.practiceType,
      playerCount: group.length,
      teamFGPct: totalFGA > 0 ? totalFGM / totalFGA : 0,
      teamFTPct: totalFTA > 0 ? totalFTM / totalFTA : 0,
      avgEffort: efforts.length > 0 ? efforts.reduce((a, b) => a + b, 0) / efforts.length : null,
      playerOfDayId: group.find(s => s.isPlayerOfDay)?.playerId ?? null,
      practiceLevel: first.practiceLevel ?? null,
      rawStats: group,
    })
  }

  return sessions.sort((a, b) => b.date.localeCompare(a.date))
}

export function useTeamPractice(teamId: string) {
  const [sessions, setSessions]   = useState<PracticeSession[]>([])
  const [players, setPlayers]     = useState<Map<string, Player>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  async function load() {
    if (!teamId) return
    setIsLoading(true)
    setError(null)
    try {
      const [statsSnap, playersSnap] = await Promise.all([
        getDocs(query(collection(db, 'practiceStats'), where('teamId', '==', teamId))),
        getDocs(query(collection(db, 'players'),       where('teamId', '==', teamId))),
      ])
      const stats = statsSnap.docs.map(d => normalizeStat({ id: d.id, ...d.data() }))
      setSessions(groupIntoSessions(stats))

      const pMap = new Map<string, Player>()
      playersSnap.docs.forEach(d => pMap.set(d.id, { id: d.id, ...d.data() } as Player))
      setPlayers(pMap)
    } catch (e: any) {
      setError(e.message ?? 'Failed to load practice stats')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { load() }, [teamId])

  return { sessions, players, isLoading, error, reload: load }
}

export const PRACTICE_LEVEL_INFO: Record<number, { label: string; standard: string; color: string }> = {
  5: { label: 'ELITE',       standard: 'Championship Standard', color: '#34D399' },
  4: { label: 'STRONG',      standard: 'Winning Effort',        color: '#86EFAC' },
  3: { label: 'AVERAGE',     standard: 'Up and Down',           color: '#F59E0B' },
  2: { label: 'BELOW STD',   standard: 'Missed Opportunity',    color: '#F97316' },
  1: { label: 'UNACCEPTABLE',standard: 'Reset Required',        color: '#EF4444' },
}

export const PRACTICE_TYPE_COLOR: Record<PracticeType, string> = {
  'Full Contact':  '#BE123C',
  'Some Contact':  '#F97316',
  'Non-Contact':   '#34D399',
}
