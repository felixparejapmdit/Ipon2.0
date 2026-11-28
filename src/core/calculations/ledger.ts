import type Decimal from 'decimal.js'
import { isIsoDate, type IsoDate } from '../dates'
import { D, parseDecimal, ZERO } from '../decimal'

export type TradeSide = 'BUY' | 'SELL'

interface EventBase {
  readonly id: string
  /** Normalized ticker: uppercase letters and digits, starting with a letter. */
  readonly symbol: string
  readonly date: IsoDate
  /** Stable entry order that breaks ties between events on the same date. */
  readonly sequence: number
}

export interface TradeEvent extends EventBase {
  readonly kind: 'TRADE'
  readonly side: TradeSide
  /** Whole shares, as a decimal string. */
  readonly quantity: string
  readonly price: string
  /** All charges on the trade: commission, VAT, exchange and clearing fees, and on sells the stock transaction tax. */
  readonly fees: string
}

/** Split, reverse split or stock dividend: shares × numerator ÷ denominator; cost basis unchanged. */
export interface ShareAdjustmentEvent extends EventBase {
  readonly kind: 'SHARE_ADJUSTMENT'
  readonly reason: 'SPLIT' | 'REVERSE_SPLIT' | 'STOCK_DIVIDEND'
  readonly numerator: string
  readonly denominator: string
}

export interface SymbolChangeEvent extends EventBase {
  readonly kind: 'SYMBOL_CHANGE'
  readonly newSymbol: string
}

export type LedgerEvent = TradeEvent | ShareAdjustmentEvent | SymbolChangeEvent

export type IssueCode =
  | 'INVALID_DATE'
  | 'INVALID_SYMBOL'
  | 'INVALID_QUANTITY'
  | 'INVALID_PRICE'
  | 'INVALID_FEES'
  | 'INVALID_RATIO'
  | 'OVERSELL'
  | 'SYMBOL_CONFLICT'
  | 'DUPLICATE_ID'
  | 'NO_POSITION'
  | 'FRACTIONAL_SHARES'

/** `error`: the event was not applied. `warning`: it was applied but needs the user's review. */
export interface LedgerIssue {
  readonly eventId: string
  readonly code: IssueCode
  readonly severity: 'error' | 'warning'
  readonly message: string
}

export interface Position {
  readonly symbol: string
  readonly quantity: Decimal
  readonly costBasis: Decimal
  readonly averageCost: Decimal
}

export interface RealizedSale {
  readonly eventId: string
  readonly symbol: string
  readonly date: IsoDate
  readonly quantity: Decimal
  readonly grossProceeds: Decimal
  readonly fees: Decimal
  readonly netProceeds: Decimal
  readonly costRemoved: Decimal
  readonly realized: Decimal
}

export interface LedgerResult {
  /** Open positions (quantity above zero), sorted by symbol. */
  readonly positions: readonly Position[]
  readonly sales: readonly RealizedSale[]
  readonly realizedTotal: Decimal
  readonly feesTotal: Decimal
  readonly issues: readonly LedgerIssue[]
}

export interface LedgerOptions {
  /** Apply only events dated strictly before this date (for example an ex-date). */
  readonly before?: IsoDate
}

interface Holding {
  readonly quantity: Decimal
  readonly costBasis: Decimal
}

const SYMBOL = /^[A-Z][A-Z0-9]{0,11}$/

/**
 * Weighted-average cost ledger (docs/08). Buys add quantity × price + fees to the basis.
 * Sells remove quantity × pre-sale average (the whole basis on full liquidation) and realize
 * net proceeds minus the removed basis. Invalid events are reported, never guessed or dropped silently.
 */
