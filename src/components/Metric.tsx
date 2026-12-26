/** Change since the previous result: green if better, red if worse, grey if neither. */
export function Change({ value, digits, lowerIsBetter, neutral }: { value: number | null; digits: number; lowerIsBetter?: boolean; neutral?: boolean }) {
  if (value == null || Math.abs(value) < 10 ** -digits / 2) return null
  const better = lowerIsBetter ? value < 0 : value > 0
  return (
    <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, color: neutral ? '#6B7280' : better ? '#059669' : '#B20000' }}>
      {value > 0 ? '+' : ''}{value.toFixed(digits)}
    </span>
  )
}

export function Rate({ pct }: { pct: number }) {
  return <span style={{ fontWeight: 700, color: pct >= 80 ? '#059669' : pct >= 60 ? '#D97706' : '#B20000' }}>{pct}%</span>
}
