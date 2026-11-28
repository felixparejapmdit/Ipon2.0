import type Decimal from 'decimal.js'
import { addYears, isIsoDate, monthRange, shiftMonth, type IsoDate } from '../dates'
import { parseDecimal, ZERO } from '../decimal'
import { CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, rateOn, type RatePeriod } from '../rates'
import { entitledQuantity } from './dividends'
import { computeLedger, type LedgerEvent } from './ledger'

/** A dividend as recorded: imported, or entered by the owner from a company disclosure. */
export interface DividendRecord {
  readonly id: string
  readonly symbol: string
  readonly exDate: IsoDate
  readonly payDate: IsoDate
  readonly ratePerShare: string
  readonly type: string
}

/** received: pay date reached. declared: announced, not yet paid. projected: an estimate repeating last year's payment. */
export type PaymentStatus = 'received' | 'declared' | 'projected'

export interface DividendPayment {
  readonly id: string
  readonly symbol: string
  readonly exDate: IsoDate
  readonly payDate: IsoDate
  readonly ratePerShare: Decimal
  /** Shares held the day before the ex-date; current shares while the ex-date is still ahead. */
  readonly quantity: Decimal
  /** True once the ex-date has passed, so the share count can no longer change. */
  readonly entitlementConfirmed: boolean
  readonly gross: Decimal
  /** Null when no dated withholding rate covers the pay date. */
  readonly tax: Decimal | null
  readonly net: Decimal | null
  readonly status: PaymentStatus
}

/** Net income of a calendar month, split by how certain it is. */
export interface MonthIncome {
  readonly month: string
  readonly received: Decimal
  readonly declared: Decimal
  readonly projected: Decimal
}

export interface HoldingIncome {
  readonly symbol: string
  readonly quantity: Decimal
  readonly costBasis: Decimal
  /** Sum of cash dividend rates paid in the last 12 months, per share. */
  readonly trailingRatePerShare: Decimal
  /** Trailing rates × current shares: an estimate of the next 12 months, before tax. */
  readonly forwardGross: Decimal
  readonly forwardNet: Decimal | null
  /** forwardGross ÷ cost basis; null without a cost basis. */
  readonly yieldOnCost: Decimal | null
  /** Net amounts due to the owner from payments in the last 12 months. */
  readonly trailingNet: Decimal
}

export type ExclusionReason = 'NOT_CASH' | 'INVALID_RATE' | 'INVALID_DATES'

export interface DividendIncome {
  /** Received, declared and projected payments, sorted by pay date. */
  readonly payments: readonly DividendPayment[]
  /** The current month and the 11 after it. */
  readonly next12Months: readonly MonthIncome[]
  /** The 12 months before the current month. */
  readonly last12Months: readonly MonthIncome[]
  /** Net received income by pay year, to reconcile with the totals the owner recorded. */
  readonly byYear: readonly { readonly year: string; readonly net: Decimal }[]
  /** Current holdings, highest forward income first. */
  readonly holdings: readonly HoldingIncome[]
  readonly totals: { readonly costBasis: Decimal; readonly forwardGross: Decimal; readonly forwardNet: Decimal | null; readonly yieldOnCost: Decimal | null }
  readonly excluded: readonly { readonly id: string; readonly symbol: string; readonly reason: ExclusionReason }[]
  /** Payments whose net amount is unknown because no dated tax rate covers the pay date. */
  readonly missingTaxRate: number
}

export interface DividendIncomeInput {
  readonly events: readonly LedgerEvent[]
  readonly dividends: readonly DividendRecord[]
  /** Manila calendar date that separates received from declared. */
  readonly today: IsoDate
  /** Dated final-tax table; defaults to the resident-individual rate. */
  readonly withholding?: readonly RatePeriod[]
}

/** A projected payment within this many days of a declared one for the same stock is that payment, not another. */
export const DECLARED_MATCH_DAYS = 45

const CASH = /cash/i
const dayNumber = (date: IsoDate): number => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / 86_400_000
}

/**
 * Dividend income from recorded dividend dates and the trade ledger (docs/05, docs/08).
 * Amounts are what the owner is due: shares held the day before the ex-date × rate, less the
 * final tax in force on the pay date. Projections repeat the last 12 months of payments at current
 * shares and are estimates, never promises.
 */
