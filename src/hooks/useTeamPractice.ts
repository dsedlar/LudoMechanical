import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { getSeasonData } from '../lib/ludolytics/load'
import { buildSeason, type SeasonInput, type SeasonResult } from '../lib/ludolytics/seasonData'
import { filterSeasonInput, seasonsIn } from '../lib/ludolytics/season'
import type { PracticeStat, PracticeSession, PracticeType, Player } from '../types'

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

function toPracticeStats(input: SeasonInput, season: SeasonResult, label: string): PracticeStat[] {
  const practices = new Map(input.practices.map(p => [p.id, p]))
  return season.players.flatMap(player => player.history.map(h => {
    const p = practices.get(h.practiceId)!
    const t = h.tally
    return {
      id: `${h.practiceId}-${player.playerId}`,
      practiceId: h.practiceId,
      playerId: player.playerId,
      teamId: VES_TEAM_ID,
      date: h.date,
      season: label,
      sessionName: new Date(`${h.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      practiceType: 'Full Contact' as PracticeType,
      fgm: t.atrM + t.nonatr2M + t.fg3M,
      fga: t.atrA + t.nonatr2A + t.fg3A,
      fgm3: t.fg3M, fga3: t.fg3A, ftm: t.ftM, fta: t.ftA,
      layupsMade: t.atrM, layupsAtt: t.atrA,
      t3fgm: h.trans.m, t3fga: h.trans.a,
      toLive: t.to,
      thesm: h.thes.m, thesa: h.thes.a,
      transTO: h.transTO, thesTO: h.thesTO,
      pts: h.pts, oreb: t.or, dreb: t.dr, ast: t.ast, stl: t.stl, blk: t.blk,
      to: h.toCount, charges: t.chg,
      w: h.won === true ? 1 : 0,
      l: h.won === false ? 1 : 0,
      bay: h.drills.baylor ?? 0, nftm: h.drills.ft ?? 0, ninetyS: h.drills.ninety ?? 0,
      vftm: t.vftM, vfta: t.vftA,
      per: h.per, cp: h.cp,
      practiceLevel: p.grade ?? undefined,
      isPlayerOfDay: p.player_of_day === player.playerId,
    }
  }))
}

function startOfDayTs(isoDate: string): number {
  const d = new Date(isoDate)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function groupIntoSessions(stats: PracticeStat[]): PracticeSession[] {
  const groups = new Map<string, PracticeStat[]>()
  for (const s of stats) {
    const key = s.practiceId ?? `${s.sessionName}|${startOfDayTs(s.date)}`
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

const VES_TEAM_ID = '64de0697-9ae0-4a3d-be61-bf32057c90ab'

export function useTeamPractice(_teamId: string) {
  const [sessions, setSessions]   = useState<PracticeSession[]>([])
  const [players, setPlayers]     = useState<Map<string, Player>>(new Map())
  const [season, setSeason]       = useState<SeasonResult | null>(null)
  const [seasonInput, setInput]   = useState<SeasonInput | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  async function load() {
    setIsLoading(true)
    setError(null)
    try {
      const [input, { data: pData }] = await Promise.all([
        getSeasonData(),
        supabase.from('players').select('*').eq('team_id', VES_TEAM_ID),
      ])
      const label = seasonsIn(input.practices.map(p => p.practice_date))[0] ?? ''
      const current = filterSeasonInput(input, label)
      const result = buildSeason(current)
      setSeason(result)
      setInput(current)
      setSessions(groupIntoSessions(toPracticeStats(current, result, label)))
      const pMap = new Map<string, Player>()
      ;(pData ?? []).forEach(r => pMap.set(r.id, rowToPlayer(r)))
      setPlayers(pMap)
    } catch (e: any) {
      setError(e.message ?? 'Failed to load practice stats')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  return { sessions, season, input: seasonInput, players, isLoading, error, reload: load }
}

export const PRACTICE_LEVEL_INFO: Record<number, { label: string; standard: string; color: string }> = {
  5: { label: 'ELITE',       standard: 'Championship Standard', color: '#34D399' },
  4: { label: 'STRONG',      standard: 'Winning Effort',        color: '#86EFAC' },
  3: { label: 'AVERAGE',     standard: 'Up and Down',           color: '#F59E0B' },
  2: { label: 'BELOW STD',   standard: 'Missed Opportunity',    color: '#F97316' },
  1: { label: 'UNACCEPTABLE',standard: 'Reset Required',        color: '#EF4444' },
}

export const PRACTICE_TYPE_COLOR: Record<PracticeType, string> = {
  'Full Contact':  '#B20000',
  'Some Contact':  '#F97316',
  'Non-Contact':   '#34D399',
}
