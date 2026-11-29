import { useState, useMemo } from 'react'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  phaseBg: '#EDE8DB', text: '#111827', sub: '#6B7280', muted: '#9CA3AF', dark: '#181818'
}
const HDG_FONT = "'Oswald', sans-serif"

interface Doc {
  id: number
  category: 'Program' | 'Playbook' | 'Development' | 'Analytics' | 'Game Prep' | 'Families' | 'Staff'
  format: 'PDF' | 'Scout' | 'Template' | 'Newsletter'
  title: string
  description: string
  audience: 'Everyone' | 'Players' | 'Families' | 'Staff only'
  author: string
  date: string
}

const DOCS: Doc[] = [
  { id: 1,  category: 'Program',     format: 'PDF',        title: 'PROGRAM PHILOSOPHY',            description: 'Our mission, core values and #BeLikeMitch.',                   audience: 'Everyone',   author: 'Coach Sedlar',       date: 'Nov 14' },
  { id: 2,  category: 'Program',     format: 'PDF',        title: 'SEASON PHASES',                 description: 'Four phases, twelve months, one standard.',                    audience: 'Everyone',   author: 'Coach Sedlar',       date: 'Nov 14' },
  { id: 3,  category: 'Program',     format: 'PDF',        title: 'THE HUDDLE',                    description: 'Weekly program session: talk, stretch, Daily Vitamins.',       audience: 'Players',    author: 'Coach Sedlar',       date: 'Nov 14' },
  { id: 4,  category: 'Program',     format: 'PDF',        title: 'OPEN GYM RULES',                description: 'Expectations for every open gym.',                            audience: 'Players',    author: 'Coach Sedlar',       date: 'Nov 14' },
  { id: 5,  category: 'Playbook',    format: 'PDF',        title: 'THE HUNT 2026',                 description: 'HUNT Mentality: Wolves, Hawks, Bears and Kills.',              audience: 'Players',    author: 'Coach Landis',       date: 'Nov 14' },
  { id: 6,  category: 'Playbook',    format: 'PDF',        title: 'OFFENSIVE PHILOSOPHY 2026-27',  description: 'Positionless five-out: Break, Actions, Set Plays.',            audience: 'Players',    author: 'Coach Llewellyn',    date: 'Nov 24' },
  { id: 7,  category: 'Development', format: 'PDF',        title: 'SKILL SESSION BUILDING BLOCKS', description: 'How AM skill sessions are built.',                            audience: 'Players',    author: 'Coach Harris',       date: 'Nov 14' },
  { id: 8,  category: 'Development', format: 'PDF',        title: 'LUDO MECHANICAL JOURNAL',       description: 'Reflect, think and dream. Bring it to every Huddle.',         audience: 'Players',    author: 'Coach Sedlar',       date: 'Nov 14' },
  { id: 9,  category: 'Analytics',   format: 'PDF',        title: 'CASPER POINTS',                 description: 'Effort plays we count, in honor of Coach Mitch Casper.',      audience: 'Everyone',   author: 'Coach Darnell',      date: 'Nov 14' },
  { id: 10, category: 'Analytics',   format: 'PDF',        title: 'EFFICIENCY STATS RANGES',       description: 'PPS, TS% and A/TO performance levels.',                       audience: 'Players',    author: 'Coach Darnell',      date: 'Jan 13' },
  { id: 11, category: 'Analytics',   format: 'PDF',        title: 'PRACTICE EVALUATION SCALE',     description: 'What a 1 to 5 practice grade means.',                        audience: 'Players',    author: 'Coach Sedlar',       date: 'Jan 13' },
  { id: 12, category: 'Game Prep',   format: 'Scout',      title: 'SCOUT · [OPPONENT]',            description: "Player Scout and Coaches' Scout for the next game.",          audience: 'Staff only', author: 'Coach Landis',       date: 'Today'  },
  { id: 13, category: 'Game Prep',   format: 'Template',   title: 'TRAVEL ITINERARY TEMPLATE',     description: 'Two-page tournament and overnight itinerary.',                 audience: 'Staff only', author: 'Coach Sedlar',       date: 'Nov 20' },
  { id: 14, category: 'Game Prep',   format: 'Template',   title: 'DAY TRIP ITINERARY TEMPLATE',   description: 'One-page away game sheet with live stream info.',              audience: 'Staff only', author: 'Coach Sedlar',       date: 'Nov 20' },
  { id: 15, category: 'Staff',       format: 'Template',   title: 'COACHES MEETING AGENDA',        description: 'Numbered sections ending in Action Items.',                   audience: 'Staff only', author: 'Coach Sedlar',       date: 'Oct 30' },
  { id: 16, category: 'Families',    format: 'Newsletter', title: 'THE LUDO MECHANICAL MINUTE',    description: 'Weekly one-page newsletter for families.',                    audience: 'Families',   author: 'Coach Sedlar',       date: 'Nov 22' },
  { id: 17, category: 'Staff',       format: 'PDF',        title: 'VES BRAND GUIDELINES',          description: "The Bishop's Bible: colors, type and logos.",                 audience: 'Staff only', author: 'VES Communications', date: 'Oct 9'  },
]

