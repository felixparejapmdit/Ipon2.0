import { useState } from 'react'
import { ArrowRight, BarChart3, CalendarClock, Check, CloudOff, Download, FileText, FlaskConical, HandCoins, HeartPulse, KeyRound, Landmark, ShieldCheck, Smartphone, Target, type LucideIcon } from 'lucide-react'
import { COMMON_ONLINE_BROKER, tradeFees } from '../core/calculations/calculators'
import { Card, Field, LinkButton } from '../components/ui'
import { formatPeso } from '../lib/format'
import { APP_URL, DEMO_URL, useToday } from './shared'

/** Shown on the page and, word for word, as FAQPage structured data. */
export const FAQ: readonly { readonly q: string; readonly a: string }[] = [
  { q: 'Is IPON a broker or a trading app?', a: 'No. IPON tracks the trades you make with your broker. It cannot buy or sell shares and never asks for your broker password.' },
  { q: 'Where are my records stored?', a: 'On your device, in your browser’s storage. If you turn on sync, they are also kept in your own account so your other devices can use them, and only you can read them.' },
  { q: 'Are the stock prices live?', a: 'Not yet. Prices are the ones you enter, so IPON never shows a value it cannot vouch for. Holdings without a price are shown as not priced, never counted at cost.' },
  { q: 'Does IPON give investment advice?', a: 'No. It shows your own numbers and the effect of scenarios you choose. Decisions are yours; check tax questions with the BIR or a qualified adviser.' },
  { q: 'Can I bring my records from the previous IPON app?', a: 'Yes. Import the backup file from the previous app. IPON checks it, shows what it found before saving anything, and keeps the original file.' },
]

function Section({ id, eyebrow, title, intro, children }: { readonly id: string; readonly eyebrow: string; readonly title: string; readonly intro?: string; readonly children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">{eyebrow}</p>
      <h2 id={id} className="mt-2 max-w-3xl font-wide text-[clamp(26px,4vw,40px)] font-semibold leading-tight tracking-[-0.02em]">{title}</h2>
      {intro !== undefined && <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">{intro}</p>}
      <div className="mt-8 sm:mt-10">{children}</div>
    </section>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_top,rgb(240_180_41/0.14),transparent_62%)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12 lg:pb-24 lg:pt-20">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium text-muted">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-gold" />
            For PSE investors in the Philippines
          </p>
          <h1 className="font-wide text-[clamp(36px,6.2vw,60px)] font-semibold leading-[1.04] tracking-[-0.03em]">See what your PSE portfolio really earns</h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted sm:text-lg">
            IPON tracks your trades, dividends and net worth in one private app. Fees, the stock transaction tax and the dividend tax are worked out for you, and your records stay on your device.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkButton variant="primary" href={DEMO_URL} className="min-h-12 px-5 text-base">
              Try the demo
              <ArrowRight aria-hidden="true" className="size-5" strokeWidth={2} />
            </LinkButton>
            <LinkButton href={APP_URL} className="min-h-12 px-5 text-base">
              Start with your records
            </LinkButton>
          </div>
          <p className="mt-4 text-sm text-subtle">Free · No sign-up needed · Works offline once opened</p>
        </div>
        <div className="relative">
          <picture>
            <source media="(min-width: 768px)" srcSet="/screens/overview-desktop.webp" width={1280} height={800} />
            <img
              src="/screens/overview-mobile.webp"
              width={390}
              height={844}
              fetchPriority="high"
              alt="IPON’s Overview with a fictional portfolio: total value, and the net result split into realized gains, unrealized gains and dividends"
              className="mx-auto h-auto w-full max-w-[340px] rounded-[28px] border border-line-strong shadow-2xl shadow-black/30 md:max-w-none md:rounded-2xl"
            />
          </picture>
          <img
            src="/screens/dividends-mobile.webp"
            width={390}
            height={844}
            loading="lazy"
            alt="IPON’s Dividends screen on a phone: income by month, received, declared and projected"
            className="absolute -bottom-12 -left-12 hidden h-auto w-[27%] rounded-[20px] border border-line-strong shadow-2xl shadow-black/40 lg:block"
          />
        </div>
      </div>
    </section>
  )
}

