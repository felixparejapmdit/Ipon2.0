import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, ListChecks } from 'lucide-react'
import { href } from '../../app/router'
import type { DividendIncome } from '../../core/calculations/dividendIncome'
import { ZERO, parseDecimal } from '../../core/decimal'
import type { PortfolioData } from '../../data/repository'
import { Money } from '../../components/money'
import { Badge, Button, Card, IconButton, Sheet, Switch, cn } from '../../components/ui'
import { formatDate, formatShares } from '../../lib/format'
import { useSyncStatus } from '../account/syncStatus'
import { HEALTH_TITLES, healthBand, portfolioHealth } from '../health/model'
import type { PortfolioView } from '../portfolio/model'
import { buildAnnualReport } from '../report/model'
import { FOCUSES, layoutFor, moveWidget, toggleWidget, type DashboardLayout, type WidgetId } from './dashboard'

function CardHeader({ title, link, label }: { readonly title: string; readonly link: string; readonly label: string }) {
  return (
    <div className="mb-1 flex items-center justify-between gap-3">
      <h2 className="text-base font-semibold">{title}</h2>
      <a href={link} className="inline-flex min-h-11 items-center text-sm font-semibold text-gold-ink hover:underline">
        {label}
      </a>
    </div>
  )
}

/** The next 12 months of dividends after tax, split by how certain they are, and the next payment. */
export function IncomeCard({ income, today }: { readonly income: DividendIncome; readonly today: string }) {
  const sum = (key: 'received' | 'declared' | 'projected') => income.next12Months.reduce((total, month) => total.plus(month[key]), ZERO)
  const parts = [
    { label: 'Received', value: sum('received'), swatch: 'bg-income-received' },
    { label: 'Declared', value: sum('declared'), swatch: 'bg-income-declared' },
    { label: 'Projected (estimate)', value: sum('projected'), swatch: 'bg-income-projected' },
  ]
  const total = parts.reduce((all, part) => all.plus(part.value), ZERO)
  const next = income.payments.find((payment) => payment.status !== 'received' && payment.payDate >= today)
  return (
    <Card>
      <CardHeader title="Dividend income" link={href.dividends} label="Dividends" />
      {income.payments.length === 0 ? (
        <p className="py-2 text-[15px] text-muted">
          No dividends recorded yet. Record what you received and the dates companies announce to see your income by month.{' '}
          <a href={href.dividends} className="font-semibold text-gold-ink underline underline-offset-2">
            Record a dividend
          </a>
        </p>
      ) : (
        <>
          <p className="text-sm text-muted">Next 12 months, after the final tax</p>
          <p className="mt-1 font-wide text-[32px] font-semibold leading-tight tracking-[-0.02em]">
            <Money value={total} />
          </p>
          <ul className="mt-3 grid gap-1.5 text-sm">
            {parts.map((part) => (
              <li key={part.label} className="flex items-center gap-2">
                <span aria-hidden="true" className={cn('size-2.5 shrink-0 rounded-[3px]', part.swatch)} />
                <span className="flex-1 text-muted">{part.label}</span>
                <Money value={part.value} className="font-medium" />
              </li>
            ))}
          </ul>
          {next !== undefined && (
            <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
              Next: <span className="font-semibold text-ink">{next.symbol}</span> on {formatDate(next.payDate)}
              {next.net !== null && (
                <>
                  , <Money value={next.net} className="font-semibold text-ink" />
                </>
              )}
              {next.status === 'projected' ? ' (estimate)' : ''}
            </p>
          )}
        </>
      )}
    </Card>
  )
}

/** For active traders: this year's closed trades, fees and latest activity (docs/01). */
export function TradingCard({ data, view, year }: { readonly data: PortfolioData; readonly view: PortfolioView; readonly year: string }) {
  const report = buildAnnualReport(data.events, view.ledger, data.dividendYearTotals, year)
  const recent = data.events
    .filter((event) => event.kind === 'TRADE')
    .sort((a, b) => (a.date === b.date ? b.sequence - a.sequence : a.date < b.date ? 1 : -1))
    .slice(0, 4)
  return (
    <Card>
      <CardHeader title={`Trading in ${year}`} link={href.activity} label="Activity" />
      <dl className="mt-2 grid grid-cols-3 gap-3 border-b border-line pb-4">
        <div className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Closed trades</dt>
          <dd className="mt-1 font-semibold">
            <Money value={report.realized} signed />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Fees paid</dt>
          <dd className="mt-1 font-semibold">
            <Money value={report.fees} />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Trades</dt>
          <dd className="mt-1 font-semibold">{report.trades}</dd>
        </div>
      </dl>
      <ul className="mt-2 divide-y divide-line">
        {recent.map((event) =>
          event.kind !== 'TRADE' ? null : (
            <li key={event.id} className="flex items-center gap-3 py-2.5">
              <Badge tone={event.side === 'BUY' ? 'gain' : 'loss'} className="w-12 justify-center">
                {event.side === 'BUY' ? 'Buy' : 'Sell'}
              </Badge>
              <span className="min-w-0 flex-1 truncate text-[15px]">
                <span className="font-mono font-medium">{event.symbol}</span>
                <span className="ml-2 text-sm text-muted">
                  {formatShares(parseDecimal(event.quantity) ?? ZERO)} × <Money value={parseDecimal(event.price)} />
                </span>
              </span>
              <span className="shrink-0 text-sm text-subtle">{formatDate(event.date)}</span>
            </li>
          ),
        )}
      </ul>
    </Card>
  )
}

