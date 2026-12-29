import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import {
  LayoutDashboard, Users, Trophy, MessageSquare, Settings,
  Home, Target, GraduationCap, Calendar, UserSearch,
  type LucideIcon,
} from 'lucide-react'

interface MobileNavItem { to: string; label: string; Icon: LucideIcon }

export default function MobileNav() {
  const { currentUser } = useAuth()
  if (!currentUser) return null

  const role = currentUser.role

  const items: MobileNavItem[] = isStaff(role)
    ? [
        { to: '/coach',    label: 'Home',     Icon: LayoutDashboard },
        { to: '/roster',   label: 'Roster',   Icon: Users           },
        { to: '/games',    label: 'Games',    Icon: Trophy          },
        ...(role === 'admin' || role === 'coach' ? [{ to: '/recruiting', label: 'Recruit', Icon: UserSearch }] : []),
        { to: '/messages', label: 'Messages', Icon: MessageSquare   },
        { to: '/settings', label: 'Settings', Icon: Settings        },
      ]
    : role === 'player' || role === 'alumni'
    ? [
        { to: '/dashboard', label: 'Home',     Icon: Home          },
        { to: '/games',     label: 'Stats',    Icon: Trophy        },
        { to: '/shooting',  label: 'Shooting', Icon: Target        },
        { to: '/college',   label: 'College',  Icon: GraduationCap },
        { to: '/settings',  label: 'Settings', Icon: Settings      },
      ]
    : [
        { to: '/schedule',  label: 'Schedule', Icon: Calendar     },
        { to: '/messages',  label: 'Messages', Icon: MessageSquare },
        { to: '/settings',  label: 'Settings', Icon: Settings     },
      ]

  return (
    <nav className="fixed bottom-0 left-0 right-0 border-t flex md:hidden z-50"
         style={{ background: '#0F1923', borderColor: '#1E2D3D' }}>
      {items.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className="flex-1 flex flex-col items-center py-2.5 gap-1 text-xs font-medium transition-colors"
          style={({ isActive }) => ({
            color: isActive ? 'var(--brand)' : 'var(--text-dim)',
          })}
        >
          {({ isActive }) => (
            <>
              <Icon size={20} strokeWidth={isActive ? 2 : 1.5} />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
