import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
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

function rowToPracticeStat(row: any): PracticeStat {
  return {
    id:               row.id,
    playerId:         row.player_id,
    teamId:           row.team_id ?? '',
    date:             row.date ?? '',
    season:           row.season ?? '',
    sessionName:      row.session_name ?? '',
    practiceType:     row.practice_type ?? 'Full Contact',
    fgm:              row.fgm ?? 0,
    fga:              row.fga ?? 0,
    fgm3:             row.fgm3 ?? 0,
    fga3:             row.fga3 ?? 0,
    ftm:              row.ftm ?? 0,
    fta:              row.fta ?? 0,
    layupsMade:       row.layups_made ?? 0,
    layupsAtt:        row.layups_att ?? 0,
    t3fgm:            row.t3fgm ?? 0,
    t3fga:            row.t3fga ?? 0,
    pts:              row.pts ?? 0,
    oreb:             row.oreb ?? 0,
    dreb:             row.dreb ?? 0,
    ast:              row.ast ?? 0,
    stl:              row.stl ?? 0,
    blk:              row.blk ?? 0,
    to:               row.to ?? 0,
    charges:          row.charges ?? 0,
    w:                row.w ?? 0,
    l:                row.l ?? 0,
    bay:              row.bay ?? 0,
    nftm:             row.nftm ?? 0,
    ninetyS:          row.ninety_s ?? 0,
    vftm:             row.vftm ?? 0,
    vfta:             row.vfta ?? 0,
    practiceLevel:    row.practice_level ?? undefined,
    effortRating:     row.effort_rating ?? undefined,
    sprintTimeSec:    row.sprint_time_sec ?? undefined,
    conditioningScore: row.conditioning_score ?? undefined,
    coachNotes:       row.coach_notes ?? undefined,
    isPlayerOfDay:    row.is_player_of_day ?? false,
  }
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

const VES_TEAM_ID = '64de0697-9ae0-4a3d-be61-bf32057c90ab'

export function useTeamPractice(_teamId: string) {
  const [sessions, setSessions]   = useState<PracticeSession[]>([])
  const [players, setPlayers]     = useState<Map<string, Player>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  async function load() {
    setIsLoading(true)
    setError(null)
    try {
      const [{ data: statsData }, { data: pData }] = await Promise.all([
        supabase.from('practice_stats_bridge').select('*'),
        supabase.from('players').select('*').eq('team_id', VES_TEAM_ID),
      ])
      const stats = (statsData ?? []).map(rowToPracticeStat)
      setSessions(groupIntoSessions(stats))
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
  'Full Contact':  '#B20000',
  'Some Contact':  '#F97316',
  'Non-Contact':   '#34D399',
}
