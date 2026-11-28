import { describe, expect, it } from 'vitest'
import { D } from '../../src/core/decimal'
import { scorePortfolioHealth } from '../../src/core/calculations/health'

// Fictional holdings: weights 40 / 20 / 30 / 10 %, one without a sector.
const holdings = [
  { symbol: 'XA', sector: 'Banks', value: new D(4000) },
  { symbol: 'XB', sector: 'Banks', value: new D(2000) },
  { symbol: 'XC', sector: 'REIT', value: new D(3000) },
  { symbol: 'XD', sector: null, value: new D(1000) },
]
const targets = ['XA', 'XB', 'XC', 'XD'].map((symbol) => ({ symbol, weightPct: '25' }))
const points = (value: { toDecimalPlaces: (dp: number) => { toString: () => string } } | null | undefined) => (value === null || value === undefined ? null : value.toDecimalPlaces(2).toString())

describe('scorePortfolioHealth', () => {
  const health = scorePortfolioHealth({ holdings, monthsWithIncome: 4, targets })
  const check = (name: string) => health.checks.find((c) => c.check === name)

  it('scores each check linearly between its full-marks and zero-marks thresholds', () => {
    expect([points(check('concentration')?.points), check('concentration')?.detail]).toEqual(['12.5', { symbol: 'XA', weight: '0.4' }])
    expect([points(check('sector')?.points), check('sector')?.detail]).toEqual(['11.11', { sector: 'Banks', weight: '0.6', coverage: '0.9' }])
    expect([points(check('income')?.points), check('income')?.detail]).toEqual(['16.67', { months: 4 }])
    expect([points(check('drift')?.points), check('drift')?.detail]).toEqual(['8.33', { drift: '0.2' }])
  })

  it('adds the checks into a score out of 100 with full coverage', () => {
    expect(health.score).toBe(49)
    expect(health.coverage).toEqual({ available: 4, total: 4 })
  })

  it('names the three checks that cost the most points first', () => {
    expect(health.drivers.map((d) => [d.check, points(d.lost)])).toEqual([
      ['drift', '16.67'],
      ['sector', '13.89'],
      ['concentration', '12.5'],
    ])
  })

  it('leaves out a check without data and rescales instead of guessing', () => {
    const result = scorePortfolioHealth({ holdings: holdings.map((h) => ({ ...h, sector: null })), monthsWithIncome: 4, targets })
    expect(result.checks.find((c) => c.check === 'sector')).toMatchObject({ points: null, unavailable: 'NO_SECTORS' })
    expect(result.coverage).toEqual({ available: 3, total: 4 })
    expect(result.score).toBe(50)
  })

  it('marks income and drift unavailable without dividend records or targets', () => {
    const result = scorePortfolioHealth({ holdings, monthsWithIncome: null, targets: [] })
    expect(result.checks.filter((c) => c.points === null).map((c) => [c.check, c.unavailable])).toEqual([
      ['income', 'NO_DIVIDENDS'],
      ['drift', 'NO_TARGETS'],
    ])
    expect(result.score).toBe(47)
  })

  it.each([
    [[{ symbol: 'XA', sector: 'Banks', value: new D(5000) }], 0],
    [['XA', 'XB', 'XC', 'XD', 'XE'].map((symbol) => ({ symbol, sector: symbol, value: new D(100) })), 100],
  ])('handles the extremes: %#', (input, expected) => {
    expect(scorePortfolioHealth({ holdings: input, monthsWithIncome: 6, targets: input.map((h) => ({ symbol: h.symbol, weightPct: String(100 / input.length) })) }).checks.find((c) => c.check === 'concentration')?.points?.toNumber()).toBe(expected === 0 ? 0 : 25)
  })

  it('has no score without holdings', () => {
    const result = scorePortfolioHealth({ holdings: [], monthsWithIncome: 3, targets })
    expect(result.score).toBeNull()
    expect(result.drivers).toEqual([])
  })
})
