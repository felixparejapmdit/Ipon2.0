import type Decimal from 'decimal.js'
import { D, parseDecimal, ZERO } from '../decimal'

/** Scenario inputs for the Financial Freedom Journey (docs/05). All amounts in pesos as decimal strings. */
export interface FreedomInput {
  /** Dividend income wanted per month, after tax. */
  readonly targetMonthly: string
  /** Portfolio value today. */
  readonly startValue: string
  /** Yearly dividends after tax at current holdings, for progress today. */
  readonly currentAnnualNet: string
  /** Assumed dividend yield on value, percent per year, before tax. */
  readonly yieldPct: string
  /** Final tax on cash dividends as a fraction, from the dated rate table. */
  readonly taxRate: string
  readonly monthlyContribution: string
  /** Assumed change in prices, percent per year. */
  readonly priceGrowthPct: string
  readonly reinvest: boolean
  /** Projection horizon in years (default 50). */
  readonly maxYears?: number
}

export interface FreedomYear {
  readonly year: number
  /** Portfolio value at the end of the year. */
  readonly value: Decimal
  /** Yearly dividends after tax that this value would pay at the assumed yield. */
  readonly annualNetIncome: Decimal
}

export interface FreedomPlan {
  readonly targetAnnual: Decimal
  /** Value needed to pay the target at the assumed yield; null at a zero yield. */
  readonly requiredCapital: Decimal | null
  /** Current yearly income ÷ target (1 means reached). */
  readonly progress: Decimal
  /** Year 0 (today) to the year the target is reached, or to the horizon. */
  readonly path: readonly FreedomYear[]
  readonly yearsToTarget: number | null
}

/**
 * A scenario, not a promise: yearly steps with contributions, price growth and dividends at the
 * end of each year (conservative). Returns null when an input is not a valid number.
 */
export function planFreedom(input: FreedomInput): FreedomPlan | null {
  const target = parseDecimal(input.targetMonthly)
  const start = parseDecimal(input.startValue)
  const current = parseDecimal(input.currentAnnualNet)
  const yieldPct = parseDecimal(input.yieldPct)
  const tax = parseDecimal(input.taxRate)
  const contribution = parseDecimal(input.monthlyContribution)
  const growth = parseDecimal(input.priceGrowthPct)
  if (target === null || start === null || current === null || yieldPct === null || tax === null || contribution === null || growth === null) return null
  if (target.lte(0) || start.lt(0) || current.lt(0) || yieldPct.lt(0) || tax.lt(0) || tax.gte(1) || contribution.lt(0) || growth.lte(-100)) return null

  const netYield = yieldPct.div(100).times(new D(1).minus(tax))
  const targetAnnual = target.times(12)
  const incomeOf = (value: Decimal) => value.times(netYield)
  const maxYears = input.maxYears ?? 50

  const path: FreedomYear[] = [{ year: 0, value: start, annualNetIncome: incomeOf(start) }]
  let value = start
  let yearsToTarget: number | null = incomeOf(start).gte(targetAnnual) ? 0 : null
  for (let year = 1; yearsToTarget === null && year <= maxYears; year++) {
    const dividends = incomeOf(value)
    value = value.times(growth.div(100).plus(1)).plus(contribution.times(12)).plus(input.reinvest ? dividends : ZERO)
    path.push({ year, value, annualNetIncome: incomeOf(value) })
    if (incomeOf(value).gte(targetAnnual)) yearsToTarget = year
  }

  return {
    targetAnnual,
    requiredCapital: netYield.isZero() ? null : targetAnnual.div(netYield),
    progress: current.div(targetAnnual),
    path,
    yearsToTarget,
  }
}
