import { useState, type FormEvent, type ReactNode } from 'react'
import { BriefcaseBusiness, Trash2 } from 'lucide-react'
import { href } from '../../app/router'
import { useApp } from '../../app/state'
import { parseDecimal, ZERO } from '../../core/decimal'
import { deleteEvent, restoreEvent, setPrice, type PortfolioData } from '../../data/repository'
import { Delta, Money, PercentChange } from '../../components/money'
import { Badge, Button, Card, EmptyState, Field, IconButton, PageHeader, Sheet, Skeleton, cn } from '../../components/ui'
import { formatAsOf, formatDate, formatPercent, formatShares } from '../../lib/format'
import type { HoldingView, PortfolioView } from '../portfolio/model'
import { usePortfolio } from '../portfolio/usePortfolio'

type SortKey = 'invested' | 'value' | 'return' | 'name'

const SORTS: Record<SortKey, (a: HoldingView, b: HoldingView) => number> = {
  invested: (a, b) => b.costBasis.cmp(a.costBasis),
  value: (a, b) => (b.marketValue ?? ZERO).cmp(a.marketValue ?? ZERO),
  return: (a, b) => (b.unrealizedReturn?.toNumber() ?? Number.NEGATIVE_INFINITY) - (a.unrealizedReturn?.toNumber() ?? Number.NEGATIVE_INFINITY),
  name: (a, b) => a.symbol.localeCompare(b.symbol),
}

