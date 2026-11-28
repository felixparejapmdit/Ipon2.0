import { useMemo, useState, type FormEvent } from 'react'
import { HeartPulse, Plus } from 'lucide-react'
import { href } from '../../app/router'
import { useApp } from '../../app/state'
import { analyzeDividendIncome } from '../../core/calculations/dividendIncome'
import { CHECK_POINTS, HEALTH_RULES, scorePortfolioHealth, type HealthCheck, type HealthCheckName } from '../../core/calculations/health'
import { manilaDate } from '../../core/dates'
import { setSector } from '../../data/repository'
import { Badge, Button, Card, cn, EmptyState, Field, LinkButton, PageHeader, Skeleton } from '../../components/ui'
import { usePortfolio } from '../portfolio/usePortfolio'

// PSE's six sector indices, offered as suggestions; any wording is accepted.
const PSE_SECTORS = ['Financials', 'Industrial', 'Holding Firms', 'Property', 'Services', 'Mining and Oil']
const percent = new Intl.NumberFormat('en-PH', { style: 'percent', maximumFractionDigits: 1 })
const pct = (value: string | number | undefined) => percent.format(Number(value ?? 0))

const TITLES: Record<HealthCheckName, string> = {
  concentration: 'Largest holding',
  sector: 'Sector spread',
  income: 'Income consistency',
  drift: 'Distance from your targets',
}
const RULES: Record<HealthCheckName, string> = {
  concentration: `Full marks when your largest holding is ${pct(HEALTH_RULES.concentration.full)} or less; none at ${pct(HEALTH_RULES.concentration.zero)} or more.`,
  sector: `Full marks when no sector is over ${pct(HEALTH_RULES.sector.full)}; none at ${pct(HEALTH_RULES.sector.zero)} or more.`,
  income: `Full marks when dividends arrive in ${HEALTH_RULES.incomeMonthsForFull} or more months of the year.`,
  drift: `Full marks on target; none when your holdings are ${pct(HEALTH_RULES.drift.zero)} or more away from your targets in total.`,
}

function finding(check: HealthCheck): string {
  const d = check.detail
  switch (check.check) {
    case 'concentration':
      return `Your largest holding, ${d['symbol']}, is ${pct(d['weight'])} of your portfolio.`
    case 'sector':
      return `Your largest sector, ${d['sector']}, is ${pct(d['weight'])} of your portfolio${Number(d['coverage']) < 1 ? ` (sector known for ${pct(d['coverage'])})` : ''}.`
    case 'income':
      return `Dividends arrived in ${d['months']} of the past 12 months.`
    case 'drift':
      return `Your holdings are ${pct(d['drift'])} away from your targets in total.`
  }
}

function band(score: number): { readonly label: string; readonly tone: 'gain' | 'gold' | 'warn' | 'loss' } {
  if (score >= 80) return { label: 'Strong', tone: 'gain' }
  if (score >= 60) return { label: 'Fair', tone: 'gold' }
  if (score >= 40) return { label: 'Needs attention', tone: 'warn' }
  return { label: 'Weak', tone: 'loss' }
}

function Meter({ value, max, label }: { readonly value: number; readonly max: number; readonly label: string }) {
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-2 overflow-hidden rounded-full bg-surface-2">
      <div className="h-full rounded-r-[4px] bg-gold" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
    </div>
  )
}

