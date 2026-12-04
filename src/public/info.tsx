import type { ReactNode } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { PHASE_2 } from '../content/roadmap'
import { D } from '../core/decimal'
import { CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL, PSE_TRANSACTION_FEE, SCCP_CLEARING_FEE, STOCK_TRANSACTION_TAX, VAT_ON_COMMISSION, type RatePeriod } from '../core/rates'
import { LinkButton } from '../components/ui'
import { formatDate, formatRate } from '../lib/format'
import { APP_URL, DEMO_URL } from './shared'
import { Breadcrumbs } from './tools'

/** When the wording of the privacy notice and disclaimer last changed. */
const UPDATED = '2026-11-29'

function Prose({ name, title, lead, children }: { readonly name: string; readonly title: string; readonly lead: string; readonly children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 pb-8 pt-8 sm:px-6 sm:pt-12">
      <Breadcrumbs trail={[{ name: 'Home', href: '/' }, { name }]} />
      <h1 className="font-wide text-[30px] font-semibold leading-tight tracking-[-0.02em] sm:text-[40px]">{title}</h1>
      <p className="mt-3 text-[17px] leading-relaxed text-muted">{lead}</p>
      <div className="mt-8 grid gap-8 text-[15px] leading-relaxed text-muted [&_h2]:mb-2 [&_h2]:font-wide [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-ink [&_li]:mt-1.5 [&_p+p]:mt-2 [&_strong]:text-ink [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </article>
  )
}

export function Demo() {
  return (
    <Prose name="Demo" title="Explore IPON with a fictional portfolio" lead="Open the full app with a made-up portfolio, already filled in, and try every screen before you enter anything of your own. No sign-up.">
      <section>
        <h2>What you can try</h2>
        <ul>
          <li>The Overview, with the net result split into realized gains, unrealized gains and dividends</li>
          <li>Holdings, Activity and recording a trade, with every charge previewed before you save</li>
          <li>Dividends by month: received, declared and projected</li>
          <li>The Health Score, the What-if simulator and the Freedom Journey</li>
          <li>Net worth, cash flow and the annual report</li>
        </ul>
      </section>
      <section>
        <h2>How the demo is kept apart</h2>
        <p>Every ticker in the demo starts with X and every company name says “(fictional)”. The demo is stored separately from your own records, nothing in it is sent anywhere, and you can reset or leave it at any time.</p>
      </section>
      <div className="flex flex-wrap gap-3">
        <LinkButton variant="primary" href={DEMO_URL} className="min-h-12 px-5 text-base">
          <Sparkles aria-hidden="true" className="size-5" strokeWidth={1.8} />
          Open the demo
        </LinkButton>
        <LinkButton href="/tools/" className="min-h-12 px-5 text-base">
          Try a calculator
          <ArrowRight aria-hidden="true" className="size-5" strokeWidth={2} />
        </LinkButton>
      </div>
    </Prose>
  )
}

const RATE_GROUPS: readonly (readonly [string, readonly RatePeriod[]])[] = [
  ['Stock transaction tax on sales', STOCK_TRANSACTION_TAX],
  ['Final tax on cash dividends (resident individuals)', CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL],
  ['PSE transaction fee', PSE_TRANSACTION_FEE],
  ['SCCP clearing fee', SCCP_CLEARING_FEE],
  ['VAT on broker commission', VAT_ON_COMMISSION],
]

