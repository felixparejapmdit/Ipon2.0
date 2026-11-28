import { useMemo, useState, type ReactNode } from 'react'
import type Decimal from 'decimal.js'
import { useApp } from '../../app/state'
import { analyzeDividendIncome } from '../../core/calculations/dividendIncome'
import type { IssueCode, LedgerEvent } from '../../core/calculations/ledger'
import { simulateBuy, simulatePriceChange, type PositionState } from '../../core/calculations/whatIf'
import { manilaDate } from '../../core/dates'
import { parseDecimal } from '../../core/decimal'
import { Delta, Money } from '../../components/money'
import { Badge, Button, Card, cn, Field, PageHeader, Segmented, Skeleton } from '../../components/ui'
import { formatPercent, formatShares } from '../../lib/format'
import type { HoldingView } from '../portfolio/model'
import { usePortfolio } from '../portfolio/usePortfolio'

type Mode = 'buy' | 'move'
const ERRORS: Partial<Record<IssueCode, string>> = {
  INVALID_SYMBOL: 'Enter a PSE ticker.',
  INVALID_QUANTITY: 'Enter whole shares above zero.',
  INVALID_PRICE: 'Enter a price above zero.',
  INVALID_FEES: 'Fees can’t be negative.',
}

function Row({ label, now, after }: { readonly label: ReactNode; readonly now: ReactNode; readonly after: ReactNode }) {
  return (
    // Label above two value columns in a narrow card; one line once the card is wide enough for long amounts.
    <div className="grid grid-cols-2 items-baseline gap-x-3 gap-y-0.5 py-2.5 @md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <dt className="col-span-2 text-sm text-muted @md:col-span-1">{label}</dt>
      <dd className="text-right text-sm @md:text-base">{now}</dd>
      <dd className="text-right text-sm font-semibold @md:text-base">{after}</dd>
    </div>
  )
}

