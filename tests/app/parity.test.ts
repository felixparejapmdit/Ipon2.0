import { describe, expect, it } from 'vitest'
import { computeLedger, type LedgerEvent } from '../../src/core/calculations/ledger'
import { buildPortfolioView } from '../../src/features/portfolio/model'
import { computeRebalance } from '../../src/features/rebalance/model'
import { buildAnnualReport, reportYears } from '../../src/features/report/model'

// Fictional ledger.
const t = (id: string, side: 'BUY' | 'SELL', symbol: string, date: string, quantity: string, price: string, fees: string, sequence: number): LedgerEvent => ({
  kind: 'TRADE', id, side, symbol, date, quantity, price, fees, sequence,
})
const events: LedgerEvent[] = [
  t('1', 'BUY', 'XBNK', '2025-03-10', '100', '100', '25', 1),
  t('2', 'SELL', 'XBNK', '2025-06-30', '40', '120', '30', 2),
  t('3', 'SELL', 'XBNK', '2025-07-01', '10', '130', '5', 3),
  t('4', 'BUY', 'XREIT', '2026-02-01', '1000', '3', '6', 4),
]

describe('buildAnnualReport', () => {
  it('summarizes a year from the ledger with a dated stock-transaction-tax estimate', () => {
    const report = buildAnnualReport(events, computeLedger(events), [{ year: '2025', amount: '300' }], '2025')
    expect(report.trades).toBe(3)
    expect(report.invested.toString()).toBe('10025')
    // Net proceeds 4770 + 1295; realized 760 + 292.5 at average cost 100.25.
    expect(report.proceeds.toString()).toBe('6065')
    expect(report.realized.toString()).toBe('1052.5')
    expect(report.fees.toString()).toBe('60')
    expect(report.dividends?.toString()).toBe('300')
    // 4800 × 0.6% (sold 2025-06-30) + 1300 × 0.1% (sold 2025-07-01)
    expect(report.stockTransactionTax?.toString()).toBe('30.1')
  })

  it('lists years with activity, newest first', () => {
    expect(reportYears(events, [{ year: '2024' }])).toEqual(['2026', '2025', '2024'])
  })
})

describe('computeRebalance', () => {
  const buy = (id: string, symbol: string, price: string) => t(id, 'BUY', symbol, '2025-01-01', '100', price, '0', Number(id))

  it('measures weights by market value and the peso gap to each target', () => {
    const view = buildPortfolioView({
      events: [buy('1', 'XBNK', '60'), buy('2', 'XREIT', '40')],
      quotes: [
        { symbol: 'XBNK', price: '70', asOf: '2026-11-27T15:30:00+08:00', source: 'manual' },
        { symbol: 'XREIT', price: '30', asOf: '2026-11-27T15:30:00+08:00', source: 'manual' },
      ],
      profiles: {},
      dividendYearTotals: [],
      cash: '0',
    })
    const result = computeRebalance(view.holdings, [{ symbol: 'XBNK', weightPct: '50' }])
    expect(result.basis).toBe('market')
    expect(result.total.toString()).toBe('10000')
    const bank = result.rows.find((row) => row.symbol === 'XBNK')
    expect(bank?.currentWeight.toString()).toBe('0.7')
    expect(bank?.difference?.toString()).toBe('-2000')
    expect(result.rows.find((row) => row.symbol === 'XREIT')?.difference).toBeNull()
  })

  it('uses amounts invested when any holding is unpriced', () => {
    const view = buildPortfolioView({ events: [buy('1', 'XBNK', '60')], quotes: [], profiles: {}, dividendYearTotals: [], cash: '0' })
    const result = computeRebalance(view.holdings, [])
    expect(result.basis).toBe('cost')
    expect(result.total.toString()).toBe('6000')
  })
})
