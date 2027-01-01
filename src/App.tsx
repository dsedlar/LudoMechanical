import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import LoginPage from './pages/LoginPage'
import AppLayout from './layouts/AppLayout'
import RosterPage from './pages/RosterPage'
import PlayerDashboardPage from './pages/PlayerDashboardPage'
import GamesPage from './pages/GamesPage'
import SettingsPage from './pages/SettingsPage'
import PracticeStatsPage from './pages/PracticeStatsPage'
import DrillPage from './pages/DrillPage'
import JvPage from './pages/JvPage'
import ShootingStatsPage from './pages/ShootingStatsPage'
import StrengthPage from './pages/StrengthPage'
import PlayerStrengthPage from './pages/PlayerStrengthPage'
import BodyCompPage from './pages/BodyCompPage'
import CollegeRecruitingPage from './pages/CollegeRecruitingPage'
import ReportsPage from './pages/ReportsPage'
import DocumentsPage from './pages/DocumentsPage'
import CalendarPage from './pages/CalendarPage'
import MessagesPage from './pages/MessagesPage'
import ProgramDashboardPage from './pages/ProgramDashboardPage'
import GradesPage from './pages/GradesPage'
import ArcClubPage from './pages/ArcClubPage'
import RecruitingPortalPage from './pages/RecruitingPortalPage'

// Coaches whose day starts on the JV page (profile ids): Jace Crockett
const STARTS_ON_JV = ['8bf26469-98fd-4d05-8bf8-2594e2f9938c']

function Router() {
  const { currentUser, isLoading } = useAuth()

  if (isLoading) return <Splash />

  if (!currentUser) return <LoginPage />

  const role = currentUser.role
  const defaultRoute = STARTS_ON_JV.includes(currentUser.id)
    ? '/jv'
    : role === 'admin' || role === 'coach' || role === 'manager'
    ? '/coach'
    : role === 'player' || role === 'alumni'
    ? '/dashboard'
    : '/schedule'

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to={defaultRoute} replace />} />

        {/* Staff routes */}
        <Route path="/coach"     element={<ProgramDashboardPage />} />
        <Route path="/roster"    element={<RosterPage />} />
        <Route path="/games"     element={<GamesPage />} />
        <Route path="/practice"  element={<PracticeStatsPage />} />
        <Route path="/practice/drill/:key" element={<DrillPage />} />
        <Route path="/jv"        element={<JvPage />} />
        <Route path="/grades"    element={<GradesPage />} />
        <Route path="/arc-club"  element={<ArcClubPage />} />
        <Route path="/recruiting" element={<RecruitingPortalPage />} />
        <Route path="/reports"   element={<ReportsPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/settings"  element={<SettingsPage />} />

        {/* Player routes */}
        <Route path="/dashboard" element={<PlayerDashboardPage />} />
        <Route path="/player/:id" element={<PlayerDashboardPage />} />
        <Route path="/shooting"  element={<ShootingStatsPage />} />
        <Route path="/strength"  element={<StrengthPage />} />
        <Route path="/strength/:id" element={<PlayerStrengthPage />} />
        <Route path="/body"      element={<BodyCompPage />} />
        <Route path="/college"   element={<CollegeRecruitingPage />} />

        {/* Shared */}
        <Route path="/messages"  element={<MessagesPage />} />
        <Route path="/calendar"  element={<CalendarPage />} />
        <Route path="/schedule"  element={<CalendarPage />} />

        <Route path="*" element={<Navigate to={defaultRoute} replace />} />
      </Route>
    </Routes>
  )
}

function Splash() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
      <div className="flex flex-col items-center gap-4">
        <p className="text-xl font-black text-white">Ludo Mechanical</p>
        <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
             style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Router />
      </BrowserRouter>
    </AuthProvider>
  )
}
