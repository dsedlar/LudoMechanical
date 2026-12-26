import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { LibraryDoc, CardSlot } from '../hooks/useLibrary'

const HDG = "'Oswald', sans-serif"

const CARDS: { slot: CardSlot; eyebrow: string; title: string; text: string; action: string; style: React.CSSProperties; ink: string; soft: string; head: string }[] = [
  { slot: 'start', eyebrow: 'START HERE · EVERYONE', title: 'PROGRAM PHILOSOPHY', action: 'OPEN PDF',
    text: 'Our mission, the four core values and the #BeLikeMitch principle.',
    style: { background: '#B20000' }, ink: '#fff', soft: 'rgba(255,255,255,0.8)', head: '#fff' },
  { slot: 'required', eyebrow: 'REQUIRED THIS WEEK · PLAYERS', title: '2026-27 PLAYER AND PROGRAM PACKET', action: 'OPEN PACKET',
    text: 'Schedule, HUNT defense, offensive philosophy. Bring questions to The Huddle.',
    style: { background: '#8C0000' }, ink: '#fff', soft: 'rgba(255,255,255,0.8)', head: '#fff' },
  { slot: 'latest', eyebrow: 'LATEST ISSUE · FAMILIES', title: 'THE LUDO MECHANICAL MINUTE', action: 'READ ISSUE',
    text: 'Weekly newsletter, published Sundays at 8 PM.',
    style: { background: '#EDE8DB', border: '1px solid #E8E3D8' }, ink: '#B20000', soft: '#6B7280', head: '#B20000' },
]

/** The three large cards. Coaches pick which uploaded document each one opens. */
export default function FeaturedDocs({ docs, canManage, onOpen, onFeature }: {
  docs: LibraryDoc[]
  canManage: boolean
  onOpen: (doc: LibraryDoc) => Promise<void>
  onFeature: (slot: CardSlot, id: string) => void
}) {
  const required = docs.find(d => d.featured === 'required')
  const [count, setCount] = useState<{ opened: number; total: number } | null>(null)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let stale = false
    setCount(null)
    if (required) supabase.rpc('document_open_count', { doc: required.id })
      .then(({ data }) => { if (!stale) setCount(data?.[0] ?? null) })
    return () => { stale = true }
  }, [required?.id, refresh])

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16, marginBottom: 24 }}>
      {CARDS.map(card => {
        const doc = docs.find(d => d.featured === card.slot)
        const opened = card.slot === 'required' ? count?.opened ?? 0 : 0
        const total = card.slot === 'required' ? count?.total ?? 0 : 0
        return (
          <div key={card.slot} style={{ ...card.style, borderRadius: 5, padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p style={{ fontFamily: HDG, fontSize: 9, color: card.soft, letterSpacing: '0.1em', margin: 0 }}>{card.eyebrow}</p>
            <p style={{ fontFamily: HDG, fontWeight: 700, fontSize: 22, color: card.head, textTransform: 'uppercase', margin: 0, lineHeight: 1.1 }}>{doc?.title ?? card.title}</p>
            <p style={{ fontSize: 12, color: card.soft, margin: 0 }}>{doc?.description || card.text}</p>
            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {card.slot === 'required' && doc && total > 0 && (
                <div>
                  <p style={{ fontFamily: HDG, fontWeight: 700, fontSize: 13, color: card.ink, margin: '0 0 6px' }}>{opened} of {total} opened</p>
                  <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.2)' }}>
                    <div style={{ width: `${opened / total * 100}%`, height: '100%', background: 'rgba(255,255,255,0.8)', borderRadius: 2 }} />
                  </div>
                </div>
              )}
              {doc ? (
                <button onClick={() => onOpen(doc).then(() => setTimeout(() => setRefresh(n => n + 1), 800))}
                        style={{ alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: HDG, fontWeight: 700, fontSize: 11, color: card.ink, textDecoration: 'underline' }}>
                  {card.action}
                </button>
              ) : (
                <span style={{ fontFamily: HDG, fontSize: 11, color: card.soft }}>NOT POSTED YET</span>
              )}
              {canManage && (
                <select value={doc?.id ?? ''} onChange={e => onFeature(card.slot, e.target.value)} aria-label={`Document for ${card.eyebrow}`}
                        style={{ fontSize: 11, padding: '4px 6px', borderRadius: 3, border: '1px solid #E8E3D8', background: '#fff', color: '#111827', maxWidth: '100%' }}>
                  <option value="">Choose a document…</option>
                  {docs.map(d => <option key={d.id} value={d.id}>{d.title} ({d.audience})</option>)}
                </select>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
