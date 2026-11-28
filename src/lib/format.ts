import type Decimal from 'decimal.js'
import { D } from '../core/decimal'

/** True minus sign (U+2212) for negative amounts. */
export const MINUS = '−'

const pesoFormat = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const percentFormat = new Intl.NumberFormat('en-PH', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const sharesFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 4 })
const dateFormat = new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })
const asOfFormat = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

interface SignOptions {
  readonly signed?: boolean
}

function withSign(rounded: Decimal, text: string, options: SignOptions): string {
  if (rounded.isNegative() && !rounded.isZero()) return `${MINUS}${text}`
  return options.signed === true && rounded.gt(0) ? `+${text}` : text
}

/** ₱ amount rounded half-up to centavos (presentation only; docs/08 rounding policy). */
export function formatPeso(value: Decimal, options: SignOptions = {}): string {
  const rounded = new D(value).toDecimalPlaces(2, D.ROUND_HALF_UP)
  return withSign(rounded, pesoFormat.format(Math.abs(rounded.toNumber())), options)
}

/** A fraction (0.0891) as a percentage ("8.91%"). */
export function formatPercent(fraction: Decimal, options: SignOptions = {}): string {
  const rounded = new D(fraction).toDecimalPlaces(4, D.ROUND_HALF_UP)
  return withSign(rounded, percentFormat.format(Math.abs(rounded.toNumber())), options)
}

const rateFormat = new Intl.NumberFormat('en-PH', { style: 'percent', maximumFractionDigits: 4 })

/** A fee or tax rate as its source writes it ("0.005%", "12%"); unlike formatPercent it never rounds a rate away. */
export function formatRate(fraction: Decimal): string {
  return rateFormat.format(new D(fraction).toNumber())
}

export function formatShares(value: Decimal): string {
  return sharesFormat.format(new D(value).toNumber())
}

/** Calendar date `YYYY-MM-DD` as "Nov 28, 2026", without any time-zone shift. */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  if (year === undefined || month === undefined || day === undefined || Number.isNaN(year + month + day)) return isoDate
  return dateFormat.format(new Date(Date.UTC(year, month - 1, day)))
}

/** Timestamp shown in Manila time, e.g. "Nov 28, 3:30 PM". */
export function formatAsOf(isoTimestamp: string): string {
  const at = new Date(isoTimestamp)
  return Number.isNaN(at.getTime()) ? 'unknown time' : asOfFormat.format(at)
}
