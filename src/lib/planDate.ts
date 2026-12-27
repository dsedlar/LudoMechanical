/** The practice date written in a plan's name: "#11 113026" or "11-30-26". */
export function planDateFrom(name: string): string {
  const match = name.match(/(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)/)
    ?? name.match(/(?<!\d)(\d{1,2})[-./_ ](\d{1,2})[-./_ ](\d{2}|20\d{2})(?!\d)/)
  if (!match) return ''
  const [, month, day, year] = match
  if (+month < 1 || +month > 12 || +day < 1 || +day > 31) return ''
  return `${year.length === 2 ? `20${year}` : year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}
