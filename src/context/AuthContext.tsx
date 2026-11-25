import { createContext, useContext, useEffect, useState } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  signInAnonymously,
  type User,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '../firebase'
import type { AppUser } from '../types'

interface AuthState {
  firebaseUser: User | null
  currentUser: AppUser | null
  isLoading: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [currentUser, setCurrentUser]   = useState<AppUser | null>(null)
  const [isLoading, setIsLoading]       = useState(true)
  const [error, setError]               = useState<string | null>(null)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user)
      if (user && !user.isAnonymous) {
        try {
          const snap = await getDoc(doc(db, 'users', user.uid))
          if (snap.exists()) {
            setCurrentUser({ id: snap.id, ...snap.data() } as AppUser)
          }
        } catch (e) {
          console.error('Error fetching user doc', e)
        }
      } else {
        setCurrentUser(null)
      }
      setIsLoading(false)
    })

    // Sign in anonymously for public (Fan) reads
    signInAnonymously(auth).catch(() => {})

    return unsub
  }, [])

  async function signIn(email: string, password: string) {
    setError(null)
    setIsLoading(true)
    try {
      const result = await signInWithEmailAndPassword(auth, email, password)
      const snap   = await getDoc(doc(db, 'users', result.user.uid))
      if (snap.exists()) setCurrentUser({ id: snap.id, ...snap.data() } as AppUser)
    } catch (e: any) {
      setError(e.message ?? 'Sign in failed')
    } finally {
      setIsLoading(false)
    }
  }

  async function signOut() {
    await fbSignOut(auth)
    setCurrentUser(null)
    setFirebaseUser(null)
    signInAnonymously(auth).catch(() => {})
  }

  return (
    <AuthContext.Provider value={{ firebaseUser, currentUser, isLoading, error, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
