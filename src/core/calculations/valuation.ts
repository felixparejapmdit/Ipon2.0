import type Decimal from 'decimal.js'
import { parseDecimal, ZERO, type DecimalInput } from '../decimal'
import type { LedgerResult } from './ledger'

export interface PriceQuote {
  readonly symbol: string
  /** Price per share as a decimal string. */
  readonly price: string
  /** ISO 8601 timestamp of the quote. */
  readonly asOf: string
  /** Where the price came from, e.g. "manual" or a licensed provider id. */
  readonly source: string
}

export interface HoldingValuation {
  readonly symbol: string
  readonly quantity: Decimal
  readonly costBasis: Decimal
  readonly averageCost: Decimal
  /** null when no usable quote exists: the value is unknown, never assumed to be cost or zero. */
  readonly quote: PriceQuote | null
  readonly marketValue: Decimal | null
  readonly unrealized: Decimal | null
  /** unrealized ÷ remaining cost basis: a simple return on the shares still held, not a lifetime return. */
  readonly unrealizedReturn: Decimal | null
}

export interface PortfolioSummary {
  readonly holdings: readonly HoldingValuation[]
  /** Remaining cost basis of every open holding. */
  readonly costBasis: Decimal
  /** Remaining cost basis of priced holdings only. */
  readonly pricedCostBasis: Decimal
  /** Market value of priced holdings only. */
  readonly marketValue: Decimal
  /** Unrealized result of priced holdings only. */
  readonly unrealized: Decimal
  readonly realized: Decimal
  readonly dividendsReceivedNet: Decimal
  /** realized + unrealized (priced holdings) + received net dividends; partial when coverage.complete is false. */
  readonly netResult: Decimal
  readonly coverage: { readonly priced: number; readonly total: number; readonly complete: boolean }
}

interface UsableQuote {
  readonly quote: PriceQuote
  readonly price: Decimal
  readonly at: number
}

/** Values open positions with the latest usable quote per symbol (docs/08: missing price is unknown). */
export function valuePortfolio(
  ledger: LedgerResult,
  quotes: readonly PriceQuote[],
  dividendsReceivedNet: DecimalInput = 0,
): PortfolioSummary {
  const dividends = parseDecimal(dividendsReceivedNet)
  if (dividends === null) throw new RangeError(`Invalid dividends amount "${String(dividendsReceivedNet)}"`)

  const latest = latestUsableQuotes(quotes)
  const holdings: HoldingValuation[] = []
  let costBasis = ZERO
  let pricedCostBasis = ZERO
  let marketValue = ZERO
  let unrealized = ZERO

  for (const position of ledger.positions) {
    costBasis = costBasis.plus(position.costBasis)
    const usable = latest.get(position.symbol)
    if (usable === undefined) {
      holdings.push({ ...position, quote: null, marketValue: null, unrealized: null, unrealizedReturn: null })
      continue
    }
    const value = position.quantity.times(usable.price)
    const gain = value.minus(position.costBasis)
    pricedCostBasis = pricedCostBasis.plus(position.costBasis)
    marketValue = marketValue.plus(value)
    unrealized = unrealized.plus(gain)
    holdings.push({ ...position, quote: usable.quote, marketValue: value, unrealized: gain, unrealizedReturn: gain.div(position.costBasis) })
  }

  const priced = holdings.filter((h) => h.quote !== null).length
  return {
    holdings,
    costBasis,
    pricedCostBasis,
    marketValue,
    unrealized,
    realized: ledger.realizedTotal,
    dividendsReceivedNet: dividends,
    netResult: ledger.realizedTotal.plus(unrealized).plus(dividends),
    coverage: { priced, total: holdings.length, complete: priced === holdings.length },
  }
}

/** Latest quote per symbol; quotes with a non-positive or malformed price, or an invalid timestamp, are ignored. */
function latestUsableQuotes(quotes: readonly PriceQuote[]): Map<string, UsableQuote> {
  const latest = new Map<string, UsableQuote>()
  for (const quote of quotes) {
    const price = parseDecimal(quote.price)
    const at = Date.parse(quote.asOf)
    if (price === null || price.lte(0) || Number.isNaN(at)) continue
    const current = latest.get(quote.symbol)
    if (current === undefined || at > current.at) latest.set(quote.symbol, { quote, price, at })
  }
  return latest
}