function AddSector({ missing }: { readonly missing: readonly string[] }) {
  const { db, notify } = useApp()
  const [picked, setPicked] = useState(missing[0] ?? '')
  const [sector, setSectorText] = useState('')
  const symbol = missing.includes(picked) ? picked : (missing[0] ?? '')

  async function save(event: FormEvent) {
    event.preventDefault()
    if (symbol === '' || sector.trim() === '') return
    await setSector(db, symbol, sector)
    notify(`${symbol} is now in ${sector.trim()}.`)
    setSectorText('')
  }

  return (
    <form onSubmit={(event) => void save(event)} className="mt-3 grid gap-3 rounded-xl bg-surface-2 p-3">
      <p className="text-sm font-semibold">
        Add a sector · {missing.length} {missing.length === 1 ? 'holding has' : 'holdings have'} none
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-semibold">Stock</span>
          <select value={symbol} onChange={(e) => setPicked(e.target.value)} className="min-h-12 rounded-xl border border-line-strong bg-bg px-3 text-base text-ink">
            {missing.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <Field label="Sector" list="pse-sectors" autoComplete="off" value={sector} onChange={(e) => setSectorText(e.target.value)} />
      </div>
      <datalist id="pse-sectors">
        {PSE_SECTORS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <Button type="submit" disabled={sector.trim() === ''}>
        Save sector
      </Button>
    </form>
  )
}

export function HealthPage() {
  const { data, view } = usePortfolio()
  const { openTrade } = useApp()
  const today = manilaDate()
  const income = useMemo(() => (data === undefined ? undefined : analyzeDividendIncome({ events: data.events, dividends: data.dividendEvents, today })), [data, today])
  if (data === undefined || view === undefined || income === undefined) return <Skeleton className="h-96 rounded-2xl" />

  if (view.holdings.length === 0) {
    return (
      <>
        <PageHeader title="Portfolio health" />
        <Card>
          <EmptyState
            icon={HeartPulse}
            title="No holdings to check yet"
            actions={
              <Button variant="primary" onClick={() => openTrade()}>
                <Plus aria-hidden="true" className="size-5" strokeWidth={2.2} />
                Record trade
              </Button>
            }
          >
            Once you hold stocks, IPON checks how spread out and steady your portfolio is.
          </EmptyState>
        </Card>
      </>
    )
  }

  const byMarket = view.totals.coverage.complete
  const health = scorePortfolioHealth({
    holdings: view.holdings.map((h) => ({ symbol: h.symbol, sector: h.sector, value: byMarket && h.marketValue !== null ? h.marketValue : h.costBasis })),
    monthsWithIncome: data.dividendEvents.length === 0 ? null : income.last12Months.filter((m) => m.received.gt(0)).length,
    targets: data.targets,
  })
  const score = health.score ?? 0
  const level = band(score)
  const missingSector = view.holdings.filter((h) => h.sector === null || h.sector.trim() === '').map((h) => h.symbol)
  const byName = new Map(health.checks.map((c) => [c.check, c]))
  const missingChecks = health.checks.filter((c) => c.points === null).map((c) => TITLES[c.check].toLowerCase())

  return (
    <>
      <PageHeader title="Portfolio health" description="How spread out and steady your portfolio is, on four transparent checks. A description, not advice." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-6">
        <Card>
          <p className="text-sm font-semibold uppercase tracking-[0.1em] text-muted">Health score</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="font-wide text-5xl font-semibold leading-none tracking-[-0.03em]">{score}</span>
            <span className="text-lg text-subtle">/ 100</span>
            <Badge tone={level.tone} className="ml-1 self-center">
              {level.label}
            </Badge>
          </p>
          <div className="mt-4">
            <Meter value={score} max={100} label={`Health score ${score} of 100`} />
          </div>
          <p className="mt-3 text-sm text-muted">
            Based on {health.coverage.available} of {health.coverage.total} checks
            {missingChecks.length > 0 && `; ${missingChecks.join(' and ')} ${missingChecks.length === 1 ? 'needs' : 'need'} more data`}.
            {!byMarket && ' Weights use amounts invested, because some holdings have no price.'}
          </p>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">What’s lowering your score</h2>
          {health.drivers.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing: every check with data scores full marks.</p>
          ) : (
            <ol className="mt-3 grid gap-3">
              {health.drivers.map((driver, index) => {
                const check = byName.get(driver.check)
                return (
                  <li key={driver.check} className="flex items-start gap-3">
                    <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-sm font-semibold">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{check === undefined ? TITLES[driver.check] : finding(check)}</p>
                      <p className="text-sm text-subtle">
                        {TITLES[driver.check]} · −{driver.lost.toFixed(1)} points
                      </p>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-2 lg:gap-6">
        {health.checks.map((check) => (
          <Card key={check.check}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold">{TITLES[check.check]}</h2>
              <span className={cn('num text-sm', check.points === null ? 'text-subtle' : 'font-semibold')}>
                {check.points === null ? 'No data' : `${check.points.toFixed(1)} / ${CHECK_POINTS}`}
              </span>
            </div>
            {check.points !== null && (
              <div className="mt-3">
                <Meter value={check.points.toNumber()} max={CHECK_POINTS} label={`${TITLES[check.check]}: ${check.points.toFixed(1)} of ${CHECK_POINTS} points`} />
              </div>
            )}
            <p className="mt-3 text-sm">
              {check.unavailable === 'NO_SECTORS' && 'Add each stock’s sector to include this check.'}
              {check.unavailable === 'NO_DIVIDENDS' && 'Record your dividends to include this check.'}
              {check.unavailable === 'NO_TARGETS' && 'Set target weights in Rebalance to include this check.'}
              {check.unavailable === null && finding(check)}
            </p>
            <p className="mt-1 text-xs text-subtle">{RULES[check.check]}</p>
            {check.check === 'sector' && missingSector.length > 0 && <AddSector missing={missingSector} />}
            {check.unavailable === 'NO_DIVIDENDS' && (
              <LinkButton href={href.dividends} className="mt-3">
                Record dividends
              </LinkButton>
            )}
            {check.unavailable === 'NO_TARGETS' && (
              <LinkButton href={href.rebalance} className="mt-3">
                Set targets
              </LinkButton>
            )}
          </Card>
        ))}
      </div>
      <p className="mt-4 text-xs text-subtle">These thresholds are common rules of thumb for spread, not recommendations. Your own situation may call for a different mix.</p>
    </>
  )
}
