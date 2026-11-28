import { describe, expect, it } from 'vitest'
import { computeLedger } from '../../src/core/calculations/ledger'
import { valuePortfolio, type PriceQuote } from '../../src/core/calculations/valuation'
import { docs08Trades, trade } from './fixtures'

const quote = (symbol: string, price: string, asOf = '2026-11-28T07:30:00+08:00'): PriceQuote => ({
  symbol,
  price,
  asOf,
  source: 'manual',
})

describe('valuePortfolio', () => {
  it('values the docs/08 fixture: price 11 → value 660, unrealized 54, net result 145 with 20 net dividends', () => {
    const summary = valuePortfolio(computeLedger(docs08Trades()), [quote('FIX', '11')], '20')
    expect(summary.marketValue.toString()).toBe('660')
    expect(summary.unrealized.toString()).toBe('54')
    expect(summary.realized.toString()).toBe('71')
    expect(summary.dividendsReceivedNet.toString()).toBe('20')
    expect(summary.netResult.toString()).toBe('145')
    expect(summary.coverage).toEqual({ priced: 1, total: 1, complete: true })
    expect(summary.holdings[0]?.unrealizedReturn?.toFixed(4)).toBe('0.0891')
  })

  it('treats a missing price as unknown, never as cost or zero', () => {
    const summary = valuePortfolio(computeLedger([trade('BUY', 'NOPX', '2026-01-05', '100', '10')]), [])
    const [holding] = summary.holdings
    expect(holding?.quote).toBeNull()
    expect(holding?.marketValue).toBeNull()
    expect(holding?.unrealized).toBeNull()
    expect(holding?.unrealizedReturn).toBeNull()
    expect(summary.costBasis.toString()).toBe('1000')
    expect(summary.pricedCostBasis.toString()).toBe('0')
    expect(summary.marketValue.toString()).toBe('0')
    expect(summary.coverage).toEqual({ priced: 0, total: 1, complete: false })
  })

  it.each([['0'], ['-1'], ['abc']])('ignores an unusable quote price %s', (price) => {
    const summary = valuePortfolio(computeLedger([trade('BUY', 'BADQ', '2026-01-05', '10', '10')]), [quote('BADQ', price)])
    expect(summary.holdings[0]?.quote).toBeNull()
    expect(summary.coverage.complete).toBe(false)
  })

  it('uses the most recent quote when a symbol has several', () => {
    const summary = valuePortfolio(computeLedger([trade('BUY', 'MULTI', '2026-01-05', '10', '10')]), [
      quote('MULTI', '12', '2026-11-27T15:30:00+08:00'),
      quote('MULTI', '13', '2026-11-28T15:30:00+08:00'),
      quote('MULTI', '11', '2026-11-26T15:30:00+08:00'),
    ])
    expect(summary.holdings[0]?.quote?.price).toBe('13')
    expect(summary.marketValue.toString()).toBe('130')
  })

  it('ignores a quote whose timestamp cannot be parsed', () => {
    const summary = valuePortfolio(computeLedger([trade('BUY', 'STALE', '2026-01-05', '10', '10')]), [quote('STALE', '12', 'yesterday')])
    expect(summary.holdings[0]?.quote).toBeNull()
  })

  it('rejects a malformed dividends amount instead of treating it as zero', () => {
    expect(() => valuePortfolio(computeLedger(docs08Trades()), [], 'twenty')).toThrow(RangeError)
  })

  it('keeps the quote source and as-of time with each holding', () => {
    const summary = valuePortfolio(computeLedger(docs08Trades()), [quote('FIX', '11')])
    expect(summary.holdings[0]?.quote).toEqual({ symbol: 'FIX', price: '11', asOf: '2026-11-28T07:30:00+08:00', source: 'manual' })
  })
})
