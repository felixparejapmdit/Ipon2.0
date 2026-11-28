import { useMemo, useState } from 'react'
import type Decimal from 'decimal.js'
import { Check, HandCoins, Plus, Trash2, TriangleAlert, Upload } from 'lucide-react'
import { href } from '../../app/router'
import { useApp } from '../../app/state'
import { analyzeDividendIncome, type DividendPayment, type ExclusionReason } from '../../core/calculations/dividendIncome'
import { manilaDate } from '../../core/dates'
import { parseDecimal, ZERO } from '../../core/decimal'
import { deleteDividendEvent, saveDividendEvent } from '../../data/repository'
import { HeroAmount, Money, PercentChange } from '../../components/money'
import { Badge, Button, Card, cn, EmptyState, IconButton, LinkButton, PageHeader, Skeleton } from '../../components/ui'
import { formatDate, formatPercent, formatShares } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'
import { IncomeChart, monthDate, monthLong, SERIES } from './IncomeChart'
import { RecordDividendSheet } from './RecordDividendSheet'

const REASONS: Record<ExclusionReason, string> = {
  NOT_CASH: 'not a cash dividend',
  INVALID_RATE: 'rate per share missing',
  INVALID_DATES: 'paid before its ex-date',
}
// Dividend rates are public figures with up to several decimals, so they are shown in full and never masked.
const rateFormat = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 6 })

function statusOf(payment: DividendPayment | undefined): { readonly label: string; readonly tone: 'neutral' | 'gold' | 'info' | 'warn' } {
  if (payment === undefined) return { label: 'Not counted', tone: 'warn' }
  if (payment.quantity.isZero()) return { label: 'Not held', tone: 'neutral' }
  if (payment.status === 'received') return { label: 'Paid', tone: 'neutral' }
  return payment.entitlementConfirmed ? { label: 'Upcoming', tone: 'gold' } : { label: 'If held on ex-date', tone: 'info' }
}

