// Reads the TeamBuildr "Raw Data Report" CSV and the team testing spreadsheet.
import { parseCsv, nameKey } from './gradebook'

export interface LiftDay { name: string; date: string; exercises: number; sets: number; volume: number; assigned_dates: string[] }
export interface TestResult {
  name: string; date: string
  cmj: number | null; pro_agility: number | null; hbj_velocity: number | null; sprint_25: number | null
}

export function parseTeamBuildr(text: string): LiftDay[] {
  const [header = [], ...rows] = parseCsv(text)
  const col = (n: string) => header.indexOf(n)
  const [first, last, date, assigned, sets, volume, done, opted] =
    ['First Name', 'Last Name', 'Completed Date', 'Assigned Date', 'Sets', 'Volume Load', 'Marked Complete', 'Opted Out'].map(col)
  if ([first, last, date, assigned, sets, volume, done, opted].includes(-1)) {
    throw new Error('This is not a TeamBuildr Raw Data Report.')
  }
  const days = new Map<string, LiftDay>()
  for (const r of rows) {
    // Only work that was finished counts
    if (r[done] !== '1' || Number(r[opted]) !== 0 || !r[date]) continue
    const name = `${r[first]} ${r[last]}`.trim()
    const key = `${name}|${r[date]}`
    const day = days.get(key) ?? { name, date: r[date], exercises: 0, sets: 0, volume: 0, assigned_dates: [] as string[] }
    if (r[assigned] && !day.assigned_dates.includes(r[assigned])) day.assigned_dates.push(r[assigned])
    day.exercises++
    day.sets += Number(r[sets]) || 0
    day.volume += Number(r[volume]) || 0
    days.set(key, day)
  }
  return [...days.values()]
}

// ── Spreadsheet (.xlsx is a zip of XML files) ───────────────────────────────
async function unzip(buf: ArrayBuffer): Promise<Map<string, string>> {
  const view = new DataView(buf), bytes = new Uint8Array(buf), text = new TextDecoder()
  let end = bytes.length - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error('This file is not an .xlsx spreadsheet.')
  const files = new Map<string, string>()
  let p = view.getUint32(end + 16, true)
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const method = view.getUint16(p + 10, true), size = view.getUint32(p + 20, true)
    const nameLen = view.getUint16(p + 28, true), local = view.getUint32(p + 42, true)
    const name = text.decode(bytes.subarray(p + 46, p + 46 + nameLen))
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const data = bytes.slice(start, start + size)
    if (name.endsWith('.xml') || name.endsWith('.rels')) {
      files.set(name, method === 0 ? text.decode(data)
        : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text())
    }
    p += 46 + nameLen + view.getUint16(p + 30, true) + view.getUint16(p + 32, true)
  }
  return files
}

const unescapeXml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const textOf = (xml: string) => unescapeXml([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''))

