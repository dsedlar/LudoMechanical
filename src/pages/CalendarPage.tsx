import { useState, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { canEditCalendar } from '../types'
import type { CalendarEvent, EventType, EventIntensity } from '../types'
import { EVENT_TYPE_META, INTENSITY_META } from '../types'
import { useTeamCalendar } from '../hooks/useTeamCalendar'
import AddEventModal from '../components/AddEventModal'

const TEAM_ID = 'ves-basketball'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS   = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December']

function formatTime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
}

function formatDateLong(iso: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() &&
         a.getMonth()    === b.getMonth()    &&
         a.getDate()     === b.getDate()
}

function uniqueIntensityDots(events: CalendarEvent[]): EventIntensity[] {
  const seen = new Set<EventIntensity>()
  const result: EventIntensity[] = []
  for (const e of events) {
    if (!seen.has(e.intensity)) { seen.add(e.intensity); result.push(e.intensity) }
  }
  return result
}

// ─── Day Cell ─────────────────────────────────────────────────────────────────
function DayCell({ date, isSelected, isToday, dayEvents, onClick }: {
  date: Date; isSelected: boolean; isToday: boolean; dayEvents: CalendarEvent[]; onClick: () => void
}) {
  const dots = uniqueIntensityDots(dayEvents)
  const isCurrentMonth = true // cells are always current month

  return (
    <button onClick={onClick}
            className="flex flex-col items-center gap-1 py-2 rounded transition-colors"
            style={{ background: isSelected ? '#B20000' : isToday ? '#B200001A' : 'transparent' }}>
      <span className="text-sm font-bold leading-none"
            style={{ color: isSelected ? '#fff' : isToday ? '#B20000' : isCurrentMonth ? 'var(--text)' : 'var(--text-dim)' }}>
        {date.getDate()}
      </span>
      {/* Intensity dots */}
      <div className="flex gap-0.5 h-2 items-center">
        {dots.slice(0, 3).map(lvl => (
          <span key={lvl} className="w-1.5 h-1.5 rounded-full"
                style={{ background: isSelected ? 'rgba(255,255,255,0.7)' : INTENSITY_META[lvl].dotColorHex }} />
        ))}
      </div>
    </button>
  )
}

// ─── Event Row ────────────────────────────────────────────────────────────────
function EventRow({ event, onClick }: { event: CalendarEvent; onClick: () => void }) {
  const typeMeta = EVENT_TYPE_META[event.type]
  const intMeta  = INTENSITY_META[event.intensity]

  return (
    <button onClick={onClick}
            className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:opacity-80"
            style={{ borderBottom: '1px solid var(--border)' }}>
      {/* Left intensity bar */}
      <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ background: intMeta.colorHex }} />

      {/* Type icon */}
      <div className="w-9 h-9 flex items-center justify-center rounded flex-shrink-0"
           style={{ background: intMeta.colorHex + '33' }}>
        <span className="text-base">{typeMeta.icon}</span>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{event.title}</p>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{typeMeta.label}</span>
          {!event.isAllDay && (
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>{formatTime(event.date)}</span>
          )}
          {event.location && (
            <span className="text-xs truncate" style={{ color: 'var(--text-dim)' }}>📍 {event.location}</span>
          )}
        </div>
      </div>

      <span style={{ color: '#4B5563' }}>›</span>
    </button>
  )
}

// ─── Event Detail Sheet ───────────────────────────────────────────────────────
function EventDetailSheet({ event, canEdit, onEdit, onClose }: {
  event: CalendarEvent; canEdit: boolean; onEdit: () => void; onClose: () => void
}) {
  const typeMeta = EVENT_TYPE_META[event.type]
  const intMeta  = INTENSITY_META[event.intensity]

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>

        {/* Hero */}
        <div className="px-5 py-6 relative" style={{ background: intMeta.colorHex + '33' }}>
          <button onClick={onClose}
                  className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full text-sm"
                  style={{ background: 'rgba(0,0,0,0.3)', color: '#fff' }}>×</button>
          <div className="w-14 h-14 flex items-center justify-center rounded mb-3"
               style={{ background: intMeta.colorHex + '55' }}>
            <span className="text-3xl">{typeMeta.icon}</span>
          </div>
          <h2 className="text-xl font-black" style={{ color: 'var(--text)' }}>{event.title}</h2>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                  style={{ background: intMeta.colorHex + '44', color: '#fff' }}>
              {typeMeta.label}
            </span>
            {event.isAllDay && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                    style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>All Day</span>
            )}
            <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                  style={{ background: intMeta.colorHex + '44', color: '#fff' }}>
              {intMeta.shortLabel}
            </span>
          </div>
        </div>

        {/* Detail rows */}
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          <DetailRow icon="📅">
            <span className="text-sm" style={{ color: 'var(--text)' }}>{formatDateLong(event.date)}</span>
          </DetailRow>

          {!event.isAllDay && (
            <DetailRow icon="🕐">
              <span className="text-sm" style={{ color: 'var(--text)' }}>
                {formatTime(event.date)}
                {event.endDate ? ` – ${formatTime(event.endDate)}` : ''}
              </span>
            </DetailRow>
          )}

          {event.location && (
            <DetailRow icon="📍">
              <span className="text-sm" style={{ color: 'var(--text)' }}>{event.location}</span>
            </DetailRow>
          )}

          {event.description && (
            <DetailRow icon="📝">
              <span className="text-sm" style={{ color: '#D1D5DB' }}>{event.description}</span>
            </DetailRow>
          )}

          {event.streamURL && (
            <DetailRow icon="📺">
              <a href={event.streamURL} target="_blank" rel="noopener noreferrer"
                 className="text-sm font-semibold" style={{ color: '#B20000' }}>
                Watch Live ↗
              </a>
            </DetailRow>
          )}
        </div>

        {/* Footer actions */}
        {canEdit && (
          <div className="px-5 py-4 border-t" style={{ borderColor: 'var(--border)' }}>
            <button onClick={onEdit}
                    className="w-full py-3 rounded text-sm font-bold text-white"
                    style={{ background: '#B20000' }}>
              Edit Event
            </button>
          </div>
        )}
        {!canEdit && <div className="pb-4" />}
      </div>
    </div>
  )
}

