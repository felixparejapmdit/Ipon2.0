import { History, Trash2, TriangleAlert } from 'lucide-react'
import { useApp } from '../../app/state'
import { parseDecimal } from '../../core/decimal'
import type { StoredEvent } from '../../data/db'
import { deleteEvent, restoreEvent } from '../../data/repository'
import { Money } from '../../components/money'
import { Badge, Button, Card, EmptyState, IconButton, PageHeader, Skeleton } from '../../components/ui'
import { formatDate, formatShares } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'

const monthFormat = new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', month: 'long', year: 'numeric' })
const monthLabel = (month: string) => {
  const [year = 0, index = 1] = month.split('-').map(Number)
  return monthFormat.format(new Date(Date.UTC(year, index - 1, 1)))
}

export function ActivityPage() {
  const { view, data } = usePortfolio()
  const { db, notify, openTrade } = useApp()
  if (view === undefined || data === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const problems = new Map(view.ledger.issues.filter((issue) => issue.severity === 'error').map((issue) => [issue.eventId, issue.message]))
  const events = [...data.events].sort((a, b) => (a.date === b.date ? b.sequence - a.sequence : a.date < b.date ? 1 : -1))
  const months = new Map<string, StoredEvent[]>()
  for (const event of events) months.set(event.date.slice(0, 7), [...(months.get(event.date.slice(0, 7)) ?? []), event])

  const remove = async (id: string) => {
    const removed = await deleteEvent(db, id)
    if (removed !== undefined) notify('Trade deleted.', { label: 'Undo', run: () => void restoreEvent(db, removed) })
  }

  return (
    <>
      <PageHeader title="Activity" description="Every trade on this device, newest first. Deleting a trade recalculates everything." />
      {problems.size > 0 && (
        <Card className="mb-4 border-warn/50">
          <h2 className="flex items-center gap-2 font-semibold">
            <TriangleAlert aria-hidden="true" className="size-5 text-warn" />
            {problems.size} trade{problems.size === 1 ? ' is' : 's are'} not applied
          </h2>
          <p className="mt-1 text-sm text-muted">They are marked below. Fix the date or quantity, or delete them.</p>
        </Card>
      )}
      {events.length === 0 ? (
        <Card>
          <EmptyState
            icon={History}
            title="No trades yet"
            actions={
              <Button variant="primary" onClick={() => openTrade()}>
                Record a trade
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4">
          {[...months].map(([month, items]) => (
            <Card key={month} className="py-2 sm:py-3">
              <h2 className="pb-1 pt-2 text-sm font-semibold uppercase tracking-[0.08em] text-subtle">{monthLabel(month)}</h2>
              <ul className="divide-y divide-line">
                {items.map((event) => {
                  if (event.kind !== 'TRADE') return null
                  const quantity = parseDecimal(event.quantity)
                  const price = parseDecimal(event.price)
                  const fees = parseDecimal(event.fees)
                  const gross = quantity !== null && price !== null ? quantity.times(price) : null
                  const total = gross === null || fees === null ? null : event.side === 'BUY' ? gross.plus(fees) : gross.minus(fees)
                  const problem = problems.get(event.id)
                  return (
                    <li key={event.id} className="flex items-center gap-3 py-3">
                      <Badge tone={event.side === 'BUY' ? 'gain' : 'loss'} className="w-12 justify-center">
                        {event.side === 'BUY' ? 'Buy' : 'Sell'}
                      </Badge>
                      <div className="min-w-0 flex-1">
                        <p className="truncate">
                          <span className="font-mono font-medium">{event.symbol}</span>
                          <span className="ml-2 text-sm text-muted">
                            {quantity !== null ? formatShares(quantity) : event.quantity} × <Money value={price} />
                          </span>
                        </p>
                        <p className="text-sm text-subtle">
                          {formatDate(event.date)}
                          {fees !== null && !fees.isZero() && (
                            <>
                              {' '}· fees <Money value={fees} />
                            </>
                          )}
                        </p>
                        {problem !== undefined && <p className="mt-1 text-sm font-medium text-warn">Not applied: {problem}</p>}
                      </div>
                      <Money value={total} className="hidden text-[15px] font-semibold sm:inline" />
                      <IconButton label={`Delete ${event.side === 'BUY' ? 'buy' : 'sell'} of ${event.quantity} ${event.symbol} on ${formatDate(event.date)}`} icon={Trash2} onClick={() => void remove(event.id)} />
                    </li>
                  )
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
