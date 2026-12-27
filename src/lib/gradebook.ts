// Turns a gradebook export (one row per student per course) into one record per
// basketball player, split into Varsity and JV.

export type Squad = 'Varsity' | 'JV'

export interface CourseGrade { course: string; grade: number }

export interface GradebookPlayer {
  name: string
  squad: Squad
  gradePct: number      // plain average of the course grades
  gpa: number
  courses: CourseGrade[]
}

export interface Gradebook {
  players: GradebookPlayer[]
  onBoth: string[]      // listed on JV and Varsity; counted as Varsity
  noGrades: string[]    // basketball players with no course grade yet
  otherStudents: number // students not on a basketball team
}

export const nameKey = (n: string) =>
  n.toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, '').replace(/[^a-z]/g, '')

export function gpaFor(pct: number): number {
  const scale: [number, number][] = [
    [93, 4], [90, 3.7], [87, 3.3], [83, 3], [80, 2.7], [77, 2.3], [73, 2], [70, 1.7], [67, 1.3], [65, 1],
  ]
  return scale.find(([min]) => pct >= min)?.[1] ?? 0
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], field = '', quoted = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c !== '"') field += c
      else if (s[i + 1] === '"') { field += '"'; i++ }
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows
}

/** Reads the date from export names such as "122526_GradesExport.csv" (MMDDYY). */
export function dateFromFileName(name: string): string | null {
  const m = name.match(/^(\d{2})(\d{2})(\d{2})[_ -]/)
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12 || Number(m[2]) < 1 || Number(m[2]) > 31) return null
  return `20${m[3]}-${m[1]}-${m[2]}`
}

export function parseGradebook(text: string): Gradebook {
  const [header = [], ...rows] = parseCsv(text)
  const col = (name: string) => header.findIndex(h => h.trim().toLowerCase() === name)
  const iName = col('student name'), iGrade = col('cumulative gradebook grade')
  const iCourse = col('section id'), iTeams = col('teams')
  if ([iName, iGrade, iCourse, iTeams].includes(-1)) {
    throw new Error('This file needs the columns "Student name", "Cumulative gradebook grade", "Section ID" and "Teams".')
  }

  const students = new Map<string, { varsity: boolean; jv: boolean; courses: CourseGrade[] }>()
  for (const r of rows) {
    // Names arrive as "First Last, , Jr."
    const name = (r[iName] ?? '').split(',').map(x => x.trim()).filter(Boolean).join(' ')
    if (!name) continue
    const s = students.get(name) ?? { varsity: false, jv: false, courses: [] }
    for (const team of (r[iTeams] ?? '').split('\n')) {
      if (!/basketball/i.test(team) || /girls/i.test(team)) continue
      if (/junior varsity|\bjv\b/i.test(team)) s.jv = true
      else if (/varsity/i.test(team)) s.varsity = true
    }
    const raw = (r[iGrade] ?? '').trim()
    if (raw && !Number.isNaN(Number(raw))) {
      s.courses.push({ course: (r[iCourse] ?? '').replace(/\s*-\s*\d+(-\d+)?\s*$/, '').trim(), grade: Number(raw) })
    }
    students.set(name, s)
  }

  const out: Gradebook = { players: [], onBoth: [], noGrades: [], otherStudents: 0 }
  for (const [name, s] of students) {
    if (!s.varsity && !s.jv) { out.otherStudents++; continue }
    if (s.courses.length === 0) { out.noGrades.push(name); continue }
    if (s.varsity && s.jv) out.onBoth.push(name)
    const gradePct = Math.round(s.courses.reduce((a, c) => a + c.grade, 0) / s.courses.length * 100) / 100
    out.players.push({ name, squad: s.varsity ? 'Varsity' : 'JV', gradePct, gpa: gpaFor(gradePct), courses: s.courses })
  }
  return out
}

export const START_AVERAGE = 75 // average needed to start
export const PLAY_AVERAGE  = 70 // average needed to play
