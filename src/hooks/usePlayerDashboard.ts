import { useEffect, useState } from 'react'
import {
  collection, doc, getDoc, getDocs,
  query, where,
} from 'firebase/firestore'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

function normDate<T extends { date: any }>(raw: T): T {
  return { ...raw, date: toIso(raw.date) }
}
import { db } from '../firebase'
import type {
  Player, GameStat, PracticeStat, ShootingWorkout,
  InBodyTest, BaselineTest, TeamSettings,
} from '../types'

export interface SeasonAverages {
  ppg: number; rpg: number; apg: number; spg: number; bpg: number; tpg: number
  ts: number; efg: number; fg: number; fg3: number; ft: number; ato: number; per: number
  gp: number; wins: number; losses: number
}

function computeAverages(stats: GameStat[]): SeasonAverages | null {
  const gp = stats.length
  if (gp === 0) return null
  const sum = (fn: (s: GameStat) => number) => stats.reduce((a, s) => a + fn(s), 0)
  const pts   = sum(s => s.pts)
  const reb   = sum(s => s.oreb + s.dreb)
  const ast   = sum(s => s.ast)
  const stl   = sum(s => s.stl)
  const blk   = sum(s => s.blk)
  const to    = sum(s => s.to)
  const fga   = sum(s => s.fga)
  const fgm   = sum(s => s.fgm)
  const fgm3  = sum(s => s.fgm3)
  const fga3  = sum(s => s.fga3)
  const ftm   = sum(s => s.ftm)
  const fta   = sum(s => s.fta)
  const wins  = stats.filter(s => s.result === 'W').length
  const ppg   = pts / gp
  const rpg   = reb / gp
  const apg   = ast / gp
  const spg   = stl / gp
  const bpg   = blk / gp
  const tpg   = to  / gp
  const fg    = fga  > 0 ? fgm  / fga  : 0
  const fg3   = fga3 > 0 ? fgm3 / fga3 : 0
  const ft    = fta  > 0 ? ftm  / fta  : 0
  const tsDenom = 2 * (fga + 0.44 * fta)
  const ts    = tsDenom > 0 ? pts / tsDenom : 0
  const efg   = fga  > 0 ? (fgm + 0.5 * fgm3) / fga : 0
  const ato   = to   > 0 ? ast / to : apg
  const per   = (pts + reb + ast * 1.5 + stl * 2 + blk * 2 - to * 1.5) / gp
  return { ppg, rpg, apg, spg, bpg, tpg, ts, efg, fg, fg3, ft, ato, per, gp, wins, losses: gp - wins }
}

export interface DashboardData {
  player: Player | null
  gameStats: GameStat[]
  practiceStats: PracticeStat[]
  shootingWorkouts: ShootingWorkout[]
  inBodyTests: InBodyTest[]
  baselineTests: BaselineTest[]
  availableSeasons: string[]
  selectedSeason: string
  setSelectedSeason: (s: string) => void
  seasonAverages: SeasonAverages | null
  potdCount: number
  casperCount: number
  lockCount: number
  latestInBody: InBodyTest | null
  settings: TeamSettings | null
  isLoading: boolean
  error: string | null
}