/** The Health Score with its band and what costs the most points, computed exactly as on the Health screen. */
export function HealthCard({ data, view, income }: { readonly data: PortfolioData; readonly view: PortfolioView; readonly income: DividendIncome }) {
  if (view.holdings.length === 0) return null
  const health = portfolioHealth(view, data, income)
  const score = health.score ?? 0
  const level = healthBand(score)
  const top = health.drivers[0]
  return (
    <Card>
      <CardHeader title="Health score" link={href.health} label="Details" />
      <p className="mt-1 flex items-baseline gap-2">
        <span className="font-wide text-4xl font-semibold leading-none tracking-[-0.03em]">{score}</span>
        <span className="text-subtle">/ 100</span>
        <Badge tone={level.tone} className="ml-1 self-center">
          {level.label}
        </Badge>
      </p>
      <p className="mt-3 text-sm text-muted">
        {top !== undefined && top.lost.gt(0) ? `${HEALTH_TITLES[top.check]} costs the most points.` : 'No single check is costing you points.'} {health.coverage.available} of {health.coverage.total} checks had the data they need.
      </p>
    </Card>
  )
}

const BACKUP_KEY = 'ipon-last-backup'
const HIDE_KEY = 'ipon-setup-hidden'
const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Remembers that a backup was downloaded, for the setup checklist. */
export function noteBackup(): void {
  try {
    localStorage.setItem(BACKUP_KEY, new Date().toISOString())
  } catch {
    // Storage can be blocked; the checklist then keeps suggesting a backup.
  }
}

const FIRST_OPEN_KEY = 'ipon-first-open'

/** Remembers when this device first opened IPON with no records, to measure setup time (docs/16). */
export function noteFirstOpen(): void {
  try {
    if (localStorage.getItem(FIRST_OPEN_KEY) === null) localStorage.setItem(FIRST_OPEN_KEY, String(Date.now()))
  } catch {
    // Blocked storage: setup time is simply not measured.
  }
}

/** Minutes from first opening IPON to the first trade saved, or null when either moment is unknown. */
export function minutesToFirstTrade(data: PortfolioData): number | null {
  const opened = Number(read(FIRST_OPEN_KEY))
  const first = Math.min(...data.events.map((event) => Date.parse(event.createdAt)).filter(Number.isFinite))
  return opened > 0 && Number.isFinite(first) && first >= opened ? Math.round((first - opened) / 60_000) : null
}

/** Which of the five setup steps are done, read from the records themselves. */
export function setupFlags(data: PortfolioData, view: PortfolioView, chosen: boolean, synced: boolean): readonly boolean[] {
  // With no trades there is nothing to price, so that step only counts once trades exist.
  return [data.events.length > 0, data.events.length > 0 && view.totals.coverage.complete, data.dividendEvents.length > 0 || data.dividendYearTotals.length > 0, chosen, read(BACKUP_KEY) !== null || synced]
}

/**
 * Guided setup (docs/01, docs/05). Each step's progress comes from the records themselves, so it resumes on any visit
 * and on any device without storing a separate state; only "hide" is remembered.
 */
