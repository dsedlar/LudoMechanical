import React, { useState } from 'react'

const C = {
  cream: '#F5F0E8', card: '#FFFFFF', brand: '#B20000', border: '#E8E3D8',
  phaseBg: '#EDE8DB', text: '#111827', sub: '#6B7280', muted: '#9CA3AF', dark: '#181818'
}
const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"
const HDG_FONT = "'Oswald', sans-serif"

const LABEL: React.CSSProperties = {
  fontFamily: HDG_FONT, fontSize: 9, color: C.muted,
  textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4, display: 'block'
}

const INPUT: React.CSSProperties = {
  border: `1px solid ${C.border}`, borderRadius: 3, padding: '6px 10px',
  fontSize: 13, color: C.text, width: '100%', background: '#fff', outline: 'none'
}

const SECTION_TITLE: React.CSSProperties = {
  fontFamily: HDG_FONT, fontSize: 18, fontWeight: 700,
  color: C.brand, textTransform: 'uppercase', marginBottom: 16
}

const CARD: React.CSSProperties = {
  background: C.card, border: `1px solid ${C.border}`,
  borderRadius: 5, padding: 20, marginBottom: 16
}

const NAV_SECTIONS = [
  { id: 'season',       label: 'Season & teams' },
  { id: 'people',       label: 'People & access' },
  { id: 'visibility',   label: 'Who sees what' },
  { id: 'connections',  label: 'Data connections' },
  { id: 'stats',        label: 'Stat definitions' },
  { id: 'daytypes',     label: 'Day types & calendar' },
  { id: 'notifications',label: 'Notifications' },
]

const STAFF = [
  { name: 'Coach Sedlar',    title: 'Head Coach',                             access: 'Admin',     hailMary: '' },
  { name: 'Coach Llewellyn', title: 'Associate Head Coach · Offense',          access: 'Coach',     hailMary: '3 players' },
  { name: 'Coach Landis',    title: 'Assistant Coach · Defensive Coordinator', access: 'Coach',     hailMary: '3 players' },
  { name: 'Coach Darnell',   title: 'Director of Analytics',                   access: 'Analytics', hailMary: '' },
  { name: 'Coach Harris',    title: 'Player Development Coach',                access: 'Coach',     hailMary: '3 players' },
  { name: 'Coach Holleran',  title: 'Strength & Conditioning',                 access: 'Strength',  hailMary: '' },
  { name: 'Coach Crockett',  title: 'JV Head Coach',                           access: 'Coach',     hailMary: '' },
]

const ACCESS_BADGE: Record<string, React.CSSProperties> = {
  Admin:     { background: '#B20000', color: '#fff' },
  Coach:     { background: '#00142D', color: '#fff' },
  Analytics: { background: '#D97706', color: '#fff' },
  Strength:  { background: '#16A34A', color: '#fff' },
}

const VISIBILITY_ROWS = [
  { section: 'Practice',      staff: true,  player: true,  teammates: true,  families: false },
  { section: 'Strength',      staff: true,  player: true,  teammates: false, families: false },
  { section: 'Grades',        staff: true,  player: true,  teammates: false, families: false },
  { section: 'Games',         staff: true,  player: true,  teammates: true,  families: true  },
  { section: 'Calendar',      staff: true,  player: true,  teammates: true,  families: true  },
  { section: 'Casper Points', staff: true,  player: true,  teammates: true,  families: true  },
]

const CONNECTIONS = [
  { name: 'Ludolytics Practice App', status: 'Connected',      desc: 'Practice stats, grades, Casper Points', sub: 'Live · Firebase' },
  { name: 'Google Calendar',         status: 'Connected',      desc: 'Calendar tab, day counts',              sub: 'Synced 10:52 PM' },
  { name: 'Google Drive',            status: 'Connected',      desc: 'Documents, practice film folders',      sub: 'Synced 10:40 PM' },
  { name: 'Hudl',                    status: 'Connected',      desc: 'Game and practice film, game stats',    sub: 'Imported after breakdown' },
  { name: 'Anova',                   status: 'Connected',      desc: 'Scouting and game prep',                sub: 'Synced today' },
  { name: 'HomeCourt',               status: 'Connected',      desc: '5K Shooting Club, shooting zones',      sub: 'CSV import weekly' },
  { name: 'TeamBuildr',              status: 'Connected',      desc: 'Lift attendance, mixes, groups',        sub: 'Synced 6:00 AM' },
  { name: 'InBody',                  status: 'Import due',     desc: 'Body composition scans',                sub: 'Last import Oct 20' },
  { name: 'OnCampus',                status: 'Upload Friday',  desc: 'Friday grade checks',                   sub: 'Manual upload' },
]

