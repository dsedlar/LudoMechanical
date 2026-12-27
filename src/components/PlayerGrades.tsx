import { useState } from 'react'
import type { GradeRecord } from '../hooks/useTeamGrades'
import { START_AVERAGE, PLAY_AVERAGE } from '../lib/gradebook'
import { shortDay } from '../lib/strength'
import { C, HDG, card, title, small } from './PlayerOverview'
import { Arrow, Tile, Table, tiles, pill } from './PlayerStrength'
import { Change } from './Metric'
import TrendChart from './TrendChart'

const RATING = { good: '#059669', close: '#D97706', off: '#B20000' }
const rate = (grade: number) => (grade >= START_AVERAGE ? RATING.good : grade >= PLAY_AVERAGE ? RATING.close : RATING.off)

/** A player's grade checks, oldest first in `records`. */
export default function PlayerGrades({ records, rank }: { records: GradeRecord[]; rank?: { rank: number; total: number } | null }) {
  const [measure, setMeasure] = useState('Average')
  if (!records.length) return <div style={card}><p style={small}>No grades uploaded for this player.</p></div>

  const now = records[records.length - 1]
  const before = records[records.length - 2]
  const first = records[0]
  const courses = [...now.courses].sort((a, b) => a.grade - b.grade)
  const gradeIn = (r: GradeRecord | undefined, course: string) => r?.courses.find(c => c.course === course)?.grade
  const status = now.gradePct >= START_AVERAGE ? 'Can start' : now.gradePct >= PLAY_AVERAGE ? 'Play only' : 'Ineligible'
  const margin = now.gradePct - START_AVERAGE
  const count = (min: number, max = Infinity) => courses.filter(c => c.grade >= min && c.grade < max).length
  const low = courses[0], high = courses[courses.length - 1]

  const series = measure === 'Average' ? records.map(r => ({ r, v: r.gradePct as number | undefined }))
    : measure === 'GPA' ? records.map(r => ({ r, v: r.gpa as number | undefined }))
    : records.map(r => ({ r, v: gradeIn(r, measure) }))
  const points = series.flatMap(({ r, v }) => (v == null ? [] : [{ label: shortDay(r.importDate), value: v }]))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ borderBottom: `1px solid ${C.brand}`, paddingBottom: 8 }}>
        <div style={{ fontSize: 10, letterSpacing: '0.18em', color: C.sub }}>GRADE CHECK {shortDay(now.importDate).toUpperCase()} · {records.length} CHECK{records.length === 1 ? '' : 'S'}</div>
        <div style={{ fontFamily: HDG, fontWeight: 700, fontSize: 'clamp(30px, 4.5vw, 46px)', color: C.brand, lineHeight: 1.1 }}>CLASSROOM</div>
        <div style={{ ...small, marginTop: 4 }}>
          <span style={{ color: RATING.good, fontWeight: 700 }}>{START_AVERAGE} and up: start</span> · <span style={{ color: RATING.close, fontWeight: 700 }}>{PLAY_AVERAGE}–{START_AVERAGE - 1}: play only</span> · <span style={{ color: RATING.off, fontWeight: 700 }}>below {PLAY_AVERAGE}</span>. Arrows show the change since the previous check.
        </div>
      </div>

      <div style={tiles}>
        <Tile label="Average" value={now.gradePct.toFixed(1)} color={rate(now.gradePct)} arrow={<Arrow now={now.gradePct} before={before?.gradePct} />} note={`Goal ${START_AVERAGE} to start`} />
        <Tile label="GPA" value={now.gpa.toFixed(2)} color={rate(now.gradePct)} arrow={<Arrow now={now.gpa} before={before?.gpa} />} note="4.0 scale" />
        <Tile label="Status" value={status} color={rate(now.gradePct)} note={margin >= 0 ? `${margin.toFixed(1)} above the start line` : `${(-margin).toFixed(1)} below the start line`} />
        {rank && <Tile label="Varsity rank" value={`${rank.rank} of ${rank.total}`} note="By grade average" />}
        {high && <Tile label="Best course" value={String(high.grade)} color={rate(high.grade)} arrow={<Arrow now={high.grade} before={gradeIn(before, high.course)} />} note={high.course} />}
        {low && <Tile label="Lowest course" value={String(low.grade)} color={rate(low.grade)} arrow={<Arrow now={low.grade} before={gradeIn(before, low.course)} />} note={low.course} />}
      </div>

      {courses.length > 0 && (
        <div style={card}>
          <div style={title}>Courses</div>
          <div style={{ ...small, marginBottom: 10 }}>
            Lowest first · {count(90)} at 90 or above · {count(START_AVERAGE, 90)} between {START_AVERAGE} and 89 · {count(0, START_AVERAGE)} under {START_AVERAGE}
          </div>
          {courses.map(c => {
            const start = gradeIn(first, c.course)
            return (
              <div key={c.course} style={{ padding: '8px 0', borderBottom: `1px solid ${C.border}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, marginBottom: 5 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>{c.course}</span>
                  {records.length > 1 && start != null && <span style={small}>since first<Change value={c.grade - start} digits={1} /></span>}
                  <Arrow now={c.grade} before={gradeIn(before, c.course)} />
                  <strong style={{ fontFamily: HDG, fontSize: 20, color: rate(c.grade), minWidth: 56, textAlign: 'right' }}>{c.grade}</strong>
                </div>
                {/* The tick marks the start line */}
                <div style={{ position: 'relative', height: 7, background: C.border }}>
                  <div style={{ height: '100%', width: `${Math.min(100, c.grade)}%`, background: rate(c.grade) }} />
                  <div style={{ position: 'absolute', top: -2, height: 11, width: 2, left: `${START_AVERAGE}%`, background: C.text }} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <div style={title}>Trend by grade check</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {['Average', 'GPA', ...now.courses.map(c => c.course)].map(m => <button key={m} onClick={() => setMeasure(m)} style={pill(measure === m)}>{m}</button>)}
          </div>
        </div>
        {points.length > 1 ? <TrendChart digits={measure === 'GPA' ? 2 : 1} height={170} points={points} />
          : <p style={small}>A trend appears after the second grade check.</p>}
      </div>

      <div style={card}>
        <div style={{ ...title, marginBottom: 10 }}>Grade check history</div>
        <Table heads={['Check', 'Average', 'GPA', ...now.courses.map(c => c.course)]}
          rows={[...records].reverse().map(r => [
            shortDay(r.importDate),
            <strong style={{ color: rate(r.gradePct) }}>{r.gradePct.toFixed(1)}</strong>,
            r.gpa.toFixed(2),
            ...now.courses.map(c => { const g = gradeIn(r, c.course); return g == null ? '—' : <span style={{ color: rate(g) }}>{g}</span> }),
          ])} />
      </div>
    </div>
  )
}
