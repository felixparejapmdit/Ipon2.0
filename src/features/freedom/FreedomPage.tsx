import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../../app/state'
import { analyzeDividendIncome } from '../../core/calculations/dividendIncome'
import { planFreedom } from '../../core/calculations/freedom'
import { manilaDate } from '../../core/dates'
import { D, parseDecimal, ZERO } from '../../core/decimal'
import { CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, rateOn } from '../../core/rates'
import { Money } from '../../components/money'
import { Badge, Card, Field, PageHeader, Skeleton, Switch } from '../../components/ui'
import { usePortfolio } from '../portfolio/usePortfolio'

interface Inputs {
  readonly target: string
  readonly contribution: string
  readonly startValue: string | null
  readonly yieldPct: string | null
  readonly growthPct: string
  readonly reinvest: boolean
}
const DEFAULTS: Inputs = { target: '', contribution: '0', startValue: null, yieldPct: null, growthPct: '0', reinvest: true }
const percent = new Intl.NumberFormat('en-PH', { style: 'percent', maximumFractionDigits: 1 })

// Scenario inputs are per-device planning preferences, not financial records, so they live in localStorage.
const storageKey = (demo: boolean) => (demo ? 'ipon-freedom-demo' : 'ipon-freedom')
function loadInputs(demo: boolean): Inputs {
  try {
    const raw = localStorage.getItem(storageKey(demo))
    return raw === null ? DEFAULTS : { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Inputs>) }
  } catch {
    return DEFAULTS
  }
}

function Meter({ value, label }: { readonly value: number; readonly label: string }) {
  const shown = Math.max(0, Math.min(1, value))
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shown * 100)} className="h-2.5 overflow-hidden rounded-full bg-surface-2">
      <div className="h-full rounded-r-[4px] bg-gold" style={{ width: `${shown * 100}%` }} />
    </div>
  )
}