export function analyzeDividendIncome(input: DividendIncomeInput): DividendIncome {
  const { events, today } = input
  const withholding = input.withholding ?? CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL
  const yearAgo = addYears(today, -1)
  const positions = computeLedger(events).positions
  const current = new Map(positions.map((position) => [position.symbol, position]))

  const amounts = (quantity: Decimal, rate: Decimal, payDate: IsoDate) => {
    const gross = quantity.times(rate)
    const period = rateOn(withholding, payDate)
    if (period === null) return { gross, tax: null, net: null }
    const tax = gross.times(period.rate)
    return { gross, tax, net: gross.minus(tax) }
  }

  const excluded: { id: string; symbol: string; reason: ExclusionReason }[] = []
  const valid: { readonly record: DividendRecord; readonly rate: Decimal }[] = []
  for (const record of input.dividends) {
    const rate = parseDecimal(record.ratePerShare)
    if (!CASH.test(record.type)) excluded.push({ id: record.id, symbol: record.symbol, reason: 'NOT_CASH' })
    else if (rate === null || rate.lt(0)) excluded.push({ id: record.id, symbol: record.symbol, reason: 'INVALID_RATE' })
    else if (!isIsoDate(record.exDate) || !isIsoDate(record.payDate) || record.payDate < record.exDate) excluded.push({ id: record.id, symbol: record.symbol, reason: 'INVALID_DATES' })
    else valid.push({ record, rate })
  }

  const recorded: DividendPayment[] = valid.map(({ record, rate }) => {
    const entitlementConfirmed = record.exDate <= today
    const quantity = entitlementConfirmed ? entitledQuantity(events, record.symbol, record.exDate) : (current.get(record.symbol)?.quantity ?? ZERO)
    return {
      id: record.id,
      symbol: record.symbol,
      exDate: record.exDate,
      payDate: record.payDate,
      ratePerShare: rate,
      quantity,
      entitlementConfirmed,
      ...amounts(quantity, rate, record.payDate),
      status: record.payDate <= today ? 'received' : 'declared',
    }
  })

  const declared = recorded.filter((payment) => payment.status === 'declared')
  const trailing = valid.filter(({ record }) => record.payDate > yearAgo && record.payDate <= today)
  const projected: DividendPayment[] = []
  for (const { record, rate } of trailing) {
    const position = current.get(record.symbol)
    if (position === undefined) continue
    const payDate = addYears(record.payDate, 1)
    const covered = declared.some((d) => d.symbol === record.symbol && Math.abs(dayNumber(d.payDate) - dayNumber(payDate)) <= DECLARED_MATCH_DAYS)
    if (covered) continue
    projected.push({
      id: `projected-${record.id}`,
      symbol: record.symbol,
      exDate: addYears(record.exDate, 1),
      payDate,
      ratePerShare: rate,
      quantity: position.quantity,
      entitlementConfirmed: false,
      ...amounts(position.quantity, rate, payDate),
      status: 'projected',
    })
  }

  const payments = [...recorded, ...projected].sort((a, b) => a.payDate.localeCompare(b.payDate) || a.symbol.localeCompare(b.symbol) || a.id.localeCompare(b.id))

  const bucket = (months: readonly string[]): MonthIncome[] =>
    months.map((month) => {
      const sum = (status: PaymentStatus) =>
        payments.reduce((total, p) => (p.status === status && p.net !== null && p.payDate.startsWith(month) ? total.plus(p.net) : total), ZERO)
      return { month, received: sum('received'), declared: sum('declared'), projected: sum('projected') }
    })
  const thisMonth = today.slice(0, 7)

  const years = new Map<string, Decimal>()
  for (const p of payments) {
    if (p.status !== 'received' || p.net === null) continue
    const year = p.payDate.slice(0, 4)
    years.set(year, (years.get(year) ?? ZERO).plus(p.net))
  }

  const todayRate = rateOn(withholding, today)
  const netOf = (gross: Decimal) => (todayRate === null ? null : gross.minus(gross.times(todayRate.rate)))
  const holdings: HoldingIncome[] = positions
    .map((position) => {
      const trailingRatePerShare = trailing.reduce((sum, { record, rate }) => (record.symbol === position.symbol ? sum.plus(rate) : sum), ZERO)
      const forwardGross = trailingRatePerShare.times(position.quantity)
      const trailingNet = recorded.reduce(
        (sum, p) => (p.symbol === position.symbol && p.status === 'received' && p.payDate > yearAgo && p.net !== null ? sum.plus(p.net) : sum),
        ZERO,
      )
      return {
        symbol: position.symbol,
        quantity: position.quantity,
        costBasis: position.costBasis,
        trailingRatePerShare,
        forwardGross,
        forwardNet: netOf(forwardGross),
        yieldOnCost: position.costBasis.gt(0) ? forwardGross.div(position.costBasis) : null,
        trailingNet,
      }
    })
    .sort((a, b) => b.forwardGross.comparedTo(a.forwardGross) || a.symbol.localeCompare(b.symbol))

  const costBasis = positions.reduce((sum, p) => sum.plus(p.costBasis), ZERO)
  const forwardGross = holdings.reduce((sum, h) => sum.plus(h.forwardGross), ZERO)

  return {
    payments,
    next12Months: bucket(monthRange(thisMonth, 12)),
    last12Months: bucket(monthRange(shiftMonth(thisMonth, -12), 12)),
    byYear: [...years.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([year, net]) => ({ year, net })),
    holdings,
    totals: { costBasis, forwardGross, forwardNet: netOf(forwardGross), yieldOnCost: costBasis.gt(0) ? forwardGross.div(costBasis) : null },
    excluded,
    missingTaxRate: payments.filter((p) => p.net === null).length,
  }
}
