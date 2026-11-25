import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'

interface NavItem { to: string; label: string; icon: string }

function staffNav(): NavItem[] {
  return [
    { to: '/coach',     label: 'Dashboard', icon: '🏠' },
    { to: '/roster',    label: 'Roster',    icon: '👥' },
    { to: '/games',     label: 'Games',     icon: '🏀' },
    { to: '/practice',  label: 'Practice',  icon: '📋' },
    { to: '/reports',   label: 'Reports',   icon: '📊' },
    { to: '/messages',  label: 'Messages',  icon: '💬' },
    { to: '/calendar',  label: 'Calendar',  icon: '📅' },
    { to: '/documents', label: 'Documents', icon: '📁' },
    { to: '/settings',  label: 'Settings',  icon: '⚙️' },
  ]
}

function playerNav(): NavItem[] {
  return [
    { to: '/dashboard',  label: 'Dashboard',  icon: '🏠' },
    { to: '/games',      label: 'Game Stats', icon: '🏀' },
    { to: '/shooting',   label: 'Shooting',   icon: '🎯' },
    { to: '/strength',   label: 'Strength',   icon: '💪' },
    { to: '/body',       label: 'Body Comp',  icon: '📏' },
    { to: '/college',    label: 'Recruiting', icon: '🎓' },
    { to: '/messages',   label: 'Messages',   icon: '💬' },
    { to: '/calendar',   label: 'Calendar',   icon: '📅' },
    { to: '/settings',   label: 'Settings',   icon: '⚙️' },
  ]
}

function parentNav(): NavItem[] {
  return [
    { to: '/schedule',  label: 'Schedule',  icon: '📅' },
    { to: '/messages',  label: 'Messages',  icon: '💬' },
    { to: '/documents', label: 'Documents', icon: '📁' },
    { to: '/settings',  label: 'Settings',  icon: '⚙️' },
  ]
}

export default function Sidebar() {
  const { currentUser, signOut } = useAuth()
  if (!currentUser) return null

  const role  = currentUser.role
  const items = isStaff(role) ? staffNav()
              : role === 'player' || role === 'alumni' ? playerNav()
              : parentNav()

  return (
    <aside className="flex flex-col w-56 min-h-screen border-r shrink-0"
           style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>

      {/* Logo */}
      <div className="px-5 py-5 border-b" style={{ borderColor: 'var(--border)' }}>
        <p className="font-black text-white text-lg leading-tight">Ludo Mechanical</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>
          VES Boys Basketball
        </p>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-2 space-y-0.5">
        {items.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'text-white'
                  : 'hover:text-white'
              }`
            }
            style={({ isActive }) => ({
              background: isActive ? '#BE123C' : 'transparent',
              color:      isActive ? '#fff' : 'var(--text-muted)',
            })}
          >
            <span className="text-base">{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>

      {/* User */}
      <div className="px-4 py-4 border-t" style={{ borderColor: 'var(--border)' }}>
        <p className="text-sm font-semibold text-white truncate">{currentUser.displayName}</p>
        <p className="text-xs capitalize" style={{ color: 'var(--text-dim)' }}>{currentUser.role}</p>
        <button
          onClick={signOut}
          className="mt-3 text-xs font-medium hover:text-white transition-colors"
          style={{ color: 'var(--text-dim)' }}
        >
          Sign out →
        </button>
      </div>
    </aside>
  )
}
