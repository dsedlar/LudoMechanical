import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import {
  LayoutDashboard, Users, Trophy, ClipboardList, BarChart2,
  MessageSquare, Calendar, FolderOpen, Settings,
  Target, Dumbbell, Activity, GraduationCap, Home, Wrench,
  type LucideIcon,
} from 'lucide-react'

interface NavItem { to: string; label: string; Icon: LucideIcon }

function staffNav(): NavItem[] {
  return [
    { to: '/coach',     label: 'Dashboard', Icon: LayoutDashboard },
    { to: '/tools',     label: 'Tools',     Icon: Wrench          },
    { to: '/roster',    label: 'Roster',    Icon: Users           },
    { to: '/games',     label: 'Games',     Icon: Trophy          },
    { to: '/practice',  label: 'Practice',  Icon: ClipboardList   },
    { to: '/reports',   label: 'Reports',   Icon: BarChart2       },
    { to: '/messages',  label: 'Messages',  Icon: MessageSquare   },
    { to: '/calendar',  label: 'Calendar',  Icon: Calendar        },
    { to: '/documents', label: 'Documents', Icon: FolderOpen      },
    { to: '/settings',  label: 'Settings',  Icon: Settings        },
  ]
}

function playerNav(): NavItem[] {
  return [
    { to: '/dashboard', label: 'Home',       Icon: Home           },
    { to: '/games',     label: 'Game Stats', Icon: Trophy         },
    { to: '/shooting',  label: 'Shooting',   Icon: Target         },
    { to: '/strength',  label: 'Strength',   Icon: Dumbbell       },
    { to: '/body',      label: 'Body Comp',  Icon: Activity       },
    { to: '/college',   label: 'Recruiting', Icon: GraduationCap  },
    { to: '/messages',  label: 'Messages',   Icon: MessageSquare  },
    { to: '/calendar',  label: 'Calendar',   Icon: Calendar       },
    { to: '/settings',  label: 'Settings',   Icon: Settings       },
  ]
}

function parentNav(): NavItem[] {
  return [
    { to: '/schedule',  label: 'Schedule',  Icon: Calendar       },
    { to: '/messages',  label: 'Messages',  Icon: MessageSquare  },
    { to: '/documents', label: 'Documents', Icon: FolderOpen     },
    { to: '/settings',  label: 'Settings',  Icon: Settings       },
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
           style={{ background: '#0F1923', borderColor: '#1E2D3D' }}>

      {/* Logo */}
      <div className="px-5 py-4 border-b flex items-center gap-3" style={{ borderColor: '#1E2D3D' }}>
        <img src="/ves-shield.png" alt="VES" style={{ height: 32, width: 'auto' }} />
        <div>
          <p className="font-black text-white text-sm leading-tight tracking-tight"
             style={{ fontFamily: 'var(--font-compressed)', letterSpacing: '0.05em' }}>
            LUDO MECHANICAL
          </p>
          <p className="font-medium tracking-widest uppercase"
             style={{ color: '#64748B', fontFamily: 'var(--font-gothic)', fontSize: 8 }}>
            VES Boys Basketball
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-2 space-y-0.5">
        {items.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive ? 'text-white' : 'hover:text-white'
              }`
            }
            style={({ isActive }) => ({
              background: isActive ? 'var(--brand)' : 'transparent',
              color:      isActive ? '#fff' : '#94A3B8',
            })}
          >
            <Icon size={16} strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* User */}
      <div className="px-4 py-4 border-t" style={{ borderColor: '#1E2D3D' }}>
        <p className="text-sm font-semibold text-white truncate">{currentUser.displayName}</p>
        <p className="text-xs capitalize mt-0.5" style={{ color: '#64748B' }}>{currentUser.role}</p>
        <button
          onClick={signOut}
          className="mt-3 text-xs font-medium hover:text-white transition-colors"
          style={{ color: '#64748B' }}
        >
          Sign out →
        </button>
      </div>
    </aside>
  )
}
