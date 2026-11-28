import { describe, expect, it } from 'vitest'
import { analyzeDividendIncome, type DividendRecord } from '../../src/core/calculations/dividendIncome'
import type { LedgerEvent } from '../../src/core/calculations/ledger'
import type { RatePeriod } from '../../src/core/rates'

// Fictional tickers and amounts only.
const buy = (id: string, symbol: string, date: string, quantity: string, price: string, sequence: number): LedgerEvent => ({
  id,
  symbol,
  date,
  sequence,
  kind: 'TRADE',
  side: 'BUY',
  quantity,
  price,
  fees: '0',
})
const dividend = (id: string, symbol: string, exDate: string, payDate: string, ratePerShare: string, type = 'Cash'): DividendRecord => ({
  id,
  symbol,
  exDate,
  payDate,
  ratePerShare,
  type,
})

const events = [
  buy('t1', 'XBNK', '2025-01-10', '1000', '100', 1),
  buy('t2', 'XREIT', '2025-02-01', '10000', '3', 2),
  buy('t3', 'XBNK', '2026-06-01', '500', '110', 3),
]
const dividends = [
  dividend('d1', 'XBNK', '2025-03-10', '2025-03-30', '1.00'),
  dividend('d2', 'XBNK', '2026-03-10', '2026-03-30', '1.20'),
  dividend('d3', 'XBNK', '2026-12-10', '2026-12-28', '1.30'),
  dividend('d4', 'XREIT', '2026-11-20', '2026-12-05', '0.05'),
  dividend('d5', 'XREIT', '2026-05-20', '2026-06-05', '0.05'),
  dividend('d6', 'XREIT', '2025-11-20', '2025-12-05', '0.048'),
  dividend('d7', 'XBNK', '2026-04-01', '2026-04-20', '0.10', 'Stock'),
  dividend('d8', 'XREIT', '2026-01-01', '2026-01-20', 'abc'),
  dividend('d9', 'XREIT', '2026-02-10', '2026-02-01', '0.05'),
]
const today = '2026-11-29'
const money = (value: { toFixed: (dp: number) => string } | null | undefined) => (value === null || value === undefined ? null : value.toFixed(2))

