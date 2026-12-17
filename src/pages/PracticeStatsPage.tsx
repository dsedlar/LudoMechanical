import { useMemo, useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { isStaff } from '../types'
import { useTeamPractice, PRACTICE_LEVEL_INFO } from '../hooks/useTeamPractice'
import AddPracticeSessionModal from '../components/AddPracticeSessionModal'
import type { PracticeSession, PracticeStat, Player } from '../types'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts'

const TEAM_ID = 'ves-basketball'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000',
  border: '#E8E3D8', phaseBg: '#EDE8DB',
  text: '#111827', sub: '#6B7280', muted: '#9CA3AF',
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

function fmt(n: number, dec = 0) { return n.toFixed(dec) }
function pct(n: number) { return `${(n * 100).toFixed(1)}%` }

// PER = PTS + 4×FGM − 0.7×FGA − 0.4×(FTA−FTM) + 0.7×OReb + 0.3×DReb + AST + 0.7×STL + 0.7×BLK − TO
function computePER(s: PracticeStat): number {
  return (
    (s.pts  ?? 0)
    + 4    * (s.fgm  ?? 0)
    - 0.7  * (s.fga  ?? 0)
    - 0.4  * ((s.fta ?? 0) - (s.ftm ?? 0))
    + 0.7  * (s.oreb ?? 0)
    + 0.3  * (s.dreb ?? 0)
    + (s.ast ?? 0)
    + 0.7  * (s.stl  ?? 0)
    + 0.7  * (s.blk  ?? 0)
    - (s.to ?? 0)
  )
}

function perColor(per: number): string {
  if (per >= 20) return '#16A34A'
  if (per >= 10) return '#D97706'
  if (per >= 0)  return C.sub
  return '#DC2626'
}

function typeColor(type: string): string {
  if (type === 'Full Contact')  return '#DC2626'
  if (type === 'Some Contact')  return '#D97706'
  if (type === 'Non-Contact')   return '#16A34A'
  return '#374151'
}

function niceDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

const CARD: React.CSSProperties = {
  background: C.card, border: `1px solid ${C.border}`, borderRadius: 5,
}

// ─── Drill Stat cell with trend arrow ────────────────────────────────────────
function DrillStat({ label, value, trend, good }: {
  label: string; value: string; trend: 'up' | 'down' | 'same'; good?: boolean
}) {
  const numColor = good === true ? '#16A34A' : good === false ? '#DC2626' : C.text
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 20, color: numColor, lineHeight: 1 }}>
        {value}
        {trend !== 'same' && (
          <span style={{ fontSize: 12, marginLeft: 3, color: trend === 'up' ? '#16A34A' : '#DC2626' }}>
            {trend === 'up' ? '▲' : '▼'}
          </span>
        )}
      </div>
      <div style={{ fontFamily: HDG_FONT, fontSize: 8, color: C.muted, textTransform: 'uppercase', marginTop: 2 }}>{label}</div>
    </div>
  )
}