function RatesTable() {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[640px] text-left text-sm">
        <caption className="sr-only">Tax and fee rates IPON uses, with their sources and dates</caption>
        <thead className="bg-surface-2 text-xs uppercase tracking-[0.06em] text-muted">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-semibold">Rate</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Value</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Applies</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Basis and source</th>
          </tr>
        </thead>
        <tbody className="text-ink">
          {RATE_GROUPS.flatMap(([label, periods]) =>
            periods.map((period) => (
              <tr key={`${label}-${period.from}`} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-2.5 font-medium">{label}</th>
                <td className="px-4 py-2.5 font-mono tabular-nums">{formatRate(new D(period.rate))}</td>
                <td className="px-4 py-2.5 whitespace-nowrap">{period.to === undefined ? `From ${formatDate(period.from)}` : `${formatDate(period.from)} – ${formatDate(period.to)}`}</td>
                <td className="px-4 py-2.5 text-muted">
                  {period.basis}. {period.source}. {period.reviewStatus === 'pending-qualified-review' ? 'Awaiting review by a qualified tax adviser.' : 'Checked against a published secondary source.'}
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  )
}

export function Trust() {
  return (
    <Prose name="Trust center" title="How IPON handles your data and your numbers" lead="Where your records are kept, how each figure is calculated, and the rates behind them, with their sources and dates.">
      <section>
        <h2>Where your records live</h2>
        <p>Your trades, dividends, cash flow and settings are stored in your browser on your device. IPON works without an account, and it keeps working offline once opened.</p>
        <p>Sync is optional and turned on per device. When it is on, your records are also kept in your own account in Google Firebase, which only you can read; security rules refuse everyone else. Saved import files never leave your device. You can turn sync off, delete your cloud copy or delete your account at any time, and your device keeps its records.</p>
        <p>You can download a full backup whenever you like, and restore it on another device.</p>
      </section>
      <section>
        <h2>How IPON calculates</h2>
        <ul>
          <li><strong>Cost and gains.</strong> Weighted average cost, with buy charges added to cost and sale charges taken from proceeds. Realized gains come from sales; unrealized gains use the price you entered.</li>
          <li><strong>Unknown is unknown.</strong> A holding without a price is shown as not priced. It is never counted at cost to make a total look complete.</li>
          <li><strong>Dividends.</strong> Counted from the shares held the day before the ex-date, less the final tax dated by the payment date. Declared and projected amounts are labeled and never mixed with money received.</li>
          <li><strong>Scores and scenarios.</strong> The Health Score and the Freedom Journey show their formula, their inputs and how much of your portfolio they could check. Scenarios are not forecasts.</li>
          <li><strong>Exact arithmetic.</strong> Money is calculated in decimal, not floating point, and rounded to the centavo only for display.</li>
        </ul>
      </section>
      <section>
        <h2>Rates and their sources</h2>
        <p>Each rate applies from a date. When IPON has no checked rate for a date, it says so instead of guessing.</p>
        <div className="mt-4">
          <RatesTable />
        </div>
      </section>
      <section>
        <h2>What IPON does not do</h2>
        <ul>
          <li>It does not connect to brokers, place trades or ask for broker passwords.</li>
          <li>It does not fetch market prices yet; prices are the ones you enter.</li>
          <li>It does not give investment, tax or legal advice. Rates marked as awaiting review should be confirmed with the BIR or a qualified adviser.</li>
        </ul>
      </section>
    </Prose>
  )
}

export function Privacy() {
  return (
    <Prose name="Privacy" title="Privacy" lead={`How IPON handles your information. Last updated ${formatDate(UPDATED)}.`}>
      <section>
        <h2>On your device</h2>
        <p>IPON stores what you enter (trades, dividends, prices, cash flow, net worth snapshots, settings and any files you import) in your browser’s storage on your device. It stays there until you delete it in Settings or clear your browser’s data.</p>
      </section>
      <section>
        <h2>If you turn on sync</h2>
        <p>Signing in uses Google or a one-time link sent to your email, through Google Firebase Authentication, which keeps your email address and sign-in details. When you turn on sync for a device, your records are copied to your own space in Google Firebase so your other devices can use them. Security rules allow only your account to read or change them. Saved import files are not synced.</p>
        <p>You can turn sync off on any device, delete your cloud copy, or delete your account from the Account &amp; sync screen. Your device keeps its records in each case.</p>
      </section>
      <section>
        <h2>What IPON does not do</h2>
        <ul>
          <li>It does not sell your information or show ads in the app.</li>
          <li>It does not ask for your broker or bank passwords.</li>
          <li>It does not use analytics or tracking in the app.</li>
        </ul>
      </section>
      <section>
        <h2>Changes</h2>
        <p>If this notice changes, the date above changes with it, and important changes will be shown in the app.</p>
      </section>
    </Prose>
  )
}

const FREE = ['One portfolio with unlimited trades', 'Holdings, gains and dividends received', 'Privacy mode, offline use and backups', 'Export of all your records, always', 'Every public calculator']
const PRO = ['Sync between your phone and computer', 'Dividend projections, health score, what-if simulator and freedom journey', 'Annual reports and rebalancing', 'Broker statement imports, once tested', 'Several portfolios, planned']

function Plan({ name, price, note, items, footer, highlight = false }: { readonly name: string; readonly price: string; readonly note: string; readonly items: readonly string[]; readonly footer: ReactNode; readonly highlight?: boolean }) {
  return (
    <div className={highlight ? 'flex flex-col rounded-2xl border-2 border-gold bg-surface p-5' : 'flex flex-col rounded-2xl border border-line bg-surface p-5'}>
      <h2 className="!mb-0">{name}</h2>
      <p className="mt-2 font-wide text-3xl font-semibold text-ink">{price}</p>
      <p className="mt-1 text-sm">{note}</p>
      <ul className="mt-4 flex-1">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="mt-5">{footer}</div>
    </div>
  )
}

export function Pricing() {
  return (
    <Prose name="Pricing" title="Pricing" lead="Everything in IPON is free while it is being tested. This is the plan for launch, shown now so nothing surprises you later.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Plan
          name="Free"
          price="₱0"
          note="Always, on any device."
          items={FREE}
          footer={
            <LinkButton variant="primary" href={APP_URL} className="w-full">
              Start free
            </LinkButton>
          }
        />
        <Plan
          name="Pro (planned)"
          price="₱99 a month"
          note="Or ₱999 a year. Founding members: ₱499 for the first year, for the first 100 paying members."
          items={PRO}
          highlight
          footer={<p className="rounded-xl bg-gold-soft px-3 py-2.5 text-sm font-semibold text-gold-ink">Every Pro feature is free while IPON is being tested. Payments open at launch.</p>}
        />
      </div>
      <section>
        <h2>Before you pay anything</h2>
        <ul>
          <li>Prices are proposed and may change after the beta. No payment is taken before launch.</li>
          <li>Payments will go through PayMongo, so GCash, Maya and cards can be used. IPON never stores card details.</li>
          <li>How renewal and cancellation work is shown before checkout.</li>
          <li>If you stop paying, your records stay yours: you keep viewing and exporting them on Free.</li>
        </ul>
      </section>
    </Prose>
  )
}

const SOON: readonly (readonly [string, string])[] = [
  ['Founding Members beta', 'A group of Filipino investors uses IPON before launch while we check setup, dividend accuracy and ease of use.'],
  ['A paid plan with local payments', 'Through PayMongo, so GCash, Maya and cards work. Recording and exporting your own data stays free.'],
  ['Broker statement presets', 'One-step imports for specific brokers, added only after testing with real sample statements.'],
  ['Board-lot calculator', 'Waiting for the Philippine Stock Exchange’s current lot table, which is changing with its new trading engine.'],
]
const LATER = PHASE_2.map((item) => [item.title, item.text] as const)

function Items({ items }: { readonly items: readonly (readonly [string, string])[] }) {
  return (
    <ul className="!list-none !pl-0 grid gap-3">
      {items.map(([title, text]) => (
        <li key={title} className="rounded-2xl border border-line bg-surface px-4 py-3">
          <strong className="block">{title}</strong>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  )
}

export function Roadmap() {
  return (
    <Prose name="Roadmap" title="Roadmap" lead="What IPON is preparing for launch and what may come after it. Nothing here has a promised date; priorities follow what testers tell us.">
      <section>
        <h2>Being prepared for launch</h2>
        <Items items={SOON} />
      </section>
      <section>
        <h2>Being considered after launch</h2>
        <Items items={LATER} />
        <p className="mt-3">Signed in to IPON? Vote for the ones you want first under Settings, in Feedback.</p>
      </section>
    </Prose>
  )
}

const CHANGES = [
  'A rebuilt app that keeps your records on your device, works offline and installs on your phone and computer.',
  'Gains by weighted average cost with fees included; holdings without a price are shown as not priced, never counted at cost.',
  'Dividend income by month, split into received, declared and projected, with yield on cost.',
  'Portfolio health score, what-if simulator and freedom journey, each showing its formula and assumptions.',
  'Cash flow, net worth snapshots and a printable annual report.',
  'Optional sign-in and sync between devices; changes to the same trade on two devices wait for your choice.',
  'Imports from the previous IPON app or any spreadsheet saved as CSV, plus backups you can restore.',
  'A personalized overview with a short setup checklist.',
  'Free calculators for PSE investors, with every rate’s source and date.',
]

export function Changelog() {
  return (
    <Prose name="What’s new" title="What’s new" lead="Notable changes to IPON, newest first.">
      <section>
        <h2>IPON 2.0 · preview, November 2026</h2>
        <ul>
          {CHANGES.map((change) => (
            <li key={change}>{change}</li>
          ))}
        </ul>
      </section>
    </Prose>
  )
}

export function Disclaimer() {
  return (
    <Prose name="Disclaimer" title="Disclaimer" lead={`IPON is a tool for tracking and calculating, not a broker or an adviser. Last updated ${formatDate(UPDATED)}.`}>
      <section>
        <h2>Not advice</h2>
        <p>Nothing in IPON or on this site is investment, tax, legal or financial advice, or a recommendation to buy or sell any security. Decisions you make with it are your own.</p>
      </section>
      <section>
        <h2>Estimates and rates</h2>
        <p>Results depend on what you enter and on the rates listed in the Trust center. Brokers round each charge to the centavo, so their confirmations can differ slightly. Tax rules can change and can differ by taxpayer; some rates are still awaiting review by a qualified tax adviser. Check figures against your broker’s confirmations and with the BIR.</p>
        <p>Projections, scenarios and scores are illustrations based on stated assumptions. They are not forecasts, and returns are never guaranteed.</p>
      </section>
      <section>
        <h2>The demo</h2>
        <p>The demo portfolio is fictional. Its tickers, companies, prices and dividends are made up and do not describe any real security.</p>
      </section>
    </Prose>
  )
}
