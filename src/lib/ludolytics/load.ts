import { supabase } from '../supabase'
import type { EventRow } from './aggregate'
import type { SeasonInput } from './seasonData'

const PAGE_SIZE = 1000

// Supabase caps a read at 1000 rows, so page through every table.
export async function selectAll<T>(table: string, columns: string): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table).select(columns).order('id', { ascending: true }).range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    const rows = (data ?? []) as unknown as T[]
    out.push(...rows)
    if (rows.length < PAGE_SIZE) return out
  }
}

/** Mirrors getSeasonData() in ludolytics_practice_stats: shootarounds are excluded,
 *  unless they are what is asked for. The two are never mixed. */
export async function getSeasonData(kind: 'practice' | 'shootaround' = 'practice'): Promise<SeasonInput> {
  type Practice = SeasonInput['practices'][number] & { session_type?: string }
  type Roster = Omit<SeasonInput['roster'][number], 'name' | 'jersey'> & { jersey: string | null; players: { name: string } | null }
  const [practices, roster, squads, events, drills] = await Promise.all([
    selectAll<Practice>('practices', '*'),
    selectAll<Roster>('roster_entries', 'id, practice_id, player_id, squad_id, present, jersey, players(name)'),
    selectAll<SeasonInput['squads'][number]>('squads', '*'),
    selectAll<EventRow>('events', 'id, practice_id, squad_id, player_id, segment, type, made, shot_x, shot_y'),
    selectAll<SeasonInput['drills'][number]>('drill_results', 'id, practice_id, player_id, drill, makes, attempts'),
  ])
  const wanted = practices.filter(p => (p.session_type === 'shootaround') === (kind === 'shootaround'))
  const ids = new Set(wanted.map(p => p.id))
  const keep = <T extends { practice_id: string }>(rows: T[]) => rows.filter(r => ids.has(r.practice_id))
  return {
    practices: wanted.sort((a, b) => a.practice_date.localeCompare(b.practice_date)),
    roster: keep(roster).map(r => ({
      practice_id: r.practice_id, player_id: r.player_id, squad_id: r.squad_id, present: r.present,
      name: r.players?.name ?? '—', jersey: r.jersey ?? '',
    })),
    squads: keep(squads),
    events: keep(events),
    drills: keep(drills),
  }
}
