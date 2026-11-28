import Decimal from 'decimal.js'

/**
 * Engine Decimal: 40 significant digits, half-up rounding.
 * Policy (docs/08): calculations never round; presentation rounds to centavos.
 */
export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP })

export type DecimalInput = string | number | Decimal

export const ZERO: Decimal = new D(0)

/** A finite decimal, or null for anything else (empty, NaN, Infinity, malformed text). */
export function parseDecimal(value: DecimalInput): Decimal | null {
  try {
    const parsed = new D(value)
    return parsed.isFinite() ? parsed : null
  } catch {
    // decimal.js throws on malformed input; callers turn null into a reported issue.
    return null
  }
}
