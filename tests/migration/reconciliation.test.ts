import { describe, expect, it } from 'vitest'
import { computeLedger } from '../../src/core/calculations/ledger'
import { valuePortfolio } from '../../src/core/calculations/valuation'
import { migrateLegacy } from '../../src/core/migration/legacy'
import { legacyHoldings, type LegacyTx } from './legacy-app'

// Legacy computeHoldings() runs verbatim from legacy/index.html; v2 runs on the migrated data.
const OPTIONS = { importedAt: '2026-11-28T09:00:00+08:00', today: '2026-11-28' }
const close = (a: unknown, b: number): boolean => Math.abs(Number(a) - b) < 1e-6

function reconcile(txs: LegacyTx[], prices: Record<string, number>) {
  const migrated = migrateLegacy({ txs, prices }, OPTIONS)
  const ledger = computeLedger(migrated.events)
  return { legacy: legacyHoldings(txs, prices), ledger, summary: valuePortfolio(ledger, migrated.quotes) }
}

// Fictional portfolio: fee-inclusive buys, partial sells, same-day events.
const PORTFOLIO: LegacyTx[] = [
  { id: 1, sym: 'ALPHA', d: '2025-01-15', t: 'Buy', p: 12.5, n: 2000, a: 25056.25 },
  { id: 2, sym: 'BRAVO', d: '2025-02-03', t: 'Buy', p: 48, n: 500 },
  { id: 3, sym: 'ALPHA', d: '2025-06-05', t: 'Buy', p: 11.8, n: 1000, a: 11826.55 },
  { id: 4, sym: 'BRAVO', d: '2025-09-18', t: 'Sell', p: 55, n: 200 },
  { id: 5, sym: 'ALPHA', d: '2025-10-01', t: 'Sell', p: 13.2, n: 1500 },
  { id: 7, sym: 'CEDAR', d: '2025-10-01', t: 'Sell', p: 3.5, n: 4000 },
  { id: 6, sym: 'CEDAR', d: '2025-03-10', t: 'Buy', p: 3.2, n: 10000, a: 32072.6 },
]
const PRICES = { ALPHA: 13.1, BRAVO: 51.2, CEDAR: 2.95 }

describe('legacy → v2 reconciliation', () => {
  it('matches shares, cost basis and realized gains', () => {
    const { legacy, ledger } = reconcile(PORTFOLIO, PRICES)
    expect(ledger.issues).toEqual([])
    expect(ledger.positions.map((p) => p.symbol)).toEqual(legacy.rows.map((r) => r.sym).sort())
    for (const row of legacy.rows) {
      const position = ledger.positions.find((p) => p.symbol === row.sym)
      expect(Number(position?.quantity)).toBe(row.shares)
      expect(close(position?.costBasis, row.capital)).toBe(true)
    }
    expect(close(ledger.realizedTotal, legacy.realized)).toBe(true)
  })

  it('matches market value and unrealized gain when every holding is priced', () => {
    const { legacy, summary } = reconcile(PORTFOLIO, PRICES)
    expect(summary.coverage.complete).toBe(true)
    for (const row of legacy.rows) {
      const holding = summary.holdings.find((h) => h.symbol === row.sym)
      expect(close(holding?.marketValue, row.value)).toBe(true)
      expect(close(holding?.unrealized, row.pl)).toBe(true)
    }
  })

  it('differs by design on an oversell: legacy caps it silently, v2 rejects and reports it', () => {
    const txs: LegacyTx[] = [
      { id: 1, sym: 'OVR', d: '2025-01-05', t: 'Buy', p: 10, n: 10 },
      { id: 2, sym: 'OVR', d: '2025-01-06', t: 'Sell', p: 12, n: 15 },
    ]
    const { legacy, ledger } = reconcile(txs, { OVR: 12 })
    expect(legacy.rows).toEqual([])
    expect(legacy.realized).toBe(20)
    expect(ledger.issues.map((i) => i.code)).toEqual(['OVERSELL'])
    expect(ledger.positions[0]?.quantity.toString()).toBe('10')
  })

  it('differs by design on a missing price: legacy values at cost, v2 reports it as unknown', () => {
    const { legacy, summary } = reconcile([{ id: 1, sym: 'NOPX', d: '2025-01-05', t: 'Buy', p: 10, n: 100 }], {})
    expect(legacy.rows[0]?.price).toBe(10)
    expect(legacy.rows[0]?.pl).toBe(0)
    expect(summary.holdings[0]?.quote).toBeNull()
    expect(summary.coverage.complete).toBe(false)
  })

  it('agrees on a same-day sell ordered before its buy; v2 also reports it', () => {
    const txs: LegacyTx[] = [
      { id: 2, sym: 'SD', d: '2025-03-02', t: 'Buy', p: 10, n: 10 },
      { id: 1, sym: 'SD', d: '2025-03-02', t: 'Sell', p: 10, n: 10 },
    ]
    const { legacy, ledger } = reconcile(txs, { SD: 10 })
    expect(legacy.rows[0]?.shares).toBe(10)
    expect(ledger.positions[0]?.quantity.toString()).toBe('10')
    expect(ledger.issues.map((i) => i.code)).toEqual(['OVERSELL'])
  })
})