export function computeLedger(events: readonly LedgerEvent[], options: LedgerOptions = {}): LedgerResult {
  const issues: LedgerIssue[] = []
  const seenIds = new Set<string>()
  const valid: LedgerEvent[] = []
  for (const event of events) {
    if (seenIds.has(event.id)) issues.push(issue(event, 'DUPLICATE_ID', 'warning', `Event id ${event.id} appears more than once`))
    seenIds.add(event.id)
    const problem = validate(event)
    if (problem === null) valid.push(event)
    else issues.push(problem)
  }

  const { before } = options
  const ordered = valid.filter((event) => before === undefined || event.date < before).sort(compareEvents)
  const book = new Map<string, Holding>()
  const sales: RealizedSale[] = []
  let realizedTotal = ZERO
  let feesTotal = ZERO

  for (const event of ordered) {
    switch (event.kind) {
      case 'TRADE': {
        const quantity = new D(event.quantity)
        const price = new D(event.price)
        const fees = new D(event.fees)
        const held = book.get(event.symbol) ?? { quantity: ZERO, costBasis: ZERO }
        if (event.side === 'BUY') {
          book.set(event.symbol, {
            quantity: held.quantity.plus(quantity),
            costBasis: held.costBasis.plus(quantity.times(price)).plus(fees),
          })
        } else {
          if (quantity.gt(held.quantity)) {
            issues.push(issue(event, 'OVERSELL', 'error', `Sell of ${quantity} ${event.symbol} exceeds the ${held.quantity} held on ${event.date}`))
            continue
          }
          const costRemoved = quantity.eq(held.quantity) ? held.costBasis : held.costBasis.times(quantity).div(held.quantity)
          const grossProceeds = quantity.times(price)
          const netProceeds = grossProceeds.minus(fees)
          const realized = netProceeds.minus(costRemoved)
          book.set(event.symbol, { quantity: held.quantity.minus(quantity), costBasis: held.costBasis.minus(costRemoved) })
          sales.push({ eventId: event.id, symbol: event.symbol, date: event.date, quantity, grossProceeds, fees, netProceeds, costRemoved, realized })
          realizedTotal = realizedTotal.plus(realized)
        }
        feesTotal = feesTotal.plus(fees)
        break
      }
      case 'SHARE_ADJUSTMENT': {
        const held = book.get(event.symbol)
        if (held === undefined || held.quantity.isZero()) {
          issues.push(issue(event, 'NO_POSITION', 'warning', `No ${event.symbol} shares held on ${event.date}; the adjustment had no effect`))
          continue
        }
        const quantity = held.quantity.times(event.numerator).div(event.denominator)
        if (!quantity.isInteger()) {
          issues.push(issue(event, 'FRACTIONAL_SHARES', 'warning', `Adjustment leaves ${quantity} ${event.symbol} shares; record any cash in lieu after review`))
        }
        book.set(event.symbol, { quantity, costBasis: held.costBasis })
        break
      }
      case 'SYMBOL_CHANGE': {
        const held = book.get(event.symbol)
        if (held === undefined || held.quantity.isZero()) {
          issues.push(issue(event, 'NO_POSITION', 'warning', `No ${event.symbol} shares held on ${event.date}; the symbol change had no effect`))
          continue
        }
        const target = book.get(event.newSymbol)
        if (target !== undefined && !target.quantity.isZero()) {
          issues.push(issue(event, 'SYMBOL_CONFLICT', 'error', `${event.newSymbol} is already held; merge the positions manually after review`))
          continue
        }
        book.delete(event.symbol)
        book.set(event.newSymbol, held)
        break
      }
      default:
        assertNever(event)
    }
  }

  const positions = [...book.entries()]
    .filter(([, held]) => held.quantity.gt(0))
    .map(([symbol, held]): Position => ({
      symbol,
      quantity: held.quantity,
      costBasis: held.costBasis,
      averageCost: held.costBasis.div(held.quantity),
    }))
    .sort((a, b) => (a.symbol < b.symbol ? -1 : a.symbol > b.symbol ? 1 : 0))

  return { positions, sales, realizedTotal, feesTotal, issues }
}

function validate(event: LedgerEvent): LedgerIssue | null {
  if (!isIsoDate(event.date)) return issue(event, 'INVALID_DATE', 'error', `Invalid date "${event.date}"; expected YYYY-MM-DD`)
  if (!SYMBOL.test(event.symbol)) return issue(event, 'INVALID_SYMBOL', 'error', `Invalid symbol "${event.symbol}"`)
  switch (event.kind) {
    case 'TRADE': {
      const quantity = parseDecimal(event.quantity)
      if (quantity === null || !quantity.isInteger() || quantity.lte(0)) {
        return issue(event, 'INVALID_QUANTITY', 'error', `Quantity must be a whole number above zero, got "${event.quantity}"`)
      }
      const price = parseDecimal(event.price)
      if (price === null || price.lte(0)) return issue(event, 'INVALID_PRICE', 'error', `Price must be above zero, got "${event.price}"`)
      const fees = parseDecimal(event.fees)
      if (fees === null || fees.lt(0)) return issue(event, 'INVALID_FEES', 'error', `Fees must be zero or more, got "${event.fees}"`)
      return null
    }
    case 'SHARE_ADJUSTMENT': {
      const numerator = parseDecimal(event.numerator)
      const denominator = parseDecimal(event.denominator)
      if (numerator === null || denominator === null || numerator.lte(0) || denominator.lte(0)) {
        return issue(event, 'INVALID_RATIO', 'error', `Ratio must be positive, got ${event.numerator}:${event.denominator}`)
      }
      return null
    }
    case 'SYMBOL_CHANGE':
      return SYMBOL.test(event.newSymbol) ? null : issue(event, 'INVALID_SYMBOL', 'error', `Invalid new symbol "${event.newSymbol}"`)
    default:
      return assertNever(event)
  }
}

function compareEvents(a: LedgerEvent, b: LedgerEvent): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  if (a.sequence !== b.sequence) return a.sequence - b.sequence
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

function issue(event: LedgerEvent, code: IssueCode, severity: LedgerIssue['severity'], message: string): LedgerIssue {
  return { eventId: event.id, code, severity, message }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled ledger event: ${JSON.stringify(value)}`)
}
