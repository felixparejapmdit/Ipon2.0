import { useState, type ReactNode } from 'react'
import type Decimal from 'decimal.js'
import { ArrowRight, Calculator, Coins, HandCoins, Landmark, Percent, Plus, Receipt, Scale, Target, Trash2, type LucideIcon } from 'lucide-react'
import { averageCost, breakEvenPrice, capitalForIncome, chargeRates, dividendPayout, dividendYield, incomeFromCapital, reitIncome, roundTrip, tradeFees, type BrokerTerms, type FeeBreakdown } from '../core/calculations/calculators'
import type { IsoDate } from '../core/dates'
import { D, parseDecimal } from '../core/decimal'
import { CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, rateOn, type RatePeriod } from '../core/rates'
import { Button, Card, Field, IconButton, Segmented, cn } from '../components/ui'
import { formatDate, formatPercent, formatPeso, formatRate, formatShares } from '../lib/format'
import { TOOLS, type PageMeta } from './pages'
import { DEMO_URL, useToday } from './shared'

/** A percentage typed by a person ("0.25") as the fraction the engine uses ("0.0025"); unusable text stays unusable. */
const fromPercent = (text: string): string => parseDecimal(text)?.div(100).toString() ?? text
const peso = (value: Decimal) => formatPeso(value)
/** Prices keep up to four decimals, as PSE prices can; a break-even price rounds up so selling at it never loses. */
const price = (value: Decimal, round: 'up' | 'half' = 'half') => {
  const rounded = value.toDecimalPlaces(4, round === 'up' ? D.ROUND_UP : D.ROUND_HALF_UP)
  const digits = Math.max(2, rounded.decimalPlaces())
  return `₱${new Intl.NumberFormat('en-PH', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(rounded.toNumber())}`
}

function NumberField({ label, value, onChange, hint, suffix }: { readonly label: string; readonly value: string; readonly onChange: (value: string) => void; readonly hint?: string; readonly suffix?: string }) {
  const invalid = value.trim() !== '' && parseDecimal(value) === null
  return <Field label={suffix === undefined ? label : `${label} (${suffix})`} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} hint={hint} error={invalid ? 'Enter a number, like 1250.50' : undefined} />
}

function BrokerFields({ commission, minimum, onCommission, onMinimum }: { readonly commission: string; readonly minimum: string; readonly onCommission: (v: string) => void; readonly onMinimum: (v: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <NumberField label="Commission" suffix="%" value={commission} onChange={onCommission} hint="0.25% is common online" />
      <NumberField label="Minimum" suffix="₱" value={minimum} onChange={onMinimum} hint="Per trade; 0 if none" />
    </div>
  )
}

function useBroker(): { readonly terms: BrokerTerms; readonly fields: ReactNode } {
  const [commission, setCommission] = useState('0.25')
  const [minimum, setMinimum] = useState('0')
  return { terms: { commissionRate: fromPercent(commission), minimumCommission: minimum }, fields: <BrokerFields commission={commission} minimum={minimum} onCommission={setCommission} onMinimum={setMinimum} /> }
}

function Headline({ label, value, note, tone }: { readonly label: string; readonly value: string; readonly note?: ReactNode; readonly tone?: 'gain' | 'loss' }) {
  return (
    <div>
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className={cn('mt-1 font-wide text-[clamp(28px,7cqi,40px)] font-semibold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]', tone === 'gain' && 'text-gain', tone === 'loss' && 'text-loss')}>{value}</p>
      {note !== undefined && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  )
}

function Rows({ rows, total }: { readonly rows: readonly (readonly [string, string])[]; readonly total?: readonly [string, string] }) {
  return (
    <dl className="mt-4 grid gap-0 text-[15px]">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-2">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-mono tabular-nums">{value}</dd>
        </div>
      ))}
      {total !== undefined && (
        <div className="flex items-baseline justify-between gap-4 pt-2.5 font-semibold">
          <dt>{total[0]}</dt>
          <dd className="text-right font-mono tabular-nums">{total[1]}</dd>
        </div>
      )}
    </dl>
  )
}

const feeRows = (fees: FeeBreakdown): readonly (readonly [string, string])[] => [
  ['Commission', peso(fees.commission)],
  ['VAT on commission', peso(fees.vat)],
  ['PSE transaction fee', peso(fees.pseFee)],
  ['SCCP clearing fee', peso(fees.sccpFee)],
  ...(fees.salesTax.isZero() ? [] : ([['Stock transaction tax', peso(fees.salesTax)]] as const)),
]