describe('analyzeDividendIncome', () => {
  const income = analyzeDividendIncome({ events, dividends, today })
  const byId = (id: string) => income.payments.find((p) => p.id === id)

  it('pays the shares held the day before the ex-date, net of the dated 10% final tax', () => {
    expect(byId('d1')).toMatchObject({ status: 'received', entitlementConfirmed: true })
    expect([byId('d1')?.quantity.toString(), money(byId('d1')?.gross), money(byId('d1')?.tax), money(byId('d1')?.net)]).toEqual(['1000', '1000.00', '100.00', '900.00'])
    // The June buy came after the March ex-date, so only 1,000 shares count.
    expect([byId('d2')?.quantity.toString(), money(byId('d2')?.net)]).toEqual(['1000', '1080.00'])
  })

  it('confirms entitlement once the ex-date has passed and assumes current shares before it', () => {
    expect(byId('d4')).toMatchObject({ status: 'declared', entitlementConfirmed: true })
    expect(money(byId('d4')?.net)).toBe('450.00')
    expect(byId('d3')).toMatchObject({ status: 'declared', entitlementConfirmed: false })
    expect([byId('d3')?.quantity.toString(), money(byId('d3')?.net)]).toEqual(['1500', '1755.00'])
  })

  it('projects last year’s payments at current shares, skipping ones a declared dividend already covers', () => {
    const projected = income.payments.filter((p) => p.status === 'projected')
    expect(projected.map((p) => [p.symbol, p.payDate, p.quantity.toString(), money(p.net), p.entitlementConfirmed])).toEqual([
      ['XBNK', '2027-03-30', '1500', '1620.00', false],
      ['XREIT', '2027-06-05', '10000', '450.00', false],
    ])
  })

  it('sorts payments by pay date', () => {
    expect(income.payments.map((p) => p.payDate)).toEqual(['2025-03-30', '2025-12-05', '2026-03-30', '2026-06-05', '2026-12-05', '2026-12-28', '2027-03-30', '2027-06-05'])
  })

  it('buckets the next 12 months, starting with the current month', () => {
    expect(income.next12Months).toHaveLength(12)
    expect(income.next12Months[0]?.month).toBe('2026-11')
    expect(income.next12Months[11]?.month).toBe('2027-10')
    const nonZero = income.next12Months
      .filter((m) => !m.received.isZero() || !m.declared.isZero() || !m.projected.isZero())
      .map((m) => [m.month, money(m.received), money(m.declared), money(m.projected)])
    expect(nonZero).toEqual([
      ['2026-12', '0.00', '2205.00', '0.00'],
      ['2027-03', '0.00', '0.00', '1620.00'],
      ['2027-06', '0.00', '0.00', '450.00'],
    ])
  })

  it('buckets the 12 months before the current month as received income', () => {
    expect(income.last12Months.map((m) => m.month)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'])
    expect(income.last12Months.filter((m) => !m.received.isZero()).map((m) => [m.month, money(m.received)])).toEqual([
      ['2025-12', '432.00'],
      ['2026-03', '1080.00'],
      ['2026-06', '450.00'],
    ])
  })

  it('totals received income by pay year for reconciliation with recorded totals', () => {
    expect(income.byYear.map((y) => [y.year, money(y.net)])).toEqual([
      ['2025', '1332.00'],
      ['2026', '1530.00'],
    ])
  })

  it('ranks current holdings by forward income from the last 12 months of dividend rates', () => {
    expect(
      income.holdings.map((h) => [h.symbol, money(h.forwardGross), money(h.forwardNet), h.yieldOnCost?.toDecimalPlaces(6).toString(), money(h.trailingNet)]),
    ).toEqual([
      ['XBNK', '1800.00', '1620.00', '0.011613', '1080.00'],
      ['XREIT', '980.00', '882.00', '0.032667', '882.00'],
    ])
    expect([money(income.totals.forwardGross), money(income.totals.forwardNet), income.totals.yieldOnCost?.toDecimalPlaces(6).toString()]).toEqual(['2780.00', '2502.00', '0.015027'])
  })

  it('reports non-cash and invalid records instead of guessing', () => {
    expect(income.excluded).toEqual([
      { id: 'd7', symbol: 'XBNK', reason: 'NOT_CASH' },
      { id: 'd8', symbol: 'XREIT', reason: 'INVALID_RATE' },
      { id: 'd9', symbol: 'XREIT', reason: 'INVALID_DATES' },
    ])
    expect(income.missingTaxRate).toBe(0)
  })

  it('pays nothing for a symbol not held on the ex-date and never projects it', () => {
    const result = analyzeDividendIncome({ events, dividends: [dividend('x1', 'XTEL', '2026-08-28', '2026-09-18', '48')], today })
    expect(result.payments.map((p) => [p.id, p.status, p.quantity.toString(), money(p.net)])).toEqual([['x1', 'received', '0', '0.00']])
    expect(result.holdings.map((h) => h.symbol)).toEqual(['XBNK', 'XREIT'])
    expect(result.holdings.every((h) => h.forwardGross.isZero())).toBe(true)
  })

  it('leaves net unknown when no dated tax rate covers the pay date', () => {
    const withholding: RatePeriod[] = [{ from: '2026-01-01', rate: '0.10', basis: 'test', source: 'test', reviewStatus: 'pending-qualified-review' }]
    const result = analyzeDividendIncome({ events, dividends, today, withholding })
    const d6 = result.payments.find((p) => p.id === 'd6')
    expect([d6?.tax, d6?.net, money(d6?.gross)]).toEqual([null, null, '480.00'])
    expect(result.missingTaxRate).toBe(2)
    expect(result.byYear.map((y) => [y.year, money(y.net)])).toEqual([['2026', '1530.00']])
  })

  it('returns empty, zero results without dividends or holdings', () => {
    const result = analyzeDividendIncome({ events: [], dividends: [], today })
    expect(result.payments).toEqual([])
    expect(result.holdings).toEqual([])
    expect(result.totals.yieldOnCost).toBeNull()
    expect(result.next12Months.every((m) => m.declared.isZero() && m.projected.isZero() && m.received.isZero())).toBe(true)
  })
})
