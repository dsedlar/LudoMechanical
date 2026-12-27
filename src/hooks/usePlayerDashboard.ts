import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useGameReports, toLudoStats, gamePer, type GameEntry } from './useGameReports'
import { useTeamPractice } from './useTeamPractice'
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
  const ato   = ast / Math.max(to, 1)
  const per   = sum(gamePer) / gp
  return { ppg, rpg, apg, spg, bpg, tpg, ts, efg, fg, fg3, ft, ato, per, gp, wins, losses: gp - wins }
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

function rowToGameStat(row: any): GameStat {
  return {
    id: row.id, playerId: row.player_id, teamId: row.team_id ?? '',
    date: row.date ?? '', opponent: row.opponent, gameType: row.game_type,
    season: row.season, minutes: row.minutes ?? 0, result: row.result,
    teamScore: row.team_score ?? 0, oppScore: row.opp_score ?? 0, location: row.location,
    oreb: row.oreb ?? 0, dreb: row.dreb ?? 0, ast: row.ast ?? 0, stl: row.stl ?? 0,
    blk: row.blk ?? 0, to: row.to ?? 0, fgm: row.fgm ?? 0, fga: row.fga ?? 0,
    fgm2: row.fgm2 ?? 0, fga2: row.fga2 ?? 0, fgm3: row.fgm3 ?? 0, fga3: row.fga3 ?? 0,
    ftm: row.ftm ?? 0, fta: row.fta ?? 0, pts: row.pts ?? 0, fouls: row.fouls ?? 0,
    deflections: row.deflections ?? 0, charges: row.charges ?? 0, plusMinus: row.plus_minus ?? 0,
    casperAward: row.casper_award ?? false, lockAward: row.lock_award ?? false,
    q1Team: row.q1_team, q2Team: row.q2_team, q3Team: row.q3_team, q4Team: row.q4_team,
    q1Opp: row.q1_opp, q2Opp: row.q2_opp, q3Opp: row.q3_opp, q4Opp: row.q4_opp,
    teamPPP: row.team_ppp, transitionPts: row.transition_pts,
    paintPts: row.paint_pts, secondChancePts: row.second_chance_pts,
  }
}

function rowToPracticeStat(row: any): PracticeStat {
  return {
    id: row.id, playerId: row.player_id, teamId: row.team_id ?? '',
    date: row.date ?? '', season: (row.season ?? '').replace(/^(\d{4})-\d{2}(\d{2})$/, '$1-$2'), sessionName: row.session_name ?? '',
    practiceType: row.practice_type ?? 'Full Contact',
    fgm: row.fgm ?? 0, fga: row.fga ?? 0, fgm3: row.fgm3 ?? 0, fga3: row.fga3 ?? 0,
    ftm: row.ftm ?? 0, fta: row.fta ?? 0, layupsMade: row.layups_made ?? 0,
    layupsAtt: row.layups_att ?? 0, t3fgm: row.t3fgm ?? 0, t3fga: row.t3fga ?? 0,
    pts: row.pts ?? 0, oreb: row.oreb ?? 0, dreb: row.dreb ?? 0, ast: row.ast ?? 0,
    stl: row.stl ?? 0, blk: row.blk ?? 0, to: row.to ?? 0, charges: row.charges ?? 0,
    w: row.w ?? 0, l: row.l ?? 0, bay: row.bay ?? 0, nftm: row.nftm ?? 0,
    ninetyS: row.ninety_s ?? 0, vftm: row.vftm ?? 0, vfta: row.vfta ?? 0,
    practiceLevel: row.practice_level ?? undefined,
    effortRating: row.effort_rating ?? undefined, sprintTimeSec: row.sprint_time_sec ?? undefined,
    conditioningScore: row.conditioning_score ?? undefined, coachNotes: row.coach_notes ?? undefined,
    isPlayerOfDay: row.is_player_of_day ?? false,
  }
}

export function rowToWorkout(row: any): ShootingWorkout {
  return {
    id: row.id, playerId: row.player_id, teamId: row.team_id ?? '', date: row.date ?? '',
    workoutType: row.workout_type, baylorMakes: row.baylor_makes,
    baylorAttempts: row.baylor_attempts, baylorDuration: row.baylor_duration,
    ftMakes: row.ft_makes, ftAttempts: row.ft_attempts, hcFg2Made: row.hc_fg2_made,
    hcFg2Att: row.hc_fg2_att, hcFg3Made: row.hc_fg3_made, hcFg3Att: row.hc_fg3_att,
    releaseSec: row.release_sec,
  }
}

function rowToInBody(row: any): InBodyTest {
  return {
    id: row.id, playerId: row.player_id, teamId: row.team_id ?? '', date: row.date ?? '',
    weight: row.weight, totalBodyWater: row.total_body_water, leanBodyMass: row.lean_body_mass,
    intracellularWater: row.intracellular_water, extracellularWater: row.extracellular_water,
    dryLeanMass: row.dry_lean_mass, bodyFatMass: row.body_fat_mass,
    skeletalMuscleMass: row.skeletal_muscle_mass, bmi: row.bmi, pbf: row.pbf,
    ecwTbwRatio: row.ecw_tbw_ratio, basalMetabolicRate: row.basal_metabolic_rate,
    visceralFatLevel: row.visceral_fat_level, smi: row.smi,
    rightArm: { mass: row.right_arm_mass ?? 0, percentage: row.right_arm_pct ?? 0 },
    leftArm:  { mass: row.left_arm_mass  ?? 0, percentage: row.left_arm_pct  ?? 0 },
    trunk:    { mass: row.trunk_mass     ?? 0, percentage: row.trunk_pct     ?? 0 },
    rightLeg: { mass: row.right_leg_mass ?? 0, percentage: row.right_leg_pct ?? 0 },
    leftLeg:  { mass: row.left_leg_mass  ?? 0, percentage: row.left_leg_pct  ?? 0 },
    notes: row.notes ?? undefined,
  }
}

