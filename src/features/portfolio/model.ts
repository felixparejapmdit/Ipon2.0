import type Decimal from 'decimal.js'
import { computeLedger, type LedgerEvent, type LedgerResult } from '../../core/calculations/ledger'
import { valuePortfolio, type PriceQuote } from '../../core/calculations/valuation'
import { parseDecimal, ZERO } from '../../core/decimal'
import type { SymbolProfile } from '../../core/migration/legacy'

export interface PortfolioInput {
  readonly events: readonly LedgerEvent[]
  readonly quotes: readonly PriceQuote[]
  readonly profiles: Readonly<Record<string, SymbolProfile>>
  readonly dividendYearTotals: readonly { readonly year: string; readonly amount: string }[]
  readonly cash: string
}

export interface HoldingView {
  readonly symbol: string
  readonly name: string | null
  readonly sector: string | null
  readonly color: string
  readonly quantity: Decimal
  readonly averageCost: Decimal
  readonly costBasis: Decimal
  readonly quote: PriceQuote | null
  readonly marketValue: Decimal | null
  readonly unrealized: Decimal | null
  readonly unrealizedReturn: Decimal | null
  /** Share of the total amount invested (remaining cost basis). */
  readonly weight: Decimal
}

export interface PortfolioTotals {
  readonly costBasis: Decimal
  readonly marketValue: Decimal
  readonly unrealized: Decimal
  readonly realized: Decimal
  readonly dividends: Decimal
  /** realized + unrealized (priced holdings) + dividends received, as recorded. */
  readonly netResult: Decimal
  /** Amount invested in holdings without a usable price; excluded from market value. */
  readonly unpricedCostBasis: Decimal
  readonly cash: Decimal
  readonly coverage: { readonly priced: number; readonly total: number; readonly complete: boolean }
}

export interface PortfolioView {
  readonly holdings: readonly HoldingView[]
  readonly ledger: LedgerResult
  readonly totals: PortfolioTotals
  /** Every symbol ever traded, sorted, for pickers. */
  readonly symbols: readonly string[]
}

const PALETTE = ['#5b8def', '#f0b429', '#34d399', '#f472b6', '#a78bfa', '#22d3ee', '#fb923c', '#94a3b8']
const HEX = /^#[0-9a-f]{6}$/i

export function buildPortfolioView(input: PortfolioInput): PortfolioView {
  const ledger = computeLedger(input.events)
  const summary = valuePortfolio(ledger, input.quotes)
  const dividends = input.dividendYearTotals.reduce((sum, row) => sum.plus(parseDecimal(row.amount) ?? ZERO), ZERO)

  // Colors follow rank by amount invested so neighbouring holdings never share a color.
  const holdings = [...summary.holdings]
    .sort((a, b) => b.costBasis.cmp(a.costBasis) || (a.symbol < b.symbol ? -1 : a.symbol > b.symbol ? 1 : 0))
    .map((holding, index): HoldingView => {
      const profile = input.profiles[holding.symbol]
      return {
        symbol: holding.symbol,
        name: profile?.name ?? null,
        sector: profile?.sector ?? null,
        color: profile?.color !== undefined && HEX.test(profile.color) ? profile.color : (PALETTE[index % PALETTE.length] ?? '#94a3b8'),
        quantity: holding.quantity,
        averageCost: holding.averageCost,
        costBasis: holding.costBasis,
        quote: holding.quote,
        marketValue: holding.marketValue,
        unrealized: holding.unrealized,
        unrealizedReturn: holding.unrealizedReturn,
        weight: summary.costBasis.isZero() ? ZERO : holding.costBasis.div(summary.costBasis),
      }
    })

  return {
    holdings,
    ledger,
    totals: {
      costBasis: summary.costBasis,
      marketValue: summary.marketValue,
      unrealized: summary.unrealized,
      realized: summary.realized,
      dividends,
      netResult: summary.realized.plus(summary.unrealized).plus(dividends),
      unpricedCostBasis: summary.costBasis.minus(summary.pricedCostBasis),
      cash: parseDecimal(input.cash) ?? ZERO,
      coverage: summary.coverage,
    },
    symbols: [...new Set(input.events.map((event) => event.symbol))].sort(),
  }
}
