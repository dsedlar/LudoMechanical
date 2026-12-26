import { createClient } from '@supabase/supabase-js'

// The VES Game Reports app has its own Supabase project. This is its public
// (publishable) key; row-level security still requires a coach sign-in.
export const gameReports = createClient(
  'https://xadsognzmatiappbywnb.supabase.co',
  'sb_publishable_G6roNmMPmQN-4089AO2A_A_txLprulg',
  { auth: { storageKey: 'ves-game-reports-auth' } },
)

export const GAME_REPORTS_URL = 'https://ves-game-reports.vercel.app'
