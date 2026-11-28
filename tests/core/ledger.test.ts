import { describe, expect, it } from 'vitest'
import { computeLedger } from '../../src/core/calculations/ledger'
import { adjust, docs08Trades, rename, trade } from './fixtures'

const codes = (issues: readonly { code: string; severity: string }[]) => issues.map((i) => `${i.code}:${i.severity}`)

describe('computeLedger — docs/08 weighted-average fixtures', () => {
  it('adds buy fees to cost basis: 100 @ 10 + fee 10 → basis 1010, average 10.10', () => {
    const { positions } = computeLedger([trade('BUY', 'FIX', '2026-01-05', '100', '10', '10')])
    expect(positions).toHaveLength(1)
    expect(positions[0]?.costBasis.toString()).toBe('1010')
    expect(positions[0]?.averageCost?.toFixed(2)).toBe('10.10')
  })

  it('realizes net proceeds minus removed basis: sell 40 @ 12 − fee 5 → net 475, removed 404, realized 71', () => {
    const { sales, realizedTotal } = computeLedger(docs08Trades())
    expect(sales).toHaveLength(1)
    expect(sales[0]?.grossProceeds.toString()).toBe('480')
    expect(sales[0]?.netProceeds.toString()).toBe('475')
    expect(sales[0]?.costRemoved.toString()).toBe('404')
    expect(sales[0]?.realized.toString()).toBe('71')
    expect(realizedTotal.toString()).toBe('71')
  })

  it('keeps the remaining 60 shares at basis 606', () => {
    const { positions } = computeLedger(docs08Trades())
    expect(positions[0]?.quantity.toString()).toBe('60')
    expect(positions[0]?.costBasis.toString()).toBe('606')
  })

  it('applies a 2:1 split without changing basis → 120 shares, basis 606, average 5.05', () => {
    const { positions, issues } = computeLedger([...docs08Trades(), adjust('FIX', '2026-03-01', '2', '1')])
    expect(issues).toEqual([])
    expect(positions[0]?.quantity.toString()).toBe('120')
    expect(positions[0]?.costBasis.toString()).toBe('606')
    expect(positions[0]?.averageCost?.toFixed(2)).toBe('5.05')
  })

  it('totals fees paid on buys and sells', () => {
    expect(computeLedger(docs08Trades()).feesTotal.toString()).toBe('15')
  })
})

describe('computeLedger — ordering, rounding and validation', () => {
  it('rejects an oversell, keeps the position and reports an error', () => {
    const result = computeLedger([
      trade('BUY', 'OVR', '2026-01-05', '10', '10'),
      trade('SELL', 'OVR', '2026-01-06', '15', '12'),
    ])
    expect(codes(result.issues)).toEqual(['OVERSELL:error'])
    expect(result.positions[0]?.quantity.toString()).toBe('10')
    expect(result.sales).toEqual([])
    expect(result.realizedTotal.toString()).toBe('0')
  })

  it('flags a same-day sell sequenced before its buy instead of silently dropping it', () => {
    const result = computeLedger([
      trade('SELL', 'SD', '2026-03-02', '10', '10', '0', { sequence: 1 }),
      trade('BUY', 'SD', '2026-03-02', '10', '10', '0', { sequence: 2 }),
    ])
    expect(codes(result.issues)).toEqual(['OVERSELL:error'])
    expect(result.positions[0]?.quantity.toString()).toBe('10')
  })

  it('orders same-day events by sequence, not by input order', () => {
    const result = computeLedger([
      trade('SELL', 'SD', '2026-03-02', '10', '12', '0', { sequence: 2 }),
      trade('BUY', 'SD', '2026-03-02', '10', '10', '0', { sequence: 1 }),
    ])
    expect(result.issues).toEqual([])
    expect(result.positions).toEqual([])
    expect(result.realizedTotal.toString()).toBe('20')
  })

  it('orders events by trade date regardless of input order', () => {
    const result = computeLedger([
      trade('SELL', 'ORD', '2026-05-01', '5', '20'),
      trade('BUY', 'ORD', '2026-04-01', '10', '10'),
    ])
    expect(result.issues).toEqual([])
    expect(result.positions[0]?.quantity.toString()).toBe('5')
    expect(result.realizedTotal.toString()).toBe('50')
  })

  it('clears residual basis on full liquidation so no rounding dust remains', () => {
    const result = computeLedger([
      trade('BUY', 'DUST', '2026-01-05', '3', '333', '1'),
      trade('SELL', 'DUST', '2026-02-05', '1', '400'),
      trade('SELL', 'DUST', '2026-03-05', '2', '400'),
    ])
    expect(result.positions).toEqual([])
    expect(result.realizedTotal.toString()).toBe('200')
  })

  it('computes exact decimal results where binary floating point fails', () => {
    const result = computeLedger([
      trade('BUY', 'FL', '2026-01-05', '100', '1.1'),
      trade('BUY', 'FL', '2026-01-06', '100', '2.2'),
      trade('SELL', 'FL', '2026-01-07', '200', '3'),
    ])
    expect(result.realizedTotal.toString()).toBe('270')
  })

  it('reports negative returns: buy 100 @ 10, sell 100 @ 8 − fee 5 → realized −205', () => {
    const result = computeLedger([
      trade('BUY', 'NEG', '2026-01-05', '100', '10'),
      trade('SELL', 'NEG', '2026-02-05', '100', '8', '5'),
    ])
    expect(result.realizedTotal.toString()).toBe('-205')
  })

  it('flags duplicate ids but still applies both events', () => {
    const result = computeLedger([
      trade('BUY', 'DUP', '2026-01-05', '10', '10', '0', { id: 'same' }),
      trade('BUY', 'DUP', '2026-01-06', '10', '10', '0', { id: 'same' }),
    ])
    expect(codes(result.issues)).toEqual(['DUPLICATE_ID:warning'])
    expect(result.positions[0]?.quantity.toString()).toBe('20')
  })

  it.each([
    ['fractional quantity', trade('BUY', 'BAD', '2026-01-05', '1.5', '10'), 'INVALID_QUANTITY'],
    ['zero quantity', trade('BUY', 'BAD', '2026-01-05', '0', '10'), 'INVALID_QUANTITY'],
    ['non-numeric quantity', trade('BUY', 'BAD', '2026-01-05', 'abc', '10'), 'INVALID_QUANTITY'],
    ['zero price', trade('BUY', 'BAD', '2026-01-05', '10', '0'), 'INVALID_PRICE'],
    ['negative fees', trade('BUY', 'BAD', '2026-01-05', '10', '10', '-1'), 'INVALID_FEES'],
    ['impossible date', trade('BUY', 'BAD', '2026-02-30', '10', '10'), 'INVALID_DATE'],
    ['non-ISO date', trade('BUY', 'BAD', '28/11/2026', '10', '10'), 'INVALID_DATE'],
    ['lowercase symbol', trade('BUY', 'bad', '2026-01-05', '10', '10'), 'INVALID_SYMBOL'],
  ])('rejects %s without applying it', (_label, event, code) => {
    const result = computeLedger([event])
    expect(codes(result.issues)).toEqual([`${code}:error`])
    expect(result.positions).toEqual([])
  })

  it('breaks exact date and sequence ties by id so results never depend on input order', () => {
    const result = computeLedger([
      trade('SELL', 'TIE', '2026-03-02', '10', '12', '0', { id: 'b', sequence: 7 }),
      trade('BUY', 'TIE', '2026-03-02', '10', '10', '0', { id: 'a', sequence: 7 }),
    ])
    expect(result.issues).toEqual([])
    expect(result.realizedTotal.toString()).toBe('20')
  })

  it('ignores events dated on or after the `before` date', () => {
    const result = computeLedger(
      [trade('BUY', 'CUT', '2026-03-09', '10', '10'), trade('BUY', 'CUT', '2026-03-10', '10', '10')],
      { before: '2026-03-10' },
    )
    expect(result.positions[0]?.quantity.toString()).toBe('10')
  })
})

