// ─── Shared design tokens ─────────────────────────────────────────────────────
// Single source of truth for the VES cream/garnet design system.
// Use these in every page instead of hardcoding colors.

export const C = {
  cream:   '#F5F0E8',
  card:    '#FFFFFF',
  brand:   '#B20000',
  border:  '#E8E3D8',
  phaseBg: '#EDE8DB',
  text:    '#111827',
  sub:     '#6B7280',
  muted:   '#9CA3AF',
  dark:    '#181818',
} as const

// Font stacks
export const NUM_FONT = "'Barlow Condensed', 'Oswald', sans-serif"  // heavy numbers
export const HDG_FONT = "'Oswald', sans-serif"                       // compressed headings
export const BODY_FONT = "'Instrument Sans', sans-serif"

// ─── Common style objects ──────────────────────────────────────────────────────

export const PAGE: React.CSSProperties = {
  minHeight: '100vh',
  background: C.cream,
  fontFamily: BODY_FONT,
  padding: '0 20px 24px',
}

export const PAGE_HEADER: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '12px 0 8px',
  marginBottom: 2,
}

export const PAGE_TITLE: React.CSSProperties = {
  fontFamily: HDG_FONT,
  fontSize: 22,
  fontWeight: 700,
  color: C.brand,
  letterSpacing: '0.05em',
  textTransform: 'uppercase' as const,
  margin: 0,
}

export const BREADCRUMB: React.CSSProperties = {
  fontFamily: HDG_FONT,
  fontSize: 10,
  letterSpacing: '0.15em',
  textTransform: 'uppercase' as const,
  color: C.muted,
}

export const CARD: React.CSSProperties = {
  background: C.card,
  border: `1px solid ${C.border}`,
  borderRadius: 5,
  padding: '12px 14px',
}

export const SECTION_TITLE: React.CSSProperties = {
  fontFamily: HDG_FONT,
  fontSize: 15,
  fontWeight: 700,
  color: C.brand,
  letterSpacing: '0.05em',
  textTransform: 'uppercase' as const,
  margin: 0,
}

export const TABLE_TH: React.CSSProperties = {
  fontFamily: HDG_FONT,
  fontSize: 9,
  letterSpacing: '0.08em',
  color: C.muted,
  fontWeight: 400,
  textTransform: 'uppercase' as const,
  padding: '0 10px 6px 0',
  textAlign: 'left' as const,
  borderBottom: `2px solid ${C.border}`,
}

export const TABLE_TD: React.CSSProperties = {
  padding: '7px 10px 7px 0',
  borderBottom: `1px solid ${C.border}`,
  fontSize: 12,
  color: C.text,
  verticalAlign: 'middle' as const,
}

export const LABEL: React.CSSProperties = {
  fontFamily: HDG_FONT,
  fontSize: 9,
  letterSpacing: '0.1em',
  textTransform: 'uppercase' as const,
  color: C.muted,
  fontWeight: 400,
}

// A stat tile used across pages (e.g. KPI tiles, summary numbers)
export function statTile(_value: string | number, _label: string): {
  wrapper: React.CSSProperties; value: React.CSSProperties; label: React.CSSProperties
} {
  return {
    wrapper: { ...CARD, textAlign: 'center' as const },
    value:   { fontFamily: NUM_FONT, fontSize: 32, fontWeight: 900, color: C.text, lineHeight: 1, margin: '0 0 3px' },
    label:   { ...LABEL, margin: 0 },
  }
}

// Import this in React files:
// import { C, HDG_FONT, NUM_FONT, CARD, SECTION_TITLE, TABLE_TH, TABLE_TD, PAGE, PAGE_HEADER, PAGE_TITLE, LABEL } from '../lib/design'
