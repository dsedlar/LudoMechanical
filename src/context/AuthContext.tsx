import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { AppUser } from '../types'

interface AuthState {
  currentUser: AppUser | null
  isLoading: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

const VES_TEAM_ID = '64de0697-9ae0-4a3d-be61-bf32057c90ab'

async function fetchProfile(userId: string): Promise<AppUser | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()

  if (error || !data) return null

  return {
    id:              data.id,
    email:           data.email ?? '',
    displayName:     data.display_name ?? '',
    role:            data.role,
    // Players and managers are not on the team record, but their pages still load by team
    teamId:          data.team_id || (data.role === 'player' || data.role === 'manager' ? VES_TEAM_ID : ''),
    // The practice app's Users screen stores the link in player_id
    linkedPlayerId:  data.linked_player_id ?? data.player_id ?? undefined,
    profilePhotoURL: data.profile_photo_url ?? undefined,
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null)
  const [isLoading, setIsLoading]     = useState(true)
  const [error, setError]             = useState<string | null>(null)

  useEffect(() => {
    // Check active session on mount
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const profile = await fetchProfile(session.user.id)
        setCurrentUser(profile)
      }
      setIsLoading(false)
    })

    // Listen for auth changes (sign in, sign out, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          const profile = await fetchProfile(session.user.id)
          setCurrentUser(profile)
        } else {
          setCurrentUser(null)
        }
        setIsLoading(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  async function signIn(email: string, password: string) {
    setError(null)
    setIsLoading(true)
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
      if (authError) throw authError
    } catch (e: any) {
      setError(e.message ?? 'Sign in failed')
      setIsLoading(false)
    }
  }

  async function signOut() {
    await supabase.auth.signOut()
    // The next person to sign in on this device starts on their own landing page
    window.history.replaceState(null, '', '/')
    setCurrentUser(null)
  }

  return (
    <AuthContext.Provider value={{ currentUser, isLoading, error, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