const QUESTIONS: readonly { readonly icon: LucideIcon; readonly q: string; readonly a: string }[] = [
  { icon: BarChart3, q: 'Am I actually making money?', a: 'Your result is split into realized gains, unrealized gains and dividends, after every fee, so you see what you earned rather than what the price did.' },
  { icon: CalendarClock, q: 'When does my next dividend arrive?', a: 'Received, declared and projected dividends by month, counted from the shares you held before each ex-date, with the final tax taken out.' },
  { icon: Target, q: 'How far am I from living off dividends?', a: 'The Freedom Journey shows the capital your target income needs and a year-by-year path, with every assumption on screen.' },
  { icon: HeartPulse, q: 'Is my portfolio too concentrated?', a: 'The Health Score checks your largest holding, sector spread, how steady your dividends are and drift from your targets, and names what moves it most.' },
]

const FEATURES: readonly { readonly icon: LucideIcon; readonly title: string; readonly text: string }[] = [
  { icon: HandCoins, title: 'Dividend income', text: 'Monthly and yearly income, yield on cost and the next twelve months, with estimates labeled as estimates.' },
  { icon: HeartPulse, title: 'Portfolio health', text: 'A transparent score from four checks. Missing data lowers coverage instead of inventing a number.' },
  { icon: FlaskConical, title: 'What-if simulator', text: 'See how a buy or a price drop changes your average cost and income before you trade. Nothing is saved.' },
  { icon: Target, title: 'Freedom journey', text: 'Monthly contributions, price changes and reinvested dividends, projected year by year with a range.' },
  { icon: Landmark, title: 'Net worth and cash flow', text: 'Snapshots of what you own and owe, and income and expenses by category, without double counting.' },
  { icon: FileText, title: 'Annual report', text: 'Trades, gains, fees and dividends for any year on one page, ready to print or save as PDF.' },
]

function FeePreview() {
  const [shares, setShares] = useState('1000')
  const [price, setPrice] = useState('28.50')
  const today = useToday()
  const buy = tradeFees({ side: 'BUY', shares, price, broker: COMMON_ONLINE_BROKER, date: today })
  const sell = tradeFees({ side: 'SELL', shares, price, broker: COMMON_ONLINE_BROKER, date: today })
  return (
    <Card className="@container">
      <h3 className="text-base font-semibold">Charges on one trade</h3>
      <p className="mt-1 text-sm text-muted">At a 0.25% online commission. Change the numbers.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="Shares" inputMode="decimal" autoComplete="off" value={shares} onChange={(e) => setShares(e.target.value)} />
        <Field label="Price (₱)" inputMode="decimal" autoComplete="off" value={price} onChange={(e) => setPrice(e.target.value)} />
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3" aria-live="polite">
        <div className="rounded-xl bg-surface-2 px-4 py-3">
          <dt className="text-sm text-muted">If you buy</dt>
          <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums [overflow-wrap:anywhere]">{buy === null ? '—' : formatPeso(buy.total)}</dd>
        </div>
        <div className="rounded-xl bg-surface-2 px-4 py-3">
          <dt className="text-sm text-muted">If you sell</dt>
          <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums [overflow-wrap:anywhere]">{sell === null ? '—' : formatPeso(sell.total)}</dd>
        </div>
      </dl>
      <a href="/tools/trading-fees/" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-gold-ink">
        See the full breakdown <ArrowRight aria-hidden="true" className="size-4" />
      </a>
    </Card>
  )
}

const PRIVACY: readonly { readonly icon: LucideIcon; readonly title: string; readonly text: string }[] = [
  { icon: Smartphone, title: 'On your device first', text: 'Records live in your browser’s storage. IPON works without an account and keeps working offline.' },
  { icon: KeyRound, title: 'No passwords to hand over', text: 'IPON never asks for your broker login. Signing in for sync uses Google or a one-time email link.' },
  { icon: CloudOff, title: 'Sync only if you want it', text: 'Turn it on per device. Your cloud copy sits in your own account, and you can delete it any time.' },
  { icon: Download, title: 'Your data, always exportable', text: 'Download a full backup whenever you like. Exporting your own records will always be free.' },
]

