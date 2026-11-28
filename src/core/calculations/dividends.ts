import type Decimal from 'decimal.js'
import type { IsoDate } from '../dates'
import { parseDecimal, ZERO, type DecimalInput } from '../decimal'
import { computeLedger, type LedgerEvent } from './ledger'

/**
 * Shares entitled to a dividend: those held at the end of the day before the ex-date.
 * Trades dated on or after the ex-date do not change entitlement.
 */
export function entitledQuantity(events: readonly LedgerEvent[], symbol: string, exDate: IsoDate): Decimal {
  return computeLedger(events, { before: exDate }).positions.find((p) => p.symbol === symbol)?.quantity ?? ZERO
}

export interface CashDividendInput {
  readonly quantity: DecimalInput
  readonly ratePerShare: DecimalInput
  /** Fraction withheld, e.g. "0.10"; take it from a dated rate table (src/core/rates.ts). */
  readonly withholdingRate: DecimalInput
}

export interface CashDividendEstimate {
  readonly quantity: Decimal
  readonly ratePerShare: Decimal
  readonly withholdingRate: Decimal
  readonly gross: Decimal
  readonly tax: Decimal
  readonly net: Decimal
}

/** An estimate, to be labeled as one: received amounts come from broker records, not from this function. */
export function estimateCashDividend(input: CashDividendInput): CashDividendEstimate {
  const quantity = requireDecimal(input.quantity, 'quantity')
  const ratePerShare = requireDecimal(input.ratePerShare, 'ratePerShare')
  const withholdingRate = requireDecimal(input.withholdingRate, 'withholdingRate')
  if (quantity.lt(0) || ratePerShare.lt(0)) throw new RangeError('Quantity and rate per share must not be negative')
  if (withholdingRate.lt(0) || withholdingRate.gte(1)) throw new RangeError('Withholding rate must be at least 0 and below 1')
  const gross = quantity.times(ratePerShare)
  const tax = gross.times(withholdingRate)
  return { quantity, ratePerShare, withholdingRate, gross, tax, net: gross.minus(tax) }
}

function requireDecimal(value: DecimalInput, field: string): Decimal {
  const parsed = parseDecimal(value)
  if (parsed === null) throw new RangeError(`${field} must be a finite number, got "${String(value)}"`)
  return parsed
}
