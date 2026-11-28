import type Decimal from 'decimal.js'
import type { IsoDate } from '../dates'
import { parseDecimal, ZERO } from '../decimal'
import { computeLedger, type IssueCode, type LedgerEvent, type Position } from './ledger'

/** A position as the simulator shows it, before or after a hypothetical trade. Nothing here is saved. */
export interface PositionState {
  readonly quantity: Decimal
  readonly costBasis: Decimal
  /** Null when no shares are held. */
  readonly averageCost: Decimal | null
  /** quantity × market price; null without a price. */
  readonly marketValue: Decimal | null
  readonly unrealized: Decimal | null
  /** Last-12-month dividend rate × shares, before tax: an estimate. */
  readonly yearlyDividends: Decimal
  readonly yieldOnCost: Decimal | null
}

export interface BuyScenarioInput {
  readonly events: readonly LedgerEvent[]
  readonly symbol: string
  readonly quantity: string
  readonly price: string
  readonly fees: string
  /** Price that values the position before and after; null when unknown. */
  readonly marketPrice: string | null
  /** Cash dividend rates per share paid in the last 12 months (dividend income engine). */
  readonly trailingRatePerShare: string
  /** Date of the hypothetical buy, normally today. */
  readonly date: IsoDate
}

export type BuyScenarioResult =
  | { readonly ok: true; readonly before: PositionState; readonly after: PositionState; readonly cost: Decimal }
  | { readonly ok: false; readonly error: IssueCode; readonly message: string }

const WHAT_IF_ID = 'what-if'

function stateOf(position: Position | undefined, price: Decimal | null, rate: Decimal): PositionState {
  const quantity = position?.quantity ?? ZERO
  const costBasis = position?.costBasis ?? ZERO
  const marketValue = price === null || quantity.isZero() ? null : quantity.times(price)
  const yearlyDividends = quantity.times(rate)
  return {
    quantity,
    costBasis,
    averageCost: quantity.isZero() ? null : costBasis.div(quantity),
    marketValue,
    unrealized: marketValue === null ? null : marketValue.minus(costBasis),
    yearlyDividends,
    yieldOnCost: costBasis.gt(0) ? yearlyDividends.div(costBasis) : null,
  }
}

/**
 * Before and after of buying more of a stock (docs/05 What-If Simulator). The hypothetical buy goes
 * through the same ledger as real trades, on a copy, so the average cost follows docs/08 exactly.
 */
export function simulateBuy(input: BuyScenarioInput): BuyScenarioResult {
  const symbol = input.symbol.trim().toUpperCase()
  const sequence = input.events.reduce((max, event) => Math.max(max, event.sequence), 0) + 1
  const buy: LedgerEvent = { id: WHAT_IF_ID, symbol, date: input.date, sequence, kind: 'TRADE', side: 'BUY', quantity: input.quantity.trim(), price: input.price.trim(), fees: input.fees.trim() || '0' }
  const after = computeLedger([...input.events, buy])
  const problem = after.issues.find((issue) => issue.eventId === WHAT_IF_ID && issue.severity === 'error')
  if (problem !== undefined) return { ok: false, error: problem.code, message: problem.message }

  const before = computeLedger(input.events)
  const price = input.marketPrice === null ? null : parseDecimal(input.marketPrice)
  const rate = parseDecimal(input.trailingRatePerShare) ?? ZERO
  const find = (positions: readonly Position[]) => positions.find((p) => p.symbol === symbol)
  return {
    ok: true,
    before: stateOf(find(before.positions), price, rate),
    after: stateOf(find(after.positions), price, rate),
    cost: (parseDecimal(buy.quantity) ?? ZERO).times(parseDecimal(buy.price) ?? ZERO).plus(parseDecimal(buy.fees) ?? ZERO),
  }
}

export interface PriceChangeInput {
  readonly holdings: readonly { readonly symbol: string; readonly quantity: Decimal; readonly costBasis: Decimal; readonly price: Decimal | null }[]
  /** Percent move, e.g. "-20". */
  readonly changePct: string
  /** One holding, or every holding when null. */
  readonly symbol: string | null
}

export interface PriceChangeRow {
  readonly symbol: string
  readonly valueBefore: Decimal | null
  readonly valueAfter: Decimal | null
  readonly unrealizedBefore: Decimal | null
  readonly unrealizedAfter: Decimal | null
}

export interface PriceChangeResult {
  readonly rows: readonly PriceChangeRow[]
  /** Totals over priced holdings only. */
  readonly totalBefore: Decimal
  readonly totalAfter: Decimal
  readonly change: Decimal
  readonly unpriced: number
}

/** Portfolio value if prices moved by a percentage; null for a move that isn't a number or falls below -100%. */
export function simulatePriceChange(input: PriceChangeInput): PriceChangeResult | null {
  const pct = parseDecimal(input.changePct.trim())
  if (pct === null || pct.lt(-100)) return null
  const factor = pct.div(100).plus(1)
  const rows = input.holdings.map((h): PriceChangeRow => {
    if (h.price === null) return { symbol: h.symbol, valueBefore: null, valueAfter: null, unrealizedBefore: null, unrealizedAfter: null }
    const valueBefore = h.quantity.times(h.price)
    const valueAfter = input.symbol === null || input.symbol === h.symbol ? valueBefore.times(factor) : valueBefore
    return { symbol: h.symbol, valueBefore, valueAfter, unrealizedBefore: valueBefore.minus(h.costBasis), unrealizedAfter: valueAfter.minus(h.costBasis) }
  })
  const totalBefore = rows.reduce((sum, r) => sum.plus(r.valueBefore ?? ZERO), ZERO)
  const totalAfter = rows.reduce((sum, r) => sum.plus(r.valueAfter ?? ZERO), ZERO)
  return { rows, totalBefore, totalAfter, change: totalAfter.minus(totalBefore), unpriced: rows.filter((r) => r.valueBefore === null).length }
}
