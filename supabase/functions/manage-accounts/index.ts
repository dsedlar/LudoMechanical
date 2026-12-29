// Account management for the site's admin. The service key lives only here, on the server.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const fail = (message: string, status = 400) => reply({ error: message }, status)

const ROLES = ['player', 'coach', 'manager']

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } })

  // Only a signed-in admin gets any further
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? ''
  const { data: { user } } = await db.auth.getUser(token)
  if (!user) return fail('Sign in again.', 401)
  const { data: me } = await db.from('profiles').select('role,team_id').eq('id', user.id).single()
  if (me?.role !== 'admin') return fail('Only the admin can manage accounts.', 403)

  const body = await req.json().catch(() => ({}))

  if (body.action === 'list') {
    const { data: auth, error } = await db.auth.admin.listUsers({ perPage: 1000 })
    if (error) return fail(error.message)
    const { data: profiles, error: pe } = await db.from('profiles').select('id,role,display_name,player_id')
    if (pe) return fail(pe.message)
    const byId = new Map(profiles.map(p => [p.id, p]))
    return reply({
      accounts: auth.users.map(u => {
        const p = byId.get(u.id)
        const banned = (u as { banned_until?: string }).banned_until
        return {
          id: u.id, email: u.email ?? '', name: p?.display_name ?? '', role: p?.role ?? 'player',
          playerId: p?.player_id ?? null, lastSignIn: u.last_sign_in_at ?? null,
          off: !!banned && Date.parse(banned) > Date.now(),
        }
      }),
    })
  }

  // One sign-in per roster player
  async function linkProblem(role: string, playerId: string | null, accountId?: string) {
    if (role === 'player' && !playerId) return 'Choose the roster player for this account.'
    if (!playerId) return null
    const { data: player } = await db.from('players').select('id').eq('id', playerId).eq('team_id', me!.team_id).maybeSingle()
    if (!player) return 'That player is not on the roster.'
    const { data: taken } = await db.from('profiles').select('id,email').eq('player_id', playerId)
    const other = taken?.find(t => t.id !== accountId)
    return other ? `That player already has an account (${other.email}).` : null
  }

  // Coaches belong to the team record; players and managers are linked through the roster instead
  const profileFor = (role: string, playerId: string | null) => ({
    role, player_id: role === 'coach' ? null : playerId, linked_player_id: null,
    team_id: role === 'coach' ? me!.team_id : null,
  })

  if (body.action === 'create') {
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const role = String(body.role)
    let name = String(body.name ?? '').trim()
    let playerId: string | null = role === 'coach' ? null : body.playerId || null
    const fresh = role === 'player' ? body.newPlayer : null

    if (!ROLES.includes(role)) return fail('Choose a role.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Enter a valid email.')
    if (password.length < 8) return fail('The temporary password needs at least 8 characters.')

    if (fresh) {
      name = String(fresh.name ?? '').trim()
      if (!name) return fail('Enter the player’s name.')
      const { data: same } = await db.from('players').select('id').eq('team_id', me!.team_id).ilike('name', name)
      if (same?.length) return fail(`${name} is already on the roster. Pick them from the list.`)
      const { data: team } = await db.from('teams').select('current_season').eq('id', me!.team_id).single()
      const { data: added, error } = await db.from('players').insert({
        team_id: me!.team_id, name, jersey: String(fresh.jersey ?? '').trim(), position: fresh.position || null,
        class_year: fresh.classYear || null, active: true, is_active: true, is_alumni: false,
        active_seasons: team?.current_season ? [team.current_season] : [],
      }).select('id').single()
      if (error) return fail(error.message)
      playerId = added.id
    } else {
      const problem = await linkProblem(role, playerId)
      if (problem) return fail(problem)
      if (playerId && !name) {
        const { data } = await db.from('players').select('name').eq('id', playerId).single()
        name = data?.name ?? ''
      }
    }

    // A player added just now is taken back off if the account cannot be made
    const undo = async () => { if (fresh) await db.from('players').delete().eq('id', playerId!) }

    const { data: made, error } = await db.auth.admin.createUser({ email, password, email_confirm: true })
    if (error) { await undo(); return fail(error.message) }
    const { error: pe } = await db.from('profiles')
      .upsert({ id: made.user.id, email, display_name: name || null, ...profileFor(role, playerId) })
    if (pe) { await db.auth.admin.deleteUser(made.user.id); await undo(); return fail(pe.message) }
    return reply({ ok: true })
  }

  const id = String(body.id ?? '')
  const { data: target } = await db.from('profiles').select('role').eq('id', id).maybeSingle()
  if (!target) return fail('Account not found.', 404)

  if (body.action === 'password') {
    const password = String(body.password ?? '')
    if (password.length < 8) return fail('The temporary password needs at least 8 characters.')
    const { error } = await db.auth.admin.updateUserById(id, { password })
    return error ? fail(error.message) : reply({ ok: true })
  }

  // The admin account keeps its role and access, so no one can lock the program out
  if (target.role === 'admin') return fail('The admin account cannot be changed here.')

  if (body.action === 'update') {
    const role = String(body.role)
    if (!ROLES.includes(role)) return fail('Choose a role.')
    const playerId: string | null = role === 'coach' ? null : body.playerId || null
    const problem = await linkProblem(role, playerId, id)
    if (problem) return fail(problem)
    const { error } = await db.from('profiles').update(profileFor(role, playerId)).eq('id', id)
    return error ? fail(error.message) : reply({ ok: true })
  }

  if (body.action === 'access') {
    const { error } = await db.auth.admin.updateUserById(id, { ban_duration: body.off ? '876000h' : 'none' })
    return error ? fail(error.message) : reply({ ok: true })
  }

  return fail('Unknown action.')
})