export function DividendsPage() {
  const { data, view } = usePortfolio()
  const { db, notify } = useApp()
  const [recording, setRecording] = useState(false)
  const today = manilaDate()
  const income = useMemo(() => (data === undefined ? undefined : analyzeDividendIncome({ events: data.events, dividends: data.dividendEvents, today })), [data, today])
  if (data === undefined || view === undefined || income === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const sheet = <RecordDividendSheet open={recording} onClose={() => setRecording(false)} symbols={view.symbols} />
  const recordButton = (
    <Button variant="primary" onClick={() => setRecording(true)}>
      <Plus aria-hidden="true" className="size-5" strokeWidth={2.2} />
      Record dividend
    </Button>
  )

  if (data.dividendEvents.length === 0 && data.dividendYearTotals.length === 0 && income.holdings.length === 0) {
    return (
      <>
        <PageHeader title="Dividends" />
        <Card>
          <EmptyState
            icon={HandCoins}
            title="No dividends recorded yet"
            actions={
              <>
                {recordButton}
                <LinkButton href={href.import}>
                  <Upload aria-hidden="true" className="size-5" strokeWidth={1.8} />
                  Import records
                </LinkButton>
              </>
            }
          >
            Record the cash dividends your stocks declare, or import your records, to see what you’ve received and what’s coming.
          </EmptyState>
        </Card>
        {sheet}
      </>
    )
  }

  const next = income.next12Months
  const sumOf = (key: 'received' | 'declared' | 'projected') => next.reduce((sum, m) => sum.plus(m[key]), ZERO)
  const seriesTotals = { received: sumOf('received'), declared: sumOf('declared'), projected: sumOf('projected') }
  const nextTotal = seriesTotals.received.plus(seriesTotals.declared).plus(seriesTotals.projected)
  const first = next[0]
  const last = next[next.length - 1]

  const names = new Map(view.holdings.map((h) => [h.symbol, h.name]))
  const paying = income.holdings.filter((h) => h.forwardGross.gt(0))
  const quiet = income.holdings.filter((h) => h.forwardGross.isZero()).map((h) => h.symbol)
  const topForward = paying[0]?.forwardGross ?? ZERO

  const recordedByYear = new Map(data.dividendYearTotals.map((row) => [row.year, parseDecimal(row.amount) ?? ZERO]))
  const calculatedByYear = new Map(income.byYear.map((row) => [row.year, row.net]))
  const years = [...new Set([...recordedByYear.keys(), ...calculatedByYear.keys()])].sort().reverse()
  const thisYear = today.slice(0, 4)
  const yearValue = (year: string): Decimal | undefined => recordedByYear.get(year) ?? calculatedByYear.get(year)

  const paymentById = new Map(income.payments.map((p) => [p.id, p]))
  const excludedById = new Map(income.excluded.map((e) => [e.id, e]))
  const records = [...data.dividendEvents].sort((a, b) => b.payDate.localeCompare(a.payDate) || a.symbol.localeCompare(b.symbol))

  async function remove(id: string) {
    const removed = await deleteDividendEvent(db, id)
    if (removed !== undefined) notify('Dividend date deleted.', { label: 'Undo', run: () => void saveDividendEvent(db, removed) })
  }

  return (
    <>
      <PageHeader title="Dividends" description="What your stocks pay you: received, declared and expected." actions={recordButton} />

      <Card className="@container">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-muted">Next 12 months</h2>
          {first !== undefined && last !== undefined && (
            <p className="text-xs text-subtle">
              {monthLong.format(monthDate(first.month))} – {monthLong.format(monthDate(last.month))}
            </p>
          )}
        </div>
        <HeroAmount value={nextTotal} max={46} className="mt-3" />
        <p className="mt-2 text-sm text-muted">Dividends you can expect, after the 10% final tax.</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span aria-hidden="true" className={cn('size-2.5 shrink-0 rounded-[3px]', s.swatch)} />
              <span className="text-muted">
                {s.label}
                {s.note !== '' && <span className="text-subtle"> ({s.note})</span>}
              </span>
              <Money value={seriesTotals[s.key]} className="font-semibold" />
            </li>
          ))}
        </ul>
        {nextTotal.isZero() ? (
          <p className="mt-5 rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">
            Nothing expected yet. Record the cash dividends your stocks declare, or last year’s, and IPON will lay out what’s coming month by month.
          </p>
        ) : (
          <div className="mt-5">
            <IncomeChart months={next} />
          </div>
        )}
      </Card>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-2 lg:gap-6">
        <Card>
          <h2 className="text-base font-semibold">Yearly income by holding</h2>
          <p className="mt-1 text-sm text-muted">What each holding would pay in a year at your current shares, if it repeats its last 12 months of dividends.</p>
          {paying.length === 0 ? (
            <p className="mt-4 text-sm text-muted">None of your holdings paid a cash dividend on record in the last 12 months.</p>
          ) : (
            <ol className="mt-4 grid gap-3.5">
              {paying.map((h) => (
                <li key={h.symbol}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="font-mono font-medium">{h.symbol}</span>
                      {names.get(h.symbol) !== null && names.get(h.symbol) !== undefined && <span className="ml-2 text-sm text-muted">{names.get(h.symbol)}</span>}
                    </p>
                    <Money value={h.forwardNet} className="shrink-0 font-semibold" />
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <span aria-hidden="true" className="h-2 flex-1">
                      <span className="block h-full rounded-r-[4px] bg-income-received" style={{ width: `${h.forwardGross.div(topForward).times(100).toFixed(2)}%` }} />
                    </span>
                    <span className="shrink-0 text-xs text-subtle">{h.yieldOnCost === null ? 'yield on cost —' : `yield on cost ${formatPercent(h.yieldOnCost)}`}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-3 text-sm">
            <span className="text-muted">All holdings, per year{income.totals.yieldOnCost !== null && ` · yield on cost ${formatPercent(income.totals.yieldOnCost)}`}</span>
            <Money value={income.totals.forwardNet} className="font-semibold" />
          </div>
          {quiet.length > 0 && <p className="mt-2 text-xs text-subtle">No dividends on record in the last 12 months: {quiet.join(', ')}</p>}
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Received by year</h2>
          {years.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Nothing received yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {years.map((year) => {
                const recorded = recordedByYear.get(year)
                const calculated = calculatedByYear.get(year)
                const value = yearValue(year)
                const previous = yearValue(String(Number(year) - 1))
                const growth = year !== thisYear && value !== undefined && previous !== undefined && previous.gt(0) ? value.minus(previous).div(previous) : null
                return (
                  <li key={year} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">
                        {year}
                        {year === thisYear && <span className="font-normal text-subtle"> so far</span>}
                      </span>
                      <span className="flex items-baseline gap-2">
                        {growth !== null && <PercentChange value={growth} className="text-xs" />}
                        <Money value={value ?? null} className="font-semibold" />
                      </span>
                    </div>
                    {recorded !== undefined && calculated !== undefined && (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-subtle">
                        {recorded.minus(calculated).abs().lt('0.005') ? (
                          <>
                            <Check aria-hidden="true" className="size-3.5 text-gain" strokeWidth={2.4} />
                            Matches the dividend dates on record
                          </>
                        ) : (
                          <span>
                            Dividend dates on record add up to <Money value={calculated} />
                          </span>
                        )}
                      </p>
                    )}
                    {recorded === undefined && <p className="mt-0.5 text-xs text-subtle">Calculated from the dividend dates on record</p>}
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-subtle">
            Yearly totals come from your records. When a year’s dividend dates add up to less, some payments have no dates on record yet. Imported totals don’t say whether tax was already deducted.
          </p>
        </Card>
      </div>

      <Card className="mt-4 lg:mt-6">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Dividend dates</h2>
          <Button variant="ghost" className="-mr-2 text-gold-ink" onClick={() => setRecording(true)}>
            <Plus aria-hidden="true" className="size-4" strokeWidth={2.2} />
            Add
          </Button>
        </div>
        {(income.excluded.length > 0 || income.missingTaxRate > 0) && (
          <p className="mb-2 mt-1 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm text-warn">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              {income.excluded.length > 0 && `${income.excluded.length} ${income.excluded.length === 1 ? 'record isn’t' : 'records aren’t'} counted in your income; see “Not counted” below. `}
              {income.missingTaxRate > 0 && `${income.missingTaxRate} ${income.missingTaxRate === 1 ? 'payment has' : 'payments have'} no dated tax rate, so the amount after tax is unknown.`}
            </span>
          </p>
        )}
        {records.length === 0 ? (
          <p className="py-2 text-sm text-muted">No dividend dates yet. Add the ones your stocks declare.</p>
        ) : (
          <ul className="divide-y divide-line">
            {records.map((record) => {
              const payment = paymentById.get(record.id)
              const excluded = excludedById.get(record.id)
              const status = statusOf(payment)
              const rate = parseDecimal(record.ratePerShare)
              return (
                <li key={record.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-0.5 py-3">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono font-medium">{record.symbol}</span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </p>
                  <span className="text-right">{payment !== undefined ? <Money value={payment.net} className="font-semibold" /> : <span className="text-subtle">—</span>}</span>
                  <IconButton className="row-span-2" label={`Delete ${record.symbol} dividend paid ${formatDate(record.payDate)}`} icon={Trash2} onClick={() => void remove(record.id)} />
                  <p className="col-span-2 text-sm text-subtle">
                    {rate !== null ? `₱${rateFormat.format(rate.toNumber())} a share` : 'No rate'} · ex {formatDate(record.exDate)} · pays {formatDate(record.payDate)}
                    {payment !== undefined && !payment.quantity.isZero() && ` · ${formatShares(payment.quantity)} shares`}
                    {excluded !== undefined && ` · ${REASONS[excluded.reason]}`}
                  </p>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Card className="mt-4 lg:mt-6">
        <h2 className="text-base font-semibold">How IPON works these out</h2>
        <ul className="mt-2 grid gap-1.5 text-sm text-muted">
          <li>You’re due a dividend on the shares you held at the end of the day before the ex-date; IPON reads them from your trades.</li>
          <li>Amounts are after the 10% final tax on cash dividends for resident individuals. The rate awaits review by a qualified tax adviser.</li>
          <li>Declared dividends whose ex-date is still ahead assume you keep your current shares.</li>
          <li>Projected income repeats the last 12 months of dividends at your current shares. It’s an estimate, not a promise: companies can change or skip dividends.</li>
          <li>Yield on cost is that yearly dividend before tax, divided by the amount you invested in the shares.</li>
        </ul>
      </Card>
      {sheet}
    </>
  )
}
