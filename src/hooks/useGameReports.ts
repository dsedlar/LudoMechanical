import { useCallback, useEffect, useMemo, useState } from 'react'
import { gameReports } from '../lib/gameReports'
import type { GameStat, Player } from '../types'

export interface TeamLine {
  pps: number | null; tsPct: number | null; efgPct: number | null; fgPct: number | null
  tpPct: number | null; ftPct: number | null; ato: number | null; cp: number; oreb: number
  pts: number; fga: number; fta: number; defl: number
}

export interface GameEntry {
  id: string; date: string; opponent: string; result: 'W' | 'L'
  teamScore: number; oppScore: number; gameType: string; season: string
  team: TeamLine; kills: number | null
}

export function statsForGame(all: GameStat[], game: GameEntry): GameStat[] {
  return all.filter(s => s.id.startsWith(`${game.id}:`))
}

export function useGameReports() {
  const [signedIn, setSignedIn]   = useState<boolean | null>(null)
  const [rows, setRows]           = useState<any[]>([])
  const [roster, setRoster]       = useState<Map<string, string>>(new Map())
  const [season, setSeason]       = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const { data: { session } } = await gameReports.auth.getSession()
      setSignedIn(!!session)
      if (!session) return
      const settings = await gameReports.from('settings').select('active_season').eq('id', 1).single()
      if (settings.error) throw settings.error
      const active = settings.data.active_season as string
      const [games, players] = await Promise.all([
        gameReports.from('games').select('*').eq('season', active).order('game_date', { ascending: false }),
        gameReports.from('roster').select('jersey, name').eq('season', active),
      ])
      if (games.error) throw games.error
      if (players.error) throw players.error
      setSeason(active)
      setRows(games.data ?? [])
      setRoster(new Map((players.data ?? []).map(p => [p.jersey as string, p.name as string])))
    } catch (e: any) {
      setError(e.message ?? 'Failed to load games')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await gameReports.auth.signInWithPassword({ email, password })
    if (!error) await load()
    return error?.message ?? null
  }, [load])

  const data = useMemo(() => {
    const games: GameEntry[] = rows.map(g => ({
      id: g.id, date: g.game_date ?? '', opponent: g.opp_team, result: g.result,
      teamScore: g.us_score, oppScore: g.opp_score,
      gameType: g.is_conference ? 'BRAC Conference' : 'Non-Conference', season: g.season,
      team: g.data.team.us,
      kills: g.data.kills ? (g.data.kills as number[]).reduce((a, k) => a + k, 0) : null,
    }))
    const names = new Map<string, string>(roster)
    const allStats: GameStat[] = rows.flatMap(g => (g.data.players.us as any[]).map(p => {
      if (!names.has(p.jersey)) names.set(p.jersey, p.name)
      return {
        id: `${g.id}:${p.jersey}`, playerId: p.jersey, teamId: '', date: g.game_date ?? '',
        opponent: g.opp_team, gameType: g.is_conference ? 'BRAC Conference' : 'Non-Conference',
        season: g.season, minutes: p.min, result: g.result, teamScore: g.us_score, oppScore: g.opp_score,
        location: 'neutral' as const, oreb: p.oreb, dreb: p.dreb, ast: p.ast, stl: p.stl, blk: p.blk, to: p.to,
        fgm: p.fgm, fga: p.fga, fgm2: p.fgm - p.tpm, fga2: p.fga - p.tpa, fgm3: p.tpm, fga3: p.tpa,
        ftm: p.ftm, fta: p.fta, pts: p.pts, fouls: p.pf, deflections: p.defl, charges: p.chg,
        plusMinus: p.plusMinus, casperAward: false, lockAward: false, cp: p.cp, per: p.per,
      }
    }))
    const players = [...names].map(([jersey, name]) => ({ id: jersey, number: jersey, name })) as Player[]
    return { games, allStats, players }
  }, [rows, roster])

  return { ...data, season, signedIn, isLoading, error, signIn, reload: load }
}

const norm = (n: string) => n.toLowerCase().replace(/[^a-z]/g, '')

/**
 * Game reports identify players by jersey. Returns the same stats keyed by
 * LudoWeb player id: matched by name first, then by jersey among active players.
 */
export function toLudoStats(stats: GameStat[], reportPlayers: Player[], players: Player[]): GameStat[] {
  const names = new Map(reportPlayers.map(p => [p.id, p.name]))
  return stats.map(s => {
    const name = norm(names.get(s.playerId) ?? '')
    const match = players.find(p => norm(p.name) === name)
      ?? players.find(p => p.number === s.playerId && p.isActive && !p.isAlumni)
    return { ...s, playerId: match?.id ?? `jersey-${s.playerId}` }
  })
}

/** PER as printed in the game report; older rows are computed with the same formula. */
export function gamePer(s: GameStat): number {
  return s.per ?? (s.pts + 0.4 * s.fgm - 0.7 * s.fga - 0.4 * (s.fta - s.ftm)
    + 0.7 * s.oreb + 0.3 * s.dreb + s.ast + 0.7 * s.stl + 0.7 * s.blk - s.to)
}
