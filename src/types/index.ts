// ─── User Roles ───────────────────────────────────────────────────────────────
export type UserRole = 'admin' | 'coach' | 'manager' | 'player' | 'parent' | 'alumni'

export interface AppUser {
  id: string
  email: string
  displayName: string
  role: UserRole
  teamId: string
  linkedPlayerId?: string
  profilePhotoURL?: string
}

// ─── Player ───────────────────────────────────────────────────────────────────
export interface Player {
  id: string
  teamId: string
  name: string
  number: string
  classYear: string
  graduationYear?: number
  dob?: string
  height: string
  weight?: string
  position?: string
  linkedUserId?: string
  parentUserIds: string[]
  profilePhotoURL?: string
  isActive: boolean
  isAlumni: boolean
  activeSeasons: string[]
  collegeDestination?: string
  pursuingCollege: boolean
}

// ─── Team Settings ────────────────────────────────────────────────────────────
export interface TeamSettings {
  teamId: string
  currentSeason: string
  teamName: string
  schoolName: string
  sportLabel: string
  joinCode?: string
  stateRank?: string
}

// ─── Game Stat ────────────────────────────────────────────────────────────────
export interface GameStat {
  cp?: number
  per?: number
  id: string
  playerId: string
  teamId: string
  date: string
  opponent: string
  gameType: string   // "Non-Conference" | "BRAC Conference" | "Tournament" | "Playoff"
  season: string
  minutes: number
  result: 'W' | 'L'
  teamScore: number
  oppScore: number
  location: 'home' | 'away' | 'neutral' | 'Home' | 'Away' | 'Neutral'
  oreb: number
  dreb: number
  ast: number
  stl: number
  blk: number
  to: number
  fgm: number; fga: number
  fgm2: number; fga2: number
  fgm3: number; fga3: number
  ftm: number; fta: number
  pts: number
  fouls: number
  deflections: number
  charges: number
  plusMinus: number
  casperAward: boolean
  lockAward: boolean
  // Quarter scores (team-level, same on every player row)
  q1Team?: number; q2Team?: number; q3Team?: number; q4Team?: number
  q1Opp?: number;  q2Opp?: number;  q3Opp?: number;  q4Opp?: number
  // Team offensive metrics
  teamPPP?: number
  transitionPts?: number
  paintPts?: number
  secondChancePts?: number
}

// ─── Practice Stat ────────────────────────────────────────────────────────────
export type PracticeType = 'Full Contact' | 'Some Contact' | 'Non-Contact'

export interface PracticeStat {
  practiceId?: string
  per?: number
  cp?: number
  id: string
  playerId: string
  teamId: string
  date: string
  season: string
  sessionName: string
  practiceType: PracticeType
  // Shooting
  fgm: number; fga: number
  fgm3: number; fga3: number
  ftm: number; fta: number
  layupsMade: number; layupsAtt: number
  t3fgm: number; t3fga: number
  // Scrimmage
  pts: number
  oreb: number; dreb: number
  ast: number; stl: number; blk: number; to: number
  charges: number
  w: number; l: number
  // Skill development
  bay: number         // Baylor drill makes / 75
  nftm: number        // FT drill makes / 20
  toLive?: number     // live-play turnovers only (no drill turnovers)
  thesm?: number      // Thespian (5-on-0) threes made
  thesa?: number      // Thespian threes attempted
  transTO?: number    // turnovers in the Transition drill
  thesTO?: number     // turnovers in the Thespian drill
  ninetyS: number     // 90-second drill makes / 20
  vftm: number        // Clutch FT makes (virtual FT events)
  vfta: number        // Clutch FT attempts (virtual FT events)
  // Session quality / conditioning
  practiceLevel?: number    // 1–5
  effortRating?: number     // 1–10
  sprintTimeSec?: number
  conditioningScore?: number
  coachNotes?: string
  isPlayerOfDay: boolean
}

// ─── Practice Session Summary ─────────────────────────────────────────────────
export interface PracticeSession {
  id: string              // sessionName|startOfDayTimestamp
  date: string
  sessionName: string
  practiceType: PracticeType
  playerCount: number
  teamFGPct: number
  teamFTPct: number
  avgEffort: number | null
  playerOfDayId: string | null
  practiceLevel: number | null
  rawStats: PracticeStat[]
}