function BuyMore({ events, holdings, rates, symbols, today }: { readonly events: readonly LedgerEvent[]; readonly holdings: readonly HoldingView[]; readonly rates: ReadonlyMap<string, Decimal>; readonly symbols: readonly string[]; readonly today: string }) {
  const { openTrade } = useApp()
  const [symbol, setSymbol] = useState(holdings[0]?.symbol ?? '')
  const [shares, setShares] = useState('')
  const [price, setPrice] = useState('')
  const [fees, setFees] = useState('')
  const ticker = symbol.trim().toUpperCase()
  const quote = holdings.find((h) => h.symbol === ticker)?.quote?.price ?? null
  const buyPrice = price.trim() === '' ? (quote ?? '') : price
  const rate = rates.get(ticker)
  const result =
    shares.trim() === '' || buyPrice.trim() === ''
      ? null
      : simulateBuy({ events, symbol: ticker, quantity: shares, price: buyPrice, fees, marketPrice: quote ?? buyPrice, trailingRatePerShare: rate?.toString() ?? '0', date: today })
  const valuedAt = quote !== null ? 'current price' : 'your buy price'
  const dividends = (s: PositionState) => (rate === undefined || rate.isZero() ? <span className="text-subtle">None on record</span> : <Money value={s.yearlyDividends} />)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-6">
      <Card>
        <h2 className="text-base font-semibold">Buy more</h2>
        <p className="mt-1 text-sm text-muted">See your new average cost and income before you place the order.</p>
        <div className="mt-4 grid gap-3">
          <Field label="Stock" list="what-if-symbols" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={symbol} onChange={(e) => setSymbol(e.target.value)} />
          <datalist id="what-if-symbols">
            {symbols.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Shares" inputMode="numeric" autoComplete="off" placeholder="0" value={shares} onChange={(e) => setShares(e.target.value)} />
            <Field label="Price per share (₱)" inputMode="decimal" autoComplete="off" placeholder={quote ?? '0.00'} value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <Field label="Fees (₱)" inputMode="decimal" autoComplete="off" placeholder="0.00" hint="Optional: your broker’s charges, for an exact average." value={fees} onChange={(e) => setFees(e.target.value)} />
          {quote !== null && price.trim() === '' && <p className="text-xs text-subtle">Using the current price you entered for {ticker}: ₱{quote}.</p>}
        </div>
      </Card>

      <Card className="@container">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{ticker === '' ? 'Result' : `${ticker} after this buy`}</h2>
          <Badge tone="info">Sandbox · nothing saved</Badge>
        </div>
        {result === null ? (
          <p className="mt-4 rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">Enter the shares and a price to see the effect.</p>
        ) : !result.ok ? (
          <p role="alert" className="mt-4 rounded-xl bg-loss-soft px-4 py-3 text-sm font-medium text-loss">
            {ERRORS[result.error] ?? result.message}
          </p>
        ) : (
          <>
            <p className="mt-4 text-sm text-muted">Average cost</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-wide text-2xl font-semibold">
                <Money value={result.after.averageCost} />
              </span>
              {result.before.averageCost !== null && result.after.averageCost !== null && !result.after.averageCost.eq(result.before.averageCost) && (
                <span className="text-sm text-muted">
                  from <Money value={result.before.averageCost} />, <Money value={result.after.averageCost.minus(result.before.averageCost).abs()} /> {result.after.averageCost.lt(result.before.averageCost) ? 'lower' : 'higher'}
                </span>
              )}
            </p>
            <dl className="mt-4 divide-y divide-line border-t border-line">
              <div className="grid grid-cols-2 gap-x-3 pt-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-subtle @md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <span className="hidden @md:block" />
                <span className="text-right">Now</span>
                <span className="text-right">After</span>
              </div>
              <Row label="Shares" now={<span className="num">{formatShares(result.before.quantity)}</span>} after={<span className="num">{formatShares(result.after.quantity)}</span>} />
              <Row label="Amount invested" now={<Money value={result.before.costBasis} />} after={<Money value={result.after.costBasis} />} />
              <Row label={`Value at ${valuedAt}`} now={<Money value={result.before.marketValue} unknownLabel="None held" />} after={<Money value={result.after.marketValue} />} />
              <Row label="Unrealized gain or loss" now={<Delta value={result.before.unrealized} />} after={<Delta value={result.after.unrealized} />} />
              <Row label="Yearly dividends, before tax (estimate)" now={dividends(result.before)} after={dividends(result.after)} />
              <Row
                label="Yield on cost"
                now={<span className="num">{result.before.yieldOnCost === null ? '—' : formatPercent(result.before.yieldOnCost)}</span>}
                after={<span className="num">{result.after.yieldOnCost === null ? '—' : formatPercent(result.after.yieldOnCost)}</span>}
              />
            </dl>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-sm text-muted">
                This buy costs <Money value={result.cost} className="font-semibold text-ink" />
              </p>
              <Button variant="primary" onClick={() => openTrade({ symbol: ticker, side: 'BUY' })}>
                Record this buy
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}

function PriceMove({ holdings }: { readonly holdings: readonly HoldingView[] }) {
  const [scope, setScope] = useState('all')
  const [pct, setPct] = useState('-10')
  const result = simulatePriceChange({
    holdings: holdings.map((h) => ({ symbol: h.symbol, quantity: h.quantity, costBasis: h.costBasis, price: h.quote === null ? null : parseDecimal(h.quote.price) })),
    changePct: pct,
    symbol: scope === 'all' ? null : scope,
  })

  if (holdings.length === 0) {
    return (
      <Card>
        <p className="text-sm text-muted">Record a trade first; then you can see how a price move would change your portfolio.</p>
      </Card>
    )
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-6">
      <Card>
        <h2 className="text-base font-semibold">Price move</h2>
        <p className="mt-1 text-sm text-muted">How a market drop or rally would change what your holdings are worth.</p>
        <div className="mt-4 grid gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Apply to</span>
            <select value={scope} onChange={(e) => setScope(e.target.value)} className="min-h-12 rounded-xl border border-line-strong bg-bg px-3 text-base text-ink">
              <option value="all">All holdings</option>
              {holdings.map((h) => (
                <option key={h.symbol} value={h.symbol}>
                  {h.symbol}
                </option>
              ))}
            </select>
          </label>
          <Field label="Price move (%)" inputMode="decimal" autoComplete="off" value={pct} onChange={(e) => setPct(e.target.value)} error={result === null ? 'Enter a percentage of -100 or more.' : undefined} />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick moves">
            {['-20', '-10', '10', '20'].map((value) => (
              <Button key={value} className={cn('min-w-16', pct === value && 'border-gold bg-gold-soft')} aria-pressed={pct === value} onClick={() => setPct(value)}>
                {value.startsWith('-') ? `−${value.slice(1)}%` : `+${value}%`}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Value of priced holdings</h2>
          <Badge tone="info">Sandbox · nothing saved</Badge>
        </div>
        {result !== null && (
          <>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-wide text-2xl font-semibold">
                <Money value={result.totalAfter} />
              </span>
              <Delta value={result.change} />
            </p>
            <p className="mt-1 text-sm text-muted">
              from <Money value={result.totalBefore} /> today
            </p>
            <ul className="mt-4 divide-y divide-line border-t border-line">
              {result.rows.map((row) => (
                <li key={row.symbol} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 py-2.5">
                  <span className="font-mono font-medium">{row.symbol}</span>
                  <Money value={row.valueAfter} unknownLabel="No price" className="text-right font-semibold" />
                  <span className="text-xs text-subtle">
                    {row.valueBefore === null ? (
                      'No price yet'
                    ) : (
                      <>
                        now <Money value={row.valueBefore} />
                      </>
                    )}
                  </span>
                  <span className="text-right text-xs">{row.unrealizedAfter !== null && <Delta value={row.unrealizedAfter} />}</span>
                </li>
              ))}
            </ul>
            {result.unpriced > 0 && <p className="mt-3 text-xs text-subtle">Holdings without a price are left out of the total.</p>}
          </>
        )}
      </Card>
    </div>
  )
}

export function SimulatorPage() {
  const { data, view } = usePortfolio()
  const [mode, setMode] = useState<Mode>('buy')
  const today = manilaDate()
  const income = useMemo(() => (data === undefined ? undefined : analyzeDividendIncome({ events: data.events, dividends: data.dividendEvents, today })), [data, today])
  if (data === undefined || view === undefined || income === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const rates = new Map(income.holdings.map((h) => [h.symbol, h.trailingRatePerShare]))
  return (
    <>
      <PageHeader title="What-if" description="Try a buy or a price move before it happens. Nothing here changes your records." />
      <div className="mb-4 max-w-sm">
        <Segmented<Mode>
          label="Scenario"
          name="what-if"
          value={mode}
          options={[
            { value: 'buy', label: 'Buy more' },
            { value: 'move', label: 'Price move' },
          ]}
          onChange={setMode}
        />
      </div>
      {mode === 'buy' ? <BuyMore events={data.events} holdings={view.holdings} rates={rates} symbols={view.symbols} today={today} /> : <PriceMove holdings={view.holdings} />}
    </>
  )
}
