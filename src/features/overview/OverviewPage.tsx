import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import type Decimal from 'decimal.js'
import { Plus, ShieldCheck, SlidersHorizontal, Sparkles, TriangleAlert, Upload, type LucideIcon } from 'lucide-react'
import { href } from '../../app/router'
import { useApp } from '../../app/state'
import { analyzeDividendIncome } from '../../core/calculations/dividendIncome'
import { manilaDate } from '../../core/dates'
import { HeroAmount, Money } from '../../components/money'
import { Badge, Button, Card, PageHeader, Skeleton } from '../../components/ui'
import { CustomizeSheet, HealthCard, IncomeCard, SetupChecklist, TradingCard, noteFirstOpen } from './cards'
import { DEFAULT_LAYOUT, parseLayout, type DashboardLayout, type WidgetId } from './dashboard'
import { AllocationBars, ContributionBars } from '../../components/viz'
import { formatDate } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'

function Stat({ label, value, note }: { readonly label: string; readonly value: Decimal; readonly note: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">{label}</dt>
      <dd className="mt-1 text-lg font-semibold">
        <Money value={value} />
      </dd>
      <dd className="text-xs text-subtle">{note}</dd>
    </div>
  )
}

function Choice({ icon: Icon, title, body, onClick, href: target }: { readonly icon: LucideIcon; readonly title: string; readonly body: string; readonly onClick?: () => void; readonly href?: string }) {
  const content = (
    <>
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-ink">
        <Icon aria-hidden="true" className="size-5" strokeWidth={1.9} />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{body}</span>
      </span>
    </>
  )
  const className = 'flex min-h-20 w-full items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-line-strong hover:bg-surface-2'
  return target !== undefined ? (
    <a href={target} className={className}>
      {content}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  )
}

function Welcome() {
  const { openTrade, enterDemo, demo } = useApp()
  useEffect(() => {
    if (!demo) noteFirstOpen()
  }, [demo])
  return (
    <div className="mx-auto max-w-2xl pt-2 sm:pt-8">
      <PageHeader title="Start your portfolio" description="See what your PSE investments really earn: realized and unrealized gains, dividends, and what is still unpriced." />
      <div className="grid gap-3">
        <Choice icon={Upload} title="Import from the previous IPON app" body="Bring your trades, prices, dividends and cash flow. Nothing leaves this device." href={href.import} />
        <Choice icon={Plus} title="Record your first trade" body="Add a buy with its fees; IPON keeps the average cost for you." onClick={() => openTrade()} />
        <Choice icon={Sparkles} title="Explore a demo portfolio" body="Fictional data in its own space, so you can try everything safely." onClick={() => void enterDemo()} />
      </div>
      <p className="mt-6 flex items-start gap-2 text-sm text-muted">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gain" />
        Your records stay in this browser on this device. No account is needed.
      </p>
    </div>
  )
}

function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your portfolio">
      <Skeleton className="mb-2 h-4 w-32" />
      <Skeleton className="mb-7 h-9 w-48" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-6">
        <Skeleton className="h-[420px] rounded-2xl" />
        <Skeleton className="h-[320px] rounded-2xl" />
      </div>
    </div>
  )
}

/** The card order and visibility for this device; the demo keeps its own (docs/05: same records, personal view). */
function useLayout(demo: boolean): readonly [DashboardLayout, (layout: DashboardLayout) => void] {
  const key = demo ? 'ipon-dashboard-demo' : 'ipon-dashboard'
  const [layout, setLayout] = useState<DashboardLayout>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? DEFAULT_LAYOUT : parseLayout(JSON.parse(raw))
    } catch {
      return DEFAULT_LAYOUT
    }
  })
  const save = (next: DashboardLayout) => {
    setLayout(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // Blocked storage: the layout lasts for this visit.
    }
  }
  return [layout, save]
}

export function OverviewPage() {
  const { demo } = useApp()
  return <Overview key={demo ? 'demo' : 'own'} demo={demo} />
}