const CASPER_STATS = [
  { label: 'Offensive rebound', value: '1.5' },
  { label: 'Defensive rebound', value: '1' },
  { label: 'Tip',               value: '0.5' },
  { label: 'Loose ball',        value: '1' },
  { label: 'Dive',              value: '2' },
  { label: 'Charge taken',      value: '4' },
  { label: 'Steal',             value: '1' },
  { label: 'Block',             value: '1' },
  { label: 'Deflection',        value: '1' },
  { label: 'Good screen',       value: '1' },
  { label: 'Throw ahead pass',  value: '1' },
  { label: "Coach's call",      value: '1' },
]

const DAY_TYPES = [
  { color: '#B20000', name: 'Red practice',     gcal: 'Tomato' },
  { color: '#D97706', name: 'Yellow practice',  gcal: 'Banana' },
  { color: '#16A34A', name: 'Green · off day',  gcal: 'Basil' },
  { color: '#00142D', name: 'Game · shootaround', gcal: 'Blueberry' },
]

const NOTIFICATIONS = [
  { name: 'Ineligible after grade check', sub: 'Head Coach and player mentor',    on: true  },
  { name: 'Practice report ready',         sub: 'All staff, after each practice',  on: true  },
  { name: 'Game report ready',             sub: 'All staff and players',           on: true  },
  { name: 'InBody scan overdue',           sub: 'Strength coach',                  on: false },
  { name: 'Weekly Ludo Mechanical Minute', sub: 'Families, Sundays 8 PM',          on: true  },
]

function Toggle({ on }: { on: boolean }) {
  return (
    <div style={{
      width: 36, height: 20, borderRadius: 10,
      background: on ? C.brand : C.border,
      position: 'relative', cursor: 'pointer', flexShrink: 0,
      transition: 'background 0.2s'
    }}>
      <div style={{
        position: 'absolute', top: 2,
        left: on ? 18 : 2,
        width: 16, height: 16, borderRadius: 8,
        background: '#fff',
        transition: 'left 0.2s'
      }} />
    </div>
  )
}

function VisToggle({ on }: { on: boolean }) {
  return (
    <button style={{
      fontFamily: HDG_FONT, fontSize: 10, fontWeight: 700,
      textTransform: 'uppercase', padding: '4px 10px', borderRadius: 3,
      cursor: 'pointer', minWidth: 40,
      background: on ? C.brand : 'transparent',
      color: on ? '#fff' : C.muted,
      border: on ? 'none' : `1px solid ${C.border}`,
    }}>
      {on ? 'On' : 'Off'}
    </button>
  )
}

