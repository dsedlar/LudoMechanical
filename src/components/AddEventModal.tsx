import { useState } from 'react'
import { supabase } from '../lib/supabase'
import type { CalendarEvent, EventType, EventIntensity } from '../types'
import { EVENT_TYPE_META, INTENSITY_META } from '../types'

const EVENT_TYPES: EventType[] = ['practice', 'game', 'workout', 'film', 'meeting', 'travel', 'other']
const INTENSITIES: EventIntensity[] = ['rest', 'low', 'medium', 'high', 'competition']

function localDatetimeToISO(val: string): string {
  if (!val) return ''
  return new Date(val).toISOString()
}

function isoToLocalDatetime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function isoToLocalDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function defaultStart(initialDate: Date): string {
  const d = new Date(initialDate)
  d.setHours(15, 0, 0, 0)
  return isoToLocalDatetime(d.toISOString())
}

function defaultEnd(start: string): string {
  if (!start) return ''
  const d = new Date(localDatetimeToISO(start))
  d.setHours(d.getHours() + 2)
  return isoToLocalDatetime(d.toISOString())
}

export default function AddEventModal({ teamId, initialDate, event, onSaved, onClose, onDelete }: {
  teamId: string
  initialDate: Date
  event?: CalendarEvent
  onSaved: () => void
  onClose: () => void
  onDelete?: () => void
}) {
  const isEditing = !!event

  const [title, setTitle]         = useState(event?.title ?? '')
  const [type, setType]           = useState<EventType>(event?.type ?? 'practice')
  const [intensity, setIntensity] = useState<EventIntensity>(event?.intensity ?? 'medium')
  const [isAllDay, setIsAllDay]   = useState(event?.isAllDay ?? false)
  const [hasEnd, setHasEnd]       = useState(!!event?.endDate)
  const [startVal, setStartVal]   = useState(
    event?.date ? (event.isAllDay ? isoToLocalDate(event.date) : isoToLocalDatetime(event.date)) : defaultStart(initialDate)
  )
  const [endVal, setEndVal]       = useState(
    event?.endDate ? (event.isAllDay ? isoToLocalDate(event.endDate) : isoToLocalDatetime(event.endDate)) : ''
  )
  const [location, setLocation]   = useState(event?.location ?? '')
  const [streamURL, setStreamURL] = useState(event?.streamURL ?? '')
  const [notes, setNotes]         = useState(event?.description ?? '')
  const [isSaving, setIsSaving]   = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [error, setError]         = useState('')

  function handleTypeChange(t: EventType) {
    setType(t)
    setIntensity(EVENT_TYPE_META[t].defaultIntensity)
    if (!title) setTitle(EVENT_TYPE_META[t].label)
  }

  async function handleSave() {
    if (!title.trim()) return
    setError(''); setIsSaving(true)
    try {
      const dateISO    = localDatetimeToISO(startVal)
      const endDateISO = hasEnd && endVal ? localDatetimeToISO(endVal) : null

      const payload = {
        team_id:     teamId,
        title:       title.trim(),
        date:        dateISO,
        end_date:    endDateISO,
        is_all_day:  isAllDay,
        type,
        intensity,
        description: notes.trim() || null,
        location:    location.trim() || null,
        stream_url:  (type === 'game' && streamURL.trim()) ? streamURL.trim() : null,
      }

      if (event?.id) {
        const { error: sbErr } = await supabase.from('calendar_events').update(payload).eq('id', event.id)
        if (sbErr) throw sbErr
      } else {
        const { error: sbErr } = await supabase.from('calendar_events').insert(payload)
        if (sbErr) throw sbErr
      }
      onSaved()
    } catch (e: any) {
      setError(e.message ?? 'Save failed')
      setIsSaving(false)
    }
  }

  async function handleDelete() {
    if (!event?.id) return
    setIsDeleting(true)
    try {
      const { error: sbErr } = await supabase.from('calendar_events').delete().eq('id', event.id)
      if (sbErr) throw sbErr
      onDelete?.()
      onClose()
    } catch (e: any) {
      setError(e.message ?? 'Delete failed')
      setIsDeleting(false)
    }
  }

  const canSave = title.trim() && startVal && !isSaving

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
         style={{ background: 'rgba(0,0,0,0.80)' }}
         onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full sm:max-w-lg max-h-[94vh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden"
           style={{ background: 'var(--bg-card)' }}>

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b flex items-center justify-between"
             style={{ borderColor: '#0C1D34' }}>
          <h2 className="text-lg font-black text-white">{isEditing ? 'Edit Event' : 'New Event'}</h2>
          <button onClick={onClose} className="text-2xl leading-none" style={{ color: 'var(--text-dim)' }}>×</button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">

          {/* Title */}
          <FormSection label="EVENT TITLE">
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Practice, vs Woodberry Forest"
              className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
              style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}
            />
          </FormSection>

          {/* Type */}
          <FormSection label="EVENT TYPE">
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {EVENT_TYPES.map(t => {
                const meta = EVENT_TYPE_META[t]
                const sel  = type === t
                return (
                  <button key={t} onClick={() => handleTypeChange(t)}
                          className="py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                          style={{
                            background: sel ? '#B2000022' : 'var(--bg-raised)',
                            color: sel ? '#B20000' : 'var(--text-muted)',
                            border: `1px solid ${sel ? '#B20000' : '#132340'}`,
                          }}>
                    <span>{meta.icon}</span>
                    <span>{meta.label}</span>
                  </button>
                )
              })}
            </div>
          </FormSection>

          {/* Intensity */}
          <FormSection label="INTENSITY">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {INTENSITIES.map(lvl => {
                const meta = INTENSITY_META[lvl]
                const sel  = intensity === lvl
                return (
                  <button key={lvl} onClick={() => setIntensity(lvl)}
                          className="py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2"
                          style={{
                            background: sel ? meta.colorHex + '33' : 'var(--bg-raised)',
                            color: sel ? meta.colorHex : 'var(--text-muted)',
                            border: `1.5px solid ${sel ? meta.colorHex : 'transparent'}`,
                          }}>
                    <span className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ background: meta.colorHex }} />
                    {meta.shortLabel}
                  </button>
                )
              })}
            </div>
          </FormSection>

          {/* Date & Time */}
          <FormSection label="DATE & TIME">
            <div className="rounded-xl p-3 space-y-3" style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}>
              {/* All Day toggle */}
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-semibold text-white">All Day</span>
                <div onClick={() => { setIsAllDay(v => !v); if (!isAllDay) setHasEnd(true) }}
                     className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
                     style={{ background: isAllDay ? '#B20000' : '#132340' }}>
                  <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
                       style={{ transform: isAllDay ? 'translateX(22px)' : 'translateX(2px)' }} />
                </div>
              </label>
              <div style={{ borderTop: '1px solid #132340' }} />

              {/* Start */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-white">Start</span>
                <input
                  type={isAllDay ? 'date' : 'datetime-local'}
                  value={startVal}
                  onChange={e => setStartVal(e.target.value)}
                  className="text-sm text-white bg-transparent outline-none"
                  style={{ colorScheme: 'dark' }}
                />
              </div>

              {/* Has End toggle (non-all-day) */}
              {!isAllDay && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Has end time</span>
                  <div onClick={() => setHasEnd(v => !v)}
                       className="relative w-9 h-5 rounded-full cursor-pointer"
                       style={{ background: hasEnd ? '#B20000' : '#132340' }}>
                    <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform"
                         style={{ transform: hasEnd ? 'translateX(18px)' : 'translateX(2px)' }} />
                  </div>
                </label>
              )}

              {/* End */}
              {hasEnd && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-white">End</span>
                  <input
                    type={isAllDay ? 'date' : 'datetime-local'}
                    value={endVal || (hasEnd && !endVal ? defaultEnd(startVal) : '')}
                    onChange={e => setEndVal(e.target.value)}
                    className="text-sm text-white bg-transparent outline-none"
                    style={{ colorScheme: 'dark' }}
                  />
                </div>
              )}
            </div>
          </FormSection>

          {/* Location */}
          <FormSection label="LOCATION (OPTIONAL)">
            <input
              type="text"
              value={location}
              onChange={e => setLocation(e.target.value)}
              placeholder="Gym, arena, address…"
              className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
              style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}
            />
          </FormSection>

          {/* Stream URL (games only) */}
          {type === 'game' && (
            <FormSection label="LIVE STREAM (OPTIONAL)">
              <input
                type="url"
                value={streamURL}
                onChange={e => setStreamURL(e.target.value)}
                placeholder="https://youtube.com/live/…"
                className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none"
                style={{ background: 'var(--bg-raised)', border: `1px solid ${streamURL ? '#B2000066' : '#0C1D34'}` }}
              />
              {streamURL && (
                <p className="text-xs mt-1" style={{ color: '#34D399' }}>
                  🔔 Stream link will be included in reminders
                </p>
              )}
            </FormSection>
          )}

          {/* Notes */}
          <FormSection label="NOTES (OPTIONAL)">
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Additional details…"
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl text-sm text-white outline-none resize-none"
              style={{ background: 'var(--bg-raised)', border: '1px solid #0C1D34' }}
            />
          </FormSection>

          {error && <p className="text-sm text-center" style={{ color: '#EF4444' }}>{error}</p>}

          {/* Delete (edit only) */}
          {isEditing && onDelete && !showDeleteConfirm && (
            <button onClick={() => setShowDeleteConfirm(true)}
                    className="w-full py-3 rounded-xl text-sm font-bold"
                    style={{ color: '#EF4444', border: '1px solid #EF444433' }}>
              Delete Event
            </button>
          )}
          {showDeleteConfirm && (
            <div className="rounded-xl p-4 space-y-3" style={{ background: '#EF44441A', border: '1px solid #EF4444' }}>
              <p className="text-sm font-semibold text-white text-center">Delete "{event?.title}"?</p>
              <div className="flex gap-2">
                <button onClick={() => setShowDeleteConfirm(false)}
                        className="flex-1 py-2 rounded-lg text-sm font-bold"
                        style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
                <button onClick={handleDelete} disabled={isDeleting}
                        className="flex-1 py-2 rounded-lg text-sm font-bold text-white"
                        style={{ background: '#EF4444', opacity: isDeleting ? 0.5 : 1 }}>
                  {isDeleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t flex gap-3" style={{ borderColor: '#0C1D34' }}>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-bold"
                  style={{ background: 'var(--bg-raised)', color: 'var(--text-muted)' }}>Cancel</button>
          <button onClick={handleSave} disabled={!canSave}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white"
                  style={{ background: canSave ? '#B20000' : '#132340' }}>
            {isSaving ? 'Saving…' : isEditing ? 'Save Changes' : 'Add Event'}
          </button>
        </div>
      </div>
    </div>
  )
}

function FormSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-dim)' }}>{label}</p>
      {children}
    </div>
  )
}
