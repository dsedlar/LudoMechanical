import { useEffect, useState } from 'react'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import type { GameStat, Player } from '../types'

// Firestore returns Timestamp objects for date fields; convert to ISO string
function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

function normalizeGameStat(raw: any): GameStat {
  return { ...raw, date: toIso(raw.date) } as GameStat
}

export interface GameEntry {
  id: string
  date: string
  opponent: string
  result: 'W' | 'L'
  teamScore: number
  oppScore: number
  location: string
  gameType: string
  season: string
}

function entryId(date: string, opponent: string) {
  const day = date.split('T')[0]
  return `${day}-${opponent.toLowerCase().trim()}`
}

export function gameEntries(stats: GameStat[]): GameEntry[] {
  const seen = new Set<string>()
  const entries: GameEntry[] = []
  for (const s of [...stats].sort((a, b) => b.date.localeCompare(a.date))) {
    const id = entryId(s.date, s.opponent)
    if (!seen.has(id)) {
      seen.add(id)
      entries.push({
        id, date: s.date, opponent: s.opponent, result: s.result,
        teamScore: s.teamScore, oppScore: s.oppScore,
        location: s.location, gameType: s.gameType, season: s.season,
      })
    }
  }
  return entries
}

export function statsForGame(all: GameStat[], entry: GameEntry): GameStat[] {
  return all.filter(s =>
    entryId(s.date, s.opponent) === entry.id
  )
}

export interface TeamGamesData {
  allStats: GameStat[]
  games: GameEntry[]
  players: Player[]
  seasons: string[]
  isLoading: boolean
  error: string | null
  reload: () => void
}

export function useTeamGames(teamId: string): TeamGamesData {
  const [allStats, setAllStats] = useState<GameStat[]>([])
  const [players, setPlayers]   = useState<Player[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [tick, setTick]           = useState(0)

  useEffect(() => {
    if (!teamId) { setIsLoading(false); return }
    setIsLoading(true)
    setError(null)

    async function load() {
      try {
        const [gsSnap, pSnap] = await Promise.all([
          getDocs(query(collection(db, 'gameStats'),
            where('teamId', '==', teamId))),
          getDocs(query(collection(db, 'players'),
            where('teamId', '==', teamId), where('isActive', '==', true))),
        ])
        const gs = gsSnap.docs.map(d => normalizeGameStat({ id: d.id, ...d.data() }))
          .sort((a, b) => b.date.localeCompare(a.date))
        setAllStats(gs)
        setPlayers(pSnap.docs.map(d => ({ id: d.id, ...d.data() } as Player)))
      } catch (e: any) {
        setError(e.message ?? 'Failed to load games')
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [teamId, tick])

  const games   = gameEntries(allStats)
  const seasons = Array.from(new Set(allStats.map(s => s.season))).sort().reverse()

  return { allStats, games, players, seasons, isLoading, error, reload: () => setTick(t => t + 1) }
}
