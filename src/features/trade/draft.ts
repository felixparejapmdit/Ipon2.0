import type Decimal from 'decimal.js'
import { computeLedger, type LedgerEvent, type LedgerIssue, type TradeEvent, type TradeSide } from '../../core/calculations/ledger'
import { isIsoDate, type IsoDate } from '../../core/dates'
import { parseDecimal, ZERO } from '../../core/decimal'
import { formatDate, formatShares } from '../../lib/format'

export interface TradeDraft {
  readonly side: TradeSide
  readonly symbol: string
  readonly date: string
  readonly quantity: string
  readonly price: string
  readonly fees: string
}

export type DraftField = 'symbol' | 'date' | 'quantity' | 'price' | 'fees' | 'form'

export interface TradePreview {
  readonly gross: Decimal
  readonly fees: Decimal
  /** Buy: gross + fees (cash paid). Sell: gross − fees (cash received). */
  readonly total: Decimal
  readonly heldBefore: Decimal
  readonly averageBefore: Decimal | null
  readonly averageAfter: Decimal | null
  /** Realized gain of this sale (sells only). */
  readonly realized: Decimal | null
}

export interface DraftCheck {
  readonly errors: Partial<Record<DraftField, string>>
  readonly event: TradeEvent | null
  readonly preview: TradePreview | null
}

export interface DraftContext {
  readonly events: readonly LedgerEvent[]
  readonly today: IsoDate
  readonly id: string
  readonly sequence: number
}

const SYMBOL = /^[A-Z][A-Z0-9]{0,11}$/
const issueKey = (issue: LedgerIssue): string => `${issue.eventId}:${issue.code}`

function nextDay(date: IsoDate): IsoDate {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10)
}

/**
 * Validates a trade form against the real ledger before anything is saved: field rules first,
 * then the engine (docs/08). A trade that would oversell, now or for a later sale, is refused.
 */
export function checkTradeDraft(draft: TradeDraft, context: DraftContext): DraftCheck {
  const errors: Partial<Record<DraftField, string>> = {}
  const symbol = draft.symbol.trim().toUpperCase()
  if (symbol === '') errors.symbol = 'Enter the PSE ticker, for example ALI.'
  else if (!SYMBOL.test(symbol)) errors.symbol = 'Use letters and numbers only, starting with a letter.'
  if (!isIsoDate(draft.date)) errors.date = 'Choose the trade date.'
  else if (draft.date > context.today) errors.date = 'The trade date cannot be in the future.'
  const quantity = parseDecimal(draft.quantity.trim())
  if (quantity === null || !quantity.isInteger() || quantity.lte(0)) errors.quantity = 'Enter whole shares above zero.'
  const price = parseDecimal(draft.price.trim())
  if (price === null || price.lte(0)) errors.price = 'Enter the price per share.'
  const feesText = draft.fees.trim()
  const fees = feesText === '' ? ZERO : parseDecimal(feesText)
  if (fees === null || fees.lt(0)) errors.fees = 'Fees cannot be negative.'
  if (Object.keys(errors).length > 0 || quantity === null || price === null || fees === null) return { errors, event: null, preview: null }

  const event: TradeEvent = {
    kind: 'TRADE',
    id: context.id,
    sequence: context.sequence,
    side: draft.side,
    symbol,
    date: draft.date,
    quantity: quantity.toString(),
    price: price.toString(),
    fees: fees.toString(),
  }
  const before = computeLedger(context.events)
  const after = computeLedger([...context.events, event])
  const known = new Set(before.issues.map(issueKey))
  const fresh = after.issues.filter((issue) => issue.severity === 'error' && !known.has(issueKey(issue)))
  const own = fresh.find((issue) => issue.eventId === context.id)
  if (own !== undefined) {
    const held = computeLedger(context.events, { before: nextDay(draft.date) }).positions.find((p) => p.symbol === symbol)?.quantity ?? ZERO
    errors.form = own.code === 'OVERSELL' ? `You only hold ${formatShares(held)} ${symbol} shares on ${formatDate(draft.date)}.` : own.message
    return { errors, event: null, preview: null }
  }
  if (fresh.length > 0) {
    errors.form = 'This trade would make a later sale exceed your holdings. Check the date, or record the trades in order.'
    return { errors, event: null, preview: null }
  }

  const positionBefore = before.positions.find((p) => p.symbol === symbol)
  const positionAfter = after.positions.find((p) => p.symbol === symbol)
  const gross = quantity.times(price)
  return {
    errors,
    event,
    preview: {
      gross,
      fees,
      total: draft.side === 'BUY' ? gross.plus(fees) : gross.minus(fees),
      heldBefore: positionBefore?.quantity ?? ZERO,
      averageBefore: positionBefore?.averageCost ?? null,
      averageAfter: positionAfter?.averageCost ?? null,
      realized: after.sales.find((sale) => sale.eventId === context.id)?.realized ?? null,
    },
  }
}
