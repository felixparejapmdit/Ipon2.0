import { useState, type FormEvent } from 'react'
import { TriangleAlert } from 'lucide-react'
import { useApp } from '../../app/state'
import { manilaDate } from '../../core/dates'
import { parseDecimal, ZERO } from '../../core/decimal'
import type { NetWorthSnapshot } from '../../core/migration/legacy'
import { saveSnapshot, setCash } from '../../data/repository'
import { Delta, Money } from '../../components/money'
import { Button, Card, Field, PageHeader, Skeleton } from '../../components/ui'
import { formatDate } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'

function Trend({ history }: { readonly history: readonly NetWorthSnapshot[] }) {
  const first = history[0]
  const last = history.at(-1)
  if (first === undefined || last === undefined || history.length < 2) return null
  const values = history.map((row) => Number(row.netWorth))
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 100},${36 - ((value - min) / span) * 32}`).join(' ')
  return (
    <figure className="mt-4">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-16 w-full" role="img" aria-label={`Net worth trend across ${values.length} saved snapshots, ${formatDate(first.date)} to ${formatDate(last.date)}`}>
        <polyline points={points} fill="none" stroke="var(--gold)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <figcaption aria-hidden="true" className="mt-1 flex justify-between text-xs text-subtle">
        <span>{formatDate(first.date)}</span>
        <span>{formatDate(last.date)}</span>
      </figcaption>
    </figure>
  )
}

export function NetWorthPage() {
  const { data, view } = usePortfolio()
  const { db, notify } = useApp()
  const [cashInput, setCashInput] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)
  if (data === undefined || view === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const { totals } = view
  const netWorth = totals.cash.plus(totals.marketValue)
  const history = [...data.snapshots].sort((a, b) => a.date.localeCompare(b.date))
  const label = 'text-xs font-semibold uppercase tracking-[0.08em] text-subtle'

  async function updateCash(event: FormEvent) {
    event.preventDefault()
    const value = parseDecimal(cashInput.trim())
    if (value === null || value.lt(0)) {
      setError('Enter zero or more.')
      return
    }
    await setCash(db, value.toString())
    setCashInput('')
    setError(undefined)
    notify('Cash balance updated.')
  }

  async function snapshot() {
    await saveSnapshot(db, { date: manilaDate(), cash: totals.cash.toString(), investmentValue: totals.marketValue.toString(), netWorth: netWorth.toString() })
    notify("Today's net worth saved.")
  }

  return (
    <>
      <PageHeader title="Net worth" description="Cash plus the market value of your priced holdings." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6">
        <Card>
          <p className={label}>Net worth today</p>
          <p className="mt-2 font-wide text-[clamp(30px,9vw,46px)] font-semibold leading-none tracking-[-0.03em]">
            <Money value={netWorth} />
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
            <div>
              <dt className={label}>Cash</dt>
              <dd className="mt-1 text-lg font-semibold">
                <Money value={totals.cash} />
              </dd>
            </div>
            <div>
              <dt className={label}>Investments</dt>
              <dd className="mt-1 text-lg font-semibold">
                <Money value={totals.marketValue} />
              </dd>
            </div>
          </dl>
          {!totals.coverage.complete && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm text-warn">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              Investments leave out holdings without a price.
            </p>
          )}
          <Trend history={history} />
          <Button variant="primary" className="mt-4" onClick={() => void snapshot()}>
            Save today's snapshot
          </Button>
        </Card>
        <div className="grid content-start gap-4">
          <Card>
            <form onSubmit={(event) => void updateCash(event)} noValidate className="flex items-end gap-2">
              <Field className="flex-1" label="Cash balance (₱)" inputMode="decimal" autoComplete="off" placeholder="0.00" value={cashInput} onChange={(event) => setCashInput(event.target.value)} error={error} />
              <Button type="submit" className="min-h-12">
                Update
              </Button>
            </form>
          </Card>
          <Card>
            <h2 className="mb-2 text-base font-semibold">History</h2>
            {history.length === 0 ? (
              <p className="text-sm text-muted">Save a snapshot to start tracking your net worth over time.</p>
            ) : (
              <ul className="divide-y divide-line">
                {[...history].reverse().map((row, index, list) => {
                  const previous = list[index + 1]
                  const change = previous === undefined ? null : (parseDecimal(row.netWorth) ?? ZERO).minus(parseDecimal(previous.netWorth) ?? ZERO)
                  return (
                    <li key={row.date} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-sm text-muted">{formatDate(row.date)}</span>
                      <span className="flex flex-col items-end">
                        <Money value={parseDecimal(row.netWorth)} className="font-semibold" />
                        {change !== null && <Delta value={change} className="text-sm" />}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