function Missing({ children = 'Fill in every field with a number to see the result.' }: { readonly children?: ReactNode }) {
  return <p className="text-[15px] text-muted">{children}</p>
}

const pct = (rate: RatePeriod) => formatRate(new D(rate.rate))

/** The rates behind a result, each with its basis, source and the date it applies from (docs/05 trust guard). */
function Method({ today, children, charges = true, dividendTax = false }: { readonly today: IsoDate; readonly children: ReactNode; readonly charges?: boolean; readonly dividendTax?: boolean }) {
  const rates = chargeRates(today)
  const tax = rateOn(CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, today)
  const list: (readonly [string, RatePeriod])[] = []
  if (charges && rates !== null) list.push(['VAT on commission', rates.vat], ['PSE transaction fee', rates.pse], ['SCCP clearing fee', rates.sccp], ['Stock transaction tax (sells)', rates.salesTax])
  if (dividendTax && tax !== null) list.push(['Final tax on cash dividends', tax])
  return (
    <section aria-labelledby="method" className="mt-10 max-w-3xl">
      <h2 id="method" className="font-wide text-xl font-semibold tracking-[-0.01em]">How it’s worked out</h2>
      <div className="mt-3 grid gap-2 text-[15px] leading-relaxed text-muted">{children}</div>
      {list.length > 0 && (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <caption className="sr-only">Rates used, with their sources</caption>
            <thead className="bg-surface-2 text-xs uppercase tracking-[0.06em] text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">Charge</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Rate</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Basis and source</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Applies from</th>
              </tr>
            </thead>
            <tbody>
              {list.map(([label, rate]) => (
                <tr key={label} className="border-t border-line align-top">
                  <th scope="row" className="px-4 py-2.5 font-medium">{label}</th>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{pct(rate)}</td>
                  <td className="px-4 py-2.5 text-muted">
                    {rate.basis}. {rate.source}.{rate.reviewStatus === 'pending-qualified-review' ? ' Awaiting review by a qualified tax adviser.' : ''}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(rate.from)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Layout({ inputs, result }: { readonly inputs: ReactNode; readonly result: ReactNode }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
      <Card>
        <h2 className="mb-4 text-base font-semibold">Your numbers</h2>
        <div className="grid gap-4">{inputs}</div>
      </Card>
      <Card className="@container lg:sticky lg:top-24 lg:self-start" aria-live="polite">
        <h2 className="mb-4 text-base font-semibold">Result</h2>
        {result}
      </Card>
    </div>
  )
}

function StockProfit() {
  const today = useToday()
  const broker = useBroker()
  const [shares, setShares] = useState('1000')
  const [buy, setBuy] = useState('25')
  const [sell, setSell] = useState('28.50')
  const result = roundTrip({ shares, buyPrice: buy, sellPrice: sell, broker: broker.terms, date: today })
  const gain = result !== null && !result.profit.isNegative()
  return (
    <>
      <Layout
        inputs={
          <>
            <NumberField label="Shares" value={shares} onChange={setShares} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Buy price" suffix="₱" value={buy} onChange={setBuy} />
              <NumberField label="Sell price" suffix="₱" value={sell} onChange={setSell} />
            </div>
            {broker.fields}
          </>
        }
        result={
          result === null ? (
            <Missing />
          ) : (
            <>
              <Headline label={gain ? 'Profit after all charges' : 'Loss after all charges'} value={formatPeso(result.profit, { signed: true })} tone={gain ? 'gain' : 'loss'} note={result.returnRate === null ? undefined : `${formatPercent(result.returnRate, { signed: true })} on what you paid`} />
              <Rows rows={[['Paid for the buy, charges included', peso(result.buy.net)], ['Received from the sale, after charges', peso(result.sell.net)], ['Charges on both sides', peso(result.buy.total.plus(result.sell.total))]]} />
            </>
          )
        }
      />
      <Method today={today}>
        <p>Profit = what the sale brings in after its charges − what the buy cost with its charges. Return = profit ÷ what the buy cost in all.</p>
        <p>Each side pays the broker’s commission (at least the minimum you enter), 12% VAT on that commission, the PSE fee and the SCCP fee. A sale also pays the stock transaction tax. Brokers round each charge to the centavo, so a confirmation can differ by a few centavos.</p>
      </Method>
    </>
  )
}

function AverageCost() {
  const today = useToday()
  const broker = useBroker()
  const [lots, setLots] = useState<readonly { readonly id: number; readonly shares: string; readonly price: string }[]>([
    { id: 1, shares: '1000', price: '25' },
    { id: 2, shares: '500', price: '22.40' },
  ])
  const [withCharges, setWithCharges] = useState(true)
  // A row just added and still blank is ignored rather than hiding the result.
  const priced = lots.filter((lot) => lot.shares.trim() !== '' || lot.price.trim() !== '').map((lot) => ({ shares: lot.shares, price: lot.price, fees: withCharges ? (tradeFees({ side: 'BUY', shares: lot.shares, price: lot.price, broker: broker.terms, date: today })?.total ?? 'x') : '0' }))
  const result = averageCost(priced)
  const update = (id: number, patch: { readonly shares?: string; readonly price?: string }) => setLots((all) => all.map((lot) => (lot.id === id ? { ...lot, ...patch } : lot)))
  return (
    <>
      <Layout
        inputs={
          <>
            <ol className="grid gap-3">
              {lots.map((lot, index) => (
                <li key={lot.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3">
                  <NumberField label={`Buy ${index + 1}: shares`} value={lot.shares} onChange={(v) => update(lot.id, { shares: v })} />
                  <NumberField label="Price" suffix="₱" value={lot.price} onChange={(v) => update(lot.id, { price: v })} />
                  <IconButton label={`Remove buy ${index + 1}`} icon={Trash2} disabled={lots.length === 1} onClick={() => setLots((all) => all.filter((l) => l.id !== lot.id))} className="mb-0.5" />
                </li>
              ))}
            </ol>
            <Button onClick={() => setLots((all) => [...all, { id: Math.max(...all.map((l) => l.id)) + 1, shares: '', price: '' }])} disabled={lots.length >= 12}>
              <Plus aria-hidden="true" className="size-5" strokeWidth={2} />
              Add another buy
            </Button>
            <label className="flex items-start gap-3 text-[15px]">
              <input type="checkbox" checked={withCharges} onChange={(e) => setWithCharges(e.target.checked)} className="mt-1 size-4 accent-[var(--gold)]" />
              <span>Include buy charges (commission, VAT, PSE and SCCP fees) in the cost</span>
            </label>
            {withCharges && broker.fields}
          </>
        }
        result={
          result === null ? (
            <Missing />
          ) : (
            <>
              <Headline label="Average cost per share" value={price(result.average)} note={withCharges ? 'Charges included' : 'Charges not included'} />
              <Rows rows={[['Shares', formatShares(result.shares)]]} total={['Total cost', peso(result.totalCost)]} />
            </>
          )
        }
      />
      <Method today={today} charges={withCharges}>
        <p>Average cost = (each buy’s shares × price + its charges, added up) ÷ all shares bought. This is the weighted average cost IPON uses for holdings; selling later does not change the average of the shares you keep.</p>
      </Method>
    </>
  )
}

function DividendCalc() {
  const today = useToday()
  const [shares, setShares] = useState('1000')
  const [perShare, setPerShare] = useState('1.20')
  const [tax, setTax] = useState('10')
  const [stockPrice, setStockPrice] = useState('30')
  const result = dividendPayout({ shares, perShare, taxRate: fromPercent(tax) })
  const yieldRate = stockPrice.trim() === '' ? null : dividendYield({ annualPerShare: perShare, price: stockPrice })
  return (
    <>
      <Layout
        inputs={
          <>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Shares" value={shares} onChange={setShares} />
              <NumberField label="Dividend per share" suffix="₱" value={perShare} onChange={setPerShare} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Final tax" suffix="%" value={tax} onChange={setTax} hint="10% for resident individuals" />
              <NumberField label="Share price" suffix="₱" value={stockPrice} onChange={setStockPrice} hint="Optional, for the yield" />
            </div>
          </>
        }
        result={
          result === null ? (
            <Missing />
          ) : (
            <>
              <Headline label="You receive" value={peso(result.net)} note="After the final tax" />
              <Rows rows={[['Gross dividend', peso(result.gross)], ['Final tax withheld', peso(result.tax)], ...(yieldRate !== null ? ([['Yield at that price (this payment)', formatPercent(yieldRate)]] as const) : [])]} />
            </>
          )
        }
      />
      <Method today={today} charges={false} dividendTax>
        <p>Gross = shares × dividend per share. The company withholds the final tax, so you receive gross − tax. You are entitled to a dividend for shares you held before its ex-date.</p>
        <p>Yield = dividend per share ÷ price. For a yearly yield, enter the dividends per share paid over a year. Other taxpayer classes, treaty rates and REIT rules can differ; enter the rate that applies to you.</p>
      </Method>
    </>
  )
}

function TradingFees() {
  const today = useToday()
  const broker = useBroker()
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY')
  const [shares, setShares] = useState('1000')
  const [tradePrice, setTradePrice] = useState('25')
  const fees = tradeFees({ side, shares, price: tradePrice, broker: broker.terms, date: today })
  return (
    <>
      <Layout
        inputs={
          <>
            <Segmented label="Trade" name="fee-side" value={side} options={[{ value: 'BUY', label: 'Buy', tone: 'gain' }, { value: 'SELL', label: 'Sell', tone: 'loss' }]} onChange={setSide} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Shares" value={shares} onChange={setShares} />
              <NumberField label="Price" suffix="₱" value={tradePrice} onChange={setTradePrice} />
            </div>
            {broker.fields}
          </>
        }
        result={
          fees === null ? (
            <Missing />
          ) : (
            <>
              <Headline label="Total charges" value={peso(fees.total)} note={fees.gross.isZero() ? undefined : `${formatPercent(fees.total.div(fees.gross))} of the trade amount of ${peso(fees.gross)}`} />
              <Rows rows={feeRows(fees)} total={[side === 'BUY' ? 'You pay in all' : 'You receive after charges', peso(fees.net)]} />
            </>
          )
        }
      />
      <Method today={today}>
        <p>Trade amount = shares × price. Commission = trade amount × your broker’s rate, but not less than its minimum. VAT is 12% of the commission. The PSE and SCCP fees are shares of the trade amount, and a sale also pays the stock transaction tax.</p>
      </Method>
    </>
  )
}

function BreakEven() {
  const today = useToday()
  const broker = useBroker()
  const [shares, setShares] = useState('1000')
  const [buy, setBuy] = useState('25')
  const result = breakEvenPrice({ shares, buyPrice: buy, broker: broker.terms, date: today })
  const buyPrice = parseDecimal(buy)
  return (
    <>
      <Layout
        inputs={
          <>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Shares" value={shares} onChange={setShares} />
              <NumberField label="Buy price" suffix="₱" value={buy} onChange={setBuy} />
            </div>
            {broker.fields}
          </>
        }
        result={
          result === null ? (
            <Missing>Fill in every field with a number above zero to see the result.</Missing>
          ) : (
            <>
              <Headline label="Break-even selling price" value={price(result.price, 'up')} note={buyPrice !== null && !buyPrice.isZero() ? `${formatPercent(result.price.div(buyPrice).minus(1), { signed: true })} from your buy price` : undefined} />
              <Rows rows={[['What the buy cost in all', peso(result.totalCost)], ['Charges on the sale at that price', peso(result.sell.total)]]} />
              <p className="mt-3 text-sm text-muted">Prices move in set steps, so sell at the first step at or above this price.</p>
            </>
          )
        }
      />
      <Method today={today}>
        <p>The break-even price is where the sale’s proceeds after its charges equal everything the buy cost: price = (buy cost) ÷ (shares × (1 − commission × 1.12 − PSE fee − SCCP fee − stock transaction tax)). When the commission on the sale would be below your broker’s minimum, the minimum is used instead. The price shown is rounded up to four decimals.</p>
      </Method>
    </>
  )
}

function PassiveIncome() {
  const today = useToday()
  const [mode, setMode] = useState<'capital' | 'income'>('capital')
  const [monthly, setMonthly] = useState('20000')
  const [capital, setCapital] = useState('1000000')
  const [yieldPct, setYieldPct] = useState('6')
  const [tax, setTax] = useState('10')
  const needed = capitalForIncome({ monthly, yieldRate: fromPercent(yieldPct), taxRate: fromPercent(tax) })
  const income = incomeFromCapital({ capital, yieldRate: fromPercent(yieldPct), taxRate: fromPercent(tax) })
  return (
    <>
      <Layout
        inputs={
          <>
            <Segmented label="Work out" name="income-mode" value={mode} options={[{ value: 'capital', label: 'Capital needed' }, { value: 'income', label: 'Income from capital' }]} onChange={setMode} />
            {mode === 'capital' ? <NumberField label="Monthly income you want" suffix="₱" value={monthly} onChange={setMonthly} /> : <NumberField label="Capital invested" suffix="₱" value={capital} onChange={setCapital} />}
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Dividend yield" suffix="% a year" value={yieldPct} onChange={setYieldPct} />
              <NumberField label="Final tax" suffix="%" value={tax} onChange={setTax} hint="10% for resident individuals" />
            </div>
          </>
        }
        result={
          mode === 'capital' ? (
            needed === null ? (
              <Missing>Fill in every field with a number, and a yield above zero.</Missing>
            ) : (
              <>
                <Headline label="Capital needed" value={peso(needed)} note="Invested at that yield, after the final tax" />
                <Rows rows={[['Yearly income after tax', peso(new D(parseDecimal(monthly) ?? 0).times(12))]]} />
              </>
            )
          ) : income === null ? (
            <Missing />
          ) : (
            <>
              <Headline label="Average monthly income" value={peso(income.monthlyNet)} note="After the final tax" />
              <Rows rows={[['Yearly dividends before tax', peso(income.annualGross)], ['Yearly dividends after tax', peso(income.annualNet)]]} />
            </>
          )
        }
      />
      <Method today={today} charges={false} dividendTax>
        <p>Capital needed = monthly income × 12 ÷ (yield × (1 − tax)). Monthly income = capital × yield × (1 − tax) ÷ 12. PSE companies pay dividends quarterly, half-yearly or yearly, so actual months vary; this is the average.</p>
        <p>Yields change with prices and company results. This is a scenario, not a promise. IPON’s Freedom Journey adds monthly contributions, price changes and reinvestment over the years.</p>
      </Method>
    </>
  )
}

function ReitIncome() {
  const today = useToday()
  const broker = useBroker()
  const [amount, setAmount] = useState('100000')
  const [reitPrice, setReitPrice] = useState('2.50')
  const [perShare, setPerShare] = useState('0.18')
  const [tax, setTax] = useState('10')
  const result = reitIncome({ amount, price: reitPrice, annualPerShare: perShare, taxRate: fromPercent(tax), broker: broker.terms, date: today })
  return (
    <>
      <Layout
        inputs={
          <>
            <NumberField label="Amount to invest" suffix="₱" value={amount} onChange={setAmount} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="REIT share price" suffix="₱" value={reitPrice} onChange={setReitPrice} />
              <NumberField label="Dividends per share" suffix="₱ a year" value={perShare} onChange={setPerShare} />
            </div>
            <NumberField label="Final tax" suffix="%" value={tax} onChange={setTax} hint="Enter the rate that applies to you" />
            {broker.fields}
          </>
        }
        result={
          result === null ? (
            <Missing>Fill in every field with a number, and a price above zero.</Missing>
          ) : (
            <>
              <Headline label="Average monthly income" value={peso(result.monthlyNet)} note="After the final tax" />
              <Rows
                rows={[
                  ['Shares you can buy', formatShares(result.shares)],
                  ['Cost with charges', peso(result.cost)],
                  ['Yearly dividends before tax', peso(result.annualGross)],
                  ['Yearly dividends after tax', peso(result.annualNet)],
                  ['Yield at that price', formatPercent(result.yieldOnPrice)],
                ]}
              />
            </>
          )
        }
      />
      <Method today={today} dividendTax>
        <p>Shares = the most whole shares the amount covers once the buy’s charges are added. Yearly dividends = shares × dividends per share, less the final tax you enter. Board-lot rounding is not applied yet; your broker may require buying in lots.</p>
        <p>REIT dividends depend on each REIT’s income and payout and can change. Use the dividends per share a REIT has declared over the last year as a starting point.</p>
      </Method>
    </>
  )
}

const CALCULATORS: Record<string, { readonly h1: string; readonly intro: string; readonly icon: LucideIcon; readonly view: () => ReactNode }> = {
  '/tools/stock-calculator/': { h1: 'Stock profit calculator', intro: 'Your real profit on a PSE trade once both the buy and the sell have paid their charges.', icon: Calculator, view: () => <StockProfit /> },
  '/tools/average-cost/': { h1: 'Average cost calculator', intro: 'Your average cost per share across several buys, with each buy’s charges included.', icon: Scale, view: () => <AverageCost /> },
  '/tools/dividend-calculator/': { h1: 'Dividend calculator', intro: 'What a cash dividend pays you after the final tax, and its yield at a price.', icon: HandCoins, view: () => <DividendCalc /> },
  '/tools/trading-fees/': { h1: 'Trading fees calculator', intro: 'Every charge on a PSE buy or sell, line by line, with the rates and their sources.', icon: Receipt, view: () => <TradingFees /> },
  '/tools/break-even/': { h1: 'Break-even price calculator', intro: 'The selling price that gets back everything you paid, after charges on both sides.', icon: Percent, view: () => <BreakEven /> },
  '/tools/passive-income/': { h1: 'Passive income calculator', intro: 'The capital a monthly dividend income needs, or the income a capital pays, after tax.', icon: Target, view: () => <PassiveIncome /> },
  '/tools/reit-calculator/': { h1: 'REIT income calculator', intro: 'How many REIT shares an amount buys and what they pay you a month and a year.', icon: Landmark, view: () => <ReitIncome /> },
}

export function Breadcrumbs({ trail }: { readonly trail: readonly { readonly name: string; readonly href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {trail.map((item, index) => (
          <li key={item.name} className="flex items-center gap-1.5">
            {index > 0 && <span aria-hidden="true">/</span>}
            {item.href === undefined ? <span aria-current="page" className="text-ink">{item.name}</span> : <a href={item.href} className="inline-flex min-h-6 items-center underline-offset-4 hover:text-ink hover:underline">{item.name}</a>}
          </li>
        ))}
      </ol>
    </nav>
  )
}

function Related({ current }: { readonly current: string }) {
  return (
    <section aria-labelledby="related" className="mt-12">
      <h2 id="related" className="font-wide text-xl font-semibold tracking-[-0.01em]">More calculators</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.filter((tool) => tool.path !== current).map((tool) => {
          const Icon = CALCULATORS[tool.path]?.icon ?? Calculator
          return (
            <li key={tool.path}>
              <a href={tool.path} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface px-4 transition hover:bg-surface-2">
                <Icon aria-hidden="true" className="size-5 shrink-0 text-gold-ink" strokeWidth={1.8} />
                <span className="flex-1 font-semibold">{tool.name}</span>
                <ArrowRight aria-hidden="true" className="size-4 text-subtle" />
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function ToolPage({ page }: { readonly page: PageMeta }) {
  const calculator = CALCULATORS[page.path]
  if (calculator === undefined) return null
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6 sm:pt-12">
      <Breadcrumbs trail={[{ name: 'Home', href: '/' }, { name: 'Calculators', href: '/tools/' }, { name: page.name }]} />
      <header className="mb-6 max-w-3xl sm:mb-8">
        <h1 className="font-wide text-[30px] font-semibold leading-tight tracking-[-0.02em] sm:text-[40px]">{calculator.h1}</h1>
        <p className="mt-2 text-[17px] leading-relaxed text-muted">{calculator.intro}</p>
      </header>
      {calculator.view()}
      <aside className="mt-10 max-w-3xl rounded-2xl border border-line bg-surface-2 px-5 py-4 text-sm leading-relaxed text-muted">
        <p>
          <Coins aria-hidden="true" className="mr-1.5 inline size-4 align-[-3px] text-gold-ink" strokeWidth={1.8} />
          Track every trade this way, automatically. <a href={DEMO_URL} className="font-semibold text-ink underline underline-offset-4">Try IPON with a fictional portfolio</a>, free and without signing up.
        </p>
        <p className="mt-2">Results are estimates for planning. Check them against your broker’s confirmation; IPON does not give tax or investment advice.</p>
      </aside>
      <Related current={page.path} />
    </div>
  )
}

export function ToolsIndex() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6 sm:pt-12">
      <Breadcrumbs trail={[{ name: 'Home', href: '/' }, { name: 'Calculators' }]} />
      <header className="mb-8 max-w-3xl">
        <h1 className="font-wide text-[30px] font-semibold leading-tight tracking-[-0.02em] sm:text-[40px]">Calculators for PSE investors</h1>
        <p className="mt-2 text-[17px] leading-relaxed text-muted">Free, private and worked out the way brokers charge: commission and VAT, PSE and SCCP fees, the stock transaction tax and the final tax on dividends. Every result shows its formula and the rates behind it.</p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => {
          const calculator = CALCULATORS[tool.path]
          const Icon = calculator?.icon ?? Calculator
          return (
            <li key={tool.path}>
              <a href={tool.path} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-card transition hover:border-line-strong hover:bg-surface-2">
                <span className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-gold-soft text-gold-ink">
                  <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
                </span>
                <h2 className="text-lg font-semibold">{calculator?.h1 ?? tool.name}</h2>
                <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-muted">{calculator?.intro}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-gold-ink">
                  Open calculator <ArrowRight aria-hidden="true" className="size-4 transition group-hover:translate-x-0.5" />
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
