import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'

export default function MobileNav() {
  const { currentUser } = useAuth()
  if (!currentUser) return null

  const role = currentUser.role

  const items = isStaff(role)
    ? [
        { to: '/roster',   icon: '👥', label: 'Roster' },
        { to: '/games',    icon: '🏀', label: 'Games' },
        { to: '/messages', icon: '💬', label: 'Messages' },
        { to: '/calendar', icon: '📅', label: 'Calendar' },
        { to: '/settings', icon: '⚙️', label: 'Settings' },
      ]
    : role === 'player' || role === 'alumni'
    ? [
        { to: '/dashboard', icon: '🏠', label: 'Home' },
        { to: '/games',     icon: '🏀', label: 'Stats' },
        { to: '/shooting',  icon: '🎯', label: 'Shooting' },
        { to: '/college',   icon: '🎓', label: 'College' },
        { to: '/settings',  icon: '⚙️', label: 'Settings' },
      ]
    : [
        { to: '/schedule',  icon: '📅', label: 'Schedule' },
        { to: '/messages',  icon: '💬', label: 'Messages' },
        { to: '/settings',  icon: '⚙️', label: 'Settings' },
      ]

  return (
    <nav className="fixed bottom-0 left-0 right-0 border-t flex md:hidden z-50"
         style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
      {items.map(({ to, icon, label }) => (
        <NavLink
          key={to}
          to={to}
          className="flex-1 flex flex-col items-center py-2 gap-0.5 text-xs font-medium transition-colors"
          style={({ isActive }) => ({
            color: isActive ? '#BE123C' : 'var(--text-dim)',
          })}
        >
          <span className="text-lg">{icon}</span>
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
