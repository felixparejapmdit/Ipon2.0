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

const pad = (n: number, width = 2): string => String(n).padStart(width, '0')

/** The same calendar day `years` later (or earlier); 29 February becomes 28 February outside leap years. */
export function addYears(date: IsoDate, years: number): IsoDate {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  const target = year + years
  const lastDay = new Date(Date.UTC(target, month, 0)).getUTCDate()
  return `${pad(target, 4)}-${pad(month)}-${pad(Math.min(day, lastDay))}`
}

/** Month `YYYY-MM` shifted by `months` (negative goes back). */
export function shiftMonth(month: string, months: number): string {
  const [year = 0, m = 1] = month.split('-').map(Number)
  const index = year * 12 + (m - 1) + months
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}`
}

/** `count` consecutive months starting at `month`. */
export function monthRange(month: string, count: number): string[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => shiftMonth(month, i))
}