function Overview({ demo }: { readonly demo: boolean }) {
  const { view, data } = usePortfolio()
  const [layout, setLayout] = useLayout(demo)
  const [customizing, setCustomizing] = useState(false)
  const today = manilaDate()
  const income = useMemo(() => (data === undefined ? undefined : analyzeDividendIncome({ events: data.events, dividends: data.dividendEvents, today })), [data, today])
  if (view === undefined || data === undefined || income === undefined) return <OverviewSkeleton />
  if (data.events.length === 0) return <Welcome />

  const { totals, holdings, ledger } = view
  const unpricedCount = totals.coverage.total - totals.coverage.priced
  const ledgerProblems = ledger.issues.filter((issue) => issue.severity === 'error').length
  const latestImport = data.importBatches.at(-1)
  const importReviews = latestImport?.flags.filter((flag) => flag.severity !== 'info').length ?? 0

  const cards: Record<WidgetId, ReactNode> = {
    result: (
      <Card className="@container">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-muted">Net result</h2>
          {totals.coverage.complete ? (
            <Badge tone="gain">All holdings priced</Badge>
          ) : (
            <Badge tone="warn">
              {unpricedCount} of {totals.coverage.total} not priced
            </Badge>
          )}
        </div>
        <HeroAmount value={totals.netResult} delta className="mt-3" />
        <p className="mt-3 text-sm text-muted">Realized gains, unrealized gains on priced holdings, and dividends received.</p>
        <div className="mt-6">
          <ContributionBars
            items={[
              { label: 'Realized', hint: 'from completed sales', value: totals.realized },
              { label: 'Unrealized', hint: 'on priced holdings', value: totals.unrealized },
              { label: 'Dividends', hint: 'received, as recorded', value: totals.dividends },
            ]}
            unpriced={totals.unpricedCostBasis}
          />
        </div>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-4 border-t border-line pt-5">
          <Stat label="Market value" value={totals.marketValue} note={totals.coverage.complete ? 'all holdings' : 'priced holdings only'} />
          <Stat label="Invested" value={totals.costBasis} note="cost of shares held" />
          <Stat label="Cash" value={totals.cash} note="as you recorded it" />
        </dl>
        {!totals.coverage.complete && (
          <p className="mt-5 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm text-warn">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              Holdings without a price are left out of market value instead of being counted at cost.{' '}
              <a href={href.holdings} className="font-semibold underline underline-offset-2">
                Set prices
              </a>
            </span>
          </p>
        )}
      </Card>
    ),
    income: <IncomeCard income={income} today={today} />,
    trading: <TradingCard data={data} view={view} year={today.slice(0, 4)} />,
    allocation: (
      <Card>
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Where your money is</h2>
          <a href={href.holdings} className="inline-flex min-h-11 items-center text-sm font-semibold text-gold-ink hover:underline">
            All holdings
          </a>
        </div>
        <p className="mb-3 text-sm text-muted">Share of the amount invested</p>
        {holdings.length === 0 ? <p className="py-4 text-sm text-muted">No open positions right now.</p> : <AllocationBars holdings={holdings} />}
      </Card>
    ),
    health: <HealthCard data={data} view={view} income={income} />,
  }
  const shown = (ids: readonly WidgetId[]) => ids.filter((id) => !layout.hidden.includes(id)).map((id) => <Fragment key={id}>{cards[id]}</Fragment>)

  return (
    <>
      <PageHeader
        eyebrow={`As of ${formatDate(today)}`}
        title="Portfolio"
        actions={
          <Button onClick={() => setCustomizing(true)}>
            <SlidersHorizontal aria-hidden="true" className="size-5" strokeWidth={1.8} />
            Customize
          </Button>
        }
      />
      {!demo && <SetupChecklist data={data} view={view} layout={layout} onChooseFocus={() => setCustomizing(true)} />}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-6">
        <div className="grid content-start gap-4 lg:gap-6">{shown(layout.main)}</div>
        <div className="grid content-start gap-4 lg:gap-6">
          {shown(layout.side)}
          {(ledgerProblems > 0 || importReviews > 0) && (
            <Card className="border-warn/50">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <TriangleAlert aria-hidden="true" className="size-5 text-warn" />
                Needs your review
              </h2>
              <ul className="mt-3 grid gap-2 text-[15px]">
                {ledgerProblems > 0 && (
                  <li>
                    <a href={href.activity} className="font-semibold text-gold-ink hover:underline">
                      {ledgerProblems} trade{ledgerProblems === 1 ? '' : 's'} could not be applied
                    </a>
                    <span className="block text-sm text-muted">For example, a sale larger than the shares held at the time.</span>
                  </li>
                )}
                {importReviews > 0 && (
                  <li>
                    <a href={href.import} className="font-semibold text-gold-ink hover:underline">
                      {importReviews} item{importReviews === 1 ? '' : 's'} from your last import
                    </a>
                    <span className="block text-sm text-muted">Data the previous app may have changed or could not explain.</span>
                  </li>
                )}
              </ul>
            </Card>
          )}
        </div>
      </div>
      <CustomizeSheet open={customizing} onClose={() => setCustomizing(false)} layout={layout} onChange={setLayout} />
    </>
  )
}