export function FreedomPage() {
  const { data, view } = usePortfolio()
  const { demo } = useApp()
  const today = manilaDate()
  const [inputs, setInputs] = useState<Inputs>(() => loadInputs(demo))
  useEffect(() => setInputs(loadInputs(demo)), [demo])
  useEffect(() => {
    try {
      localStorage.setItem(storageKey(demo), JSON.stringify(inputs))
    } catch {
      // Private windows can block storage; the scenario still works for this visit.
    }
  }, [demo, inputs])
  const income = useMemo(() => (data === undefined ? undefined : analyzeDividendIncome({ events: data.events, dividends: data.dividendEvents, today })), [data, today])
  if (data === undefined || view === undefined || income === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const set = (patch: Partial<Inputs>) => setInputs({ ...inputs, ...patch })
  const pricedValue = view.totals.marketValue
  const currentYield = pricedValue.gt(0) ? income.totals.forwardGross.div(pricedValue).times(100) : null
  const yieldPct = inputs.yieldPct ?? (currentYield !== null && currentYield.gt(0) ? currentYield.toDecimalPlaces(1).toString() : '')
  const startValue = inputs.startValue ?? pricedValue.toDecimalPlaces(2).toString()
  const taxRate = rateOn(CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, today)?.rate ?? '0.10'
  const currentNet = income.totals.forwardNet ?? ZERO
  const scenario = (yieldValue: string) =>
    planFreedom({ targetMonthly: inputs.target, startValue, currentAnnualNet: currentNet.toString(), yieldPct: yieldValue, taxRate, monthlyContribution: inputs.contribution || '0', priceGrowthPct: inputs.growthPct || '0', reinvest: inputs.reinvest })
  const plan = inputs.target.trim() === '' || yieldPct === '' ? null : scenario(yieldPct)
  const y = parseDecimal(yieldPct)
  const lower = plan !== null && y !== null ? scenario(D.max(new D('0.1'), y.minus(1)).toString()) : null
  const higher = plan !== null && y !== null ? scenario(y.plus(1).toString()) : null
  const thisYear = Number(today.slice(0, 4))
  const target = parseDecimal(inputs.target)
  const milestones = plan === null ? [] : plan.path.filter((p) => [1, 5, 10, 20, 30].includes(p.year) || p.year === plan.yearsToTarget)

  return (
    <>
      <PageHeader title="Financial freedom journey" description="How far you are from living off your dividends. Scenarios to plan with, not promises." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-6">
        <Card>
          <p className="text-sm font-semibold uppercase tracking-[0.1em] text-muted">Dividend income today</p>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="font-wide text-3xl font-semibold">
              <Money value={currentNet.div(12)} />
            </span>
            <span className="text-muted">a month after tax</span>
          </p>
          {target !== null && target.gt(0) ? (
            <>
              <p className="mt-3 text-sm text-muted">
                {percent.format(Math.min(9.99, currentNet.div(12).div(target).toNumber()))} of your <Money value={target} className="font-semibold text-ink" /> monthly goal
              </p>
              <div className="mt-2">
                <Meter value={currentNet.div(12).div(target).toNumber()} label="Progress to your monthly income goal" />
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted">Set a monthly income goal to see your progress.</p>
          )}
          <p className="mt-3 text-xs text-subtle">Today’s figure repeats your last 12 months of dividends at your current shares.</p>

          <div className="mt-5 grid gap-3 border-t border-line pt-4">
            <Field label="Monthly income goal, after tax (₱)" inputMode="decimal" autoComplete="off" placeholder="e.g. 20000" value={inputs.target} onChange={(e) => set({ target: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="You add each month (₱)" inputMode="decimal" autoComplete="off" value={inputs.contribution} onChange={(e) => set({ contribution: e.target.value })} />
              <Field label="Starting value (₱)" inputMode="decimal" autoComplete="off" value={startValue} onChange={(e) => set({ startValue: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Dividend yield (% a year)" inputMode="decimal" autoComplete="off" placeholder="e.g. 5" value={yieldPct} onChange={(e) => set({ yieldPct: e.target.value })} hint={currentYield !== null && currentYield.gt(0) ? `Yours now: ${currentYield.toDecimalPlaces(1).toString()}%` : 'Before tax'} />
              <Field label="Price change (% a year)" inputMode="decimal" autoComplete="off" value={inputs.growthPct} onChange={(e) => set({ growthPct: e.target.value })} hint="0 keeps prices flat" />
            </div>
            <Switch label="Reinvest dividends" description="Buy more with each payout instead of spending it." checked={inputs.reinvest} onChange={(reinvest) => set({ reinvest })} />
          </div>
        </Card>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Your scenario</h2>
            <Badge tone="info">Estimate</Badge>
          </div>
          {plan === null ? (
            <p className="mt-4 rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">
              {inputs.target.trim() === '' ? 'Enter a monthly income goal to see how long it could take.' : yieldPct === '' ? 'Enter the yearly dividend yield you expect, before tax.' : 'Check the numbers: amounts can’t be negative and the yield must be a number.'}
            </p>
          ) : (
            <>
              <p className="mt-4 text-sm text-muted">Time to your goal</p>
              <p className="mt-1 font-wide text-2xl font-semibold">
                {plan.yearsToTarget === null ? 'Not within 50 years' : plan.yearsToTarget === 0 ? 'Reached today' : `About ${plan.yearsToTarget} ${plan.yearsToTarget === 1 ? 'year' : 'years'}`}
              </p>
              {plan.yearsToTarget !== null && plan.yearsToTarget > 0 && <p className="text-sm text-muted">around {thisYear + plan.yearsToTarget}</p>}
              {lower !== null && higher !== null && plan.yearsToTarget !== 0 && (
                <p className="mt-2 text-sm text-muted">
                  {higher.yearsToTarget === null
                    ? 'Even with a yield one point higher, not within 50 years.'
                    : lower.yearsToTarget === null
                      ? `${higher.yearsToTarget} years with a yield one point higher; over 50 with one point lower.`
                      : `${higher.yearsToTarget} to ${lower.yearsToTarget} years if the yield is one point higher or lower.`}
                </p>
              )}
              <dl className="mt-4 grid gap-2 border-t border-line pt-3 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">Needed at {yieldPct}% yield</dt>
                  <dd className="font-semibold">{plan.requiredCapital === null ? '—' : <Money value={plan.requiredCapital} />}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">Starting value</dt>
                  <dd>
                    <Money value={parseDecimal(startValue)} />
                  </dd>
                </div>
              </dl>
              {milestones.length > 0 && (
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {milestones.map((m) => (
                    <li key={m.year} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                      <span className="text-muted">
                        Year {m.year} · {thisYear + m.year}
                      </span>
                      <span className="text-right">
                        <Money value={m.annualNetIncome.div(12)} className="font-semibold" /> <span className="text-muted">a month</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <div className="mt-4 rounded-xl bg-surface-2 px-4 py-3">
            <h3 className="text-sm font-semibold">Assumptions</h3>
            <ul className="mt-1 grid gap-1 text-xs text-muted">
              <li>The yield stays at {yieldPct === '' ? 'the rate you enter' : `${yieldPct}%`} of value each year, before the {percent.format(Number(taxRate))} final tax (rate pending review by a qualified tax adviser).</li>
              <li>Prices change by {inputs.growthPct || '0'}% a year; you add the same amount every month; dividends are {inputs.reinvest ? 'reinvested' : 'spent'}.</li>
              <li>Each year is worked out at its end, which is slightly conservative.</li>
              <li>Real dividends and prices change, and companies can cut or skip dividends. This is a scenario, not a promise or advice.</li>
            </ul>
          </div>
        </Card>
      </div>
    </>
  )
}
