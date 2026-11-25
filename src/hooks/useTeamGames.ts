import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { GameStat, Player } from '../types'

function rowToGameStat(row: any): GameStat {
  return {
    id:               row.id,
    playerId:         row.player_id,
    teamId:           row.team_id,
    date:             row.date ?? '',
    opponent:         row.opponent,
    gameType:         row.game_type,
    season:           row.season,
    minutes:          row.minutes ?? 0,
    result:           row.result,
    teamScore:        row.team_score ?? 0,
    oppScore:         row.opp_score ?? 0,
    location:         row.location,
    oreb:             row.oreb ?? 0,
    dreb:             row.dreb ?? 0,
    ast:              row.ast ?? 0,
    stl:              row.stl ?? 0,
    blk:              row.blk ?? 0,
    to:               row.to ?? 0,
    fgm:              row.fgm ?? 0,
    fga:              row.fga ?? 0,
    fgm2:             row.fgm2 ?? 0,
    fga2:             row.fga2 ?? 0,
    fgm3:             row.fgm3 ?? 0,
    fga3:             row.fga3 ?? 0,
    ftm:              row.ftm ?? 0,
    fta:              row.fta ?? 0,
    pts:              row.pts ?? 0,
    fouls:            row.fouls ?? 0,
    deflections:      row.deflections ?? 0,
    charges:          row.charges ?? 0,
    plusMinus:        row.plus_minus ?? 0,
    casperAward:      row.casper_award ?? false,
    lockAward:        row.lock_award ?? false,
    q1Team:           row.q1_team ?? undefined,
    q2Team:           row.q2_team ?? undefined,
    q3Team:           row.q3_team ?? undefined,
    q4Team:           row.q4_team ?? undefined,
    q1Opp:            row.q1_opp ?? undefined,
    q2Opp:            row.q2_opp ?? undefined,
    q3Opp:            row.q3_opp ?? undefined,
    q4Opp:            row.q4_opp ?? undefined,
    teamPPP:          row.team_ppp ?? undefined,
    transitionPts:    row.transition_pts ?? undefined,
    paintPts:         row.paint_pts ?? undefined,
    secondChancePts:  row.second_chance_pts ?? undefined,
  }
}

function rowToPlayer(row: any): Player {
  return {
    id:                 row.id,
    teamId:             row.team_id ?? '',
    name:               row.name,
    number:             row.jersey ?? '',
    classYear:          row.class_year ?? '',
    graduationYear:     row.graduation_year ?? undefined,
    dob:                row.dob ?? undefined,
    height:             row.height ?? '',
    weight:             row.weight ?? undefined,
    position:           row.position ?? undefined,
    linkedUserId:       row.linked_user_id ?? undefined,
    parentUserIds:      row.parent_user_ids ?? [],
    profilePhotoURL:    row.profile_photo_url ?? undefined,
    isActive:           row.is_active ?? row.active ?? true,
    isAlumni:           row.is_alumni ?? false,
    activeSeasons:      row.active_seasons ?? [],
    collegeDestination: row.college_destination ?? undefined,
    pursuingCollege:    row.pursuing_college ?? false,
  }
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
  return all.filter(s => entryId(s.date, s.opponent) === entry.id)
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
        const [{ data: gsData }, { data: pData }] = await Promise.all([
          supabase.from('game_stats').select('*').eq('team_id', teamId).order('date', { ascending: false }),
          supabase.from('players').select('*').eq('team_id', teamId).eq('is_active', true),
        ])
        setAllStats((gsData ?? []).map(rowToGameStat))
        setPlayers((pData ?? []).map(rowToPlayer))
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