function rowToBaseline(row: any): BaselineTest {
  return {
    id: row.id, playerId: row.player_id, teamId: row.team_id ?? '', date: row.date ?? '',
    season: row.season ?? '', vertical: row.vertical, maxBench: row.max_bench,
    static10: row.static_10, fly10: row.fly_10, notes: row.notes ?? undefined,
  }
}

export interface DashboardData {
  player: Player | null
  gameStats: GameStat[]
  reportGames: GameEntry[] // team lines from the Game Reports app
  gameReportsSignedIn: boolean | null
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
  practice: ReturnType<typeof useTeamPractice>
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
    if (!playerId) { setIsLoading(false); return }
    setIsLoading(true)
    setError(null)

    async function load() {
      try {
        const { data: pData, error: pErr } = await supabase
          .from('players').select('*').eq('id', playerId).single()
        if (pErr || !pData) { setError('Player not found'); return }
        const p = rowToPlayer(pData)
        setPlayer(p)

        const [
          { data: gsData },
          { data: psData },
          { data: swData },
          { data: ibData },
          { data: blData },
          { data: stData },
        ] = await Promise.all([
          supabase.from('game_stats').select('*').eq('player_id', playerId).order('date', { ascending: false }),
          supabase.from('practice_stats').select('*').eq('player_id', playerId).order('date', { ascending: false }),
          supabase.from('shooting_workouts').select('*').eq('player_id', playerId).order('date', { ascending: false }),
          supabase.from('inbody_tests').select('*').eq('player_id', playerId).order('date', { ascending: false }),
          supabase.from('baseline_tests').select('*').eq('player_id', playerId).order('date', { ascending: false }),
          p.teamId
            ? supabase.from('teams').select('*').eq('id', p.teamId).single()
            : Promise.resolve({ data: null }),
        ])

        const gs = (gsData ?? []).map(rowToGameStat)
        const ps = (psData ?? []).map(rowToPracticeStat)
        const sw = (swData ?? []).map(rowToWorkout)
        const ib = (ibData ?? []).map(rowToInBody)
        const bl = (blData ?? []).map(rowToBaseline)

        setAllGameStats(gs)
        setAllPractice(ps)
        setShooting(sw)
        setInBody(ib)
        setBaseline(bl)

        if (stData) {
          const teamSettings: TeamSettings = {
            teamId:       stData.id,
            currentSeason: stData.current_season,
            teamName:     stData.name,
            schoolName:   stData.school_name,
            sportLabel:   stData.sport,
            joinCode:     stData.join_code ?? undefined,
            stateRank:    stData.state_rank ?? undefined,
          }
          setSettings(teamSettings)
          if (teamSettings.currentSeason) setSelectedSeason(teamSettings.currentSeason)
        }

        const seasons = Array.from(new Set(
          gs.map(g => g.season).concat(ps.map(p => p.season))
        )).sort().reverse()
        if (!selectedSeason && seasons.length > 0) setSelectedSeason(seasons[0])
      } catch (e: any) {
        setError(e.message ?? 'Failed to load dashboard')
      } finally {
        setIsLoading(false)
      }
    }

    load()
  }, [playerId])

  // The Game Reports app owns its active season; earlier seasons stay in game_stats
  const reports = useGameReports()
  const reportStats = player
    ? toLudoStats(reports.allStats, reports.players, [player]).filter(g => g.playerId === player.id)
    : []
  const games = [...reportStats, ...allGameStats.filter(g => g.season !== reports.season)]

  // Current-season practices use the same calculations as the Practice page
  const practice = useTeamPractice(player?.teamId ?? '')
  const current = practice.sessions.flatMap(x => x.rawStats).filter(x => x.playerId === playerId)
  const currentSeasons = new Set(current.map(x => x.season))
  const practices = [...current, ...allPractice.filter(x => !currentSeasons.has(x.season))]
    .sort((a, b) => b.date.localeCompare(a.date))

  const availableSeasons = Array.from(new Set(
    games.map(g => g.season).concat(practices.map(p => p.season))
  )).sort().reverse()

  const gameStats      = games.filter(g => g.season === selectedSeason)
  const practiceStats  = practices.filter(p => p.season === selectedSeason)
  const seasonAverages = computeAverages(gameStats)

  const potdCount   = practiceStats.filter(p => p.isPlayerOfDay).length
  const casperCount = gameStats.filter(g => g.casperAward).length
  const lockCount   = gameStats.filter(g => g.lockAward).length
  const latestInBody = inBody[0] ?? null

  return {
    player, gameStats, practiceStats,
    reportGames: reports.games, gameReportsSignedIn: reports.signedIn,
    shootingWorkouts: shooting,
    inBodyTests: inBody, baselineTests: baseline,
    availableSeasons, selectedSeason, setSelectedSeason,
    seasonAverages, potdCount, casperCount, lockCount,
    latestInBody, settings, practice, isLoading: isLoading || reports.isLoading || practice.isLoading, error: error ?? practice.error,
  }
}
