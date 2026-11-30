import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { signIn, error, isLoading } = useAuth()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    await signIn(email, password)
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#F5F3EE' }}>

      {/* Top header bar */}
      <header className="flex items-center px-6 py-4"
              style={{ background: '#3C0019', borderBottom: '1px solid #5a0028' }}>
        <div style={{ width: 24, height: 24, background: '#fff', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 2, flexShrink: 0, marginRight: 10 }}>
          <img src="/lm-logo.png" alt="LM" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        <span className="text-white font-bold text-sm tracking-wider"
              style={{ fontFamily: 'var(--font-compressed, "Arial Narrow", Arial)' }}>
          VES BASKETBALL
        </span>
        <span className="mx-2 text-white/30 text-sm">·</span>
        <span className="text-white/60 text-sm tracking-wider"
              style={{ fontFamily: 'var(--font-compressed, "Arial Narrow", Arial)' }}>
          LUDO MECHANICAL
        </span>
      </header>

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-lg shadow-sm border"
             style={{ borderColor: '#E2DDD5' }}>

          {/* Card header */}
          <div className="px-10 pt-10 pb-6 text-center border-b" style={{ borderColor: '#F0EDE8' }}>
            {/* Wordmark */}
            <div className="flex flex-col items-center gap-3 mb-4">
              <div style={{ width: 72, height: 72, background: '#F5F3EE', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 10 }}>
                <img src="/lm-logo.png" alt="LM" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </div>
              <span className="text-xl font-black tracking-widest"
                    style={{ color: '#3C0019', fontFamily: 'var(--font-compressed, "Arial Narrow", Arial)', letterSpacing: '0.08em' }}>
                LUDO MECHANICAL
              </span>
            </div>
            <h1 className="text-lg font-black tracking-widest uppercase"
                style={{ color: '#3C0019' }}>
              Sign In
            </h1>
            <p className="text-sm mt-1.5" style={{ color: '#6B7280' }}>
              VES Boys Basketball — private. Accounts are<br/>created by the program.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="px-10 py-8 space-y-5">
            <div>
              <label className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                     style={{ color: '#6B7280' }}>Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="w-full px-4 py-2.5 rounded text-sm outline-none transition-colors"
                style={{
                  background: '#FDFCF5',
                  border: '1px solid #D4CFC6',
                  color: '#1a1a1a',
                }}
                onFocus={e => e.target.style.borderColor = '#B20000'}
                onBlur={e => e.target.style.borderColor = '#D4CFC6'}
              />
            </div>

            <div>
              <label className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                     style={{ color: '#6B7280' }}>Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full px-4 py-2.5 rounded text-sm outline-none transition-colors"
                style={{
                  background: '#FDFCF5',
                  border: '1px solid #D4CFC6',
                  color: '#1a1a1a',
                }}
                onFocus={e => e.target.style.borderColor = '#B20000'}
                onBlur={e => e.target.style.borderColor = '#D4CFC6'}
              />
            </div>

            {error && (
              <p className="text-sm" style={{ color: '#B20000' }}>⚠ {error}</p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded font-bold text-white text-sm tracking-widest
                         uppercase transition-opacity disabled:opacity-50 mt-2"
              style={{ background: '#B20000' }}
            >
              {isLoading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          {/* Footer */}
          <div className="px-10 pb-8 text-center space-y-1">
            <p className="text-xs font-bold tracking-widest" style={{ color: '#B20000' }}>
              #BeLikeMitch
            </p>
            <p className="text-xs" style={{ color: '#9CA3AF' }}>
              Integrity · Grit · Service · Excellence
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
