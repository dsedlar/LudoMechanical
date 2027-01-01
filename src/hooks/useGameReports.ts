import { useCallback, useEffect, useMemo, useState } from 'react'
import { gameReports } from '../lib/gameReports'
import { supabase } from '../lib/supabase'
import type { GameStat, Player } from '../types'

export interface TeamLine {
  pps: number | null; tsPct: number | null; efgPct: number | null; fgPct: number | null
  tpPct: number | null; ftPct: number | null; ato: number | null; cp: number; oreb: number
  pts: number; fga: number; fta: number; defl: number
  reb: number; ast: number; to: number
  possessions: number
  toPct?: number | null; orebPct?: number | null; drebPct?: number | null; ftRate?: number | null
  ptsInPaint?: number | null; transitionPts?: number | null; secondChancePts?: number | null
}

export interface GameEntry {
  id: string; date: string; opponent: string; result: 'W' | 'L'
  teamScore: number; oppScore: number; gameType: string; season: string
  team: TeamLine; kills: number | null
  /** The opponent's line. Missing on copies saved before it was added. */
  opp?: TeamLine | null
  /** Defensive factors; percentages are 0-100. Missing on copies saved before they were added. */
  def?: { oppEfg: number; forcedTo: number; drebPct: number; defl: number } | null
}

export function statsForGame(all: GameStat[], game: GameEntry): GameStat[] {
  return all.filter(s => s.id.startsWith(`${game.id}:`))
}

function build(rows: any[], roster: Map<string, string>) {
  const games: GameEntry[] = rows.map(g => ({
    id: g.id, date: g.game_date ?? '', opponent: g.opp_team, result: g.result,
    teamScore: g.us_score, oppScore: g.opp_score,
    gameType: g.is_conference ? 'BRAC Conference' : 'Non-Conference', season: g.season,
    team: g.data.team.us,
    opp: g.data.team.them ?? null,
    def: g.data.team.them
      ? { oppEfg: g.data.team.them.efgPct, forcedTo: g.data.team.them.to, drebPct: g.data.team.us.drebPct, defl: g.data.team.us.defl }
      : null,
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
}

/** Coaches' visits keep LudoWeb's copy current; the database ignores anyone else. */
async function saveCopy(season: string, { games, allStats, players }: ReturnType<typeof build>) {
  if (!games.length) return
  const { data: roster } = await supabase.from('players').select('*')
  const ludo = (roster ?? []).map(p => ({ id: p.id, name: p.name, number: p.number, isActive: p.is_active, isAlumni: p.is_alumni })) as Player[]
  const linked = toLudoStats(allStats, players, ludo)
  const names = new Map(players.map(p => [p.id, p.name]))

  const saved = await supabase.from('game_summaries')
    .upsert(games.map(g => ({ game_id: g.id, season: g.season, game_date: g.date || null, entry: g })))
  if (saved.error) return // not a coach
  const lines = await supabase.from('game_lines').upsert(allStats.map((s, i) => ({
    game_id: s.id.split(':')[0], jersey: s.playerId, name: names.get(s.playerId) ?? s.playerId,
    player_id: linked[i].playerId.startsWith('jersey-') ? null : linked[i].playerId, stat: s,
  })))
  if (lines.error) throw lines.error
  // drop games removed from Game Reports
  await supabase.from('game_summaries').delete().eq('season', season)
    .not('game_id', 'in', `(${games.map(g => g.id).join(',')})`)
}

async function readCopy() {
  const { data: summaries, error } = await supabase.from('game_summaries').select('*').order('game_date', { ascending: false })
  if (error) throw error
  if (!summaries?.length) return null
  const season = summaries[0].season as string
  const games = summaries.filter(g => g.season === season).map(g => g.entry as GameEntry)
  const { data: lines, error: lineError } = await supabase.from('game_lines').select('*').in('game_id', games.map(g => g.id))
  if (lineError) throw lineError
  const order = new Map(games.map((g, i) => [g.id, i]))
  const rows = (lines ?? []).sort((a, b) => order.get(a.game_id)! - order.get(b.game_id)!)
  const names = new Map(rows.map(l => [l.jersey as string, l.name as string]))
  const players = [...names].map(([jersey, name]) => ({ id: jersey, number: jersey, name })) as Player[]
  return { season, games, allStats: rows.map(l => l.stat as GameStat), players }
}

export function useGameReports() {
  const [signedIn, setSignedIn]   = useState<boolean | null>(null)
  const [rows, setRows]           = useState<any[]>([])
  const [copy, setCopy]           = useState<Awaited<ReturnType<typeof readCopy>>>(null)
  const [roster, setRoster]       = useState<Map<string, string>>(new Map())
  const [season, setSeason]       = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const { data: { session } } = await gameReports.auth.getSession()
      if (!session) {
        // No Game Reports sign-in: read LudoWeb's copy (players get only their own lines)
        const saved = await readCopy()
        setCopy(saved)
        setSignedIn(!!saved)
        if (saved) setSeason(saved.season)
        return
      }
      setSignedIn(true)
      setCopy(null)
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
      const names = new Map((players.data ?? []).map(p => [p.jersey as string, p.name as string]))
      setRoster(names)
      saveCopy(active, build(games.data ?? [], names)).catch(e => console.error('Could not copy games', e))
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

  const data = useMemo(() => copy ?? build(rows, roster), [rows, roster, copy])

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