// ─── Shooting Workout ─────────────────────────────────────────────────────────
export type WorkoutType = 'Baylor' | 'Free Throws' | 'Ludo Arc'
export type BaylorDuration = '5min' | '10min'

export interface ShootingWorkout {
  id: string
  playerId: string
  teamId: string
  date: string
  workoutType: WorkoutType
  // Baylor drill
  baylorMakes?: number
  baylorAttempts?: number
  baylorDuration?: BaylorDuration   // '5min'=75 target, '10min'=100 target
  // Free throws
  ftMakes?: number
  ftAttempts?: number
  // Ludo Arc manual
  hcFg2Made?: number; hcFg2Att?: number
  hcFg3Made?: number; hcFg3Att?: number
  releaseSec?: number
}

// ─── InBody Test ─────────────────────────────────────────────────────────────
export interface SegmentalData {
  mass: number        // lbs
  percentage: number  // % of norm (100 = average for body size)
}

export interface InBodyTest {
  id: string
  playerId: string
  teamId: string
  date: string
  // Core measurements
  weight: number            // lbs
  totalBodyWater: number    // lbs
  leanBodyMass: number      // lbs
  intracellularWater: number
  extracellularWater: number
  dryLeanMass: number       // lbs
  bodyFatMass: number       // lbs
  skeletalMuscleMass: number // lbs (SMM)
  bmi: number
  pbf: number               // % body fat
  ecwTbwRatio: number       // hydration quality
  basalMetabolicRate: number // kcal
  visceralFatLevel: number
  smi: number               // Skeletal Muscle Index kg/m²
  // Segmental lean mass
  rightArm: SegmentalData
  leftArm: SegmentalData
  trunk: SegmentalData
  rightLeg: SegmentalData
  leftLeg: SegmentalData
  notes?: string
}

// ─── Baseline (Athletic) Test ─────────────────────────────────────────────────
export interface BaselineTest {
  id: string
  playerId: string
  teamId: string
  date: string
  season: string
  vertical?: number      // inches (vertical jump)
  maxBench?: number      // lbs
  static10?: number      // static 10-yd sprint, seconds (lower = better)
  fly10?: number         // flying 10-yd sprint, seconds (lower = better)
  notes?: string
}

// ─── College Recruiting ───────────────────────────────────────────────────────
export type CollegeDivision = 'D1' | 'D2' | 'D3' | 'NAIA' | 'JUCO' | 'Unknown'
export type CollegeInterestType = 'Pursuing' | 'Interested'

export interface CollegeTarget {
  id: string
  playerId: string
  teamId: string
  addedDate: string
  school: string
  city?: string
  state?: string
  division: CollegeDivision
  scorecardId?: number
  interestType: CollegeInterestType
  acceptanceRate?: number   // 0.0–1.0
  avgSAT?: number
  avgACT?: number
  offerReceived: boolean
  officialVisit: boolean
  contacted: boolean
  responded: boolean
  coachName?: string
  notes: string
}

export const DIVISION_COLOR: Record<CollegeDivision, string> = {
  D1:      '#B20000',
  D2:      '#3B82F6',
  D3:      '#8B5CF6',
  NAIA:    '#F59E0B',
  JUCO:    '#10B981',
  Unknown: 'var(--text-dim)',
}

// ─── Team Document ────────────────────────────────────────────────────────────
export type DocType = 'pdf' | 'link'
export interface TeamDocument {
  id: string
  teamId: string
  title: string
  description: string
  category: string
  type: DocType
  url: string
  audience: string[]
  uploadedAt: string
  fileSize?: number
}

// ─── Calendar Events ─────────────────────────────────────────────────────────
export type EventType = 'practice' | 'game' | 'workout' | 'film' | 'meeting' | 'travel' | 'other'
export type EventIntensity = 'rest' | 'low' | 'medium' | 'high' | 'competition'

export interface CalendarEvent {
  id: string
  teamId: string
  title: string
  date: string        // ISO
  endDate?: string    // ISO
  isAllDay: boolean
  type: EventType
  intensity: EventIntensity
  description?: string
  location?: string
  streamURL?: string
}