function DetailRow({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-5 py-3">
      <span className="text-base w-5 flex-shrink-0">{icon}</span>
      <div className="flex-1">{children}</div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function CalendarPage() {
  const { currentUser } = useAuth()
  const teamId   = currentUser?.teamId ?? TEAM_ID
  const role     = currentUser?.role ?? 'player'
  const canEdit  = canEditCalendar(role as any)

  const today = new Date()
  const [viewYear,  setViewYear]  = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [selectedDay, setSelectedDay] = useState<Date>(today)

  const { events, isLoading } = useTeamCalendar(teamId, viewYear, viewMonth)

  const [detailEvent, setDetailEvent] = useState<CalendarEvent | null>(null)
  const [editEvent,   setEditEvent]   = useState<CalendarEvent | null | undefined>(undefined) // undefined = closed, null = new
  const [addForDate,  setAddForDate]  = useState<Date>(today)

  // Build calendar grid
  const calendarCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1)
    const last  = new Date(viewYear, viewMonth + 1, 0)
    const cells: (Date | null)[] = []

    // Leading empty cells (Sunday = 0)
    for (let i = 0; i < first.getDay(); i++) cells.push(null)
    // Days in month
    for (let d = 1; d <= last.getDate(); d++) cells.push(new Date(viewYear, viewMonth, d))
    // Trailing empty cells
    while (cells.length % 7 !== 0) cells.push(null)

    return cells
  }, [viewYear, viewMonth])

  // Events grouped by date string "YYYY-MM-DD"
  const eventsByDay = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {}
    for (const e of events) {
      const key = e.date.slice(0, 10)
      map[key] = map[key] ?? []
      map[key].push(e)
    }
    return map
  }, [events])

  const selectedKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(selectedDay.getDate()).padStart(2, '0')}`
  const dayEvents   = eventsByDay[selectedKey] ?? []

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11) }
    else setViewMonth(m => m - 1)
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0) }
    else setViewMonth(m => m + 1)
  }

  function openAdd(date: Date) {
    setAddForDate(date)
    setEditEvent(null)
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4" style={{ background: 'var(--bg)', minHeight: '100vh', padding: '0 20px 24px', fontFamily: "'Instrument Sans', sans-serif" }}>

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 700, color: '#B20000', letterSpacing: '0.05em', textTransform: 'uppercase', margin: 0, paddingTop: 12 }}>CALENDAR</h1>
        {canEdit && (
          <button onClick={() => openAdd(selectedDay)}
                  className="px-4 py-2 rounded text-sm font-bold text-white flex items-center gap-2"
                  style={{ background: '#B20000' }}>
            <span>+</span> Add
          </button>
        )}
      </div>

      {/* Month nav */}
      <div className="rounded p-4 space-y-3" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
        <div className="flex items-center justify-between">
          <button onClick={prevMonth} className="w-9 h-9 flex items-center justify-center rounded-full text-lg font-bold"
                  style={{ color: 'var(--text-muted)', background: 'var(--bg-raised)' }}>‹</button>
          <span className="text-base font-black" style={{ color: 'var(--text)' }}>
            {MONTHS[viewMonth]} {viewYear}
          </span>
          <button onClick={nextMonth} className="w-9 h-9 flex items-center justify-center rounded-full text-lg font-bold"
                  style={{ color: 'var(--text-muted)', background: 'var(--bg-raised)' }}>›</button>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 text-center">
          {WEEKDAYS.map(w => (
            <span key={w} className="text-xs font-bold" style={{ color: 'var(--text-dim)' }}>{w}</span>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-y-1">
          {calendarCells.map((date, i) => {
            if (!date) return <div key={`empty-${i}`} />
            const key   = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
            const isSelected = sameDay(date, selectedDay)
            const isToday    = sameDay(date, today)
            const dayEvts    = eventsByDay[key] ?? []
            return (
              <DayCell
                key={key}
                date={date}
                isSelected={isSelected}
                isToday={isToday}
                dayEvents={dayEvts}
                onClick={() => setSelectedDay(date)}
              />
            )
          })}
        </div>
      </div>

      {/* Selected day events */}
      <div className="rounded overflow-hidden" style={{ border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
        {/* Day header */}
        <div className="flex items-center justify-between px-4 py-3"
             style={{ background: 'var(--bg-raised)', borderBottom: '1px solid var(--border)' }}>
          <div>
            <span className="text-sm font-bold" style={{ color: 'var(--text)' }}>{formatDateLong(selectedDay.toISOString())}</span>
            {dayEvents.length > 0 && (
              <span className="ml-2 text-xs" style={{ color: 'var(--text-dim)' }}>
                {dayEvents.length} event{dayEvents.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          {canEdit && (
            <button onClick={() => openAdd(selectedDay)}
                    className="text-xs font-bold px-3 py-1.5 rounded"
                    style={{ color: '#B20000', background: '#B200001A' }}>
              + Event
            </button>
          )}
        </div>

        {/* Event list */}
        <div style={{ background: 'var(--bg-card)' }}>
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-5 h-5 border-2 rounded-full animate-spin"
                   style={{ borderColor: '#B20000', borderTopColor: 'transparent' }} />
            </div>
          ) : dayEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <span className="text-3xl">📅</span>
              <p className="text-sm" style={{ color: 'var(--text-dim)' }}>No events this day</p>
              {canEdit && (
                <button onClick={() => openAdd(selectedDay)}
                        className="text-xs font-bold mt-1 px-4 py-2 rounded-full"
                        style={{ color: '#B20000', background: '#B200001A' }}>
                  Add an event
                </button>
              )}
            </div>
          ) : (
            dayEvents.map(e => (
              <EventRow key={e.id} event={e} onClick={() => setDetailEvent(e)} />
            ))
          )}
        </div>
      </div>

      {/* Upcoming events strip — next 7 days excluding today */}
      <UpcomingStrip events={events} today={today} selectedDay={selectedDay} onSelect={setSelectedDay} />

      {/* Detail sheet */}
      {detailEvent && (
        <EventDetailSheet
          event={detailEvent}
          canEdit={canEdit}
          onEdit={() => { setEditEvent(detailEvent); setDetailEvent(null) }}
          onClose={() => setDetailEvent(null)}
        />
      )}

      {/* Add / Edit modal */}
      {editEvent !== undefined && (
        <AddEventModal
          teamId={teamId}
          initialDate={editEvent ? new Date(editEvent.date) : addForDate}
          event={editEvent ?? undefined}
          onSaved={() => setEditEvent(undefined)}
          onClose={() => setEditEvent(undefined)}
          onDelete={() => setEditEvent(undefined)}
        />
      )}
    </div>
  )
}

// ─── Upcoming Strip ───────────────────────────────────────────────────────────
function UpcomingStrip({ events, today, selectedDay, onSelect }: {
  events: CalendarEvent[]
  today: Date
  selectedDay: Date
  onSelect: (d: Date) => void
}) {
  const upcoming = useMemo(() => {
    const cutoff = new Date(today)
    cutoff.setHours(0, 0, 0, 0)
    return events
      .filter(e => new Date(e.date) > cutoff)
      .slice(0, 5)
  }, [events, today])

  if (upcoming.length === 0) return null

  return (
    <div className="rounded overflow-hidden" style={{ border: '1px solid var(--border)', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
      <div className="px-4 py-3 border-b" style={{ background: 'var(--bg-raised)', borderColor: 'var(--border)' }}>
        <span className="text-sm font-bold" style={{ color: 'var(--text)' }}>Upcoming</span>
      </div>
      <div style={{ background: 'var(--bg-card)' }}>
        {upcoming.map(e => {
          const typeMeta = EVENT_TYPE_META[e.type]
          const intMeta  = INTENSITY_META[e.intensity]
          return (
            <button key={e.id} onClick={() => onSelect(new Date(e.date))}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:opacity-80"
                    style={{ borderBottom: '1px solid var(--border)' }}>
              <div className="w-1 self-stretch rounded-full flex-shrink-0 min-h-[36px]"
                   style={{ background: intMeta.colorHex }} />
              <div className="w-9 h-9 flex items-center justify-center rounded flex-shrink-0"
                   style={{ background: intMeta.colorHex + '33' }}>
                <span>{typeMeta.icon}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{e.title}</p>
                <p className="text-xs" style={{ color: 'var(--text-dim)' }}>
                  {new Date(e.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  {!e.isAllDay && ` · ${formatTime(e.date)}`}
                </p>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
