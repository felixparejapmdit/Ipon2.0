import { HandCoins } from 'lucide-react'
import { ZERO, parseDecimal } from '../../core/decimal'
import { Money } from '../../components/money'
import { Badge, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui'
import { formatDate } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'

export function DividendsPage() {
  const { data, view } = usePortfolio()
  if (data === undefined || view === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const years = data.dividendYearTotals.map((row) => ({ year: row.year, amount: parseDecimal(row.amount) ?? ZERO })).sort((a, b) => b.year.localeCompare(a.year))
  const max = years.reduce((m, row) => (row.amount.gt(m) ? row.amount : m), ZERO)
  const dates = [...data.dividendEvents].sort((a, b) => b.payDate.localeCompare(a.payDate))

  if (years.length === 0 && dates.length === 0) {
    return (
      <>
        <PageHeader title="Dividends" />
        <Card>
          <EmptyState icon={HandCoins} title="No dividends recorded yet">
            Import your records from the previous IPON app to bring in dividend totals and dates.
          </EmptyState>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Dividends" description="What your holdings have paid you, as recorded." />
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <Card>
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold">Received by year</h2>
            <span className="text-sm text-muted">
              Total <Money value={view.totals.dividends} className="font-semibold text-ink" />
            </span>
          </div>
          <ul className="grid gap-3">
            {years.map((row) => (
              <li key={row.year}>
                <div className="flex items-baseline justify-between gap-3 text-[15px]">
                  <span className="font-medium">{row.year}</span>
                  <Money value={row.amount} className="font-semibold" />
                </div>
                <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-gold" style={{ width: max.isZero() ? '0%' : `${row.amount.div(max).times(100).toFixed(2)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-subtle">Totals imported from the previous app don't say whether tax was already deducted.</p>
        </Card>
        <Card>
          <h2 className="mb-3 text-base font-semibold">Dividend dates on record</h2>
          {dates.length === 0 ? (
            <p className="text-sm text-muted">No dividend dates recorded.</p>
          ) : (
            <ul className="divide-y divide-line">
              {dates.map((event) => (
                <li key={event.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p>
                      <span className="font-mono font-medium">{event.symbol}</span>
                      <span className="ml-2 text-sm text-muted">{event.type}</span>
                    </p>
                    <p className="text-sm text-subtle">
                      Ex-date {formatDate(event.exDate)} · paid {formatDate(event.payDate)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[15px] font-semibold">
                      <Money value={parseDecimal(event.ratePerShare)} />
                      <span className="text-sm font-normal text-muted"> / share</span>
                    </span>
                    <Badge>{event.source}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
