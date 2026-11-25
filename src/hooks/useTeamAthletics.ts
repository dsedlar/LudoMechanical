import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import type { BaselineTest, InBodyTest, Player } from '../types'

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

function rowToBaseline(row: any): BaselineTest {
  return {
    id:        row.id,
    playerId:  row.player_id,
    teamId:    row.team_id ?? '',
    date:      row.date ?? '',
    season:    row.season ?? '',
    vertical:  row.vertical ?? undefined,
    maxBench:  row.max_bench ?? undefined,
    static10:  row.static_10 ?? undefined,
    fly10:     row.fly_10 ?? undefined,
    notes:     row.notes ?? undefined,
  }
}

function rowToInBody(row: any): InBodyTest {
  return {
    id:                  row.id,
    playerId:            row.player_id,
    teamId:              row.team_id ?? '',
    date:                row.date ?? '',
    weight:              row.weight,
    totalBodyWater:      row.total_body_water,
    leanBodyMass:        row.lean_body_mass,
    intracellularWater:  row.intracellular_water,
    extracellularWater:  row.extracellular_water,
    dryLeanMass:         row.dry_lean_mass,
    bodyFatMass:         row.body_fat_mass,
    skeletalMuscleMass:  row.skeletal_muscle_mass,
    bmi:                 row.bmi,
    pbf:                 row.pbf,
    ecwTbwRatio:         row.ecw_tbw_ratio,
    basalMetabolicRate:  row.basal_metabolic_rate,
    visceralFatLevel:    row.visceral_fat_level,
    smi:                 row.smi,
    rightArm:  { mass: row.right_arm_mass ?? 0, percentage: row.right_arm_pct ?? 0 },
    leftArm:   { mass: row.left_arm_mass  ?? 0, percentage: row.left_arm_pct  ?? 0 },
    trunk:     { mass: row.trunk_mass     ?? 0, percentage: row.trunk_pct     ?? 0 },
    rightLeg:  { mass: row.right_leg_mass ?? 0, percentage: row.right_leg_pct ?? 0 },
    leftLeg:   { mass: row.left_leg_mass  ?? 0, percentage: row.left_leg_pct  ?? 0 },
    notes:     row.notes ?? undefined,
  }
}

export function useTeamBaseline(teamId: string, filterPlayerId?: string) {
  const [tests, setTests]         = useState<BaselineTest[]>([])
  const [players, setPlayers]     = useState<Map<string, Player>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  async function load() {
    if (!teamId) return
    setIsLoading(true); setError(null)
    try {
      let q = supabase.from('baseline_tests').select('*')
      if (filterPlayerId) {
        q = q.eq('player_id', filterPlayerId)
      } else {
        q = q.eq('team_id', teamId)
      }
      const [{ data: tData }, { data: pData }] = await Promise.all([
        q,
        supabase.from('players').select('*').eq('team_id', teamId),
      ])
      setTests((tData ?? []).map(rowToBaseline).sort((a, b) => b.date.localeCompare(a.date)))
      const pMap = new Map<string, Player>()
      ;(pData ?? []).forEach(r => pMap.set(r.id, rowToPlayer(r)))
      setPlayers(pMap)
    } catch (e: any) { setError(e.message ?? 'Failed to load') }
    finally { setIsLoading(false) }
  }

  useEffect(() => { load() }, [teamId, filterPlayerId])
  return { tests, players, isLoading, error, reload: load }
}

export function useTeamInBody(teamId: string, filterPlayerId?: string) {
  const [tests, setTests]         = useState<InBodyTest[]>([])
  const [players, setPlayers]     = useState<Map<string, Player>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError]         = useState<string | null>(null)

  async function load() {
    if (!teamId) return
    setIsLoading(true); setError(null)
    try {
      let q = supabase.from('inbody_tests').select('*')
      if (filterPlayerId) {
        q = q.eq('player_id', filterPlayerId)
      } else {
        q = q.eq('team_id', teamId)
      }
      const [{ data: tData }, { data: pData }] = await Promise.all([
        q,
        supabase.from('players').select('*').eq('team_id', teamId),
      ])
      setTests((tData ?? []).map(rowToInBody).sort((a, b) => b.date.localeCompare(a.date)))
      const pMap = new Map<string, Player>()
      ;(pData ?? []).forEach(r => pMap.set(r.id, rowToPlayer(r)))
      setPlayers(pMap)
    } catch (e: any) { setError(e.message ?? 'Failed to load') }
    finally { setIsLoading(false) }
  }

  useEffect(() => { load() }, [teamId, filterPlayerId])
  return { tests, players, isLoading, error, reload: load }
}

export interface PlayerBaselineSummary {
  playerId: string
  latest: BaselineTest
  count: number
}

export function buildBaselineLeaderboard(tests: BaselineTest[]): PlayerBaselineSummary[] {
  const byPlayer = new Map<string, BaselineTest[]>()
  for (const t of tests) {
    const arr = byPlayer.get(t.playerId) ?? []
    arr.push(t); byPlayer.set(t.playerId, arr)
  }
  return [...byPlayer.entries()]
    .map(([playerId, arr]) => ({
      playerId,
      latest: arr.sort((a, b) => b.date.localeCompare(a.date))[0],
      count: arr.length,
    }))
    .sort((a, b) => (b.latest.vertical ?? 0) - (a.latest.vertical ?? 0))
}
