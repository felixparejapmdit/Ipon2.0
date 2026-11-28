import type Decimal from 'decimal.js'
import { D, parseDecimal, ZERO } from '../decimal'

export type HealthCheckName = 'concentration' | 'sector' | 'income' | 'drift'
export type Unavailable = 'NO_SECTORS' | 'NO_DIVIDENDS' | 'NO_TARGETS'

/**
 * Transparent thresholds (docs/05, decision D-025). Each check is worth 25 points: full marks at or better
 * than `full`, none at or worse than `zero`, linear in between. These describe spread, not advice.
 */
export const HEALTH_RULES = {
  concentration: { full: '0.20', zero: '0.60' },
  sector: { full: '0.35', zero: '0.80' },
  incomeMonthsForFull: 6,
  drift: { full: '0', zero: '0.30' },
} as const
export const CHECK_POINTS = 25

export interface HealthCheck {
  readonly check: HealthCheckName
  /** Null when the check has no data; it is then left out of the score, never guessed. */
  readonly points: Decimal | null
  readonly max: number
  readonly unavailable: Unavailable | null
  /** What the check measured, for the explanation on screen. */
  readonly detail: Readonly<Record<string, string | number>>
}

export interface HealthInput {
  /** Value per holding: market value when every holding is priced, otherwise amounts invested. */
  readonly holdings: readonly { readonly symbol: string; readonly sector: string | null; readonly value: Decimal }[]
  /** Months with dividend income in the last 12, or null when no dividends are on record at all. */
  readonly monthsWithIncome: number | null
  /** The owner's allocation targets, in percent. */
  readonly targets: readonly { readonly symbol: string; readonly weightPct: string }[]
}

export interface HealthScore {
  /** 0–100 over the checks that have data; null without holdings. */
  readonly score: number | null
  readonly checks: readonly HealthCheck[]
  /** Checks that cost the most points, largest first (at most three). */
  readonly drivers: readonly { readonly check: HealthCheckName; readonly lost: Decimal }[]
  readonly coverage: { readonly available: number; readonly total: number }
}

const linear = (value: Decimal, rule: { readonly full: string; readonly zero: string }): Decimal => {
  const share = new D(rule.zero).minus(value).div(new D(rule.zero).minus(rule.full))
  return D.max(0, D.min(1, share)).times(CHECK_POINTS)
}

/** Portfolio Health Score (docs/05): concentration, sector spread, income consistency and drift from targets. */
export function scorePortfolioHealth(input: HealthInput): HealthScore {
  const total = input.holdings.reduce((sum, h) => sum.plus(h.value), ZERO)
  if (input.holdings.length === 0 || total.lte(0)) return { score: null, checks: [], drivers: [], coverage: { available: 0, total: 4 } }
  const weight = (value: Decimal) => value.div(total)

  const largest = input.holdings.reduce((top, h) => (h.value.gt(top.value) ? h : top))
  const concentration: HealthCheck = {
    check: 'concentration',
    points: linear(weight(largest.value), HEALTH_RULES.concentration),
    max: CHECK_POINTS,
    unavailable: null,
    detail: { symbol: largest.symbol, weight: weight(largest.value).toString() },
  }

  const sectors = new Map<string, Decimal>()
  for (const h of input.holdings) if (h.sector !== null && h.sector.trim() !== '') sectors.set(h.sector, (sectors.get(h.sector) ?? ZERO).plus(h.value))
  const known = [...sectors.values()].reduce((sum, v) => sum.plus(v), ZERO)
  const [topSector, topValue] = [...sectors.entries()].reduce<[string, Decimal]>((top, entry) => (entry[1].gt(top[1]) ? entry : top), ['', ZERO])
  const sector: HealthCheck =
    sectors.size === 0
      ? { check: 'sector', points: null, max: CHECK_POINTS, unavailable: 'NO_SECTORS', detail: {} }
      : { check: 'sector', points: linear(weight(topValue), HEALTH_RULES.sector), max: CHECK_POINTS, unavailable: null, detail: { sector: topSector, weight: weight(topValue).toString(), coverage: weight(known).toString() } }

  const income: HealthCheck =
    input.monthsWithIncome === null
      ? { check: 'income', points: null, max: CHECK_POINTS, unavailable: 'NO_DIVIDENDS', detail: {} }
      : { check: 'income', points: D.min(1, new D(input.monthsWithIncome).div(HEALTH_RULES.incomeMonthsForFull)).times(CHECK_POINTS), max: CHECK_POINTS, unavailable: null, detail: { months: input.monthsWithIncome } }

  const targets = new Map(input.targets.flatMap((t) => { const pct = parseDecimal(t.weightPct); return pct === null ? [] : [[t.symbol, pct.div(100)] as const] }))
  let drift: HealthCheck = { check: 'drift', points: null, max: CHECK_POINTS, unavailable: 'NO_TARGETS', detail: {} }
  if (targets.size > 0) {
    const values = new Map(input.holdings.map((h) => [h.symbol, weight(h.value)]))
    const symbols = new Set([...values.keys(), ...targets.keys()])
    const distance = [...symbols].reduce((sum, s) => sum.plus((values.get(s) ?? ZERO).minus(targets.get(s) ?? ZERO).abs()), ZERO).div(2)
    drift = { check: 'drift', points: linear(distance, HEALTH_RULES.drift), max: CHECK_POINTS, unavailable: null, detail: { drift: distance.toString() } }
  }

  const checks = [concentration, sector, income, drift]
  const scored = checks.filter((c): c is HealthCheck & { points: Decimal } => c.points !== null)
  const earned = scored.reduce((sum, c) => sum.plus(c.points), ZERO)
  const possible = scored.length * CHECK_POINTS
  return {
    score: earned.div(possible).times(100).toDecimalPlaces(0, D.ROUND_HALF_UP).toNumber(),
    checks,
    drivers: scored
      .map((c) => ({ check: c.check, lost: new D(c.max).minus(c.points) }))
      .filter((d) => d.lost.gt(0))
      .sort((a, b) => b.lost.comparedTo(a.lost))
      .slice(0, 3),
    coverage: { available: scored.length, total: checks.length },
  }
}
