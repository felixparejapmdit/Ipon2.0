import { useState } from 'react'
import { Scale } from 'lucide-react'
import { useApp } from '../../app/state'
import { D, parseDecimal } from '../../core/decimal'
import { setTargets } from '../../data/repository'
import { Money } from '../../components/money'
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui'
import { formatPercent } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'
import { computeRebalance } from './model'

export function RebalancePage() {
  const { data, view } = usePortfolio()
  const { db, notify } = useApp()
  const [draft, setDraft] = useState<Record<string, string> | null>(null)
  if (data === undefined || view === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const saved: Record<string, string> = Object.fromEntries(data.targets.map((target) => [target.symbol, target.weightPct]))
  const values = draft ?? saved
  const targets = Object.entries(values).flatMap(([symbol, pct]) => {
    const value = parseDecimal(pct.trim())
    return value !== null && value.gt(0) && value.lte(100) ? [{ symbol, weightPct: value.toString() }] : []
  })
  const plan = computeRebalance(view.holdings, targets)
  const tolerance = plan.total.times('0.005').gt(50) ? plan.total.times('0.005') : new D(50)

  async function save() {
    await setTargets(db, targets)
    setDraft(null)
    notify('Targets saved.')
  }

  return (
    <>
      <PageHeader title="Rebalance" description="Set the share you want for each holding. IPON shows the gap in pesos: arithmetic on your own targets, not advice." />
      {plan.rows.length === 0 ? (
        <Card>
          <EmptyState icon={Scale} title="No holdings to balance">
            Record trades or import your records first.
          </EmptyState>
        </Card>
      ) : (
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">{plan.basis === 'market' ? 'Based on market value.' : 'Based on amounts invested, because some holdings have no price.'}</p>
            <Badge tone={plan.targetSum.gt(100) ? 'warn' : 'neutral'}>Targets total {plan.targetSum.toDecimalPlaces(2).toString()}%</Badge>
          </div>
          <ul className="divide-y divide-line">
            {plan.rows.map((row) => {
              const gap = row.difference
              return (
                <li key={row.symbol} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3">
                  <div className="min-w-0">
                    <p className="[overflow-wrap:anywhere]">
                      <span className="font-mono font-medium">{row.symbol}</span>
                      {row.name !== null && <span className="ml-2 text-sm text-muted">{row.name}</span>}
                    </p>
                    <p className="text-sm text-subtle">
                      Now {formatPercent(row.currentWeight)} · <Money value={row.value} />
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="sr-only">Target percent for {row.symbol}</span>
                    <input
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="—"
                      value={values[row.symbol] ?? ''}
                      onChange={(event) => setDraft({ ...values, [row.symbol]: event.target.value })}
                      className="min-h-11 w-20 rounded-xl border border-line-strong bg-bg px-3 text-right text-base"
                    />
                    <span className="text-muted">%</span>
                  </label>
                  <p className="col-span-2 text-sm">
                    {gap === null ? (
                      <span className="text-subtle">No target set</span>
                    ) : gap.abs().lte(tolerance) ? (
                      <Badge tone="gain">On target</Badge>
                    ) : gap.gt(0) ? (
                      <span>
                        Add <Money value={gap} className="font-semibold" /> to reach {formatPercent(row.targetWeight ?? new D(0))}
                      </span>
                    ) : (
                      <span>
                        Reduce by <Money value={gap.abs()} className="font-semibold" /> to reach {formatPercent(row.targetWeight ?? new D(0))}
                      </span>
                    )}
                  </p>
                </li>
              )
            })}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" disabled={draft === null} onClick={() => void save()}>
              Save targets
            </Button>
            <p className="text-xs text-subtle">Gaps under ₱50 or 0.5% of the portfolio count as on target.</p>
          </div>
        </Card>
      )}
    </>
  )
}