function HoldingRow({ holding }: { readonly holding: HoldingView }) {
  return (
    <li>
      <a href={href.holding(holding.symbol)} className="flex min-h-[76px] items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:bg-surface-2">
        <span aria-hidden="true" className="h-10 w-1 shrink-0 rounded-full" style={{ background: holding.color }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate">
            <span className="font-mono font-medium">{holding.symbol}</span>
            {holding.name !== null && <span className="ml-2 text-sm text-muted">{holding.name}</span>}
          </span>
          <span className="block text-sm text-subtle">
            {formatShares(holding.quantity)} sh · avg <Money value={holding.averageCost} />
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          {holding.quote === null ? <Badge tone="warn">Set price</Badge> : <Money value={holding.marketValue} className="font-semibold" />}
          <PercentChange value={holding.unrealizedReturn} className="text-sm" />
        </span>
      </a>
    </li>
  )
}

function HoldingsTable({ holdings }: { readonly holdings: readonly HoldingView[] }) {
  const head = 'px-4 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-subtle'
  return (
    <table className="w-full border-collapse text-[15px]">
      <thead className="border-b border-line">
        <tr>
          <th scope="col" className={cn(head, 'text-left')}>Stock</th>
          <th scope="col" className={cn(head, 'text-right')}>Shares</th>
          <th scope="col" className={cn(head, 'text-right')}>Avg cost</th>
          <th scope="col" className={cn(head, 'text-right')}>Price</th>
          <th scope="col" className={cn(head, 'text-right')}>Value</th>
          <th scope="col" className={cn(head, 'text-right')}>Unrealized</th>
          <th scope="col" className={cn(head, 'text-right')}>Weight</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {holdings.map((holding) => (
          <tr key={holding.symbol} className="transition hover:bg-surface-2">
            <td className="px-4 py-2">
              <a href={href.holding(holding.symbol)} className="flex min-h-11 items-center gap-3">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: holding.color }} />
                <span className="min-w-0">
                  <span className="block font-mono font-medium">{holding.symbol}</span>
                  {holding.name !== null && <span className="block max-w-[220px] truncate text-sm text-muted">{holding.name}</span>}
                </span>
              </a>
            </td>
            <td className="num px-4 py-2 text-right font-mono text-sm">{formatShares(holding.quantity)}</td>
            <td className="px-4 py-2 text-right font-mono text-sm">
              <Money value={holding.averageCost} />
            </td>
            <td className="px-4 py-2 text-right font-mono text-sm">{holding.quote === null ? <Badge tone="warn">Set price</Badge> : <Money value={parseDecimal(holding.quote.price)} />}</td>
            <td className="px-4 py-2 text-right font-mono text-sm font-medium">
              <Money value={holding.marketValue} />
            </td>
            <td className="px-4 py-2 text-right font-mono text-sm">
              <Delta value={holding.unrealized} percent={holding.unrealizedReturn} />
            </td>
            <td className="num px-4 py-2 text-right font-mono text-sm text-muted">{formatPercent(holding.weight)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function PriceForm({ symbol, current }: { readonly symbol: string; readonly current: string | null }) {
  const { db, notify } = useApp()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)
  async function save(event: FormEvent) {
    event.preventDefault()
    const price = parseDecimal(value.trim())
    if (price === null || price.lte(0)) {
      setError('Enter a price above zero.')
      return
    }
    await setPrice(db, { symbol, price: price.toString(), asOf: new Date().toISOString(), source: 'manual' })
    setValue('')
    setError(undefined)
    notify(`${symbol} price updated.`)
  }
  return (
    <form onSubmit={(event) => void save(event)} noValidate className="flex items-end gap-2">
      <Field className="flex-1" label="Current price per share (₱)" inputMode="decimal" autoComplete="off" placeholder={current ?? '0.00'} value={value} onChange={(event) => setValue(event.target.value)} error={error} />
      <Button type="submit" className="min-h-12">
        Save
      </Button>
    </form>
  )
}

function Stat({ label, value, note }: { readonly label: string; readonly value: ReactNode; readonly note?: string }) {
  return (
    <div className="rounded-xl bg-bg px-3 py-2.5">
      <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">{label}</dt>
      <dd className="mt-0.5 font-semibold">{value}</dd>
      {note !== undefined && <dd className="text-xs text-subtle">{note}</dd>}
    </div>
  )
}

function HoldingSheet({ symbol, view, data }: { readonly symbol: string | null; readonly view: PortfolioView; readonly data: PortfolioData }) {
  const { db, notify, openTrade } = useApp()
  const holding = symbol === null ? undefined : view.holdings.find((h) => h.symbol === symbol)
  const trades = data.events
    .flatMap((event) => (event.kind === 'TRADE' && event.symbol === symbol ? [event] : []))
    .sort((a, b) => (a.date === b.date ? b.sequence - a.sequence : a.date < b.date ? 1 : -1))
  const realized = view.ledger.sales.filter((sale) => sale.symbol === symbol).reduce((sum, sale) => sum.plus(sale.realized), ZERO)
  const close = () => {
    window.location.hash = href.holdings
  }
  const remove = async (id: string) => {
    const removed = await deleteEvent(db, id)
    if (removed !== undefined) notify('Trade deleted.', { label: 'Undo', run: () => void restoreEvent(db, removed) })
  }
  const trade = (side: 'BUY' | 'SELL') => {
    if (symbol === null) return
    close()
    openTrade({ symbol, side })
  }
  const name = holding?.name ?? (symbol === null ? undefined : data.profiles[symbol]?.name)
  return (
    <Sheet open={symbol !== null} onClose={close} title={symbol ?? ''} {...(name !== undefined && name !== null ? { description: name } : {})}>
      {holding === undefined ? (
        <p className="mb-4 text-[15px] text-muted">You hold no {symbol} shares now.</p>
      ) : (
        <dl className="mb-5 grid grid-cols-2 gap-2">
          <Stat label="Shares" value={<span className="num">{formatShares(holding.quantity)}</span>} />
          <Stat label="Average cost" value={<Money value={holding.averageCost} />} />
          <Stat label="Invested" value={<Money value={holding.costBasis} />} />
          <Stat
            label="Market value"
            value={<Money value={holding.marketValue} />}
            note={holding.quote === null ? 'no price yet' : `${holding.quote.source === 'manual' ? 'your price' : holding.quote.source}, ${formatAsOf(holding.quote.asOf)}`}
          />
          <div className="col-span-2">
            <Stat label="Unrealized" value={<Delta value={holding.unrealized} percent={holding.unrealizedReturn} />} />
          </div>
        </dl>
      )}
      {holding !== undefined && symbol !== null && (
        <div className="mb-5">
          <PriceForm key={symbol} symbol={symbol} current={holding.quote?.price ?? null} />
        </div>
      )}
      <div className="mb-6 grid grid-cols-2 gap-2">
        <Button onClick={() => trade('BUY')}>Buy more</Button>
        <Button disabled={holding === undefined} onClick={() => trade('SELL')}>
          Sell
        </Button>
      </div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">Trades</h3>
        {!realized.isZero() && (
          <span className="text-sm text-muted">
            Realized <Delta value={realized} />
          </span>
        )}
      </div>
      <ul className="divide-y divide-line">
        {trades.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-2.5">
            <Badge tone={item.side === 'BUY' ? 'gain' : 'loss'}>{item.side === 'BUY' ? 'Buy' : 'Sell'}</Badge>
            <span className="min-w-0 flex-1 text-sm">
              <span className="num block font-medium">
                {item.quantity} × <Money value={parseDecimal(item.price)} />
              </span>
              <span className="block text-subtle">
                {formatDate(item.date)}
                {item.fees !== '0' && (
                  <>
                    {' '}· fees <Money value={parseDecimal(item.fees)} />
                  </>
                )}
              </span>
            </span>
            <IconButton label={`Delete ${item.side === 'BUY' ? 'buy' : 'sell'} of ${item.quantity} ${item.symbol} on ${formatDate(item.date)}`} icon={Trash2} onClick={() => void remove(item.id)} />
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

export function HoldingsPage({ symbol }: { readonly symbol: string | null }) {
  const { view, data } = usePortfolio()
  const { openTrade } = useApp()
  const [sort, setSort] = useState<SortKey>('invested')
  if (view === undefined || data === undefined) {
    return (
      <div aria-busy="true" aria-label="Loading holdings" className="grid gap-2">
        <Skeleton className="mb-5 h-9 w-40" />
        {[0, 1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-[76px] rounded-2xl" />
        ))}
      </div>
    )
  }
  const rows = [...view.holdings].sort(SORTS[sort])
  return (
    <>
      <PageHeader
        title="Holdings"
        {...(rows.length > 0 ? { description: `${rows.length} open position${rows.length === 1 ? '' : 's'}` } : {})}
        {...(rows.length > 0
          ? {
              actions: (
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-muted">Sort by</span>
                  <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="min-h-11 rounded-xl border border-line-strong bg-surface px-3 font-semibold text-ink">
                    <option value="invested">Amount invested</option>
                    <option value="value">Market value</option>
                    <option value="return">Return</option>
                    <option value="name">Ticker</option>
                  </select>
                </label>
              ),
            }
          : {})}
      />
      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={BriefcaseBusiness}
            title="No open positions"
            actions={
              <Button variant="primary" onClick={() => openTrade()}>
                Record a trade
              </Button>
            }
          >
            Record a buy, or import your records from the previous IPON app.
          </EmptyState>
        </Card>
      ) : (
        <>
          <ul className="grid gap-2 lg:hidden">
            {rows.map((holding) => (
              <HoldingRow key={holding.symbol} holding={holding} />
            ))}
          </ul>
          {/* relative: makes the scroller the containing block of the cells' sr-only spans, else they widen the page. */}
          <Card className="relative hidden overflow-x-auto p-0 sm:p-0 lg:block">
            <HoldingsTable holdings={rows} />
          </Card>
        </>
      )}
      <HoldingSheet symbol={symbol} view={view} data={data} />
    </>
  )
}
