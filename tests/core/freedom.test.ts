import { describe, expect, it } from 'vitest'
import { planFreedom, type FreedomInput } from '../../src/core/calculations/freedom'

// Fictional amounts only.
const base: FreedomInput = {
  targetMonthly: '6000',
  startValue: '1000000',
  currentAnnualNet: '24000',
  yieldPct: '6',
  taxRate: '0.10',
  monthlyContribution: '10000',
  priceGrowthPct: '0',
  reinvest: true,
}
const money = (value: { toFixed: (dp: number) => string } | null | undefined) => (value === null || value === undefined ? null : value.toFixed(2))

describe('planFreedom', () => {
  it('works out the capital needed at the assumed yield after tax', () => {
    const plan = planFreedom({ ...base, targetMonthly: '20000' })
    expect([money(plan?.targetAnnual), money(plan?.requiredCapital), plan?.progress.toDecimalPlaces(4).toString()]).toEqual(['240000.00', '4444444.44', '0.1'])
  })

  it('projects value and income year by year, reinvesting dividends', () => {
    const plan = planFreedom(base)
    expect(plan?.path.slice(0, 3).map((y) => [y.year, money(y.value), money(y.annualNetIncome)])).toEqual([
      [0, '1000000.00', '54000.00'],
      [1, '1174000.00', '63396.00'],
      [2, '1357396.00', '73299.38'],
    ])
    expect(plan?.yearsToTarget).toBe(2)
    expect(plan?.path).toHaveLength(3)
  })

  it('takes longer when dividends are spent instead of reinvested', () => {
    const plan = planFreedom({ ...base, reinvest: false })
    expect(plan?.path.map((y) => money(y.value))).toEqual(['1000000.00', '1120000.00', '1240000.00', '1360000.00'])
    expect(plan?.yearsToTarget).toBe(3)
  })

  it('applies price growth before adding contributions', () => {
    const plan = planFreedom({ ...base, monthlyContribution: '0', reinvest: false, priceGrowthPct: '5', targetMonthly: '1000000' })
    expect(plan?.path.slice(0, 3).map((y) => money(y.value))).toEqual(['1000000.00', '1050000.00', '1102500.00'])
  })

  it('is already there when current value covers the target', () => {
    const plan = planFreedom({ ...base, targetMonthly: '4000' })
    expect(plan?.yearsToTarget).toBe(0)
    expect(plan?.path).toHaveLength(1)
  })

  it('stops at the horizon without reaching an unreachable target', () => {
    const plan = planFreedom({ ...base, yieldPct: '0', maxYears: 10 })
    expect([plan?.requiredCapital, plan?.yearsToTarget, plan?.path.length]).toEqual([null, null, 11])
  })

  it.each([
    [{ targetMonthly: '0' }],
    [{ targetMonthly: 'abc' }],
    [{ yieldPct: '-1' }],
    [{ taxRate: '1' }],
    [{ monthlyContribution: '-5' }],
    [{ startValue: '-1' }],
    [{ priceGrowthPct: '-100' }],
  ])('rejects invalid input %o', (change) => {
    expect(planFreedom({ ...base, ...change })).toBeNull()
  })
})