describe('computeLedger — corporate actions', () => {
  it('applies a 10% stock dividend (11:10) to shares only', () => {
    const { positions } = computeLedger([
      trade('BUY', 'STK', '2026-01-05', '100', '10'),
      adjust('STK', '2026-02-01', '11', '10', 'STOCK_DIVIDEND'),
    ])
    expect(positions[0]?.quantity.toString()).toBe('110')
    expect(positions[0]?.costBasis.toString()).toBe('1000')
  })

  it('warns when an adjustment leaves fractional shares and keeps the exact quantity', () => {
    const result = computeLedger([
      trade('BUY', 'RVS', '2026-01-05', '3', '10'),
      adjust('RVS', '2026-02-01', '1', '2', 'REVERSE_SPLIT'),
    ])
    expect(codes(result.issues)).toEqual(['FRACTIONAL_SHARES:warning'])
    expect(result.positions[0]?.quantity.toString()).toBe('1.5')
  })

  it('warns when an adjustment has no open position', () => {
    expect(codes(computeLedger([adjust('NONE', '2026-02-01', '2', '1')]).issues)).toEqual(['NO_POSITION:warning'])
  })

  it('rejects a non-positive ratio', () => {
    const result = computeLedger([trade('BUY', 'RAT', '2026-01-05', '10', '10'), adjust('RAT', '2026-02-01', '0', '1')])
    expect(codes(result.issues)).toEqual(['INVALID_RATIO:error'])
    expect(result.positions[0]?.quantity.toString()).toBe('10')
  })

  it('moves a position to its new symbol', () => {
    const { positions } = computeLedger([trade('BUY', 'OLDCO', '2026-01-05', '10', '10'), rename('OLDCO', '2026-02-01', 'NEWCO')])
    expect(positions.map((p) => p.symbol)).toEqual(['NEWCO'])
    expect(positions[0]?.costBasis.toString()).toBe('100')
  })

  it('warns when a symbol change has no open position', () => {
    expect(codes(computeLedger([rename('GHOST', '2026-02-01', 'NEWCO')]).issues)).toEqual(['NO_POSITION:warning'])
  })

  it('rejects a symbol change to an invalid symbol', () => {
    const result = computeLedger([trade('BUY', 'OLDCO', '2026-01-05', '10', '10'), rename('OLDCO', '2026-02-01', 'new-co')])
    expect(codes(result.issues)).toEqual(['INVALID_SYMBOL:error'])
    expect(result.positions.map((p) => p.symbol)).toEqual(['OLDCO'])
  })

  it('rejects a symbol change into a symbol that is already held', () => {
    const result = computeLedger([
      trade('BUY', 'OLDCO', '2026-01-05', '10', '10'),
      trade('BUY', 'NEWCO', '2026-01-05', '5', '10'),
      rename('OLDCO', '2026-02-01', 'NEWCO'),
    ])
    expect(codes(result.issues)).toEqual(['SYMBOL_CONFLICT:error'])
    expect(result.positions.map((p) => p.symbol)).toEqual(['NEWCO', 'OLDCO'])
  })
})