export function SetupChecklist({ data, view, layout, onChooseFocus }: { readonly data: PortfolioData; readonly view: PortfolioView; readonly layout: DashboardLayout; readonly onChooseFocus: () => void }) {
  const status = useSyncStatus()
  const [hidden, setHidden] = useState(() => read(HIDE_KEY) === '1')
  const flags = setupFlags(data, view, layout.chosen, status.bound !== null)
  const steps = [
    { title: 'Add your trades', body: 'Import from the previous app, or record buys and sells with their fees.', done: flags[0] === true, action: <a href={href.import}>Import</a> },
    { title: 'Enter current prices', body: 'Holdings are valued at prices you enter; IPON never guesses one.', done: flags[1] === true, action: <a href={href.holdings}>Set prices</a> },
    { title: 'Add your dividends', body: 'Payments you received and dates companies announce, for income by month.', done: flags[2] === true, action: <a href={href.dividends}>Dividends</a> },
    { title: 'Choose what you see first', body: 'Put dividends, growth or trading at the top of this page.', done: flags[3] === true, action: <button type="button" onClick={onChooseFocus}>Choose</button> },
    { title: 'Keep a copy safe', body: 'Download a backup, or turn on sync to use another device.', done: flags[4] === true, action: <a href={href.more}>Back up</a> },
  ]
  const done = steps.filter((step) => step.done).length
  if (hidden || done === steps.length) return null
  return (
    <Card className="mb-4 lg:mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ListChecks aria-hidden="true" className="size-5 text-gold-ink" strokeWidth={1.9} />
          Get set up
        </h2>
        <Button
          variant="ghost"
          className="min-h-10 px-3 text-sm"
          onClick={() => {
            try {
              localStorage.setItem(HIDE_KEY, '1')
            } catch {
              // Blocked storage: hidden for this visit only.
            }
            setHidden(true)
          }}
        >
          Hide checklist
        </Button>
      </div>
      <p className="mt-1 text-sm text-muted">
        {done} of {steps.length} done
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}>
        <div className="h-full rounded-full bg-gold" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-4 grid gap-1 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((step) => (
          <li key={step.title} className="flex gap-3 rounded-xl p-2 lg:flex-col lg:gap-2">
            <span className={cn('mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border', step.done ? 'border-gain bg-gain-soft text-gain' : 'border-line-strong text-subtle')}>
              {step.done && <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />}
            </span>
            <div className="min-w-0">
              <p className={cn('font-semibold', step.done && 'text-muted line-through decoration-1')}>
                {step.title}
                <span className="sr-only">{step.done ? ' (done)' : ' (to do)'}</span>
              </p>
              {!step.done && (
                <>
                  <p className="text-sm text-muted">{step.body}</p>
                  <span className="mt-1 inline-flex min-h-9 items-center text-sm font-semibold text-gold-ink hover:underline [&>*]:inline-flex [&>*]:min-h-9 [&>*]:items-center">{step.action}</span>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  )
}

const NAMES: Record<WidgetId, string> = {
  result: 'Net result',
  income: 'Dividend income',
  trading: 'Trading this year',
  allocation: 'Where your money is',
  health: 'Health score',
}

/** Focus presets and per-card order and visibility. Changes apply at once and stay on this device. */
export function CustomizeSheet({ open, onClose, layout, onChange }: { readonly open: boolean; readonly onClose: () => void; readonly layout: DashboardLayout; readonly onChange: (layout: DashboardLayout) => void }) {
  const column = (title: string, ids: readonly WidgetId[]) => (
    <section>
      <h3 className="mb-1 text-sm font-semibold text-muted">{title}</h3>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {ids.map((id, index) => (
          <li key={id} className="flex items-center gap-1 py-1 pl-3 pr-1">
            <span className="min-w-0 flex-1">
              {id === 'result' ? (
                <span className="flex min-h-11 items-center font-medium">{NAMES[id]}</span>
              ) : (
                <Switch label={NAMES[id]} checked={!layout.hidden.includes(id)} onChange={() => onChange(toggleWidget(layout, id))} />
              )}
            </span>
            <IconButton label={`Move ${NAMES[id]} up`} icon={ArrowUp} disabled={index === 0} onClick={() => onChange(moveWidget(layout, id, -1))} />
            <IconButton label={`Move ${NAMES[id]} down`} icon={ArrowDown} disabled={index === ids.length - 1} onClick={() => onChange(moveWidget(layout, id, 1))} />
          </li>
        ))}
      </ul>
    </section>
  )
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Customize your overview"
      description="Choose what you see first. Your records stay exactly the same."
      footer={
        <Button variant="primary" className="w-full" onClick={onClose} data-autofocus>
          Done
        </Button>
      }
    >
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-muted">Your focus</legend>
        <div className="grid gap-2">
          {FOCUSES.map((focus) => (
            <label key={focus.id} className={cn('flex cursor-pointer gap-3 rounded-xl border p-3 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus', layout.focus === focus.id ? 'border-gold bg-gold-soft' : 'border-line hover:bg-surface-2')}>
              <input type="radio" name="dashboard-focus" className="sr-only" checked={layout.focus === focus.id} onChange={() => onChange(layoutFor(focus.id))} />
              <span>
                <span className="block font-semibold">{focus.label}</span>
                <span className="block text-sm text-muted">{focus.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 grid gap-4">
        {column('Main column', layout.main)}
        {column('Side column', layout.side)}
      </div>
    </Sheet>
  )
}
