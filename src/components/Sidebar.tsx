import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import {
  LayoutDashboard, Trophy, ClipboardList,
  MessageSquare, Calendar, FolderOpen, Settings,
  Target, Dumbbell, Activity, GraduationCap, Home, Flame, UserSearch,
  type LucideIcon, Users } from 'lucide-react'

interface NavItem { to: string; label: string; Icon: LucideIcon }

function staffNav(): NavItem[] {
  return [
    { to: '/coach',     label: 'Dashboard', Icon: LayoutDashboard },
    { to: '/practice',  label: 'Practice',  Icon: ClipboardList   },
    { to: '/jv',        label: 'JV',        Icon: Users           },
    { to: '/games',     label: 'Games',     Icon: Trophy          },
    { to: '/grades',    label: 'Grades',    Icon: GraduationCap   },
    { to: '/arc-club',  label: 'Arc Club',  Icon: Flame           },
    { to: '/strength',  label: 'Strength',  Icon: Dumbbell        },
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
    { to: '/documents', label: 'Documents',  Icon: FolderOpen     },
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
  // Recruiting is for coaches only: managers don't get it
  const items = isStaff(role) ? staffNav().flatMap(item => item.to === '/grades' && (role === 'admin' || role === 'coach')
                  ? [item, { to: '/recruiting', label: 'Recruiting', Icon: UserSearch }] : [item])
              : role === 'player' || role === 'alumni' ? playerNav()
              : parentNav()

  return (
    <aside className="flex flex-col w-56 min-h-screen border-r shrink-0"
           style={{ background: '#0F1923', borderColor: '#1E2D3D' }}>

      {/* Logo */}
      <div className="px-5 py-4 border-b flex items-center gap-3" style={{ borderColor: '#1E2D3D' }}>
        <div style={{
          width: 36, height: 36, borderRadius: 6, background: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          padding: 4,
        }}>
          <img src="/lm-logo.png" alt="LM" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        <div>
          <p className="font-black text-white leading-tight"
             style={{ fontFamily: 'var(--font-compressed)', letterSpacing: '0.05em', fontSize: 13 }}>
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