export function Home() {
  return (
    <>
      <Hero />

      <Section id="questions" eyebrow="What IPON answers" title="The questions a broker statement leaves open">
        <ul className="grid gap-4 md:grid-cols-2">
          {QUESTIONS.map(({ icon: Icon, q, a }) => (
            <li key={q} className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
              <Icon aria-hidden="true" className="size-6 text-gold-ink" strokeWidth={1.8} />
              <h3 className="mt-4 text-lg font-semibold">{q}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{a}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="features" eyebrow="Inside the app" title="Everything about your portfolio, in one place" intro="Every screen works from the same records, so the numbers always agree with each other.">
        <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-ink">
                <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
              </span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-[15px] leading-relaxed text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="pse" eyebrow="Built for the PSE" title="Worked out the way your broker charges you">
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <ul className="grid gap-4 text-[15px] leading-relaxed">
            {[
              'Commission and its VAT, the PSE and SCCP fees, and the 0.1% stock transaction tax on sales, each with its source.',
              'Dividends counted from the shares you held before the ex-date, with the 10% final tax for resident individuals.',
              'Weighted average cost with fees added, and peso amounts to the centavo; sub-centavo prices stay exact.',
              'Free calculators for profit, average cost, dividends, fees, break-even price, passive income and REITs.',
            ].map((text) => (
              <li key={text} className="flex gap-3">
                <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-gain" strokeWidth={2.2} />
                <span className="text-muted">{text}</span>
              </li>
            ))}
            <li>
              <a href="/tools/" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-gold-ink">
                Open the calculators <ArrowRight aria-hidden="true" className="size-4" />
              </a>
            </li>
          </ul>
          <FeePreview />
        </div>
      </Section>

      <Section id="privacy" eyebrow="Private by design" title="Your portfolio is nobody else’s business">
        <ul className="grid gap-4 sm:grid-cols-2">
          {PRIVACY.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
              <Icon aria-hidden="true" className="size-6 text-gold-ink" strokeWidth={1.8} />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ul>
        <a href="/trust/" className="mt-6 inline-flex min-h-11 items-center gap-1.5 font-semibold text-gold-ink">
          <ShieldCheck aria-hidden="true" className="size-5" strokeWidth={1.8} />
          How IPON handles data and calculations
        </a>
      </Section>

      <Section id="pricing" eyebrow="Pricing" title="Free to use">
        <Card className="max-w-3xl">
          <p className="text-[17px] leading-relaxed">Everything on this page is free today: tracking, dividends, the health score, the simulator, reports, backups and the calculators.</p>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">A paid plan with advanced features is planned. Recording your own data and exporting it will always stay free, and anything you saved stays yours.</p>
          <a href="/pricing/" className="mt-3 inline-flex min-h-11 items-center gap-1.5 font-semibold text-gold-ink">
            See the planned plans and prices <ArrowRight aria-hidden="true" className="size-4" />
          </a>
        </Card>
      </Section>

      <Section id="faq" eyebrow="Questions" title="Frequently asked">
        <div className="max-w-3xl divide-y divide-line rounded-2xl border border-line bg-surface">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group px-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold">
                {q}
                <span aria-hidden="true" className="text-xl leading-none text-subtle transition group-open:rotate-45">+</span>
              </summary>
              <p className="pb-4 text-[15px] leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </Section>

      <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
        <div className="rounded-3xl border border-line-strong bg-surface px-6 py-10 text-center shadow-card sm:px-10 sm:py-14">
          <h2 className="mx-auto max-w-2xl font-wide text-[clamp(26px,4vw,38px)] font-semibold leading-tight tracking-[-0.02em]">Start with the demo, then add your own trades</h2>
          <p className="mx-auto mt-3 max-w-xl text-[17px] leading-relaxed text-muted">The demo is a fictional portfolio kept apart from your records. Leave it whenever you are ready.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <LinkButton variant="primary" href={DEMO_URL} className="min-h-12 px-5 text-base">
              Try the demo
              <ArrowRight aria-hidden="true" className="size-5" strokeWidth={2} />
            </LinkButton>
            <LinkButton href={APP_URL} className="min-h-12 px-5 text-base">
              Open IPON
            </LinkButton>
          </div>
        </div>
      </section>
    </>
  )
}
