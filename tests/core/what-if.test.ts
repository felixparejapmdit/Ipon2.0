import { describe, expect, it } from 'vitest'
import { D } from '../../src/core/decimal'
import type { LedgerEvent } from '../../src/core/calculations/ledger'
import { simulateBuy, simulatePriceChange } from '../../src/core/calculations/whatIf'

// Fictional tickers and amounts only.
const events: LedgerEvent[] = [{ id: 't1', symbol: 'XBNK', date: '2026-01-10', sequence: 1, kind: 'TRADE', side: 'BUY', quantity: '1000', price: '100', fees: '0' }]
const money = (value: { toFixed: (dp: number) => string } | null | undefined) => (value === null || value === undefined ? null : value.toFixed(2))

describe('simulateBuy', () => {
  it('shows the new average cost, value and dividend income of buying more', () => {
    const result = simulateBuy({ events, symbol: 'xbnk', quantity: '500', price: '80', fees: '100', marketPrice: '80', trailingRatePerShare: '1.20', date: '2026-11-29' })
    if (!result.ok) throw new Error(result.message)
    const view = (s: typeof result.before) => [s.quantity.toString(), money(s.costBasis), money(s.averageCost), money(s.marketValue), money(s.unrealized), money(s.yearlyDividends), s.yieldOnCost?.toDecimalPlaces(6).toString()]
    expect(view(result.before)).toEqual(['1000', '100000.00', '100.00', '80000.00', '-20000.00', '1200.00', '0.012'])
    expect(view(result.after)).toEqual(['1500', '140100.00', '93.40', '120000.00', '-20100.00', '1800.00', '0.012848'])
    expect(money(result.cost)).toBe('40100.00')
  })

  it('starts from nothing for a stock not yet held', () => {
    const result = simulateBuy({ events, symbol: 'XTEL', quantity: '10', price: '1500', fees: '0', marketPrice: null, trailingRatePerShare: '0', date: '2026-11-29' })
    if (!result.ok) throw new Error(result.message)
    expect([result.before.quantity.toString(), result.before.averageCost, result.before.marketValue, result.before.yieldOnCost]).toEqual(['0', null, null, null])
    expect([result.after.quantity.toString(), money(result.after.averageCost), result.after.marketValue, money(result.after.yearlyDividends)]).toEqual(['10', '1500.00', null, '0.00'])
  })

  it('never changes the events it is given', () => {
    const copy = structuredClone(events)
    simulateBuy({ events, symbol: 'XBNK', quantity: '1', price: '1', fees: '0', marketPrice: null, trailingRatePerShare: '0', date: '2026-11-29' })
    expect(events).toEqual(copy)
  })

  it.each([
    ['0', '80', '0', 'INVALID_QUANTITY'],
    ['10', 'abc', '0', 'INVALID_PRICE'],
    ['10', '80', '-1', 'INVALID_FEES'],
  ])('rejects quantity %s, price %s, fees %s with %s', (quantity, price, fees, code) => {
    const result = simulateBuy({ events, symbol: 'XBNK', quantity, price, fees, marketPrice: '80', trailingRatePerShare: '0', date: '2026-11-29' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe(code)
  })
})

describe('simulatePriceChange', () => {
  const holdings = [
    { symbol: 'XA', quantity: new D(100), costBasis: new D(1000), price: new D(12) },
    { symbol: 'XB', quantity: new D(10), costBasis: new D(500), price: new D(40) },
    { symbol: 'XC', quantity: new D(5), costBasis: new D(100), price: null },
  ]

  it('applies a move to every priced holding and leaves unpriced ones unknown', () => {
    const result = simulatePriceChange({ holdings, changePct: '-25', symbol: null })
    expect(result).not.toBeNull()
    expect(result?.rows.map((r) => [r.symbol, money(r.valueBefore), money(r.valueAfter), money(r.unrealizedAfter)])).toEqual([
      ['XA', '1200.00', '900.00', '-100.00'],
      ['XB', '400.00', '300.00', '-200.00'],
      ['XC', null, null, null],
    ])
    expect([money(result?.totalBefore), money(result?.totalAfter), money(result?.change), result?.unpriced]).toEqual(['1600.00', '1200.00', '-400.00', 1])
  })

  it('moves only the chosen holding', () => {
    const result = simulatePriceChange({ holdings, changePct: '10', symbol: 'XA' })
    expect([money(result?.totalBefore), money(result?.totalAfter), money(result?.change)]).toEqual(['1600.00', '1720.00', '120.00'])
  })

  it.each(['-101', 'abc', ''])('rejects a change of %s', (changePct) => {
    expect(simulatePriceChange({ holdings, changePct, symbol: null })).toBeNull()
  })
})
