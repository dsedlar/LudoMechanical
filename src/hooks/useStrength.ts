import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { parseCsv } from '../lib/gradebook'
import { findPlayer, parseTeamBuildr, parseTesting, parseInBody, isInBodyRows, sheetRows } from '../lib/strengthImport'

export interface RosterPlayer { id: string; name: string; jersey: string; group: string | null }
export interface LiftRow { player_id: string; date: string; exercises: number; sets: number; volume_load: number; assigned_dates: string[] | null }
export interface TestRow {
  player_id: string; date: string
  cmj: number | null; pro_agility: number | null; hbj_velocity: number | null; sprint_25: number | null
}
export interface InBodyRow { player_id: string; date: string; weight: number | null; lean_body_mass: number | null; pbf: number | null; skeletal_muscle_mass: number | null }
export interface LiftGrade { date: string; grade: number }

export function useStrength(teamId: string) {
  const [players, setPlayers] = useState<RosterPlayer[]>([])
  const [lifts, setLifts]     = useState<LiftRow[]>([])
  const [tests, setTests]     = useState<TestRow[]>([])
  const [inbody, setInbody]   = useState<InBodyRow[]>([])
  const [grades, setGrades]   = useState<LiftGrade[]>([])
  const [isLoading, setLoading] = useState(true)
  const [error, setError]       = useState<string | null>(null)

  const load = useCallback(async () => {
    const now = new Date()
    const seasonStart = `${now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1}-07-01`
    const [pl, ro, lf, te, ib, pr] = await Promise.all([
      supabase.from('players').select('id,name,jersey,is_active,is_alumni'),
      supabase.from('player_roles').select('player_id,strength_group,season').order('season'),
      supabase.from('lift_days').select('*').gte('date', seasonStart).order('date').limit(5000),
      supabase.from('athletic_tests').select('*').order('date'),
      supabase.from('inbody_tests').select('player_id,date,weight,lean_body_mass,pbf,skeletal_muscle_mass').order('date'),
      // The lift grade is entered in the Practice app
      supabase.from('practices').select('practice_date,lift_grade').not('lift_grade', 'is', null)
        .gte('practice_date', seasonStart).order('practice_date'),
    ])
    setError([pl, ro, lf, te, ib, pr].find(r => r.error)?.error?.message ?? null)
    const groups = new Map((ro.data ?? []).map(r => [r.player_id, r.strength_group]))
    setPlayers((pl.data ?? []).filter(p => p.is_active && !p.is_alumni)
      .map(p => ({ id: p.id, name: p.name, jersey: p.jersey ?? '', group: groups.get(p.id) ?? null })))
    setLifts((lf.data ?? []) as LiftRow[])
    setTests((te.data ?? []) as TestRow[])
    setInbody((ib.data ?? []) as InBodyRow[])
    setGrades((pr.data ?? []).map(r => ({ date: r.practice_date, grade: Number(r.lift_grade) })))
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  /** Takes a TeamBuildr CSV, the testing spreadsheet or an InBody sheet. Uploading a day again overwrites it. */
  async function importFile(file: File): Promise<string> {
    const isSheet = /\.xlsx$/i.test(file.name)
    const buffer = await file.arrayBuffer()
    const text = isSheet ? '' : new TextDecoder().decode(buffer)
    const grid = isSheet ? await sheetRows(buffer) : parseCsv(text)
    const kind = isInBodyRows(grid) ? 'inbody' : isSheet ? 'testing' : 'lifting'
    const rows: ({ name: string } & object)[] = kind === 'inbody' ? parseInBody(grid, file.name)
      : kind === 'testing' ? await parseTesting(buffer) : parseTeamBuildr(text)
    const table = { inbody: 'inbody_tests', testing: 'athletic_tests', lifting: 'lift_days' }[kind]
    const noun = { inbody: 'InBody scans', testing: 'test results', lifting: 'lifting days' }[kind]
    const missing = new Set<string>()
    const matched = rows.flatMap(row => {
      const player = findPlayer(row.name, players)
      if (!player) { missing.add(row.name); return [] }
      const { name: _name, ...values } = row
      const record: Record<string, unknown> = { ...values, player_id: player.id, team_id: teamId }
      if ('volume' in record) { record.volume_load = record.volume; delete record.volume }
      return [record]
    })
    if (matched.length === 0) throw new Error('No names in this file matched your roster.')
    const { error } = await supabase.from(table)
      .upsert(matched, { onConflict: 'player_id,date' })
    if (error) throw new Error(error.message)
    await load()
    const dates = [...new Set(matched.map(r => r.date as string))].sort()
    return `Saved ${matched.length} ${noun} from ${dates[0]} to ${dates.at(-1)}.`
      + (missing.size ? ` Not on the roster, skipped: ${[...missing].join(', ')}.` : '')
  }

  return { players, lifts, tests, inbody, grades, isLoading, error, importFile }
}
