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
    <div className="min-h-screen flex items-center justify-center p-4"
         style={{ background: 'var(--bg)' }}>
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center mb-4 shadow-xl">
            <img src="/lm-logo.png" alt="LM" className="w-14 h-14 object-contain"
                 onError={(e) => { (e.target as HTMLImageElement).style.display='none' }} />
            <span className="text-black font-black text-2xl hidden">LM</span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">Ludo Mechanical</h1>
          <p className="text-sm mt-1 tracking-widest uppercase"
             style={{ color: 'var(--text-dim)' }}>
            Integrity &nbsp;·&nbsp; Grit &nbsp;·&nbsp; Service &nbsp;·&nbsp; Excellence
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                   style={{ color: 'var(--text-muted)' }}>Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full px-4 py-3 rounded-xl text-white text-sm outline-none
                         border border-transparent focus:border-[#B20000] transition-colors"
              style={{ background: 'var(--bg-raised)' }}
            />
          </div>

          <div>
            <label className="block text-xs font-bold tracking-widest uppercase mb-1.5"
                   style={{ color: 'var(--text-muted)' }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full px-4 py-3 rounded-xl text-white text-sm outline-none
                         border border-transparent focus:border-[#B20000] transition-colors"
              style={{ background: 'var(--bg-raised)' }}
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 text-sm" style={{ color: '#EF4444' }}>
              <span className="mt-0.5">⚠</span>
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 rounded-xl font-bold text-white text-sm
                       transition-opacity disabled:opacity-50"
            style={{ background: isLoading ? 'var(--bg-raised)' : '#B20000' }}
          >
            {isLoading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="text-center mt-6 font-bold text-sm" style={{ color: '#B20000' }}>
          #BeLikeMitch
        </p>

        <p className="text-center mt-8 text-xs" style={{ color: 'var(--text-dim)' }}>
          VES Boys Basketball · Confidential
        </p>
      </div>
    </div>
  )
}
