import { describe, expect, it } from 'vitest'
import { addYears, isIsoDate, manilaDate, manilaMonth, monthRange, shiftMonth } from '../../src/core/dates'
import { CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, rateOn, STOCK_TRANSACTION_TAX, type RatePeriod } from '../../src/core/rates'

describe('manilaDate', () => {
  it.each([
    ['07:30 in Manila (legacy toISOString gave the previous day)', '2026-11-28T07:30:00+08:00', '2026-11-28'],
    ['23:30 UTC is already the next day in Manila', '2026-11-27T23:30:00Z', '2026-11-28'],
    ['last second of the Manila day', '2026-11-28T15:59:59Z', '2026-11-28'],
    ['first second of the next Manila day', '2026-11-28T16:00:00Z', '2026-11-29'],
  ])('%s', (_label, instant, expected) => {
    expect(manilaDate(new Date(instant))).toBe(expected)
  })

  it('derives the Manila month on the 1st before 08:00', () => {
    expect(manilaMonth(new Date('2026-12-01T06:00:00+08:00'))).toBe('2026-12')
  })
})

describe('calendar arithmetic', () => {
  it.each([
    ['2026-03-30', 1, '2027-03-30'],
    ['2028-02-29', 1, '2029-02-28'],
    ['2027-02-28', 1, '2028-02-28'],
    ['2026-11-29', -1, '2025-11-29'],
  ])('addYears(%s, %i) is %s', (date, years, expected) => {
    expect(addYears(date, years)).toBe(expected)
  })

  it('shifts months across year boundaries', () => {
    expect([shiftMonth('2026-11', -12), shiftMonth('2026-11', 2), shiftMonth('2026-01', -1)]).toEqual(['2025-11', '2027-01', '2025-12'])
  })

  it('lists consecutive months', () => {
    expect(monthRange('2026-11', 3)).toEqual(['2026-11', '2026-12', '2027-01'])
    expect(monthRange('2026-11', 0)).toEqual([])
  })
})

describe('isIsoDate', () => {
  it.each([
    ['2024-02-29', true],
    ['2026-02-29', false],
    ['2026-13-01', false],
    ['2026-1-01', false],
    ['2026-11-28T00:00', false],
  ])('%s → %s', (value, expected) => {
    expect(isIsoDate(value)).toBe(expected)
  })

  it('rejects non-strings', () => {
    expect(isIsoDate(20261128)).toBe(false)
  })
})

describe('versioned Philippine rates', () => {
  it('applies the stock transaction tax by sale date (0.6% to 2025-06-30, 0.1% from 2025-07-01)', () => {
    expect(rateOn(STOCK_TRANSACTION_TAX, '2025-06-30')?.rate).toBe('0.006')
    expect(rateOn(STOCK_TRANSACTION_TAX, '2025-07-01')?.rate).toBe('0.001')
  })

  it('returns null where no verified period exists, so callers ask for actual amounts', () => {
    expect(rateOn(STOCK_TRANSACTION_TAX, '2017-12-31')).toBeNull()
    expect(rateOn(CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, '1999-12-31')).toBeNull()
  })

  it('applies the 10% final tax on cash dividends for resident individuals', () => {
    expect(rateOn(CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, '2026-11-28')?.rate).toBe('0.10')
  })

  it.each([
    ['stock transaction tax', STOCK_TRANSACTION_TAX],
    ['dividend final tax', CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL],
  ])('%s periods are ordered, non-overlapping and sourced', (_label, periods: readonly RatePeriod[]) => {
    periods.forEach((period, index) => {
      expect(period.basis.length).toBeGreaterThan(0)
      expect(period.source.length).toBeGreaterThan(0)
      const following = periods[index + 1]
      if (following !== undefined) {
        expect(period.to).toBeDefined()
        expect((period.to ?? '') < following.from).toBe(true)
      }
    })
  })
})