export function usePlayerDashboard(playerId: string): DashboardData {
  const [player, setPlayer]             = useState<Player | null>(null)
  const [allGameStats, setAllGameStats] = useState<GameStat[]>([])
  const [allPractice, setAllPractice]   = useState<PracticeStat[]>([])
  const [shooting, setShooting]         = useState<ShootingWorkout[]>([])
  const [inBody, setInBody]             = useState<InBodyTest[]>([])
  const [baseline, setBaseline]         = useState<BaselineTest[]>([])
  const [settings, setSettings]         = useState<TeamSettings | null>(null)
  const [selectedSeason, setSelectedSeason] = useState('')
  const [isLoading, setIsLoading]       = useState(true)
  const [error, setError]               = useState<string | null>(null)

  useEffect(() => {
    if (!playerId) return
    setIsLoading(true)
    setError(null)

    async function load() {
      try {
        const snap = await getDoc(doc(db, 'players', playerId))
        if (!snap.exists()) { setError('Player not found'); return }
        const p = { id: snap.id, ...snap.data() } as Player
        setPlayer(p)

        const safeGet = async (q: ReturnType<typeof query>) => {
          try { return await getDocs(q) } catch { return null }
        }

        const [gsSnap, psSnap, swSnap, ibSnap, blSnap, stSnap] = await Promise.all([
          getDocs(query(collection(db, 'gameStats'),        where('playerId', '==', playerId))),
          getDocs(query(collection(db, 'practiceStats'),    where('playerId', '==', playerId))),
          getDocs(query(collection(db, 'shootingWorkouts'), where('playerId', '==', playerId))),
          safeGet(query(collection(db, 'inBodyTests'),      where('playerId', '==', playerId))),
          safeGet(query(collection(db, 'baselineTests'),    where('playerId', '==', playerId))),
          p.teamId
            ? safeGet(query(collection(db, 'teamSettings'), where('teamId', '==', p.teamId)))
            : Promise.resolve(null),
        ])

        const sortBy = <T extends { date: any }>(arr: T[]) =>
          arr.map(x => normDate(x)).sort((a, b) => b.date.localeCompare(a.date))
        const docs = (snap: typeof gsSnap | null) => snap ? snap.docs : []
        const gs  = sortBy(docs(gsSnap).map(d => ({ id: d.id, ...d.data() } as GameStat)))
        const ps  = sortBy(docs(psSnap).map(d => ({ id: d.id, ...d.data() } as PracticeStat)))
        const sw  = sortBy(docs(swSnap).map(d => ({ id: d.id, ...d.data() } as ShootingWorkout)))
        const ib  = sortBy(docs(ibSnap).map(d => ({ id: d.id, ...d.data() } as InBodyTest)))
        const bl  = sortBy(docs(blSnap).map(d => ({ id: d.id, ...d.data() } as BaselineTest)))

        setAllGameStats(gs)
        setAllPractice(ps)
        setShooting(sw)
        setInBody(ib)
        setBaseline(bl)

        if (stSnap && docs(stSnap).length > 0) {
          setSettings({ ...docs(stSnap)[0].data() } as TeamSettings)
          const cur = (docs(stSnap)[0].data() as TeamSettings).currentSeason
          if (cur) setSelectedSeason(cur)
        }

        // derive current season from stats if settings missing
        const seasons = Array.from(new Set(gs.map(g => g.season)
          .concat(ps.map(p => p.season)))).sort().reverse()
        if (!selectedSeason && seasons.length > 0) setSelectedSeason(seasons[0])
      } catch (e: any) {
        setError(e.message ?? 'Failed to load dashboard')
      } finally {
        setIsLoading(false)
      }
    }

    load()
  }, [playerId])

  const availableSeasons = Array.from(new Set(
    allGameStats.map(g => g.season).concat(allPractice.map(p => p.season))
  )).sort().reverse()

  const gameStats      = allGameStats.filter(g => g.season === selectedSeason)
  const practiceStats  = allPractice.filter(p => p.season === selectedSeason)
  const seasonAverages = computeAverages(gameStats)

  const potdCount   = practiceStats.filter(p => p.isPlayerOfDay).length
  const casperCount = gameStats.filter(g => g.casperAward).length
  const lockCount   = gameStats.filter(g => g.lockAward).length
  const latestInBody = inBody[0] ?? null

  return {
    player, gameStats, practiceStats,
    shootingWorkouts: shooting,
    inBodyTests: inBody, baselineTests: baseline,
    availableSeasons, selectedSeason, setSelectedSeason,
    seasonAverages, potdCount, casperCount, lockCount,
    latestInBody, settings, isLoading, error,
  }
}
