import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useRecruiting } from '../hooks/useRecruiting'
import { useTeamGrades } from '../hooks/useTeamGrades'
import { C, HDG, small } from '../components/PlayerOverview'
import { pill } from '../components/PlayerStrength'
import { Followups } from '../components/recruiting/shared'
import GoingOut, { goingOut } from '../components/recruiting/GoingOut'
import ComingIn from '../components/recruiting/ComingIn'

export default function RecruitingPortalPage() {
  const { currentUser } = useAuth()
  const isCoach = currentUser?.role === 'admin' || currentUser?.role === 'coach'
  const teamId = isCoach ? currentUser?.teamId ?? '' : ''
  const data = useRecruiting(teamId)
  const { records: grades } = useTeamGrades(teamId)
  const [side, setSide] = useState<'out' | 'in'>('out')

  if (!isCoach) return <Navigate to="/" replace />

  const people = [
    ...goingOut(data).map(p => ({ key: p.id, label: `${p.name} (going out)`, who: { player_id: p.id } })),
    ...data.recruits.filter(r => r.stage !== 'not_coming').map(r => ({ key: r.id, label: `${r.name} (coming in)`, who: { recruit_id: r.id } })),
  ]

  return (
    <div style={{ padding: 16, background: '#F5F1E8', minHeight: '100vh', color: C.text, display: 'flex', flexDirection: 'column', gap: 14, fontFamily: "'Instrument Sans', sans-serif" }}>
      <div style={{ borderBottom: `1px solid ${C.brand}`, paddingBottom: 8 }}>
        <div style={{ fontSize: 10, letterSpacing: '0.18em', color: C.sub }}>COACHES ONLY · PLAYERS COMING IN AND GOING OUT</div>
        <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 'clamp(30px, 4.5vw, 46px)', color: C.brand, lineHeight: 1.1 }}>RECRUITING</div>
      </div>

      {data.error && <p role="alert" style={{ ...small, color: C.brand, fontWeight: 700 }}>{data.error}</p>}
      {data.loading ? <p style={small}>Loading…</p> : (
        <>
          <Followups data={data} myId={currentUser!.id} people={people} />
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => setSide('out')} style={{ ...pill(side === 'out'), fontSize: 14, padding: '10px 20px' }}>Going out</button>
            <button onClick={() => setSide('in')} style={{ ...pill(side === 'in'), fontSize: 14, padding: '10px 20px' }}>Coming in</button>
          </div>
          {side === 'out' ? <GoingOut data={data} teamId={teamId} grades={grades} /> : <ComingIn data={data} />}
        </>
      )}
    </div>
  )
}
