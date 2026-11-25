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
        {/* VES Shield */}
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="shrink-0 mr-3">
          <path d="M14 2L3 7v8c0 6 4.8 10.5 11 12 6.2-1.5 11-6 11-12V7L14 2z"
                fill="#B20000" stroke="#fff" strokeWidth="1.2"/>
          <text x="14" y="18" textAnchor="middle" fill="white"
                fontSize="9" fontWeight="bold" fontFamily="Arial">VES</text>
        </svg>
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
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="w-9 h-9 rounded flex items-center justify-center shrink-0"
                   style={{ background: '#B20000' }}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M10 1L2 5v6c0 4.5 3.4 7.5 8 9 4.6-1.5 8-4.5 8-9V5L10 1z"
                        fill="white"/>
                </svg>
              </div>
              <span className="text-2xl font-black tracking-tight"
                    style={{ color: '#3C0019', fontFamily: 'var(--font-compressed, "Arial Narrow", Arial)', letterSpacing: '0.04em' }}>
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
