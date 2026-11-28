import { describe, expect, it } from 'vitest'
import type { LedgerEvent } from '../../src/core/calculations/ledger'
import { buildPortfolioView, type PortfolioInput } from '../../src/features/portfolio/model'

// Fictional tickers prefixed with X; never real holdings.
const trade = (id: string, side: 'BUY' | 'SELL', symbol: string, date: string, quantity: string, price: string, sequence: number): LedgerEvent => ({
  kind: 'TRADE', id, side, symbol, date, quantity, price, fees: '0', sequence,
})

const input = (): PortfolioInput => ({
  events: [
    trade('1', 'BUY', 'XBNK', '2025-01-10', '100', '100', 1),
    trade('2', 'BUY', 'XREIT', '2025-02-10', '1000', '20', 2),
    trade('3', 'BUY', 'XMIN', '2025-03-10', '500', '10', 3),
    trade('4', 'SELL', 'XBNK', '2025-06-10', '50', '120', 4),
  ],
  quotes: [
    { symbol: 'XBNK', price: '130', asOf: '2026-11-27T15:30:00+08:00', source: 'manual' },
    { symbol: 'XREIT', price: '19', asOf: '2026-11-27T15:30:00+08:00', source: 'manual' },
  ],
  profiles: { XBNK: { name: 'Bayanihan Bank (fictional)', sector: 'Banks', color: '#5b8def' } },
  dividendYearTotals: [{ year: '2025', amount: '500' }, { year: '2026', amount: '250.5' }],
  cash: '85000',
})

describe('buildPortfolioView', () => {
  it('orders holdings by amount invested, then symbol, with names and colors', () => {
    const view = buildPortfolioView(input())
    expect(view.holdings.map((h) => h.symbol)).toEqual(['XREIT', 'XBNK', 'XMIN'])
    expect(view.holdings[1]?.name).toBe('Bayanihan Bank (fictional)')
    expect(view.holdings[0]?.name).toBeNull()
    expect(view.holdings.every((h) => /^#[0-9a-f]{6}$/i.test(h.color))).toBe(true)
  })

  it('weights holdings by amount invested so the weights add up to 100%', () => {
    const weights = buildPortfolioView(input()).holdings.map((h) => h.weight)
    expect(weights.map((w) => w.toFixed(4))).toEqual(['0.6667', '0.1667', '0.1667'])
    expect(weights.reduce((a, b) => a.plus(b)).toFixed(10)).toBe('1.0000000000')
  })

  it('totals the net result from realized, priced unrealized and received dividends, and keeps unpriced cost visible', () => {
    const { totals } = buildPortfolioView(input())
    expect(totals.costBasis.toString()).toBe('30000')
    expect(totals.marketValue.toString()).toBe('25500')
    expect(totals.unrealized.toString()).toBe('500')
    expect(totals.realized.toString()).toBe('1000')
    expect(totals.dividends.toString()).toBe('750.5')
    expect(totals.netResult.toString()).toBe('2250.5')
    expect(totals.unpricedCostBasis.toString()).toBe('5000')
    expect(totals.cash.toString()).toBe('85000')
    expect(totals.coverage).toEqual({ priced: 2, total: 3, complete: false })
  })

  it('lists every symbol ever traded for pickers, sorted', () => {
    expect(buildPortfolioView(input()).symbols).toEqual(['XBNK', 'XMIN', 'XREIT'])
  })

  it('returns an empty, complete view for an empty portfolio', () => {
    const view = buildPortfolioView({ events: [], quotes: [], profiles: {}, dividendYearTotals: [], cash: '0' })
    expect(view.holdings).toEqual([])
    expect(view.totals.netResult.toString()).toBe('0')
    expect(view.totals.coverage).toEqual({ priced: 0, total: 0, complete: true })
  })
})