function StatusBadge({ status }: { status: string }) {
  let style: React.CSSProperties = {
    fontFamily: HDG_FONT, fontSize: 9, fontWeight: 700,
    textTransform: 'uppercase', padding: '2px 7px', borderRadius: 2,
    whiteSpace: 'nowrap'
  }
  if (status === 'Connected')     style = { ...style, background: '#D1FAE5', color: '#065F46' }
  else if (status === 'Import due') style = { ...style, background: '#FEF3C7', color: '#92400E' }
  else                             style = { ...style, border: '1px solid #D97706', color: '#D97706', background: 'transparent' }
  return <span style={style}>{status}</span>
}

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState('season')

  const scrollTo = (id: string) => {
    setActiveSection(id)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div style={{ background: C.cream, fontFamily: "'Instrument Sans', sans-serif", minHeight: '100vh' }}>
      {/* Page header */}
      <div style={{ padding: '24px 20px 16px' }}>
        <p style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 4 }}>
          SIGNED IN AS COACH SEDLAR · HEAD COACH · ADMIN
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontFamily: HDG_FONT, fontSize: 'clamp(44px, 5.5vw, 64px)', fontWeight: 900, color: C.brand, textTransform: 'uppercase', margin: 0, lineHeight: 1 }}>
            SETTINGS
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 11, color: C.muted }}>Unsaved changes</span>
            <button style={{
              background: C.brand, color: '#fff', border: 'none', borderRadius: 3,
              fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700, padding: '8px 16px',
              cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.05em'
            }}>
              SAVE CHANGES
            </button>
          </div>
        </div>
      </div>

      {/* Two-column layout */}
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', padding: '0 20px 32px' }}>

        {/* Left sidebar */}
        <div style={{
          background: C.card, border: `1px solid ${C.border}`, borderRadius: 5,
          padding: '8px 0', width: 180, flexShrink: 0, position: 'sticky', top: 16
        }}>
          {NAV_SECTIONS.map(s => (
            <button
              key={s.id}
              onClick={() => scrollTo(s.id)}
              style={{
                display: 'block', width: '100%', textAlign: 'left',
                padding: '8px 16px', fontSize: 13, cursor: 'pointer',
                background: 'transparent', border: 'none',
                borderLeft: activeSection === s.id ? `3px solid ${C.brand}` : '3px solid transparent',
                color: activeSection === s.id ? C.brand : C.sub,
                fontWeight: activeSection === s.id ? 600 : 400,
              }}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Right content */}
        <div style={{ flex: 1, minWidth: 0 }}>

          {/* ── SEASON & TEAMS ── */}
          <div id="season" style={CARD}>
            <div style={SECTION_TITLE}>Season &amp; Teams</div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
              {[
                { label: 'SEASON', value: '2026-27', type: 'text' },
                { label: 'SEASON START', value: 'Nov 1, 2026', type: 'text' },
                { label: 'SEASON END', value: 'Mar 1, 2027', type: 'text' },
              ].map(f => (
                <div key={f.label}>
                  <span style={LABEL}>{f.label}</span>
                  <input style={INPUT} value={f.value} readOnly />
                </div>
              ))}
              <div>
                <span style={LABEL}>CURRENT PHASE</span>
                <select style={{ ...INPUT, appearance: 'auto' }}>
                  <option>Phase I: Pre-Season</option>
                  <option selected>Phase II: Season</option>
                  <option>Phase III: Post-Season</option>
                  <option>Offseason</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              {[
                { label: 'VARSITY', body: '14 players · Coach Sedlar', link: 'Roster' },
                { label: 'JV',      body: '36 players · Coach Crockett', link: 'Roster' },
              ].map(t => (
                <div key={t.label} style={{ border: `1px solid ${C.border}`, borderRadius: 4, padding: '12px 16px', flex: 1 }}>
                  <span style={{ ...LABEL, marginBottom: 4 }}>{t.label}</span>
                  <p style={{ fontSize: 12, color: C.text, margin: '0 0 6px' }}>{t.body}</p>
                  <span style={{ fontSize: 11, color: C.brand, textDecoration: 'underline', cursor: 'pointer' }}>{t.link}</span>
                </div>
              ))}
              <div style={{ border: `1px solid ${C.border}`, borderRadius: 4, padding: '12px 16px', flex: 1 }}>
                <span style={{ ...LABEL, marginBottom: 4 }}>DEACON</span>
                <p style={{ fontSize: 12, color: C.muted, margin: '0 0 6px' }}>Not running this season</p>
                <span style={{ fontSize: 11, color: C.brand, textDecoration: 'underline', cursor: 'pointer' }}>Turn on</span>
              </div>
            </div>

            <div>
              <span style={LABEL}>PRACTICE TEAMS</span>
              <input style={{ ...INPUT, width: 200 }} value="Garnet · Grey" readOnly />
            </div>
          </div>

          {/* ── PEOPLE & ACCESS ── */}
          <div id="people" style={CARD}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={SECTION_TITLE}>People &amp; Access</div>
              <span style={{ fontSize: 11, color: C.brand, textDecoration: 'underline', cursor: 'pointer' }}>
                Sign in with a school Google account
              </span>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['NAME', 'TITLE', 'ACCESS', 'HAIL MARY GROUP'].map(h => (
                    <th key={h} style={{
                      fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase',
                      padding: '6px 8px', borderBottom: `1px solid ${C.border}`, textAlign: 'left', letterSpacing: '0.08em'
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {STAFF.map(s => (
                  <tr key={s.name} style={{ borderBottom: `1px solid ${C.border}` }}>
                    <td style={{ padding: '10px 8px', fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text }}>{s.name}</td>
                    <td style={{ padding: '10px 8px', fontSize: 12, color: C.sub }}>{s.title}</td>
                    <td style={{ padding: '10px 8px' }}>
                      <span style={{
                        ...ACCESS_BADGE[s.access],
                        fontFamily: HDG_FONT, fontSize: 9, textTransform: 'uppercase',
                        padding: '2px 7px', borderRadius: 2
                      }}>{s.access}</span>
                    </td>
                    <td style={{ padding: '10px 8px', fontSize: 11, color: C.muted }}>{s.hailMary || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              {['Invite staff', 'Add Analytics Manager', 'Invite families'].map(btn => (
                <button key={btn} style={{
                  border: `1px solid ${C.brand}`, color: C.brand, background: 'transparent',
                  fontFamily: HDG_FONT, fontSize: 11, fontWeight: 700, padding: '6px 14px',
                  borderRadius: 3, cursor: 'pointer'
                }}>{btn}</button>
              ))}
            </div>
          </div>

          {/* ── WHO SEES WHAT ── */}
          <div id="visibility" style={CARD}>
            <div style={SECTION_TITLE}>Who Sees What</div>

            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['SECTION', 'STAFF', 'PLAYER (OWN DATA)', 'TEAMMATES', 'FAMILIES'].map((h, i) => (
                    <th key={h} style={{
                      fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase',
                      padding: '6px 8px', borderBottom: `1px solid ${C.border}`,
                      textAlign: i === 0 ? 'left' : 'center', letterSpacing: '0.08em',
                      width: i === 0 ? 160 : undefined
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {VISIBILITY_ROWS.map(r => (
                  <tr key={r.section} style={{ borderBottom: `1px solid ${C.border}` }}>
                    <td style={{ padding: '10px 8px', fontSize: 13, color: C.text, fontWeight: 500 }}>{r.section}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'center' }}><VisToggle on={r.staff} /></td>
                    <td style={{ padding: '10px 8px', textAlign: 'center' }}><VisToggle on={r.player} /></td>
                    <td style={{ padding: '10px 8px', textAlign: 'center' }}><VisToggle on={r.teammates} /></td>
                    <td style={{ padding: '10px 8px', textAlign: 'center' }}><VisToggle on={r.families} /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p style={{ fontSize: 10, color: C.muted, fontStyle: 'italic', marginTop: 8, marginBottom: 0 }}>
              Grades and InBody stay off the Locker Room Wall no matter what is set here.
            </p>
          </div>

          {/* ── DATA CONNECTIONS ── */}
          <div id="connections" style={CARD}>
            <div style={SECTION_TITLE}>Data Connections</div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
              {CONNECTIONS.map(c => (
                <div key={c.name} style={{ border: `1px solid ${C.border}`, borderRadius: 4, padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text }}>{c.name}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p style={{ fontSize: 11, color: C.sub, margin: '4px 0 2px' }}>{c.desc}</p>
                  <p style={{ fontSize: 10, color: C.muted, margin: 0 }}>{c.sub}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── STAT DEFINITIONS ── */}
          <div id="stats" style={CARD}>
            <div style={SECTION_TITLE}>Stat Definitions</div>

            {/* Casper Points */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                CASPER POINTS VALUES · #BELIKEMITCH
              </span>
              <span style={{ fontSize: 10, color: C.muted }}>Positives only, no deductions</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 8, marginBottom: 20 }}>
              {CASPER_STATS.map(s => (
                <div key={s.label}>
                  <span style={{ ...LABEL, fontSize: 8 }}>{s.label}</span>
                  <input
                    style={{
                      ...INPUT, fontFamily: NUM_FONT, fontSize: 20, fontWeight: 700,
                      textAlign: 'center', padding: '6px 8px'
                    }}
                    value={s.value} readOnly
                  />
                </div>
              ))}
            </div>

            {/* Grade eligibility + efficiency */}
            <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div>
                <span style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: 8 }}>
                  GRADE ELIGIBILITY
                </span>
                <div style={{ display: 'flex', gap: 12 }}>
                  {[{ label: 'Eligible to play above', value: '70' }, { label: 'Eligible to start above', value: '75' }].map(f => (
                    <div key={f.label}>
                      <span style={{ ...LABEL, fontSize: 9 }}>{f.label}</span>
                      <input style={{ ...INPUT, width: 80, fontFamily: NUM_FONT, fontSize: 18, fontWeight: 700, textAlign: 'center' }} value={f.value} readOnly />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: 8 }}>
                  EFFICIENCY RANGES
                </span>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                  {[{ label: 'PPS', value: '17' }, { label: 'TS%', value: '65' }, { label: 'A/TO', value: '2.6' }].map(f => (
                    <div key={f.label}>
                      <span style={{ ...LABEL }}>{f.label}</span>
                      <input style={{ ...INPUT, width: 64, fontFamily: NUM_FONT, fontSize: 18, fontWeight: 700, textAlign: 'center' }} value={f.value} readOnly />
                    </div>
                  ))}
                  <span style={{ fontSize: 11, color: C.brand, textDecoration: 'underline', cursor: 'pointer', paddingBottom: 8 }}>
                    Edit all five levels
                  </span>
                </div>
              </div>

              <div>
                <span style={{ fontFamily: HDG_FONT, fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: 8 }}>
                  PRACTICE GRADE SCALE
                </span>
                {[
                  '5 · Elite · Championship Standard',
                  '4 · Strong · Winning Effort',
                  '3 · Average · Up and Down',
                  '2 · Below Standard · Missed Opportunity',
                  '1 · Unacceptable · Reset Required',
                ].map(line => (
                  <p key={line} style={{ fontSize: 11, color: C.sub, margin: '2px 0' }}>{line}</p>
                ))}
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <span style={LABEL}>GRADE CHECK</span>
              <select style={{ ...INPUT, width: 200, appearance: 'auto' }}>
                <option selected>Every Friday</option>
                <option>Every Monday</option>
                <option>Biweekly</option>
              </select>
            </div>
          </div>

          {/* ── DAY TYPES & CALENDAR ── */}
          <div id="daytypes" style={CARD}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <div style={SECTION_TITLE}>Day Types &amp; Calendar</div>
              <span style={{ fontSize: 10, color: C.muted }}>Calendar: VES Basketball 2026-27 (Google)</span>
            </div>
            <p style={{ fontSize: 12, color: C.sub, marginBottom: 12 }}>
              Set the event color in Google Calendar and the site counts the day for you.
            </p>

            <div style={{ display: 'flex', gap: 12 }}>
              {DAY_TYPES.map(d => (
                <div key={d.name} style={{ border: `1px solid ${C.border}`, borderRadius: 4, padding: '12px 16px', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', background: d.color, flexShrink: 0 }} />
                    <span style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text }}>{d.name}</span>
                  </div>
                  <p style={{ fontSize: 10, color: C.muted, margin: 0 }}>Google color: {d.gcal}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── NOTIFICATIONS ── */}
          <div id="notifications" style={CARD}>
            <div style={SECTION_TITLE}>Notifications</div>

            {NOTIFICATIONS.map((n, i) => (
              <div
                key={n.name}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '12px 0',
                  borderBottom: i < NOTIFICATIONS.length - 1 ? `1px solid ${C.border}` : 'none'
                }}
              >
                <div>
                  <p style={{ fontFamily: HDG_FONT, fontSize: 13, fontWeight: 700, color: C.text, margin: 0 }}>{n.name}</p>
                  <p style={{ fontSize: 11, color: C.muted, margin: '2px 0 0' }}>{n.sub}</p>
                </div>
                <Toggle on={n.on} />
              </div>
            ))}
          </div>

          {/* Footer */}
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, marginTop: 8, borderTop: `1px solid ${C.border}` }}>
            <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              MEASURE THE WORK · RELENTLESS GROWTH
            </span>
            <span style={{ fontFamily: HDG_FONT, fontSize: 9, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              SETTINGS ARE ADMIN ONLY · CHANGES ARE LOGGED
            </span>
          </div>

        </div>
      </div>
    </div>
  )
}
