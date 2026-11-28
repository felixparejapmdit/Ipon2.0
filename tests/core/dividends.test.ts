import { describe, expect, it } from 'vitest'
import { entitledQuantity, estimateCashDividend } from '../../src/core/calculations/dividends'
import { adjust, trade } from './fixtures'

describe('entitledQuantity', () => {
  it('entitles shares held at the end of the day before the ex-date', () => {
    expect(entitledQuantity([trade('BUY', 'DIV', '2026-03-09', '100', '10')], 'DIV', '2026-03-10').toString()).toBe('100')
  })

  it('does not entitle a buy dated on the ex-date', () => {
    expect(entitledQuantity([trade('BUY', 'DIV', '2026-03-10', '100', '10')], 'DIV', '2026-03-10').toString()).toBe('0')
  })

  it('keeps entitlement when the shares are sold on the ex-date', () => {
    const events = [trade('BUY', 'DIV', '2026-03-01', '100', '10'), trade('SELL', 'DIV', '2026-03-10', '100', '11')]
    expect(entitledQuantity(events, 'DIV', '2026-03-10').toString()).toBe('100')
  })

  it('applies corporate actions dated before the ex-date', () => {
    const events = [trade('BUY', 'DIV', '2026-03-01', '100', '10'), adjust('DIV', '2026-03-05', '2', '1')]
    expect(entitledQuantity(events, 'DIV', '2026-03-10').toString()).toBe('200')
  })

  it('returns zero for a symbol that is not held', () => {
    expect(entitledQuantity([], 'NONE', '2026-03-10').toString()).toBe('0')
  })
})

describe('estimateCashDividend', () => {
  it('splits gross into withholding and net: 1,000 shares × ₱0.25 at 10% → 250 / 25 / 225', () => {
    const estimate = estimateCashDividend({ quantity: '1000', ratePerShare: '0.25', withholdingRate: '0.10' })
    expect(estimate.gross.toString()).toBe('250')
    expect(estimate.tax.toString()).toBe('25')
    expect(estimate.net.toString()).toBe('225')
  })

  it.each([
    ['negative quantity', { quantity: '-1', ratePerShare: '0.25', withholdingRate: '0.10' }],
    ['negative rate', { quantity: '100', ratePerShare: '-0.1', withholdingRate: '0.10' }],
    ['withholding of 100%', { quantity: '100', ratePerShare: '0.25', withholdingRate: '1' }],
    ['non-numeric input', { quantity: 'many', ratePerShare: '0.25', withholdingRate: '0.10' }],
  ])('rejects %s', (_label, input) => {
    expect(() => estimateCashDividend(input)).toThrow(RangeError)
  })
})