export const EVENT_TYPE_META: Record<EventType, { icon: string; label: string; defaultIntensity: EventIntensity }> = {
  practice: { icon: '🏀', label: 'Practice', defaultIntensity: 'medium' },
  game:     { icon: '🏆', label: 'Game',     defaultIntensity: 'competition' },
  workout:  { icon: '💪', label: 'Workout',  defaultIntensity: 'high' },
  film:     { icon: '🎬', label: 'Film',     defaultIntensity: 'low' },
  meeting:  { icon: '👥', label: 'Meeting',  defaultIntensity: 'low' },
  travel:   { icon: '✈️', label: 'Travel',   defaultIntensity: 'low' },
  other:    { icon: '📌', label: 'Other',    defaultIntensity: 'low' },
}

export const INTENSITY_META: Record<EventIntensity, { colorHex: string; dotColorHex: string; shortLabel: string }> = {
  rest:        { colorHex: 'var(--text-dim)', dotColorHex: 'var(--text-muted)', shortLabel: 'Rest' },
  low:         { colorHex: '#3B82F6', dotColorHex: '#60A5FA', shortLabel: 'Low' },
  medium:      { colorHex: '#F59E0B', dotColorHex: '#FBBF24', shortLabel: 'Medium' },
  high:        { colorHex: '#EF4444', dotColorHex: '#F87171', shortLabel: 'High' },
  competition: { colorHex: '#B20000', dotColorHex: '#E11D48', shortLabel: 'Game Day' },
}

// ─── Team Messages ───────────────────────────────────────────────────────────
export interface TeamMessage {
  id: string
  teamId: string
  authorId: string
  authorName: string
  authorRole: UserRole
  body: string
  createdAt: string   // ISO
  audience: string[]  // same pattern as TeamDocument
  pinned: boolean
  replyCount?: number
}

export interface MessageReply {
  id: string
  messageId: string
  teamId: string
  authorId: string
  authorName: string
  authorRole: UserRole
  body: string
  createdAt: string
}

// ─── Ludo Prompt ─────────────────────────────────────────────────────────────
export interface LudoPrompt {
  id: string
  teamId: string
  text: string
  author: string
  date: string
  pinned: boolean
}

// ─── Team Todo ────────────────────────────────────────────────────────────────
export type TodoPriority = 'normal' | 'high' | 'urgent'
export const TODO_PRIORITY_META: Record<TodoPriority, { label: string; color: string }> = {
  normal: { label: 'Normal', color: 'var(--text-dim)' },
  high:   { label: 'High',   color: '#F59E0B' },
  urgent: { label: 'Urgent', color: '#EF4444' },
}
export interface TeamTodo {
  id: string
  teamId: string
  text: string
  creatorId: string
  priority: TodoPriority
  isPersonal: boolean
  isCompleted: boolean
  completedAt?: string
  assignedRoles: string[]
  assignedUserIds: string[]
  dueDate?: string
  createdAt: string
}

// ─── Team Grades ─────────────────────────────────────────────────────────────
export interface TeamGradeEntry {
  id: string
  teamId: string
  playerId: string
  playerName: string
  gradePct: number
  gpa: number
  importDate: string
  season: string
}
export interface TeamGradeStats {
  avgPct: number
  avgGPA: number
  playerCount: number
  notEligible: number
  cantStart: number
  lastImportDate: string
}

// ─── Role helpers ─────────────────────────────────────────────────────────────
export const roleColor: Record<UserRole, string> = {
  admin:   '#B20000',
  coach:   '#8B5CF6',
  manager: '#F59E0B',
  player:  '#3B82F6',
  parent:  '#10B981',
  alumni:  '#F59E0B',
}

export function canViewAllPlayers(role: UserRole) {
  return role === 'admin' || role === 'coach' || role === 'manager'
}
export function canEnterStats(role: UserRole) {
  return role === 'admin' || role === 'coach' || role === 'manager'
}
export function canEditCalendar(role: UserRole) {
  return role === 'admin' || role === 'coach'
}
export function isStaff(role: UserRole) {
  return role === 'admin' || role === 'coach' || role === 'manager'
}
