import { useState, useEffect } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '../firebase'
import type { BaselineTest, InBodyTest, Player } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

function normBaseline(raw: any): BaselineTest {
  return { ...raw, date: toIso(raw.date) } as BaselineTest
}
function normInBody(raw: any): InBodyTest {
  return { ...raw, date: toIso(raw.date) } as InBodyTest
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
      const constraint = filterPlayerId
        ? where('playerId', '==', filterPlayerId)
        : where('teamId', '==', teamId)
      const [tSnap, pSnap] = await Promise.all([
        getDocs(query(collection(db, 'baselineTests'), constraint)),
        getDocs(query(collection(db, 'players'), where('teamId', '==', teamId))),
      ])
      setTests(tSnap.docs.map(d => normBaseline({ id: d.id, ...d.data() }))
        .sort((a, b) => b.date.localeCompare(a.date)))
      const pMap = new Map<string, Player>()
      pSnap.docs.forEach(d => pMap.set(d.id, { id: d.id, ...d.data() } as Player))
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
      const constraint = filterPlayerId
        ? where('playerId', '==', filterPlayerId)
        : where('teamId', '==', teamId)
      const [tSnap, pSnap] = await Promise.all([
        getDocs(query(collection(db, 'inbodyTests'), constraint)),
        getDocs(query(collection(db, 'players'), where('teamId', '==', teamId))),
      ])
      setTests(tSnap.docs.map(d => normInBody({ id: d.id, ...d.data() }))
        .sort((a, b) => b.date.localeCompare(a.date)))
      const pMap = new Map<string, Player>()
      pSnap.docs.forEach(d => pMap.set(d.id, { id: d.id, ...d.data() } as Player))
      setPlayers(pMap)
    } catch (e: any) { setError(e.message ?? 'Failed to load') }
    finally { setIsLoading(false) }
  }

  useEffect(() => { load() }, [teamId, filterPlayerId])
  return { tests, players, isLoading, error, reload: load }
}

// ── Per-player latest baseline (for leaderboard) ───────────────────────────────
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
