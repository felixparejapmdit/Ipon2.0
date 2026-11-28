import type Decimal from 'decimal.js'
import type { LedgerEvent, LedgerResult } from '../../core/calculations/ledger'
import { parseDecimal, ZERO } from '../../core/decimal'
import { rateOn, STOCK_TRANSACTION_TAX } from '../../core/rates'

export interface AnnualReport {
  readonly year: string
  readonly trades: number
  /** Cash paid for the year's buys: shares × price + fees. */
  readonly invested: Decimal
  /** Cash received from the year's sells: shares × price − fees. */
  readonly proceeds: Decimal
  readonly realized: Decimal
  readonly fees: Decimal
  /** Dividend total recorded for the year, or null when none is recorded. */
  readonly dividends: Decimal | null
  /** Estimated stock transaction tax on the year's sales at the rate in force on each sale date; null if a sale predates the rate table. */
  readonly stockTransactionTax: Decimal | null
}

/** A year's activity from trades the engine actually applied (rejected trades are left out). */
export function buildAnnualReport(
  events: readonly LedgerEvent[],
  ledger: LedgerResult,
  dividendYearTotals: readonly { readonly year: string; readonly amount: string }[],
  year: string,
): AnnualReport {
  const rejected = new Set(ledger.issues.filter((issue) => issue.severity === 'error').map((issue) => issue.eventId))
  const trades = events.filter((event) => event.kind === 'TRADE' && event.date.startsWith(`${year}-`) && !rejected.has(event.id))
  const sales = ledger.sales.filter((sale) => sale.date.startsWith(`${year}-`))
  let invested = ZERO
  let fees = ZERO
  for (const trade of trades) {
    if (trade.kind !== 'TRADE') continue
    const fee = parseDecimal(trade.fees) ?? ZERO
    fees = fees.plus(fee)
    if (trade.side === 'BUY') invested = invested.plus((parseDecimal(trade.quantity) ?? ZERO).times(parseDecimal(trade.price) ?? ZERO).plus(fee))
  }
  let stockTransactionTax: Decimal | null = ZERO
  for (const sale of sales) {
    const rate = rateOn(STOCK_TRANSACTION_TAX, sale.date)
    stockTransactionTax = rate === null || stockTransactionTax === null ? null : stockTransactionTax.plus(sale.grossProceeds.times(rate.rate))
  }
  const dividendRow = dividendYearTotals.find((row) => row.year === year)
  return {
    year,
    trades: trades.length,
    invested,
    proceeds: sales.reduce((sum, sale) => sum.plus(sale.netProceeds), ZERO),
    realized: sales.reduce((sum, sale) => sum.plus(sale.realized), ZERO),
    fees,
    dividends: dividendRow === undefined ? null : parseDecimal(dividendRow.amount),
    stockTransactionTax,
  }
}

/** Years with trades or recorded dividends, newest first. */
export function reportYears(events: readonly LedgerEvent[], dividendYearTotals: readonly { readonly year: string }[]): string[] {
  const years = new Set([...events.map((event) => event.date.slice(0, 4)), ...dividendYearTotals.map((row) => row.year)])
  return [...years].filter((year) => /^\d{4}$/.test(year)).sort().reverse()
}
