import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import PlayerStrength from '../components/PlayerStrength'
import { supabase } from '../lib/supabase'

const HDG = "'Oswald', sans-serif"
const link: React.CSSProperties = { fontFamily: HDG, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#B20000', textDecoration: 'none' }

/** One player's strength detail, opened from the Strength dashboard. Coaches only. */
export default function PlayerStrengthPage() {
  const { id = '' } = useParams()
  const { currentUser } = useAuth()
  const isCoach = currentUser?.role === 'admin' || currentUser?.role === 'coach'
  const [player, setPlayer] = useState<{ name: string; jersey: string | null } | null>(null)

  useEffect(() => {
    supabase.from('players').select('name,jersey').eq('id', id).maybeSingle().then(({ data }) => setPlayer(data))
  }, [id])

  if (!isCoach) return <Navigate to="/strength" replace />

  return (
    <div style={{ background: '#F5F0E8', padding: '12px 20px 32px', fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <Link to="/strength" style={link}>‹ Strength dashboard</Link>
        <Link to={`/player/${id}`} style={link}>Full profile ›</Link>
      </div>
      <h1 style={{ fontFamily: "'Barlow Condensed', 'Oswald', sans-serif", fontWeight: 900, fontSize: 'clamp(40px, 5vw, 60px)', color: '#111827', textTransform: 'uppercase', lineHeight: 1, margin: '12px 0 16px' }}>
        {player ? `${player.jersey ? `#${player.jersey} ` : ''}${player.name}` : ' '}
      </h1>
      <PlayerStrength key={id} teamId={currentUser?.teamId ?? ''} playerId={id} own={false} />
    </div>
  )
}
