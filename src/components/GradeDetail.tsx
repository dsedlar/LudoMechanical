import { useEffect } from 'react'
import TrendChart from './TrendChart'
import type { GradeRecord } from '../hooks/useTeamGrades'
import { START_AVERAGE, PLAY_AVERAGE } from '../lib/gradebook'

const HDG = "'Oswald', sans-serif"
const NUM = "'Barlow Condensed', 'Oswald', sans-serif"
const head: React.CSSProperties = { fontFamily: HDG, fontSize: 9, color: '#9CA3AF', letterSpacing: '0.1em', marginBottom: 4 }

const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })
const color = (grade: number) => (grade < PLAY_AVERAGE ? '#B20000' : grade < START_AVERAGE ? '#B45309' : '#111827')

/** One person's courses and how their average has moved. `history` is oldest first. */
export default function GradeDetail({ history, onClose }: { history: GradeRecord[]; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const now = history[history.length - 1]
  const before = history[history.length - 2]
  const past = new Map(before?.courses.map(c => [c.course, c.grade]) ?? [])
  const courses = [...now.courses].sort((a, b) => a.grade - b.grade)

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()}
         style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-label={`Grades for ${now.playerName}`}
           style={{ background: '#fff', borderRadius: 6, width: '100%', maxWidth: 600, maxHeight: '90vh', overflowY: 'auto', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
          <div>
            <div style={head}>{now.squad.toUpperCase()} · GRADE CHECK {day(now.importDate)}</div>
            <div style={{ fontFamily: NUM, fontSize: 30, fontWeight: 900, color: '#B20000', textTransform: 'uppercase', lineHeight: 1 }}>{now.playerName}</div>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', fontSize: 22, color: '#9CA3AF', cursor: 'pointer' }}>×</button>
        </div>

        <div style={{ display: 'flex', gap: 28, marginBottom: 14 }}>
          {[['AVERAGE', now.gradePct.toFixed(2)], ['GPA', now.gpa.toFixed(2)]].map(([label, value]) => (
            <div key={label}>
              <div style={head}>{label}</div>
              <div style={{ fontFamily: NUM, fontSize: 28, fontWeight: 900, color: '#111827', lineHeight: 1 }}>{value}</div>
            </div>
          ))}
        </div>

        <div style={head}>COURSES · LOWEST FIRST</div>
        {courses.length === 0 && <p style={{ fontSize: 12, color: '#6B7280' }}>No course grades saved for this check.</p>}
        {courses.map(c => {
          const diff = past.has(c.course) ? c.grade - past.get(c.course)! : null
          return (
            <div key={c.course} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px solid #E8E3D8', fontSize: 12 }}>
              <span style={{ color: '#111827' }}>{c.course}</span>
              <span style={{ whiteSpace: 'nowrap', fontWeight: 700, color: color(c.grade) }}>
                {diff != null && Math.abs(diff) >= 0.05 && (
                  <span style={{ fontSize: 10, marginRight: 8, color: diff > 0 ? '#059669' : '#B20000' }}>{diff > 0 ? '▲' : '▼'} {Math.abs(diff).toFixed(1)}</span>
                )}
                {c.grade}
              </span>
            </div>
          )
        })}

        <div style={{ ...head, marginTop: 16 }}>AVERAGE BY GRADE CHECK</div>
        {history.length < 2
          ? <p style={{ fontSize: 12, color: '#6B7280' }}>A trend appears after the second grade check.</p>
          : <TrendChart digits={2} points={history.map(r => ({ label: day(r.importDate), value: r.gradePct }))} />}
      </div>
    </div>
  )
}
