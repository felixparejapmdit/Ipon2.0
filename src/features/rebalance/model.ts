import type Decimal from 'decimal.js'
import { parseDecimal, ZERO } from '../../core/decimal'
import type { HoldingView } from '../portfolio/model'

export interface RebalanceRow {
  readonly symbol: string
  readonly name: string | null
  readonly color: string
  readonly value: Decimal
  readonly currentWeight: Decimal
  readonly targetWeight: Decimal | null
  /** Pesos to add (positive) or reduce (negative) to reach the target; null without a target. */
  readonly difference: Decimal | null
}

export interface RebalancePlan {
  /** Market value when every holding is priced; otherwise amounts invested, so unknown prices are never guessed. */
  readonly basis: 'market' | 'cost'
  readonly total: Decimal
  readonly targetSum: Decimal
  readonly rows: readonly RebalanceRow[]
}

export function computeRebalance(holdings: readonly HoldingView[], targets: readonly { readonly symbol: string; readonly weightPct: string }[]): RebalancePlan {
  const basis = holdings.every((holding) => holding.marketValue !== null) ? 'market' : 'cost'
  const valueOf = (holding: HoldingView): Decimal => (basis === 'market' ? (holding.marketValue ?? ZERO) : holding.costBasis)
  const total = holdings.reduce((sum, holding) => sum.plus(valueOf(holding)), ZERO)
  const targetPct = new Map(targets.map((target) => [target.symbol, parseDecimal(target.weightPct)]))
  let targetSum = ZERO
  const rows = holdings.map((holding): RebalanceRow => {
    const value = valueOf(holding)
    const pct = targetPct.get(holding.symbol) ?? null
    const targetWeight = pct === null ? null : pct.div(100)
    if (pct !== null) targetSum = targetSum.plus(pct)
    return {
      symbol: holding.symbol,
      name: holding.name,
      color: holding.color,
      value,
      currentWeight: total.isZero() ? ZERO : value.div(total),
      targetWeight,
      difference: targetWeight === null ? null : targetWeight.times(total).minus(value),
    }
  })
  return { basis, total, targetSum, rows }
}