async function readSheets(buf: ArrayBuffer) {
  const files = await unzip(buf)
  const shared = [...(files.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => textOf(m[1]))
  const targets = new Map<string, string>()
  for (const [tag] of (files.get('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship\s[^>]*>/g)) {
    targets.set(tag.match(/Id="([^"]+)"/)![1], tag.match(/Target="\/?(?:xl\/)?([^"]+)"/)![1])
  }
  return [...(files.get('xl/workbook.xml') ?? '').matchAll(/<sheet\s[^>]*>/g)].map(([tag]) => {
    const name = unescapeXml(tag.match(/name="([^"]+)"/)![1])
    const xml = files.get('xl/' + targets.get(tag.match(/r:id="([^"]+)"/)![1])) ?? ''
    const rows: Map<string, string>[] = []
    for (const [, row] of xml.matchAll(/<row\s[^>]*?>([\s\S]*?)<\/row>/g)) {
      const cells = new Map<string, string>()
      for (const [, attrs, body = ''] of row.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const col = attrs.match(/r="([A-Z]+)/)![1]
        const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1]
        const value = /t="s"/.test(attrs) ? shared[Number(v)] : v !== undefined ? unescapeXml(v) : textOf(body)
        if (value) cells.set(col, value)
      }
      rows.push(cells)
    }
    return { name, rows }
  })
}

const colIndex = (c: string) => [...c].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0)

/** Reads every "BV Testing MM-DD" and "Baseline MM-DD" tab. */
export async function parseTesting(buf: ArrayBuffer): Promise<TestResult[]> {
  const out: TestResult[] = []
  const sheets = await readSheets(buf)
  const season = sheets.flatMap(s => s.rows.slice(0, 3).flatMap(r => [...r.values()]))
    .map(v => v.match(/(20\d\d)-\d\d/)?.[1]).find(Boolean)

  for (const sheet of sheets) {
    const day = sheet.name.match(/^(?:BV Testing|Baseline)\s+(\d{1,2})-(\d{1,2})$/i)
    if (!day) continue
    const start = Number(season ?? new Date().getFullYear())
    const date = `${Number(day[1]) >= 7 ? start : start + 1}-${day[1].padStart(2, '0')}-${day[2].padStart(2, '0')}`
    const h = sheet.rows.findIndex(r => [...r.values()].includes('First'))
    if (h < 0) continue
    const head = sheet.rows[h], sub = sheet.rows[h + 1] ?? new Map<string, string>()
    const find = (row: Map<string, string>, test: (v: string) => boolean) => [...row].find(([, v]) => test(v))?.[0]
    // Either one column such as "CMJ BEST", or a group heading with a "BEST" column under it
    const column = (short: string, group: string) => {
      const direct = find(head, v => v === `${short} BEST`)
      if (direct) return direct
      const g = find(head, v => v.startsWith(group))
      return g && [...sub].find(([c, v]) => v === 'BEST' && colIndex(c) >= colIndex(g))?.[0]
    }
    const cols = {
      first: find(head, v => v === 'First')!, last: find(head, v => v === 'Last')!,
      cmj: column('CMJ', 'Countermovement'), pro_agility: column('Pro', 'Pro Agility'),
      hbj_velocity: column('HBJ', 'Hex Bar Jump'), sprint_25: column('25yd', '25'),
    }
    for (const r of sheet.rows.slice(h + 1)) {
      const num = (c?: string) => {
        const n = c ? Number(r.get(c)) : NaN
        return Number.isFinite(n) && n > 0 ? Math.round(n * 1000) / 1000 : null
      }
      const name = `${r.get(cols.first) ?? ''} ${r.get(cols.last) ?? ''}`.trim()
      const hbj = num(cols.hbj_velocity)
      const result: TestResult = {
        name, date, cmj: num(cols.cmj), pro_agility: num(cols.pro_agility),
        hbj_velocity: hbj != null && hbj < 10 ? hbj : null, // metres per second
        sprint_25: num(cols.sprint_25),
      }
      if (name && (result.cmj ?? result.pro_agility ?? result.hbj_velocity ?? result.sprint_25) != null) out.push(result)
    }
  }
  if (out.length === 0) throw new Error('No testing tabs found. Tabs should be named like "BV Testing 12-17".')
  return out
}

// ── Matching names to the roster ────────────────────────────────────────────
export function findPlayer<T extends { name: string }>(name: string, players: T[]): T | undefined {
  const only = (list: T[]) => (list.length === 1 ? list[0] : undefined)
  const parts = (n: string) => {
    const words = n.replace(/\b(jr|sr|ii|iii|iv)\b\.?/gi, '').trim().split(/\s+/)
    return { first: nameKey(words[0] ?? ''), last: nameKey(words.slice(1).join(' ')) }
  }
  const a = parts(name)
  return players.find(p => nameKey(p.name) === nameKey(name))
    ?? only(players.filter(p => parts(p.name).last === a.last && parts(p.name).first[0] === a.first[0]))     // Samuel / Sam
    ?? only(players.filter(p => parts(p.name).first === a.first && parts(p.name).last[0] === a.last[0]))     // spelling of last name
}

// ── InBody sheet: one row per player, with a "PLAYER NAME" column ────────────
export type InBodyResult = { name: string; date: string } & Record<string, string | number | null>

const headerKey = (h: string) => h.toLowerCase().replace(/\s/g, '')
const INBODY_COLUMNS: Record<string, string> = {
  'weight(lbs)': 'weight', 'totalbodywater(lbs)': 'total_body_water', 'leanbodymass(lbs)': 'lean_body_mass',
  'intercelluarwater(lbs)': 'intracellular_water', 'intracellularwater(lbs)': 'intracellular_water',
  'extracellularwater(lbs)': 'extracellular_water', 'dryleanmass(lbs)': 'dry_lean_mass',
  'bodyfatmass(lbs)': 'body_fat_mass', 'smm(lbs)': 'skeletal_muscle_mass', 'bmi': 'bmi', 'pbf(%)': 'pbf',
  'ecw/tbw': 'ecw_tbw_ratio', 'basalmetabolicrate(kcal)': 'basal_metabolic_rate',
  'visceralfatlevel': 'visceral_fat_level', 'smi(kg/m2)': 'smi',
  'rightarm(lbs)': 'right_arm_mass', 'rightarm(%)': 'right_arm_pct', 'leftarm(lbs)': 'left_arm_mass', 'leftarm(%)': 'left_arm_pct',
  'trunk(lbs)': 'trunk_mass', 'trunk(%)': 'trunk_pct', 'rightleg(lbs)': 'right_leg_mass', 'rightleg(%)': 'right_leg_pct',
  'leftleg(lbs)': 'left_leg_mass', 'leftleg(%)': 'left_leg_pct',
}

export const isInBodyRows = (rows: string[][]) => rows.some(r => r.some(c => headerKey(c) === 'playername'))

/** The test date comes from the file name, such as "InBody Test Data - 9-1-2026.csv". */
export function parseInBody(rows: string[][], fileName: string): InBodyResult[] {
  const d = [...fileName.matchAll(/(?<!\d)(\d{1,2})[-_.](\d{1,2})[-_.](\d{4}|\d{2})(?!\d)/g)].at(-1)
  if (!d || Number(d[1]) < 1 || Number(d[1]) > 12 || Number(d[2]) < 1 || Number(d[2]) > 31) {
    throw new Error('Put the test date in the file name, for example "InBody 9-1-2026.csv".')
  }
  const date = `${d[3].length === 2 ? '20' + d[3] : d[3]}-${d[1].padStart(2, '0')}-${d[2].padStart(2, '0')}`

  const h = rows.findIndex(r => r.some(c => headerKey(c) === 'playername'))
  const header = rows[h].map(headerKey)
  const nameCol = header.indexOf('playername')
  if (!header.includes('weight(lbs)')) throw new Error('This InBody sheet has no "Weight (lbs)" column.')

  return rows.slice(h + 1).flatMap(r => {
    const name = (r[nameCol] ?? '').trim()
    const values: Record<string, number | null> = {}
    header.forEach((key, i) => {
      const column = INBODY_COLUMNS[key]
      if (!column) return
      const n = Number(r[i])
      values[column] = r[i]?.trim() && Number.isFinite(n) ? n : null
    })
    return name && values.weight != null ? [{ name, date, ...values } as InBodyResult] : []
  })
}

/** The first tab of a spreadsheet as plain rows. */
export async function sheetRows(buf: ArrayBuffer): Promise<string[][]> {
  const [first] = await readSheets(buf)
  return (first?.rows ?? []).map(cells => {
    const row: string[] = []
    for (const [c, v] of cells) row[colIndex(c) - 1] = v
    return Array.from(row, v => v ?? '')
  })
}