// ─── Hex Shot Chart ───────────────────────────────────────────────────────────
function HexShotChart() {
  function hexPoints(cx: number, cy: number, r: number): string {
    const pts: string[] = []
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i + Math.PI / 6
      pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`)
    }
    return pts.join(' ')
  }

  function shotColor(p: number): string {
    if (p >= 0.57) return '#2E7D32'
    if (p >= 0.50) return '#4CAF50'
    if (p >= 0.45) return '#8BC34A'
    if (p >= 0.42) return '#CDBA2F'
    if (p >= 0.38) return '#E8903A'
    if (p >= 0.33) return '#E74C3C'
    if (p >= 0.25) return '#C0392B'
    return '#8B1A1A'
  }

  // All distances verified from basket (245,50); arc radius = 187.6
  // Inside arc (2-pt): dist < 187.6  |  Outside arc (3-pt): dist > 187.6
  const SHOTS = [
    // ── At-rim / paint (dist 2–60) ───────────────────────────────
    { x:245, y:52, made:16, att:22 }, // d≈2
    { x:232, y:62, made:9,  att:13 }, // d≈16
    { x:258, y:62, made:11, att:16 }, // d≈16
    { x:220, y:70, made:7,  att:11 }, // d≈32
    { x:270, y:70, made:7,  att:11 }, // d≈32
    { x:245, y:88, made:9,  att:17 }, // d≈38
    { x:208, y:92, made:5,  att:9  }, // d≈56
    { x:282, y:92, made:5,  att:9  }, // d≈56
    // ── Short mid-range / elbow (dist 60–115) ────────────────────
    { x:188, y:80,  made:5, att:12 }, // d≈64
    { x:302, y:80,  made:5, att:11 }, // d≈64
    { x:188, y:110, made:4, att:11 }, // d≈83
    { x:302, y:110, made:4, att:11 }, // d≈83
    { x:200, y:135, made:4, att:10 }, // d≈96
    { x:290, y:135, made:4, att:10 }, // d≈96
    { x:245, y:140, made:5, att:14 }, // d≈90
    { x:245, y:168, made:4, att:12 }, // d≈118
    // ── Long mid-range (dist 118–182, clearly inside arc) ────────
    { x:148, y:115, made:3, att:9  }, // d≈117
    { x:342, y:115, made:3, att:9  }, // d≈117
    { x:140, y:148, made:3, att:9  }, // d≈144
    { x:350, y:148, made:3, att:9  }, // d≈144
    { x:155, y:175, made:3, att:9  }, // d≈154
    { x:335, y:175, made:3, att:9  }, // d≈154
    { x:188, y:195, made:3, att:9  }, // d≈156
    { x:302, y:195, made:3, att:9  }, // d≈156
    { x:245, y:225, made:3, att:9  }, // d≈175
    // ── Corner 3 left (x < 61.3, all dist > 200) ─────────────────
    { x:28, y:22, made:4, att:11 }, // d≈219
    { x:28, y:45, made:3, att:9  }, // d≈217
    { x:28, y:65, made:3, att:8  }, // d≈218
    { x:45, y:30, made:4, att:10 }, // d≈201
    { x:45, y:58, made:3, att:8  }, // d≈200
    // ── Corner 3 right (x > 428.7, all dist > 200) ───────────────
    { x:462, y:22, made:4, att:11 }, // d≈219
    { x:462, y:45, made:3, att:9  }, // d≈217
    { x:462, y:65, made:3, att:8  }, // d≈218
    { x:445, y:30, made:4, att:10 }, // d≈201
    { x:445, y:58, made:3, att:8  }, // d≈200
    // ── Wing 3 left (arc-following θ=150°→130°, R=210 from basket) ──
    { x:63,  y:155, made:3, att:9 }, // θ≈150°, d≈210
    { x:73,  y:170, made:3, att:9 }, // θ≈145°, d≈210
    { x:84,  y:185, made:3, att:9 }, // θ≈140°, d≈210
    { x:97,  y:198, made:2, att:7 }, // θ≈135°, d≈210
    { x:110, y:211, made:2, att:7 }, // θ≈130°, d≈210
    // ── Wing 3 right (mirror) ─────────────────────────────────────
    { x:427, y:155, made:3, att:9 }, // θ≈30°
    { x:417, y:170, made:3, att:9 }, // θ≈35°
    { x:406, y:185, made:3, att:9 }, // θ≈40°
    { x:393, y:198, made:2, att:7 }, // θ≈45°
    { x:380, y:211, made:2, att:7 }, // θ≈50°
    // ── Top-of-key 3 (dist 198–218, y > 238) ─────────────────────
    { x:245, y:248, made:3, att:9 }, // d≈198
    { x:215, y:250, made:3, att:8 }, // d≈202
    { x:275, y:250, made:3, att:8 }, // d≈202
    { x:185, y:245, made:2, att:7 }, // d≈204
    { x:305, y:245, made:2, att:7 }, // d≈204
    { x:245, y:268, made:2, att:6 }, // d≈218
  ]

  const totalMade = SHOTS.reduce((a, s) => a + s.made, 0)
  const totalAtt  = SHOTS.reduce((a, s) => a + s.att, 0)
  const maxAtt    = Math.max(...SHOTS.map(s => s.att))

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          Team Shot Chart
        </span>
        <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: C.sub }}>
          {totalAtt > 0 ? `${Math.round(totalMade / totalAtt * 100)}%` : '—'} · {totalAtt} FG
        </span>
      </div>
      <svg viewBox="0 0 500 480" width="100%" style={{ display: 'block' }}>
        <rect x="0" y="0" width="500" height="480" fill="#FAFAFA" rx="4" />
        <rect x="188" y="12" width="114" height="143" fill="#EBEBEB" />
        <rect x="5" y="5" width="490" height="460" fill="none" stroke="#BBBBBB" strokeWidth="1.5" rx="2" />
        <rect x="188" y="12" width="114" height="143" fill="none" stroke="#AAAAAA" strokeWidth="1" />
        <line x1="188" y1="155" x2="302" y2="155" stroke="#AAAAAA" strokeWidth="1" />
        <path d="M 188,155 A 57,57 0 0,1 302,155" fill="none" stroke="#AAAAAA" strokeWidth="1" />
        <path d="M 188,155 A 57,57 0 0,0 302,155" fill="none" stroke="#AAAAAA" strokeWidth="1" strokeDasharray="5 3" />
        <path d="M 207,50 A 38,38 0 0,0 283,50" fill="none" stroke="#AAAAAA" strokeWidth="1" />
        <line x1="215" y1="15" x2="275" y2="15" stroke="#555555" strokeWidth="2.5" />
        <circle cx="245" cy="50" r="10" fill="none" stroke="#555555" strokeWidth="2" />
        <line x1="245" y1="15" x2="245" y2="40" stroke="#888888" strokeWidth="1" />
        <path d="M 188,465 A 57,57 0 0,1 302,465" fill="none" stroke="#BBBBBB" strokeWidth="1.5" />
        <line x1="5" y1="465" x2="495" y2="465" stroke="#BBBBBB" strokeWidth="1" />
        {SHOTS.map((s, i) => {
          const p = s.att > 0 ? s.made / s.att : 0
          const r = Math.max(9, Math.min(22, 9 + (s.att / maxAtt) * 13))
          return (
            <polygon key={i} points={hexPoints(s.x, s.y, r)}
              fill={shotColor(p)} fillOpacity={0.82}
              stroke="rgba(255,255,255,0.3)" strokeWidth={0.5} />
          )
        })}
        {/* Three-point line drawn on top of hexagons — white halo + dark stroke */}
        <line x1="61.3" y1="5" x2="61.3" y2="12" stroke="white" strokeWidth="4" />
        <path d="M 61.3,12 A 187.6,187.6 0 1,0 428.7,12" fill="none" stroke="white" strokeWidth="4" />
        <line x1="428.7" y1="5" x2="428.7" y2="12" stroke="white" strokeWidth="4" />
        <line x1="61.3" y1="5" x2="61.3" y2="12" stroke="#555555" strokeWidth="1.8" />
        <path d="M 61.3,12 A 187.6,187.6 0 1,0 428.7,12" fill="none" stroke="#555555" strokeWidth="1.8" />
        <line x1="428.7" y1="5" x2="428.7" y2="12" stroke="#555555" strokeWidth="1.8" />
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 8, justifyContent: 'center' }}>
        <span style={{ fontSize: 9, fontFamily: HDG_FONT, color: C.muted }}>Poor</span>
        {['#8B1A1A','#C0392B','#E74C3C','#E8903A','#CDBA2F','#8BC34A','#4CAF50','#2E7D32'].map((col, i) => (
          <div key={i} style={{ width: 14, height: 8, background: col, borderRadius: 1 }} />
        ))}
        <span style={{ fontSize: 9, fontFamily: HDG_FONT, color: C.muted }}>Great · size = volume</span>
      </div>
      <div style={{ textAlign: 'center', marginTop: 4, fontSize: 9, fontFamily: HDG_FONT, color: C.muted, letterSpacing: '0.08em' }}>
        SAMPLE DATA · REAL SHOT LOCATIONS COMING
      </div>
    </div>
  )
}

// ─── Shared IDB helpers (mirror of DocumentsPage) ────────────────────────────
const _IDB_NAME  = 'ludo_docs_db'
const _IDB_STORE = 'files'
const _LS_KEY    = 'ludo_uploaded_docs'

function _openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(_IDB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(_IDB_STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror   = () => reject(req.error)
  })
}

async function _getFileFromIDB(id: string): Promise<{ buffer: ArrayBuffer; type: string; name: string } | null> {
  const db = await _openIDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(_IDB_STORE, 'readonly')
    const req = tx.objectStore(_IDB_STORE).get(id)
    req.onsuccess = () => resolve(req.result ?? null)
    req.onerror   = () => reject(req.error)
  })
}

interface UploadedDoc {
  id: number | string
  category: string
  title: string
  description: string
  date: string
  author: string
  format: string
  url?: string
  hasLocalFile?: boolean
  fileName?: string
}

async function _openDoc(doc: UploadedDoc) {
  if (doc.hasLocalFile) {
    try {
      const stored = await _getFileFromIDB(String(doc.id))
      if (stored) {
        const blob = new Blob([stored.buffer], { type: stored.type || 'application/octet-stream' })
        const url  = URL.createObjectURL(blob)
        window.open(url, '_blank')
        setTimeout(() => URL.revokeObjectURL(url), 60000)
      }
    } catch (e) { console.error('Could not open practice plan', e) }
  } else if (doc.url) {
    window.open(doc.url, '_blank', 'noopener,noreferrer')
  }
}

// ─── Practice Plans panel ─────────────────────────────────────────────────────
function PracticePlanToday() {
  const [plans, setPlans] = useState<UploadedDoc[]>([])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(_LS_KEY)
      if (raw) {
        const all: UploadedDoc[] = JSON.parse(raw)
        const pp = all.filter(d => d.category === 'Practice Plans')
        // most recent first
        pp.sort((a, b) => String(b.id).localeCompare(String(a.id)))
        setPlans(pp)
      }
    } catch { /* localStorage unavailable */ }
  }, [])

  if (plans.length === 0) {
    return (
      <div style={{ background: C.phaseBg, border: `1px dashed ${C.border}`, borderRadius: 5, padding: '14px 16px', marginTop: 12, textAlign: 'center' }}>
        <div style={{ fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          No Practice Plans Uploaded
        </div>
        <div style={{ fontSize: 10, color: C.muted, marginTop: 4 }}>
          Upload plans in Documents → Practice Plans to see them here
        </div>
      </div>
    )
  }

  const newest = plans[0]
  const rest   = plans.slice(1)

  return (
    <div style={{ marginTop: 12 }}>
      {/* Featured plan */}
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 5, padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
          <div>
            <div style={{ fontFamily: HDG_FONT, fontSize: 8, letterSpacing: '0.12em', color: C.muted, textTransform: 'uppercase', marginBottom: 2 }}>
              {newest.date} · {newest.author}
            </div>
            <div style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, textTransform: 'uppercase', lineHeight: 1.1 }}>
              {newest.title}
            </div>
            {newest.description && (
              <div style={{ fontSize: 11, color: C.sub, marginTop: 4 }}>{newest.description}</div>
            )}
          </div>
          <button
            onClick={() => _openDoc(newest)}
            style={{
              fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
              textTransform: 'uppercase', border: `1px solid ${C.brand}`, color: C.brand,
              background: 'transparent', padding: '5px 12px', borderRadius: 3, cursor: 'pointer',
              flexShrink: 0, marginLeft: 10,
            }}
          >
            Open
          </button>
        </div>
      </div>

      {/* Older plans */}
      {rest.length > 0 && (
        <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {rest.map(doc => (
            <div key={String(doc.id)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                       background: C.phaseBg, borderRadius: 4, padding: '8px 12px', cursor: 'pointer' }}
              onClick={() => _openDoc(doc)}
            >
              <div>
                <div style={{ fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700, color: C.text, textTransform: 'uppercase' }}>{doc.title}</div>
                <div style={{ fontSize: 9, color: C.muted }}>{doc.date} · {doc.author}</div>
              </div>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.brand, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Open →</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Practice Level SVG Chart ─────────────────────────────────────────────────
function LevelChart({ sessions }: { sessions: PracticeSession[] }) {
  const pts = useMemo(() => {
    return [...sessions]
      .filter(s => s.practiceLevel != null)
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [sessions])

  if (pts.length === 0) {
    return (
      <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 11, color: C.muted, letterSpacing: '0.08em' }}>
          NO PRACTICE LEVEL DATA YET
        </span>
      </div>
    )
  }

  const W = 480, H = 160
  const PAD = { l: 28, r: 12, t: 10, b: 24 }
  const chartW = W - PAD.l - PAD.r
  const chartH = H - PAD.t - PAD.b

  function xPos(i: number) { return PAD.l + (pts.length === 1 ? chartW / 2 : (i / (pts.length - 1)) * chartW) }
  function yPos(level: number) { return PAD.t + ((5 - level) / 4) * chartH }

  const polyline = pts.map((s, i) => `${xPos(i)},${yPos(s.practiceLevel!)}`).join(' ')

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  function xLabel(iso: string) {
    const d = new Date(iso)
    return `${months[d.getMonth()]} ${d.getDate()}`
  }

  // show every Nth label to avoid crowding
  const step = Math.max(1, Math.ceil(pts.length / 8))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
      {/* Y-axis grid + labels */}
      {[1, 2, 3, 4, 5].map(level => (
        <g key={level}>
          <line x1={PAD.l} x2={W - PAD.r} y1={yPos(level)} y2={yPos(level)}
                stroke={C.border} strokeWidth={1} />
          <text x={PAD.l - 5} y={yPos(level) + 4} textAnchor="end"
                style={{ fontFamily: HDG_FONT, fontSize: 9, fill: C.muted }}>{level}</text>
        </g>
      ))}

      {/* Line */}
      {pts.length > 1 && (
        <polyline points={polyline} fill="none" stroke={C.brand} strokeWidth={2} strokeLinejoin="round" />
      )}

      {/* Points */}
      {pts.map((s, i) => (
        <rect key={i}
              x={xPos(i) - 3} y={yPos(s.practiceLevel!) - 3}
              width={6} height={6}
              fill={C.brand} />
      ))}

      {/* X-axis labels */}
      {pts.map((s, i) => {
        if (i % step !== 0 && i !== pts.length - 1) return null
        return (
          <text key={i} x={xPos(i)} y={H - 4} textAnchor="middle"
                style={{ fontFamily: HDG_FONT, fontSize: 8, fill: C.muted }}>
            {xLabel(s.date)}
          </text>
        )
      })}
    </svg>
  )
}

// ─── Session Detail Modal (preserved) ────────────────────────────────────────
function SessionDetailModal({ session, players, onClose }: {
  session: PracticeSession
  players: Map<string, Player>
  onClose: () => void
}) {
  const sorted = [...session.rawStats].sort((a, b) => {
    if (a.isPlayerOfDay !== b.isPlayerOfDay) return a.isPlayerOfDay ? -1 : 1
    const ea = a.effortRating ?? 0
    const eb = b.effortRating ?? 0
    if (ea !== eb) return eb - ea
    return pName(a.playerId).localeCompare(pName(b.playerId))
  })

  function pName(id: string) { return players.get(id)?.name ?? id.slice(0, 8) }
  function pNum(id: string)  { return players.get(id)?.number ?? '' }

  const potdId     = session.playerOfDayId
  const potdPlayer = potdId ? players.get(potdId) : null
  const potdStat   = potdId ? session.rawStats.find(s => s.playerId === potdId) : null
  const hasBay     = session.rawStats.some(s => (s.bay ?? 0) > 0)

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.6)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-xl sm:rounded overflow-hidden"
           style={{ background: C.card, border: `1px solid ${C.border}` }}>

        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between gap-4"
             style={{ borderColor: C.border }}>
          <div>
            <h2 className="text-lg font-black"
                style={{ color: C.text, fontFamily: HDG_FONT, margin: 0 }}>
              {session.sessionName.toUpperCase()}
            </h2>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span style={{ fontSize: 13, color: C.muted }}>
                {niceDate(session.date)}
              </span>
              <span style={{ fontSize: 11, fontFamily: HDG_FONT, fontWeight: 700,
                             color: typeColor(session.practiceType), letterSpacing: '0.06em' }}>
                {session.practiceType.toUpperCase()}
              </span>
              <span style={{ fontSize: 13, color: C.muted }}>{session.playerCount} players</span>
            </div>
          </div>
          <button onClick={onClose} style={{ fontSize: 24, lineHeight: 1, color: C.muted, background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
        </div>

        <div className="px-5 py-3 grid grid-cols-3 gap-3 border-b"
             style={{ borderColor: C.border, background: C.phaseBg }}>
          {[
            { label: 'TEAM FG%', value: pct(session.teamFGPct) },
            { label: 'TEAM FT%', value: pct(session.teamFTPct) },
            { label: 'AVG EFFORT', value: session.avgEffort != null ? `${fmt(session.avgEffort, 1)}/10` : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="text-center">
              <div style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted, textTransform: 'uppercase' }}>{label}</div>
              <div style={{ fontSize: 18, fontFamily: NUM_FONT, fontWeight: 900, color: C.text }}>{value}</div>
            </div>
          ))}
        </div>

        {potdPlayer && potdStat && (
          <div className="mx-5 my-3 p-3 flex items-center gap-3"
               style={{ background: '#B2000010', border: '1px solid #B2000030', borderRadius: 5 }}>
            <div style={{ fontSize: 20 }}>🏆</div>
            <div>
              <div style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.1em', color: C.brand, textTransform: 'uppercase' }}>
                PLAYER OF THE DAY
              </div>
              <div className="flex items-center gap-3 mt-0.5">
                <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{potdPlayer.name}</span>
                <span style={{ fontSize: 11, color: C.muted }}>
                  {potdStat.pts ?? 0} pts · {(potdStat.oreb ?? 0) + (potdStat.dreb ?? 0)} reb · {potdStat.ast ?? 0} ast
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="overflow-auto flex-1">
          <table className="w-full" style={{ minWidth: hasBay ? '700px' : '600px' }}>
            <thead>
              <tr style={{ background: C.phaseBg, borderBottom: `1px solid ${C.border}` }}>
                <th className="text-left px-4 py-2 sticky left-0"
                    style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted,
                             textTransform: 'uppercase', background: C.phaseBg }}>PLAYER</th>
                {['PTS','REB','AST','STL','TO','FG','FT','3PT','PER'].map(h => (
                  <th key={h} className="text-center px-2 py-2"
                      style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted, textTransform: 'uppercase' }}>{h}</th>
                ))}
                {hasBay && <th className="text-center px-2 py-2" style={{ fontSize: 9, fontFamily: HDG_FONT, color: C.muted }}>BAY</th>}
                <th className="text-center px-2 py-2" style={{ fontSize: 9, fontFamily: HDG_FONT, color: C.muted }}>EFT</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(stat => {
                const fgPct  = stat.fga  > 0 ? stat.fgm  / stat.fga  : 0
                const ftPct  = stat.fta  > 0 ? stat.ftm  / stat.fta  : 0
                const fg3Pct = stat.fga3 > 0 ? stat.fgm3 / stat.fga3 : 0
                const per    = computePER(stat)
                const isPoTD = stat.isPlayerOfDay
                const bayPct = (stat.bay ?? 0) > 0 ? stat.bay! / 75 : null
                const tdStyle: React.CSSProperties = {
                  fontSize: 12, color: C.text, padding: '7px 8px',
                  borderBottom: `1px solid ${C.border}`, textAlign: 'center',
                }
                return (
                  <tr key={stat.id}
                      style={{ background: isPoTD ? '#B200000A' : undefined }}
                      onMouseEnter={e => { if (!isPoTD) e.currentTarget.style.background = C.phaseBg }}
                      onMouseLeave={e => { e.currentTarget.style.background = isPoTD ? '#B200000A' : '' }}>
                    <td className="px-4 sticky left-0"
                        style={{ ...tdStyle, textAlign: 'left', background: isPoTD ? '#B200000A' : C.card }}>
                      <div className="flex items-center gap-2">
                        <span style={{ fontSize: 11, color: C.muted, minWidth: 20, textAlign: 'center' }}>{pNum(stat.playerId)}</span>
                        <span style={{ fontWeight: 700, color: C.brand }}>{pName(stat.playerId)}</span>
                        {isPoTD && <span style={{ fontSize: 9, fontFamily: HDG_FONT, background: '#B2000018', color: C.brand, padding: '1px 5px', borderRadius: 3 }}>POTD</span>}
                      </div>
                    </td>
                    <td style={{ ...tdStyle, fontFamily: NUM_FONT, fontWeight: 700 }}>{stat.pts ?? 0}</td>
                    <td style={tdStyle}>{(stat.oreb ?? 0) + (stat.dreb ?? 0)}</td>
                    <td style={tdStyle}>{stat.ast ?? 0}</td>
                    <td style={tdStyle}>{stat.stl ?? 0}</td>
                    <td style={{ ...tdStyle, color: '#DC2626', fontWeight: 700 }}>{stat.to ?? 0}</td>
                    <td style={{ ...tdStyle, fontSize: 11 }}>
                      {stat.fga > 0 ? <>{stat.fgm}/{stat.fga}<br/><span style={{ color: C.muted, fontSize: 10 }}>{pct(fgPct)}</span></> : '—'}
                    </td>
                    <td style={{ ...tdStyle, fontSize: 11 }}>
                      {stat.fta > 0 ? <>{stat.ftm}/{stat.fta}<br/><span style={{ color: C.muted, fontSize: 10 }}>{pct(ftPct)}</span></> : '—'}
                    </td>
                    <td style={{ ...tdStyle, fontSize: 11 }}>
                      {stat.fga3 > 0 ? <>{stat.fgm3}/{stat.fga3}<br/><span style={{ color: C.muted, fontSize: 10 }}>{pct(fg3Pct)}</span></> : '—'}
                    </td>
                    <td style={{ ...tdStyle, fontFamily: NUM_FONT, fontWeight: 700, color: perColor(per) }}>{fmt(per, 1)}</td>
                    {hasBay && (
                      <td style={{ ...tdStyle, fontSize: 11 }}>
                        {bayPct != null ? pct(bayPct) : '—'}
                      </td>
                    )}
                    <td style={tdStyle}>{stat.effortRating ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ─── Player Practice Detail Modal ────────────────────────────────────────────
function PlayerPracticeDetailModal({ playerId, players, practiceSessions, onClose }: {
  playerId: string
  players: Map<string, Player>
  practiceSessions: PracticeSession[]
  onClose: () => void
}) {
  const player = players.get(playerId)
  const name   = player?.name ?? playerId.slice(0, 8)
  const number = player?.number ?? ''

  // All stat rows for this player, most recent first
  const playerSessions = practiceSessions
    .map(sess => ({ sess, stat: sess.rawStats.find(s => s.playerId === playerId) }))
    .filter((x): x is { sess: PracticeSession; stat: PracticeStat } => x.stat != null)

  // Season totals
  const totals = playerSessions.reduce((acc, { stat: s }) => ({
    pts:  acc.pts  + (s.pts  ?? 0),
    fgm:  acc.fgm  + (s.fgm  ?? 0),
    fga:  acc.fga  + (s.fga  ?? 0),
    fgm3: acc.fgm3 + (s.fgm3 ?? 0),
    fga3: acc.fga3 + (s.fga3 ?? 0),
    ftm:  acc.ftm  + (s.ftm  ?? 0),
    fta:  acc.fta  + (s.fta  ?? 0),
    oreb: acc.oreb + (s.oreb ?? 0),
    dreb: acc.dreb + (s.dreb ?? 0),
    ast:  acc.ast  + (s.ast  ?? 0),
    stl:  acc.stl  + (s.stl  ?? 0),
    blk:  acc.blk  + (s.blk  ?? 0),
    to:   acc.to   + (s.to   ?? 0),
    charges: acc.charges + (s.charges ?? 0),
    w: acc.w + (s.w ?? 0),
    l: acc.l + (s.l ?? 0),
    bay: acc.bay + (s.bay ?? 0),
    nftm: acc.nftm + (s.nftm ?? 0),
    ninetyS: acc.ninetyS + (s.ninetyS ?? 0),
    vftm: acc.vftm + (s.vftm ?? 0),
    vfta: acc.vfta + (s.vfta ?? 0),
  }), { pts:0, fgm:0, fga:0, fgm3:0, fga3:0, ftm:0, fta:0, oreb:0, dreb:0, ast:0, stl:0, blk:0, to:0, charges:0, w:0, l:0, bay:0, nftm:0, ninetyS:0, vftm:0, vfta:0 })

  const n = playerSessions.length
  const avgPts   = n > 0 ? totals.pts   / n : 0
  const avgReb   = n > 0 ? (totals.oreb + totals.dreb) / n : 0
  const avgAst   = n > 0 ? totals.ast   / n : 0
  const avgTo    = n > 0 ? totals.to    / n : 0
  const efgSzn   = totals.fga  > 0 ? (totals.fgm + 0.5 * totals.fgm3) / totals.fga  : -1
  const ftPctSzn = totals.fta  > 0 ? totals.ftm  / totals.fta  : -1

  const cpTotal  = totals.charges * 4 + totals.stl * 1 + totals.oreb * 1.5

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.65)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-4xl max-h-[92vh] flex flex-col rounded-t-xl sm:rounded overflow-hidden"
           style={{ background: C.card, border: `1px solid ${C.border}` }}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-start justify-between gap-4"
             style={{ borderColor: C.border }}>
          <div>
            <div style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.15em', color: C.muted, textTransform: 'uppercase', marginBottom: 2 }}>
              PRACTICE HISTORY · {n} SESSION{n !== 1 ? 'S' : ''}
            </div>
            <h2 style={{ fontFamily: HDG_FONT, fontSize: 24, fontWeight: 900, color: C.brand, margin: 0, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              {number && <span style={{ color: C.muted, marginRight: 10, fontWeight: 400 }}>#{number}</span>}
              {name}
            </h2>
          </div>
          <button onClick={onClose}
                  style={{ fontSize: 24, lineHeight: 1, color: C.muted, background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}>
            ×
          </button>
        </div>

        {/* Season avg tiles — game stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 0, background: C.phaseBg, borderBottom: `1px solid ${C.border}` }}>
          {[
            { label: 'W-L',   value: `${totals.w}-${totals.l}` },
            { label: 'PTS/P', value: fmt(avgPts, 1) },
            { label: 'REB/P', value: fmt(avgReb, 1) },
            { label: 'AST/P', value: fmt(avgAst, 1) },
            { label: 'TO/P',  value: fmt(avgTo, 1) },
            { label: 'EFG%',  value: efgSzn >= 0 ? pct(efgSzn) : '—' },
            { label: 'FT%',   value: ftPctSzn >= 0 ? pct(ftPctSzn) : '—' },
            { label: 'CP',    value: fmt(cpTotal, 0) },
          ].map(({ label, value }) => (
            <div key={label} style={{ padding: '10px 0', textAlign: 'center', borderRight: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted, textTransform: 'uppercase' }}>{label}</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 18, color: C.text, lineHeight: 1.1 }}>{value}</div>
            </div>
          ))}
        </div>

        {/* Drill stat tiles */}
        {(() => {
          const bayN  = playerSessions.filter(({ stat: s }) => (s.bay     ?? 0) > 0).length
          const nsN   = playerSessions.filter(({ stat: s }) => (s.ninetyS ?? 0) > 0).length
          const nftmN = playerSessions.filter(({ stat: s }) => (s.nftm    ?? 0) > 0).length
          const t3N   = playerSessions.filter(({ stat: s }) => (s.t3fga   ?? 0) > 0).length
          const bayAvgP  = bayN  > 0 ? playerSessions.filter(({stat:s})=>(s.bay??0)>0).reduce((a,{stat:s})=>a+(s.bay??0),0)/bayN  : -1
          const nsAvgP   = nsN   > 0 ? playerSessions.filter(({stat:s})=>(s.ninetyS??0)>0).reduce((a,{stat:s})=>a+(s.ninetyS??0),0)/nsN  : -1
          const nftmAvgP = nftmN > 0 ? playerSessions.filter(({stat:s})=>(s.nftm??0)>0).reduce((a,{stat:s})=>a+(s.nftm??0),0)/nftmN : -1
          const t3FGM = playerSessions.reduce((a,{stat:s})=>a+(s.t3fgm??0),0)
          const t3FGA = playerSessions.reduce((a,{stat:s})=>a+(s.t3fga??0),0)
          const tiles = [
            { label: 'Baylor Avg',   value: bayAvgP  >= 0 ? fmt(bayAvgP,  1) : '—', sub: bayAvgP  >= 0 ? `${pct(bayAvgP/75)} of 75` : '' },
            { label: '90-Sec Avg',   value: nsAvgP   >= 0 ? fmt(nsAvgP,   1) : '—', sub: nsAvgP   >= 0 ? `${pct(nsAvgP/20)} of 20`  : '' },
            { label: 'Thespian Avg', value: nftmAvgP >= 0 ? fmt(nftmAvgP, 1) : '—', sub: nftmAvgP >= 0 ? `${pct(nftmAvgP/20)} of 20` : '' },
            { label: 'Transition 3s', value: t3N > 0 ? `${t3FGM}/${t3FGA}` : '—', sub: t3FGA > 0 ? pct(t3FGM/t3FGA) : '' },
            { label: 'Charges',      value: String(totals.charges), sub: '' },
            { label: 'STL Total',    value: String(totals.stl), sub: '' },
            { label: 'BLK Total',    value: String(totals.blk), sub: '' },
            { label: 'O-REB',        value: String(totals.oreb), sub: '' },
          ]
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 0, background: C.phaseBg, borderBottom: `1px solid ${C.border}` }}>
              {tiles.map(({ label, value, sub }) => (
                <div key={label} style={{ padding: '8px 0', textAlign: 'center', borderRight: `1px solid ${C.border}` }}>
                  <div style={{ fontSize: 8, fontFamily: HDG_FONT, letterSpacing: '0.07em', color: C.muted, textTransform: 'uppercase' }}>{label}</div>
                  <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 16, color: C.text, lineHeight: 1.1 }}>{value}</div>
                  {sub && <div style={{ fontSize: 9, color: C.muted, fontFamily: HDG_FONT }}>{sub}</div>}
                </div>
              ))}
            </div>
          )
        })()}

        {/* Drill trends chart */}
        {(() => {
          const chartData = [...playerSessions].reverse().map(({ sess, stat: s }) => ({
            date: sess.date.slice(5),   // MM-DD
            Bay:    (s.bay     ?? 0) > 0 ? (s.bay     ?? 0) : null,
            '90s':  (s.ninetyS ?? 0) > 0 ? (s.ninetyS ?? 0) : null,
            Thes:   (s.nftm    ?? 0) > 0 ? (s.nftm    ?? 0) : null,
          }))
          const hasAny = chartData.some(d => d.Bay != null || d['90s'] != null || d.Thes != null)
          if (!hasAny) return null
          return (
            <div style={{ padding: '12px 16px 4px', borderBottom: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.12em', color: C.muted, textTransform: 'uppercase', marginBottom: 8 }}>
                Drill Trends · Per Session
              </div>
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                  <XAxis dataKey="date" tick={{ fontSize: 9, fontFamily: HDG_FONT, fill: C.muted }} />
                  <YAxis tick={{ fontSize: 9, fontFamily: HDG_FONT, fill: C.muted }} domain={[0, 'auto']} />
                  <Tooltip
                    contentStyle={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, fontSize: 11, fontFamily: HDG_FONT }}
                    labelStyle={{ color: C.muted, fontSize: 9, letterSpacing: '0.08em', textTransform: 'uppercase' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', textTransform: 'uppercase' }} />
                  <ReferenceLine y={75} stroke="#B20000" strokeDasharray="4 2" strokeOpacity={0.4} label={{ value: '75', position: 'right', fontSize: 8, fill: '#B20000' }} />
                  <ReferenceLine y={20} stroke="#2563EB" strokeDasharray="4 2" strokeOpacity={0.3} label={{ value: '20', position: 'right', fontSize: 8, fill: '#2563EB' }} />
                  <Line type="monotone" dataKey="Bay"  stroke="#B20000" strokeWidth={2} dot={{ r: 3 }} connectNulls activeDot={{ r: 5 }} />
                  <Line type="monotone" dataKey="90s"  stroke="#2563EB" strokeWidth={2} dot={{ r: 3 }} connectNulls activeDot={{ r: 5 }} />
                  <Line type="monotone" dataKey="Thes" stroke="#16A34A" strokeWidth={2} dot={{ r: 3 }} connectNulls activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )
        })()}

        {/* Session table */}
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {playerSessions.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 120 }}>
              <span style={{ fontFamily: HDG_FONT, fontSize: 13, color: C.muted, letterSpacing: '0.08em' }}>NO SESSIONS FOUND</span>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 1060 }}>
                <thead>
                  <tr style={{ background: C.phaseBg, borderBottom: `1px solid ${C.border}` }}>
                    {['DATE','SESSION','TYPE','W-L','PTS','REB','AST','STL','TO','FG','FT','3PT','BAY','90S','THES','T3','PER','EFT'].map(h => (
                      <th key={h} style={{
                        fontSize: 9, fontFamily: HDG_FONT, letterSpacing: '0.08em', color: C.muted,
                        textTransform: 'uppercase', padding: '8px 10px', textAlign: h === 'DATE' || h === 'SESSION' || h === 'TYPE' ? 'left' : 'center',
                        whiteSpace: 'nowrap',
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {playerSessions.map(({ sess, stat: s }) => {
                    const fgPct  = s.fga  > 0 ? s.fgm  / s.fga  : -1
                    const ftPct  = s.fta  > 0 ? s.ftm  / s.fta  : -1
                    const fg3Pct = s.fga3 > 0 ? s.fgm3 / s.fga3 : -1
                    const per    = computePER(s)
                    const isPoTD = s.isPlayerOfDay
                    const tdS: React.CSSProperties = {
                      fontSize: 12, color: C.text, padding: '8px 10px',
                      borderBottom: `1px solid ${C.border}`, textAlign: 'center',
                      fontFamily: NUM_FONT, fontWeight: 700,
                    }
                    return (
                      <tr key={sess.id}
                          style={{ background: isPoTD ? '#B200000A' : undefined }}
                          onMouseEnter={e => { if (!isPoTD) e.currentTarget.style.background = C.phaseBg }}
                          onMouseLeave={e => { e.currentTarget.style.background = isPoTD ? '#B200000A' : '' }}>
                        <td style={{ ...tdS, textAlign: 'left', fontFamily: 'inherit', fontWeight: 400, fontSize: 11, color: C.muted, whiteSpace: 'nowrap' }}>
                          {niceDate(sess.date)}
                        </td>
                        <td style={{ ...tdS, textAlign: 'left', fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, color: C.text, fontSize: 12 }}>
                          {sess.sessionName}
                          {isPoTD && <span style={{ marginLeft: 6, fontSize: 9, fontFamily: HDG_FONT, background: '#B2000018', color: C.brand, padding: '1px 5px', borderRadius: 3 }}>POTD</span>}
                        </td>
                        <td style={{ ...tdS, textAlign: 'left' }}>
                          <span style={{ fontSize: 9, fontFamily: HDG_FONT, color: typeColor(sess.practiceType), letterSpacing: '0.06em', fontWeight: 700 }}>
                            {sess.practiceType === 'Full Contact' ? 'RED' : sess.practiceType === 'Some Contact' ? 'YLW' : 'GRN'}
                          </span>
                        </td>
                        <td style={tdS}>{(s.w ?? 0) > 0 ? <span style={{ color: '#16A34A' }}>W</span> : <span style={{ color: '#DC2626' }}>L</span>}</td>
                        <td style={{ ...tdS, fontWeight: 900 }}>{s.pts ?? 0}</td>
                        <td style={tdS}>{(s.oreb ?? 0) + (s.dreb ?? 0)}</td>
                        <td style={tdS}>{s.ast ?? 0}</td>
                        <td style={tdS}>{s.stl ?? 0}</td>
                        <td style={{ ...tdS, color: (s.to ?? 0) >= 3 ? '#DC2626' : C.text }}>{s.to ?? 0}</td>
                        <td style={{ ...tdS, fontSize: 11 }}>
                          {s.fga > 0 ? <>{s.fgm}/{s.fga}<br/><span style={{ color: C.muted, fontSize: 10 }}>{fgPct >= 0 ? pct(fgPct) : ''}</span></> : '—'}
                        </td>
                        <td style={{ ...tdS, fontSize: 11 }}>
                          {s.fta > 0 ? <>{s.ftm}/{s.fta}<br/><span style={{ color: C.muted, fontSize: 10 }}>{ftPct >= 0 ? pct(ftPct) : ''}</span></> : '—'}
                        </td>
                        <td style={{ ...tdS, fontSize: 11 }}>
                          {s.fga3 > 0 ? <>{s.fgm3}/{s.fga3}<br/><span style={{ color: C.muted, fontSize: 10 }}>{fg3Pct >= 0 ? pct(fg3Pct) : ''}</span></> : '—'}
                        </td>
                        <td style={{ ...tdS, color: (s.bay ?? 0) > 0 ? C.text : C.muted }}>
                          {(s.bay ?? 0) > 0 ? s.bay : '—'}
                        </td>
                        <td style={{ ...tdS, color: (s.ninetyS ?? 0) > 0 ? C.text : C.muted }}>
                          {(s.ninetyS ?? 0) > 0 ? s.ninetyS : '—'}
                        </td>
                        <td style={{ ...tdS, color: (s.nftm ?? 0) > 0 ? C.text : C.muted }}>
                          {(s.nftm ?? 0) > 0 ? s.nftm : '—'}
                        </td>
                        <td style={{ ...tdS, fontSize: 11 }}>
                          {(s.t3fga ?? 0) > 0 ? <>{s.t3fgm}/{s.t3fga}<br/><span style={{ color: C.muted, fontSize: 10 }}>{pct((s.t3fgm??0)/(s.t3fga??1))}</span></> : '—'}
                        </td>
                        <td style={{ ...tdS, color: perColor(per) }}>{fmt(per, 1)}</td>
                        <td style={{ ...tdS, color: (s.effortRating ?? 0) >= 8 ? '#16A34A' : C.sub }}>{s.effortRating ?? '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PracticeStatsPage() {
  const { currentUser } = useAuth()
  const teamId  = currentUser?.teamId ?? TEAM_ID
  const canEdit = currentUser ? isStaff(currentUser.role) : false

  const { sessions, players, isLoading, error, reload } = useTeamPractice(teamId)
  const [selected, setSelected]       = useState<PracticeSession | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null)
  const [showAdd, setShowAdd]         = useState(false)
  const [level, setLevel]       = useState<'varsity' | 'jv'>('varsity')
  const [sortCol, setSortCol]   = useState('cp')
  const [sortAsc, setSortAsc]   = useState(false)

  // Season: use most recent (computed unconditionally so hooks below are always called)
  const allSeasons = Array.from(new Set(
    sessions.flatMap(s => s.rawStats.map(r => r.season ?? '')).filter(Boolean)
  )).sort((a, b) => b.localeCompare(a))
  const activeSeason = allSeasons[0] ?? ''

  // Filter to current season's practices (unconditional — returns empty array while loading)
  const practiceSessions = sessions.filter(s => {
    const season = s.rawStats[0]?.season ?? ''
    if (season !== activeSeason) return false
    return ['Full Contact', 'Some Contact', 'Non-Contact'].includes(s.practiceType)
  })

  // Most recent first; for calendar we want chronological
  const chronoPractices = [...practiceSessions].sort((a, b) => a.date.localeCompare(b.date))
  const count = practiceSessions.length

  // ── KPI Computations ──────────────────────────────────────────────────────
  const lastSession  = practiceSessions[0] ?? null
  const lastGrade    = lastSession?.practiceLevel ?? null
  const lastGradeInfo = lastGrade ? PRACTICE_LEVEL_INFO[lastGrade] : null

  const allStats = practiceSessions.flatMap(s => s.rawStats)

  const sumFGM  = allStats.reduce((a, s) => a + (s.fgm  ?? 0), 0)
  const sumFGA  = allStats.reduce((a, s) => a + (s.fga  ?? 0), 0)
  const sumFGM3 = allStats.reduce((a, s) => a + (s.fgm3 ?? 0), 0)
  const sumFGA3 = allStats.reduce((a, s) => a + (s.fga3 ?? 0), 0)

  const sumFTA  = allStats.reduce((a, s) => a + (s.fta  ?? 0), 0)
  const sumPts  = allStats.reduce((a, s) => a + (s.pts  ?? 0), 0)
  const sumTO   = allStats.reduce((a, s) => a + (s.to   ?? 0), 0)

  const efgSeason = sumFGA > 0 ? (sumFGM + 0.5 * sumFGM3) / sumFGA : 0
  const fg3Season = sumFGA3 > 0 ? sumFGM3 / sumFGA3 : 0
  const toPerPractice = count > 0 ? sumTO / count : 0
  const ppsAvg   = sumFGA > 0 ? sumPts / sumFGA : 0

  // Last 5 sessions (most recent)
  const last5 = practiceSessions.slice(0, 5)
  const l5Stats = last5.flatMap(s => s.rawStats)
  const l5FGM  = l5Stats.reduce((a, s) => a + (s.fgm  ?? 0), 0)
  const l5FGA  = l5Stats.reduce((a, s) => a + (s.fga  ?? 0), 0)
  const l5FGM3 = l5Stats.reduce((a, s) => a + (s.fgm3 ?? 0), 0)
  const l5FGA3 = l5Stats.reduce((a, s) => a + (s.fga3 ?? 0), 0)
  const l5TO   = l5Stats.reduce((a, s) => a + (s.to   ?? 0), 0)

  const l5FTA  = l5Stats.reduce((a, s) => a + (s.fta  ?? 0), 0)
  const efgLast5  = l5FGA > 0  ? (l5FGM + 0.5 * l5FGM3) / l5FGA  : 0
  const fg3Last5  = l5FGA3 > 0 ? l5FGM3 / l5FGA3 : 0
  const toLast5   = last5.length > 0 ? l5TO / last5.length : 0

  const efgTrend = efgLast5 - efgSeason   // positive = improving
  const fg3Trend = fg3Last5 - fg3Season
  const toTrend  = toLast5 - toPerPractice // positive = more TOs (bad)

  // ── Rebounding season totals ──────────────────────────────────────────────
  const sumOreb = allStats.reduce((a, s) => a + (s.oreb ?? 0), 0)
  const sumDreb = allStats.reduce((a, s) => a + (s.dreb ?? 0), 0)

  // ── Four Factors (Offensive — from practice scrimmage data) ──────────────
  const offEfg     = efgSeason
  const offTovPct  = (sumFGA + 0.44 * sumFTA + sumTO) > 0
    ? sumTO / (sumFGA + 0.44 * sumFTA + sumTO) : 0
  const offOrebPct = (sumOreb + sumDreb) > 0 ? sumOreb / (sumOreb + sumDreb) : 0
  const offFtRate  = sumFGA > 0 ? sumFTA / sumFGA : 0

  const l5Oreb     = l5Stats.reduce((a, s) => a + (s.oreb ?? 0), 0)
  const l5Dreb     = l5Stats.reduce((a, s) => a + (s.dreb ?? 0), 0)
  const l5TovPct   = (l5FGA + 0.44 * l5FTA + l5TO) > 0
    ? l5TO / (l5FGA + 0.44 * l5FTA + l5TO) : 0
  const l5OrebPct  = (l5Oreb + l5Dreb) > 0 ? l5Oreb / (l5Oreb + l5Dreb) : 0
  const l5FtRate   = l5FGA > 0 ? l5FTA / l5FGA : 0

  // ── Drill Stats (per player-session averages) ─────────────────────────────
  const bayRows    = allStats.filter(s => (s.bay     ?? 0) > 0)
  const ninetyRows = allStats.filter(s => (s.ninetyS ?? 0) > 0)
  const nftmRows   = allStats.filter(s => (s.nftm    ?? 0) > 0)
  const vftRows    = allStats.filter(s => (s.vfta    ?? 0) > 0)
  const t3Rows     = allStats.filter(s => (s.t3fga   ?? 0) > 0)
  const ftRows     = allStats.filter(s => (s.fta     ?? 0) > 0)

  const bayAvg    = bayRows.length    > 0 ? bayRows.reduce((a, r)    => a + (r.bay     ?? 0), 0) / bayRows.length    : 0
  const nsAvg     = ninetyRows.length > 0 ? ninetyRows.reduce((a, r) => a + (r.ninetyS ?? 0), 0) / ninetyRows.length : 0
  const nftmAvg   = nftmRows.length   > 0 ? nftmRows.reduce((a, r)   => a + (r.nftm    ?? 0), 0) / nftmRows.length   : 0
  const bayBest   = bayRows.length    > 0 ? Math.max(...bayRows.map(r    => r.bay     ?? 0)) : 0
  const nsBest    = ninetyRows.length > 0 ? Math.max(...ninetyRows.map(r => r.ninetyS ?? 0)) : 0
  const nftmBest  = nftmRows.length   > 0 ? Math.max(...nftmRows.map(r   => r.nftm    ?? 0)) : 0
  const vftMakes  = vftRows.reduce((a, r) => a + (r.vftm ?? 0), 0)
  const vftAtt    = vftRows.reduce((a, r) => a + (r.vfta ?? 0), 0)
  const vftPct    = vftAtt > 0 ? vftMakes / vftAtt : 0

  const ftSumMakes = ftRows.reduce((a, r) => a + (r.ftm ?? 0), 0)
  const ftSumAtt   = ftRows.reduce((a, r) => a + (r.fta ?? 0), 0)
  const ftAvgMakes = ftRows.length > 0 ? ftSumMakes / ftRows.length : 0
  const ftAvgAtt   = ftRows.length > 0 ? ftSumAtt   / ftRows.length : 0
  const teamFtPct  = ftSumAtt > 0 ? ftSumMakes / ftSumAtt : 0

  const t3SumMakes = t3Rows.reduce((a, r) => a + (r.t3fgm ?? 0), 0)
  const t3SumAtt   = t3Rows.reduce((a, r) => a + (r.t3fga ?? 0), 0)
  const t3AvgMakes = t3Rows.length > 0 ? t3SumMakes / t3Rows.length : 0
  const t3AvgAtt   = t3Rows.length > 0 ? t3SumAtt   / t3Rows.length : 0
  const t3Pct      = t3SumAtt > 0 ? t3SumMakes / t3SumAtt : 0
  const toPerRow   = allStats.length > 0 ? sumTO / allStats.length : 0

  // ── Last-session drill avgs (for trend arrows) ────────────────────────────
  // practiceSessions is newest-first; find the most recent session with each drill
  const lastBaySess  = practiceSessions.find(s => s.rawStats.some(r => (r.bay     ?? 0) > 0))
  const lastNsSess   = practiceSessions.find(s => s.rawStats.some(r => (r.ninetyS ?? 0) > 0))
  const lastNftmSess = practiceSessions.find(s => s.rawStats.some(r => (r.nftm    ?? 0) > 0))
  const lastFtSess   = practiceSessions.find(s => s.rawStats.some(r => (r.fta     ?? 0) > 0))
  const lastT3Sess   = practiceSessions.find(s => s.rawStats.some(r => (r.t3fga   ?? 0) > 0))

  const _lastBayRows  = lastBaySess?.rawStats.filter(r => (r.bay     ?? 0) > 0) ?? []
  const _lastNsRows   = lastNsSess?.rawStats.filter(r  => (r.ninetyS ?? 0) > 0) ?? []
  const _lastNftmRows = lastNftmSess?.rawStats.filter(r => (r.nftm   ?? 0) > 0) ?? []
  const _lastFtRows   = lastFtSess?.rawStats.filter(r  => (r.fta     ?? 0) > 0) ?? []
  const _lastT3Rows   = lastT3Sess?.rawStats.filter(r  => (r.t3fga   ?? 0) > 0) ?? []

  const lastBayAvg  = _lastBayRows.length  > 0 ? _lastBayRows.reduce((a, r)  => a + (r.bay     ?? 0), 0) / _lastBayRows.length  : null
  const lastNsAvg   = _lastNsRows.length   > 0 ? _lastNsRows.reduce((a, r)   => a + (r.ninetyS ?? 0), 0) / _lastNsRows.length   : null
  const lastNftmAvg = _lastNftmRows.length > 0 ? _lastNftmRows.reduce((a, r) => a + (r.nftm    ?? 0), 0) / _lastNftmRows.length : null
  const lastFtPct   = _lastFtRows.reduce((a, r) => a + (r.fta ?? 0), 0) > 0
    ? _lastFtRows.reduce((a, r) => a + (r.ftm ?? 0), 0) / _lastFtRows.reduce((a, r) => a + (r.fta ?? 0), 0)
    : null
  const lastT3Pct   = _lastT3Rows.reduce((a, r) => a + (r.t3fga ?? 0), 0) > 0
    ? _lastT3Rows.reduce((a, r) => a + (r.t3fgm ?? 0), 0) / _lastT3Rows.reduce((a, r) => a + (r.t3fga ?? 0), 0)
    : null

  function drillTrend(last: number | null, season: number, delta = 0.3): 'up' | 'down' | 'same' {
    if (last == null) return 'same'
    if (last > season + delta) return 'up'
    if (last < season - delta) return 'down'
    return 'same'
  }

  const bayTrend  = drillTrend(lastBayAvg,  bayAvg,   0.5)
  const nsTrend   = drillTrend(lastNsAvg,   nsAvg,    0.3)
  const nftmTrend = drillTrend(lastNftmAvg, nftmAvg,  0.3)
  const ftTrend   = drillTrend(lastFtPct,   teamFtPct, 0.02)
  const t3Trend   = drillTrend(lastT3Pct,   t3Pct,    0.02)

  // Casper Points per session
  const cpPerSession = practiceSessions.map(s =>
    s.rawStats.reduce((a, r) => a + (r.charges ?? 0) * 4 + (r.stl ?? 0) * 1 + (r.oreb ?? 0) * 1.5, 0)
  )
  const cpAvg = cpPerSession.length > 0 ? cpPerSession.reduce((a, b) => a + b, 0) / cpPerSession.length : 0

  // ── Team Records ──────────────────────────────────────────────────────────
  // Use a reference player on Grey to determine per-session team outcomes.
  // This player participated in all scrimmage sessions; their w/l maps directly
  // to Grey's result that day without needing a team_color column in the DB.
  const GREY_REF_ID = '16659870-8be6-4142-bd85-f092a43893be'

  let greyW = 0, greyL = 0
  for (const sess of practiceSessions) {
    const ref = sess.rawStats.find(s => s.playerId === GREY_REF_ID)
    if (!ref) continue
    if ((ref.w ?? 0) === 1) greyW++
    else if ((ref.l ?? 0) === 1) greyL++
  }
  const garnetW = greyL
  const garnetL = greyW

  // Streak: sessions are newest-first; skip sessions where ref player was absent
  // or had no scrimmage (w=0 and l=0)
  let streakN = 0
  let streakIsGreyW = true
  for (const sess of practiceSessions) {
    const ref = sess.rawStats.find(s => s.playerId === GREY_REF_ID)
    if (!ref || ((ref.w ?? 0) === 0 && (ref.l ?? 0) === 0)) continue
    const isGreyW = (ref.w ?? 0) === 1
    if (streakN === 0) {
      streakIsGreyW = isGreyW
      streakN = 1
    } else if (isGreyW === streakIsGreyW) {
      streakN++
    } else {
      break
    }
  }

  // ── Player Season Aggregates ──────────────────────────────────────────────
  interface PlayerRow {
    id: string; name: string; number: string
    wins: number; losses: number; sessCount: number
    fgm: number; fga: number; fgm3: number; fga3: number; ftm: number; fta: number
    pts: number; oreb: number; dreb: number; ast: number; stl: number; blk: number; to: number
    charges: number; nftm: number; vftm: number; vfta: number
  }

  const playerRows = useMemo<PlayerRow[]>(() => {
    const map = new Map<string, PlayerRow>()
    for (const sess of practiceSessions) {
      const sessKey = sess.id
      void sessKey
      for (const s of sess.rawStats) {
        const existing = map.get(s.playerId)
        const player   = players.get(s.playerId)
        if (!existing) {
          map.set(s.playerId, {
            id: s.playerId, name: player?.name ?? s.playerId.slice(0, 8), number: player?.number ?? '',
            wins: s.w ?? 0, losses: s.l ?? 0, sessCount: 1,
            fgm: s.fgm ?? 0, fga: s.fga ?? 0, fgm3: s.fgm3 ?? 0, fga3: s.fga3 ?? 0,
            ftm: s.ftm ?? 0, fta: s.fta ?? 0,
            pts: s.pts ?? 0, oreb: s.oreb ?? 0, dreb: s.dreb ?? 0,
            ast: s.ast ?? 0, stl: s.stl ?? 0, blk: s.blk ?? 0, to: s.to ?? 0,
            charges: s.charges ?? 0, nftm: s.nftm ?? 0, vftm: s.vftm ?? 0, vfta: s.vfta ?? 0,
          })
        } else {
          existing.wins    += s.w ?? 0
          existing.losses  += s.l ?? 0
          existing.sessCount++
          existing.fgm  += s.fgm  ?? 0; existing.fga  += s.fga  ?? 0
          existing.fgm3 += s.fgm3 ?? 0; existing.fga3 += s.fga3 ?? 0
          existing.ftm  += s.ftm  ?? 0; existing.fta  += s.fta  ?? 0
          existing.pts  += s.pts  ?? 0; existing.oreb += s.oreb ?? 0
          existing.dreb += s.dreb ?? 0; existing.ast  += s.ast  ?? 0
          existing.stl  += s.stl  ?? 0; existing.blk  += s.blk  ?? 0
          existing.to   += s.to   ?? 0; existing.charges += s.charges ?? 0
          existing.nftm += s.nftm ?? 0
          existing.vftm += s.vftm ?? 0; existing.vfta += s.vfta ?? 0
        }
      }
    }
    return Array.from(map.values())
  }, [practiceSessions, players])

  function rowEfg(r: PlayerRow)  { return r.fga  > 0 ? (r.fgm + 0.5 * r.fgm3) / r.fga  : -1 }
  function rowFg3(r: PlayerRow)  { return r.fga3 > 0 ? r.fgm3 / r.fga3 : -1 }
  function rowFt(r: PlayerRow)   { return r.fta  > 0 ? r.ftm / r.fta : -1 }
  function rowTs(r: PlayerRow) {
    const d = 2 * r.fga + 0.44 * r.fta
    return d > 0 ? r.pts / d : -1
  }
  function rowPps(r: PlayerRow) {
    return r.fga > 0 ? r.pts / r.fga : -1
  }
  function rowPer(r: PlayerRow) {
    const total = r.pts + 4*r.fgm - 0.7*r.fga - 0.4*(r.fta-r.ftm) + 0.7*r.oreb + 0.3*r.dreb + r.ast + 0.7*r.stl + 0.7*r.blk - r.to
    return r.sessCount > 0 ? total / r.sessCount : 0
  }
  function rowCp(r: PlayerRow)  { return r.charges * 4 + r.stl * 1 + r.oreb * 1.5 }
  function rowTop(r: PlayerRow) { return r.sessCount > 0 ? r.to / r.sessCount : 0 }
  function rowRep(r: PlayerRow) { return r.sessCount > 0 ? (r.oreb + r.dreb) / r.sessCount : 0 }

  const colGetters: Record<string, (r: PlayerRow) => number> = {
    num: r => Number(r.number), name: _r => 0, wl: r => r.wins - r.losses,
    efg: rowEfg, fg3: rowFg3, ft: rowFt, ts: rowTs, pps: rowPps,
    top: rowTop, rep: rowRep, nftm: r => r.vfta > 0 ? r.vftm / r.vfta : -1, per: rowPer, cp: rowCp,
  }

  const sortedRows = useMemo(() => {
    const getter = colGetters[sortCol] ?? rowCp
    return [...playerRows].sort((a, b) => {
      const diff = getter(b) - getter(a)
      return sortAsc ? -diff : diff
    })
  }, [playerRows, sortCol, sortAsc])

  // Early returns AFTER all hooks and memos
  if (isLoading) return <PageLoading />
  if (error) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 300, gap: 12, background: C.cream }}>
      <p style={{ fontWeight: 700, color: C.text }}>Could not load practice stats</p>
      <p style={{ fontSize: 13, color: C.muted }}>{error}</p>
      <button onClick={reload} style={{ padding: '8px 16px', borderRadius: 5, background: C.brand, color: '#fff', border: 'none', cursor: 'pointer', fontFamily: HDG_FONT, fontWeight: 700 }}>Retry</button>
    </div>
  )

  function handleSort(col: string) {
    if (sortCol === col) setSortAsc(a => !a)
    else { setSortCol(col); setSortAsc(false) }
  }

  function SortTH({ col, label, right }: { col: string; label: string; right?: boolean }) {
    const active = sortCol === col
    return (
      <th onClick={() => handleSort(col)}
          style={{
            fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.08em',
            color: active ? C.brand : C.muted, fontWeight: active ? 700 : 400,
            textTransform: 'uppercase', padding: '0 10px 6px 0',
            textAlign: (right ? 'right' : 'left') as any,
            borderBottom: `2px solid ${C.border}`,
            cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
          }}>
        {label} {active ? (sortAsc ? '▲' : '▼') : ''}
      </th>
    )
  }

  function fmtPct(v: number) { return v < 0 ? '—' : pct(v) }

  // Calendar breakdown
  const calendarCounts = {
    red:    chronoPractices.filter(s => s.practiceType === 'Full Contact').length,
    yellow: chronoPractices.filter(s => s.practiceType === 'Some Contact').length,
    green:  chronoPractices.filter(s => s.practiceType === 'Non-Contact').length,
    dark:   chronoPractices.filter(s => !['Full Contact','Some Contact','Non-Contact'].includes(s.practiceType)).length,
  }

  const firstDate = chronoPractices[0]?.date
  const sinceLabel = firstDate ? new Date(firstDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'

  const ppsLabel = ppsAvg >= 1.2 ? 'Above avg' : ppsAvg >= 1.0 ? 'Average range' : ppsAvg > 0 ? 'Below avg' : '—'

  return (
    <div style={{ background: C.cream, minHeight: '100vh', padding: '0 20px 32px', fontFamily: "'Instrument Sans', sans-serif" }}>

      {/* ── Header ── */}
      <div style={{ padding: '12px 0 6px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontFamily: HDG_FONT, fontSize: 10, letterSpacing: '0.15em', color: C.muted, textTransform: 'uppercase', marginBottom: 2 }}>
            Season Dashboard · {activeSeason || '—'} · Every practice, totaled for the season
          </div>
          <h1 style={{ fontFamily: NUM_FONT, fontSize: 'clamp(40px, 5vw, 60px)', fontWeight: 900, color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 0.95 }}>
            Practice
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10 }}>
          {/* VARSITY / JV toggle */}
          {(['varsity', 'jv'] as const).map(l => (
            <button key={l} onClick={() => setLevel(l)}
                    style={{
                      fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700,
                      letterSpacing: '0.08em', textTransform: 'uppercase',
                      padding: '6px 14px', borderRadius: 4, cursor: 'pointer',
                      border: `1px solid ${C.brand}`,
                      background: level === l ? C.brand : 'transparent',
                      color: level === l ? '#fff' : C.brand,
                    }}>
              {l.toUpperCase()}
            </button>
          ))}
          {canEdit && (
            <button onClick={() => setShowAdd(true)}
                    style={{ marginLeft: 8, fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700,
                             letterSpacing: '0.06em', padding: '6px 14px', borderRadius: 4,
                             background: C.brand, color: '#fff', border: 'none', cursor: 'pointer' }}>
              + ENTER PRACTICE
            </button>
          )}
        </div>
      </div>

      {level === 'jv' ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 200, gap: 8 }}>
          <span style={{ fontFamily: HDG_FONT, fontSize: 13, color: C.muted, letterSpacing: '0.08em' }}>NO JV DATA AVAILABLE</span>
        </div>
      ) : count === 0 ? (
        <EmptyState onAdd={canEdit ? () => setShowAdd(true) : undefined} />
      ) : (
        <>

          {/* ── KPI Row ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8, marginBottom: 12 }}>

            {/* Tile 1: Last Grade (garnet) */}
            <div style={{ background: C.brand, borderRadius: 5, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase' }}>
                Last Practice Grade
              </div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(18px, 2vw, 26px)', color: '#fff', lineHeight: 1.1, margin: '6px 0 4px' }}>
                {lastGrade != null ? `${lastGrade} · ${lastGradeInfo?.label ?? ''}` : '—'}
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)' }}>
                {lastSession ? `${lastSession.sessionName}, ${niceDate(lastSession.date).split(', ').slice(0,1)[0]} ${niceDate(lastSession.date).split(', ').slice(-1)[0]}` : '—'}
              </div>
            </div>

            {/* Tile 2: Casper Points */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>Casper Points</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(26px, 3vw, 40px)', color: C.text, lineHeight: 1 }}>
                {fmt(cpAvg, 1)}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>Season avg {fmt(cpAvg, 1)}</div>
            </div>

            {/* Tile 3: EFG% */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>EFG%</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(22px, 2.5vw, 36px)', color: C.text, lineHeight: 1 }}>
                {efgLast5 > 0 ? pct(efgLast5) : '—'}
                {efgTrend !== 0 && efgLast5 > 0 && (
                  <span style={{ fontSize: 14, marginLeft: 4, color: efgTrend > 0 ? '#16A34A' : '#DC2626' }}>
                    {efgTrend > 0 ? '▲' : '▼'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>vs last 5 practices</div>
            </div>

            {/* Tile 4: 3FG% */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>3FG%</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(22px, 2.5vw, 36px)', color: C.text, lineHeight: 1 }}>
                {fg3Last5 > 0 ? pct(fg3Last5) : '—'}
                {fg3Trend !== 0 && fg3Last5 > 0 && (
                  <span style={{ fontSize: 14, marginLeft: 4, color: fg3Trend > 0 ? '#16A34A' : '#DC2626' }}>
                    {fg3Trend > 0 ? '▲' : '▼'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>vs last 5 practices</div>
            </div>

            {/* Tile 5: TO / Practice */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>TO / Practice</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(22px, 2.5vw, 36px)', color: C.text, lineHeight: 1 }}>
                {fmt(toLast5, 1)}
                {toTrend !== 0 && (
                  <span style={{ fontSize: 14, marginLeft: 4, color: toTrend > 0 ? '#DC2626' : '#16A34A' }}>
                    {toTrend > 0 ? '▲' : '▼'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>Up is bad here</div>
            </div>

            {/* Tile 6: Live Play PPS */}
            <div style={{ ...CARD, padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 90 }}>
              <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: C.muted, textTransform: 'uppercase' }}>Live Play PPS</div>
              <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 'clamp(22px, 2.5vw, 36px)', color: C.text, lineHeight: 1 }}>
                {ppsAvg > 0 ? fmt(ppsAvg, 2) : '—'}
              </div>
              <div style={{ fontSize: 10, color: C.muted }}>{ppsLabel}</div>
            </div>
          </div>

          {/* ── Two-Column Middle ── */}
          <div style={{ display: 'grid', gridTemplateColumns: '58fr 42fr', gap: 12, marginBottom: 12 }}>

            {/* Left: Practice Level */}
            <div style={{ ...CARD, padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                  Practice Level
                </span>
              </div>
              <div style={{ fontSize: 10, color: C.muted, marginBottom: 10, fontFamily: HDG_FONT, letterSpacing: '0.04em' }}>
                Overall practice grade · 1 Reset · 3 Up and Down · 5 Championship standard
              </div>

              <LevelChart sessions={practiceSessions} />

              {/* Team record tiles */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
                {[
                  { label: 'TEAM GARNET', borderColor: C.brand, w: garnetW, l: garnetL },
                  { label: 'TEAM GREY',   borderColor: C.muted,  w: greyW,   l: greyL  },
                ].map(({ label, borderColor, w, l }) => {
                  const isGrey = label.includes('GREY')
                  const streakLabel = streakN > 0
                    ? (isGrey === streakIsGreyW ? `W${streakN}` : `L${streakN}`)
                    : '—'
                  return (
                  <div key={label} style={{ ...CARD, borderLeft: `3px solid ${borderColor}`, padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.1em', color: borderColor, textTransform: 'uppercase', marginBottom: 2 }}>{label}</div>
                      <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 28, color: C.text, lineHeight: 1 }}>{w}-{l}</div>
                    </div>
                    <div style={{
                      fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700,
                      background: '#1F2937', color: '#fff',
                      padding: '2px 7px', borderRadius: 3, letterSpacing: '0.04em',
                    }}>
                      {streakLabel}
                    </div>
                  </div>
                  )
                })}
              </div>

              {/* Season Calendar */}
              <div style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <span style={{ fontFamily: HDG_FONT, fontSize: 9, letterSpacing: '0.12em', color: C.muted, textTransform: 'uppercase' }}>
                    Season Calendar · Since {sinceLabel}
                  </span>
                  <span style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 16, color: C.brand }}>
                    {count} practices so far
                  </span>
                </div>
                {/* Color bar */}
                <div style={{ display: 'flex', height: 10, borderRadius: 3, overflow: 'hidden', gap: 1 }}>
                  {chronoPractices.map((s, i) => (
                    <div key={i} style={{ flex: 1, background: typeColor(s.practiceType) }} title={s.sessionName} />
                  ))}
                </div>
                {/* Legend */}
                <div style={{ display: 'flex', gap: 16, marginTop: 8, flexWrap: 'wrap' }}>
                  {[
                    { color: '#DC2626', label: 'High intensity', n: calendarCounts.red,    tag: 'RED' },
                    { color: '#D97706', label: 'Moderate',       n: calendarCounts.yellow, tag: 'YELLOW' },
                    { color: '#16A34A', label: 'Off days',       n: calendarCounts.green,  tag: 'GREEN' },
                    { color: '#374151', label: 'Game days',      n: calendarCounts.dark,   tag: 'SHOOTAROUND' },
                  ].map(({ color, label, n, tag }) => n > 0 ? (
                    <div key={tag} style={{ display: 'flex', alignItems: 'flex-start', gap: 5 }}>
                      <div style={{ width: 10, height: 10, background: color, borderRadius: 2, marginTop: 1, flexShrink: 0 }} />
                      <div>
                        <div style={{ fontFamily: HDG_FONT, fontSize: 9, color, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{tag}</div>
                        <div style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 20, color: C.text, lineHeight: 1 }}>{n}</div>
                        <div style={{ fontSize: 9, color: C.muted }}>{label}</div>
                      </div>
                    </div>
                  ) : null)}
                </div>
              </div>

              {/* ── Four Factors ── */}
              <div style={{ marginTop: 20 }}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                  Four Factors
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {/* OFF — computed from practice scrimmage data */}
                  <div style={{ background: C.phaseBg, borderRadius: 4, padding: '10px 12px' }}>
                    <div style={{ fontFamily: HDG_FONT, fontSize: 9, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>OFF</div>
                    {([
                      {
                        label: 'eFG%',    note: 'target 55%',
                        val: sumFGA > 0 ? pct(offEfg) : '—',
                        good: offEfg >= 0.55,
                        trendVal: efgLast5 - efgSeason, hiGood: true,
                      },
                      {
                        label: 'TOV%',    note: 'target <16%',
                        val: sumFGA > 0 ? pct(offTovPct) : '—',
                        good: offTovPct < 0.16,
                        trendVal: offTovPct - l5TovPct, hiGood: true,
                      },
                      {
                        label: 'OREB%',   note: 'target 33%',
                        val: (sumOreb + sumDreb) > 0 ? pct(offOrebPct) : '—',
                        good: offOrebPct >= 0.33,
                        trendVal: l5OrebPct - offOrebPct, hiGood: true,
                      },
                      {
                        label: 'FT Rate', note: 'FTA/FGA',
                        val: sumFGA > 0 ? offFtRate.toFixed(2) : '—',
                        good: offFtRate >= 0.35,
                        trendVal: l5FtRate - offFtRate, hiGood: true,
                      },
                    ] as { label: string; note: string; val: string; good: boolean; trendVal: number; hiGood: boolean }[]).map(f => {
                      const threshold = 0.005
                      const trend = f.trendVal > threshold ? 'up' : f.trendVal < -threshold ? 'down' : 'same'
                      const arrowGood = trend === 'up' ? f.hiGood : !f.hiGood
                      return (
                        <div key={f.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: `1px solid ${C.border}`, padding: '5px 0' }}>
                          <div>
                            <span style={{ fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700, color: C.text }}>{f.label}</span>
                            <span style={{ fontSize: 9, color: C.muted, marginLeft: 6 }}>{f.note}</span>
                          </div>
                          <span style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 18, color: f.val === '—' ? C.muted : f.good ? '#16A34A' : '#DC2626' }}>
                            {f.val}
                            {f.val !== '—' && trend !== 'same' && (
                              <span style={{ fontSize: 11, marginLeft: 2, color: arrowGood ? '#16A34A' : '#DC2626' }}>
                                {trend === 'up' ? '▲' : '▼'}
                              </span>
                            )}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  {/* DEF — requires opponent game data */}
                  <div style={{ background: C.phaseBg, borderRadius: 4, padding: '10px 12px' }}>
                    <div style={{ fontFamily: HDG_FONT, fontSize: 9, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>DEF</div>
                    {['Opp eFG%', 'Opp TOV%', 'DREB%', 'Opp FT Rate'].map((label, i) => (
                      <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: `1px solid ${C.border}`, padding: '5px 0' }}>
                        <div>
                          <span style={{ fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700, color: C.text }}>{label}</span>
                          <span style={{ fontSize: 9, color: C.muted, marginLeft: 6 }}>{['target <46%','target >18%','target 70%','Opp FTA/FGA'][i]}</span>
                        </div>
                        <span style={{ fontFamily: NUM_FONT, fontWeight: 900, fontSize: 18, color: C.muted }}>—</span>
                      </div>
                    ))}
                    <div style={{ marginTop: 8, fontSize: 9, fontFamily: HDG_FONT, color: C.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                      LOG GAME STATS TO UNLOCK
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Baylor / 90-sec / FT Drills ── */}
              <div style={{ marginTop: 16 }}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                  Drill Stats · Season Avg
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>

                  {/* Baylor — bay field, target 75 */}
                  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px' }}>
                    <div style={{ fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700, color: C.sub, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>Baylor</div>
                    {bayRows.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                        <DrillStat label="Avg Makes" value={fmt(bayAvg, 1)}          trend={bayTrend}  good={bayAvg >= 75} />
                        <DrillStat label="Target"    value="75"                       trend="same" />
                        <DrillStat label="Make%"     value={pct(bayAvg / 75)}         trend="same"      good={bayAvg / 75 >= 0.75} />
                        <DrillStat label="Best"      value={String(bayBest)}          trend="same" />
                      </div>
                    ) : (
                      <div style={{ fontSize: 11, color: C.muted, fontFamily: HDG_FONT, letterSpacing: '0.06em' }}>NO DATA YET · LOG BAY COLUMN</div>
                    )}
                  </div>

                  {/* 90-Second — ninetyS field, target 20 */}
                  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px' }}>
                    <div style={{ fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700, color: C.sub, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>90-Second Drill</div>
                    {ninetyRows.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                        <DrillStat label="Avg Makes" value={fmt(nsAvg, 1)}           trend={nsTrend}   good={nsAvg >= 20} />
                        <DrillStat label="Target"    value="20"                       trend="same" />
                        <DrillStat label="Make%"     value={pct(nsAvg / 20)}          trend="same"      good={nsAvg / 20 >= 0.75} />
                        <DrillStat label="Best"      value={String(nsBest)}           trend="same" />
                      </div>
                    ) : (
                      <div style={{ fontSize: 11, color: C.muted, fontFamily: HDG_FONT, letterSpacing: '0.06em' }}>NO DATA YET · LOG NINETY_S COLUMN</div>
                    )}
                  </div>

                  {/* FT Drill — ftm/fta fields */}
                  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px' }}>
                    <div style={{ fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700, color: C.sub, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>FT Drill</div>
                    {ftRows.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                        <DrillStat label="Team FT%"  value={pct(teamFtPct)}           trend={ftTrend}   good={teamFtPct >= 0.70} />
                        <DrillStat label="Avg Makes" value={fmt(ftAvgMakes, 1)}       trend="same" />
                        <DrillStat label="Avg Att"   value={fmt(ftAvgAtt, 1)}         trend="same" />
                        <DrillStat label="Clutch FT" value={vftAtt > 0 ? pct(vftPct) : '—'} trend="same" good={vftAtt > 0 ? vftPct >= 0.70 : undefined} />
                      </div>
                    ) : (
                      <div style={{ fontSize: 11, color: C.muted, fontFamily: HDG_FONT, letterSpacing: '0.06em' }}>NO DATA YET · LOG FTM/FTA</div>
                    )}
                  </div>

                  {/* Thespian — nftm field (non-live FT, target 20) */}
                  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px' }}>
                    <div style={{ fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700, color: C.sub, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>Thespian</div>
                    {nftmRows.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                        <DrillStat label="Avg Makes" value={fmt(nftmAvg, 1)}         trend={nftmTrend} good={nftmAvg >= 20} />
                        <DrillStat label="Target"    value="20"                       trend="same" />
                        <DrillStat label="Make%"     value={pct(nftmAvg / 20)}        trend="same"      good={nftmAvg / 20 >= 0.75} />
                        <DrillStat label="Best"      value={String(nftmBest)}         trend="same" />
                      </div>
                    ) : (
                      <div style={{ fontSize: 11, color: C.muted, fontFamily: HDG_FONT, letterSpacing: '0.06em' }}>NO DATA YET · LOG NFTM COLUMN</div>
                    )}
                  </div>

                  {/* Transition Shooting — t3fgm/t3fga fields */}
                  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 4, padding: '10px 12px' }}>
                    <div style={{ fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700, color: C.sub, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>Transition Shooting</div>
                    {t3Rows.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                        <DrillStat label="Avg 3FGM"  value={fmt(t3AvgMakes, 1)}  trend="same" />
                        <DrillStat label="Avg 3FGA"  value={fmt(t3AvgAtt, 1)}    trend="same" />
                        <DrillStat label="3FG%"      value={pct(t3Pct)}          trend={t3Trend}   good={t3Pct >= 0.33} />
                        <DrillStat label="TO/Player" value={fmt(toPerRow, 1)}     trend="same" />
                      </div>
                    ) : (
                      <div style={{ fontSize: 11, color: C.muted, fontFamily: HDG_FONT, letterSpacing: '0.06em' }}>NO DATA YET · LOG T3FGM/T3FGA</div>
                    )}
                  </div>

                </div>
              </div>

            </div>

            {/* Right: Shot Chart + Practice Plan + Shooting Breakdown */}
            <div style={{ ...CARD, padding: '14px 16px' }}>
              <HexShotChart />
              <PracticePlanToday />

              {/* ── Shooting Breakdown ── */}
              <div style={{ marginTop: 16 }}>
                <div style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.brand, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                  Shooting Breakdown · Season
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {[
                    { label: 'Rim / Layups',    made: 198, att: 312, pct: 0.635, color: '#16A34A' },
                    { label: 'Mid-range',        made: 87,  att: 221, pct: 0.394, color: '#D97706' },
                    { label: 'Corner 3',         made: 54,  att: 138, pct: 0.391, color: '#D97706' },
                    { label: 'Wing 3',           made: 61,  att: 182, pct: 0.335, color: '#DC2626' },
                    { label: 'Top of Key',       made: 38,  att: 118, pct: 0.322, color: '#DC2626' },
                    { label: 'Free Throws',      made: 142, att: 196, pct: 0.724, color: '#16A34A' },
                  ].map(z => (
                    <div key={z.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 3 }}>
                        <span style={{ fontFamily: HDG_FONT, fontSize: 11, color: C.text }}>{z.label}</span>
                        <span style={{ fontFamily: NUM_FONT, fontWeight: 700, fontSize: 14, color: z.color }}>
                          {Math.round(z.pct * 100)}% <span style={{ fontSize: 10, color: C.muted, fontWeight: 400 }}>{z.made}/{z.att}</span>
                        </span>
                      </div>
                      <div style={{ height: 5, background: C.phaseBg, borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${z.pct * 100}%`, background: z.color, borderRadius: 2 }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 8, fontSize: 9, fontFamily: HDG_FONT, color: C.muted, letterSpacing: '0.08em', textTransform: 'uppercase', textAlign: 'right' }}>
                  SAMPLE DATA · REAL SHOT LOCATIONS COMING
                </div>
              </div>
            </div>
          </div>

          {/* ── Season Player Stats Table ── */}
          <div style={{ ...CARD, padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontFamily: HDG_FONT, fontSize: 15, fontWeight: 700, color: C.brand, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Season Player Stats
              </span>
              <span style={{ fontSize: 10, color: C.muted }}>
                Click a player to see sessions · tap a column to sort · sorted by {sortCol.toUpperCase()}
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
                <thead>
                  <tr>
                    <th style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase',
                                 padding: '0 10px 6px 0', textAlign: 'left', borderBottom: `2px solid ${C.border}`, letterSpacing: '0.08em' }}>#</th>
                    <SortTH col="name" label="Player" />
                    <SortTH col="wl"   label="W-L" />
                    <SortTH col="efg"  label="EFG%" right />
                    <SortTH col="fg3"  label="3FG%" right />
                    <SortTH col="ft"   label="FT%"  right />
                    <SortTH col="ts"   label="TS%"  right />
                    <SortTH col="pps"  label="PPS"  right />
                    <SortTH col="top"  label="TO/P" right />
                    <SortTH col="rep"  label="REB/P" right />
                    <SortTH col="nftm" label="Clutch FT" right />
                    <SortTH col="per"  label="PER"  right />
                    <SortTH col="cp"   label="CP Total" right />
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map(r => {
                    const efg = rowEfg(r), fg3 = rowFg3(r), ft = rowFt(r), ts = rowTs(r)
                    const pps = rowPps(r), top = rowTop(r), rep = rowRep(r), per = rowPer(r)
                    const cp  = rowCp(r)
                    const tdS: React.CSSProperties = {
                      padding: '7px 10px 7px 0', borderBottom: `1px solid ${C.border}`,
                      fontSize: 12, color: C.text, textAlign: 'right',
                      fontFamily: NUM_FONT, fontWeight: 700,
                    }
                    return (
                      <tr key={r.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => setSelectedPlayer(r.id)}
                          onMouseEnter={e => e.currentTarget.style.background = C.phaseBg}
                          onMouseLeave={e => e.currentTarget.style.background = ''}>
                        <td style={{ ...tdS, textAlign: 'left', fontSize: 11, color: C.muted, fontWeight: 400, fontFamily: 'inherit' }}>{r.number}</td>
                        <td style={{ ...tdS, textAlign: 'left', color: C.brand, fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: 13 }}>{r.name}</td>
                        <td style={{ ...tdS, fontFamily: NUM_FONT }}>{r.wins}-{r.losses}</td>
                        <td style={tdS}>{fmtPct(efg)}</td>
                        <td style={tdS}>{fmtPct(fg3)}</td>
                        <td style={tdS}>{fmtPct(ft)}</td>
                        <td style={tdS}>{fmtPct(ts)}</td>
                        <td style={tdS}>{pps >= 0 ? fmt(pps, 2) : '—'}</td>
                        <td style={tdS}>{fmt(top, 1)}</td>
                        <td style={tdS}>{fmt(rep, 1)}</td>
                        <td style={tdS}>{r.vfta > 0 ? pct(r.vftm / r.vfta) : '—'}</td>
                        <td style={{ ...tdS, color: perColor(per) }}>{fmt(per, 1)}</td>
                        <td style={{ ...tdS, color: C.brand, fontWeight: 900 }}>{fmt(cp, 1)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {selected && (
        <SessionDetailModal session={selected} players={players} onClose={() => setSelected(null)} />
      )}

      {selectedPlayer && (
        <PlayerPracticeDetailModal
          playerId={selectedPlayer}
          players={players}
          practiceSessions={practiceSessions}
          onClose={() => setSelectedPlayer(null)}
        />
      )}

      {showAdd && (
        <AddPracticeSessionModal
          teamId={teamId}
          players={[...players.values()].filter(p => p.isActive).sort((a, b) => Number(a.number) - Number(b.number))}
          onSaved={() => { setShowAdd(false); reload() }}
          onClose={() => setShowAdd(false)}
        />
      )}
    </div>
  )
}

function EmptyState({ onAdd }: { onAdd?: () => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 240, gap: 12 }}>
      <span style={{ fontSize: 48, color: C.muted }}>📋</span>
      <p style={{ fontFamily: HDG_FONT, fontSize: 16, fontWeight: 700, color: C.text, margin: 0, letterSpacing: '0.04em' }}>NO PRACTICE STATS YET</p>
      <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>Enter a practice session to get started</p>
      {onAdd && (
        <button onClick={onAdd}
                style={{ marginTop: 8, padding: '10px 20px', borderRadius: 5, background: C.brand,
                         color: '#fff', border: 'none', cursor: 'pointer', fontFamily: HDG_FONT,
                         fontWeight: 700, letterSpacing: '0.06em', fontSize: 12 }}>
          + ENTER PRACTICE
        </button>
      )}
    </div>
  )
}

function PageLoading() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
      <div style={{ width: 32, height: 32, border: `2px solid ${C.brand}`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
    </div>
  )
}