const CAT_COUNTS: Record<string, number> = {
  All: 17, Program: 4, Playbook: 2, Development: 2, Analytics: 3, 'Game Prep': 3, Families: 1, Staff: 2,
}
const CATS = ['All', 'Program', 'Playbook', 'Development', 'Analytics', 'Game Prep', 'Families', 'Staff']
const AUDIENCES = ['All audiences', 'Players', 'Families', 'Staff only']

function audienceBadge(a: Doc['audience']) {
  const styles: Record<string, React.CSSProperties> = {
    Everyone:   { background: C.phaseBg, color: C.sub },
    Players:    { background: '#00142D', color: '#fff' },
    Families:   { background: C.phaseBg, color: C.brand },
    'Staff only': { background: '#FEF9C3', color: '#92400E', border: '1px dashed #D97706' },
  }
  return (
    <span style={{
      fontFamily: HDG_FONT, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em',
      padding: '2px 6px', borderRadius: 2, ...styles[a],
    }}>
      {a}
    </span>
  )
}

export default function DocumentsPage() {
  const [catFilter, setCatFilter] = useState<string>('All')
  const [audienceFilter, setAudienceFilter] = useState<string>('All audiences')
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    return DOCS.filter(d => {
      const catOk = catFilter === 'All' || d.category === catFilter
      const audOk = audienceFilter === 'All audiences' || d.audience === audienceFilter
      const searchOk = !search || d.title.toLowerCase().includes(search.toLowerCase()) || d.description.toLowerCase().includes(search.toLowerCase())
      return catOk && audOk && searchOk
    })
  }, [catFilter, audienceFilter, search])

  return (
    <div style={{ background: C.cream, fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh', padding: '0 20px 32px' }}>

      {/* Header */}
      <div style={{ paddingTop: 24, paddingBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 4 }}>
              PROGRAM LIBRARY · 2026-27 · WHO WE ARE AND HOW WE PLAY
            </p>
            <h1 style={{ fontFamily: HDG_FONT, fontWeight: 900, fontSize: 'clamp(44px, 5.5vw, 64px)', color: C.brand, textTransform: 'uppercase', lineHeight: 1, margin: 0 }}>
              DOCUMENTS
            </h1>
          </div>
          <div style={{ paddingTop: 8 }}>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="HUNT, Casper Points, itinerary..."
              style={{
                border: `1px solid ${C.border}`, padding: '8px 12px', borderRadius: 3,
                background: '#fff', width: 280, fontSize: 13, color: C.text, outline: 'none',
                fontFamily: "'Instrument Sans', sans-serif",
              }}
            />
          </div>
        </div>
      </div>

      {/* Featured hero cards */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        {/* Card 1 */}
        <div style={{ flex: 1, background: C.brand, borderRadius: 5, padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: 'rgba(255,255,255,0.65)', textTransform: 'uppercase', letterSpacing: '0.1em', margin: 0 }}>
            START HERE · EVERYONE
          </p>
          <p style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 22, color: '#fff', textTransform: 'uppercase', margin: 0, lineHeight: 1.1 }}>
            PROGRAM PHILOSOPHY
          </p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', margin: 0 }}>
            Our mission, the four core values and the #BeLikeMitch principle.
          </p>
          <div style={{ marginTop: 'auto' }}>
            <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 11, color: '#fff', textDecoration: 'underline', cursor: 'pointer' }}>
              OPEN PDF
            </span>
          </div>
        </div>

        {/* Card 2 */}
        <div style={{ flex: 1, background: '#8C0000', borderRadius: 5, padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: 'rgba(255,255,255,0.65)', textTransform: 'uppercase', letterSpacing: '0.1em', margin: 0 }}>
            REQUIRED THIS WEEK · PLAYERS
          </p>
          <p style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 22, color: '#fff', textTransform: 'uppercase', margin: 0, lineHeight: 1.1 }}>
            2026-27 PLAYER AND PROGRAM PACKET
          </p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', margin: 0 }}>
            Schedule, HUNT defense, offensive philosophy. Bring questions to The Huddle.
          </p>
          <div style={{ marginTop: 'auto' }}>
            <p style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 13, color: '#fff', margin: '0 0 6px' }}>42 of 50 opened</p>
            <div style={{ width: '100%', height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
              <div style={{ width: '84%', height: '100%', background: 'rgba(255,255,255,0.8)', borderRadius: 2 }} />
            </div>
          </div>
        </div>

        {/* Card 3 */}
        <div style={{ flex: 1, background: C.phaseBg, border: `1px solid ${C.border}`, borderRadius: 5, padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', margin: 0 }}>
            LATEST ISSUE · FAMILIES
          </p>
          <p style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 22, color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 1.1 }}>
            THE LUDO MECHANICAL MINUTE
          </p>
          <p style={{ fontSize: 12, color: C.sub, margin: 0 }}>
            Issue [#] · weekly newsletter, published Sundays at 8 PM.
          </p>
          <div style={{ marginTop: 'auto' }}>
            <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 11, color: C.brand, textDecoration: 'underline', cursor: 'pointer' }}>
              READ ISSUE
            </span>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>

        {/* Left sidebar */}
        <div style={{ width: 180, flexShrink: 0 }}>

          {/* Category */}
          <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6, marginTop: 0 }}>
            CATEGORY
          </p>
          {CATS.map(cat => {
            const active = catFilter === cat
            return (
              <div
                key={cat}
                onClick={() => setCatFilter(cat)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '5px 8px', borderRadius: 3, cursor: 'pointer', marginBottom: 1,
                  background: active ? C.brand : 'transparent',
                  color: active ? '#fff' : C.sub,
                }}
                onMouseEnter={e => { if (!active) (e.currentTarget as HTMLDivElement).style.background = C.phaseBg }}
                onMouseLeave={e => { if (!active) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
              >
                <span style={{ fontFamily: HDG_FONT, fontSize: 12 }}>{cat}</span>
                <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 11 }}>{CAT_COUNTS[cat]}</span>
              </div>
            )
          })}

          {/* Audience */}
          <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6, marginTop: 20 }}>
            WHO IT IS FOR
          </p>
          {AUDIENCES.map(aud => {
            const active = audienceFilter === aud
            return (
              <div
                key={aud}
                onClick={() => setAudienceFilter(aud)}
                style={{
                  padding: '5px 8px', borderRadius: 3, cursor: 'pointer', marginBottom: 1,
                  background: active ? C.brand : 'transparent',
                  color: active ? '#fff' : C.sub,
                }}
                onMouseEnter={e => { if (!active) (e.currentTarget as HTMLDivElement).style.background = C.phaseBg }}
                onMouseLeave={e => { if (!active) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
              >
                <span style={{ fontFamily: HDG_FONT, fontSize: 12 }}>{aud}</span>
              </div>
            )
          })}

          {/* Recently updated */}
          <p style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6, marginTop: 20 }}>
            RECENTLY UPDATED
          </p>
          {[
            { name: 'Scout · [OPPONENT]', date: 'Today' },
            { name: 'Offensive Philosophy', date: 'Nov 24' },
            { name: 'Casper Points', date: 'Nov 14' },
          ].map(r => (
            <div key={r.name} style={{ marginBottom: 8 }}>
              <p style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 12, color: C.text, margin: '0 0 1px' }}>{r.name}</p>
              <p style={{ fontSize: 10, color: C.muted, margin: 0 }}>{r.date}</p>
            </div>
          ))}
        </div>

        {/* Document grid */}
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 15, color: C.text, textTransform: 'uppercase' }}>
              ALL DOCUMENTS
            </span>
            <span style={{ fontSize: 12, color: C.muted }}>{filtered.length} documents</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            {filtered.map(doc => (
              <div
                key={doc.id}
                style={{
                  background: C.card, border: `1px solid ${C.border}`, borderRadius: 5,
                  padding: 14, cursor: 'pointer', display: 'flex', flexDirection: 'column',
                  transition: 'box-shadow 0.15s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = '0 2px 8px rgba(0,0,0,0.08)' }}
                onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = 'none' }}
              >
                {/* Top row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4 }}>
                  <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    {doc.category}
                  </span>
                  <span style={{ border: `1px solid ${C.border}`, borderRadius: 2, padding: '1px 6px', fontFamily: HDG_FONT, fontSize: 9, color: C.sub, whiteSpace: 'nowrap' }}>
                    {doc.format}
                  </span>
                </div>

                {/* Title */}
                <p style={{ fontFamily: HDG_FONT, fontWeight: 700, fontSize: 16, color: C.text, textTransform: 'uppercase', marginTop: 6, marginBottom: 0, lineHeight: 1.2 }}>
                  {doc.title}
                </p>

                {/* Description */}
                <p style={{ fontSize: 11, color: C.sub, marginTop: 4, marginBottom: 0, lineHeight: 1.4 }}>
                  {doc.description}
                </p>

                {/* Bottom */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 'auto', paddingTop: 10, flexWrap: 'wrap' }}>
                  {audienceBadge(doc.audience)}
                  <span style={{ fontSize: 10, color: C.muted }}>{doc.author}</span>
                  <span style={{ fontSize: 10, color: C.muted }}>· {doc.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, marginTop: 24, borderTop: `1px solid ${C.border}` }}>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          COMMIT TO THE PROCESS · EMBRACE CHALLENGES · CREATE LEGACY
        </span>
        <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          STAFF-ONLY DOCUMENTS ARE HIDDEN FROM PLAYER AND PARENT ACCOUNTS
        </span>
      </div>
    </div>
  )
}
