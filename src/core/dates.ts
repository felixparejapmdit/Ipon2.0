/** Calendar date `YYYY-MM-DD`, read in the Asia/Manila time zone. */
export type IsoDate = string

export const MANILA_TIME_ZONE = 'Asia/Manila'

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** True only for a real calendar date in strict `YYYY-MM-DD` form. */
export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string') return false
  const match = ISO_DATE.exec(value)
  if (match === null) return false
  const [, year, month, day] = match.map(Number)
  if (year === undefined || month === undefined || day === undefined) return false
  if (month < 1 || month > 12 || day < 1) return false
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate()
}

const manilaFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: MANILA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/**
 * Manila calendar date of an instant. Replaces the legacy `toISOString().slice(0, 10)`,
 * which returns the UTC date and is a day behind before 08:00 in Manila.
 */
export function manilaDate(at: Date = new Date()): IsoDate {
  const parts = manilaFormatter.formatToParts(at)
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** Manila calendar month `YYYY-MM` of an instant. */
export function manilaMonth(at: Date = new Date()): string {
  return manilaDate(at).slice(0, 7)
}
