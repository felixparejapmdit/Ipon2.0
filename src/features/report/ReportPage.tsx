import { useState, type ReactNode } from 'react'
import { FileText, Printer } from 'lucide-react'
import { Delta, Money } from '../../components/money'
import { Button, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui'
import { usePortfolio } from '../portfolio/usePortfolio'
import { buildAnnualReport, reportYears } from './model'

function Item({ label, value, note }: { readonly label: string; readonly value: ReactNode; readonly note?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3.5 shadow-card">
      <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">{label}</dt>
      <dd className="mt-1 text-xl font-semibold">{value}</dd>
      {note !== undefined && <dd className="mt-0.5 text-xs text-subtle">{note}</dd>}
    </div>
  )
}

export function ReportPage() {
  const { data, view } = usePortfolio()
  const [selected, setSelected] = useState<string | null>(null)
  if (data === undefined || view === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const years = reportYears(data.events, data.dividendYearTotals)
  const year = selected !== null && years.includes(selected) ? selected : (years[0] ?? null)
  if (year === null) {
    return (
      <>
        <PageHeader title="Annual report" />
        <Card>
          <EmptyState icon={FileText} title="Nothing to report yet">
            Record trades or import your records to see a yearly summary.
          </EmptyState>
        </Card>
      </>
    )
  }
  const report = buildAnnualReport(data.events, view.ledger, data.dividendYearTotals, year)

  return (
    <>
      <PageHeader
        title={`${year} annual report`}
        description="Your year in one page, from the trades IPON applied."
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted">Year</span>
              <select value={year} onChange={(event) => setSelected(event.target.value)} className="min-h-11 rounded-xl border border-line-strong bg-surface px-3 font-semibold text-ink">
                {years.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <Button onClick={() => window.print()}>
              <Printer aria-hidden="true" className="size-5" strokeWidth={1.8} />
              Print or save PDF
            </Button>
          </div>
        }
      />
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Item label="Realized gain" value={<Delta value={report.realized} />} note="from sales during the year" />
        <Item label="Dividends recorded" value={report.dividends === null ? <span className="text-subtle">Not recorded</span> : <Money value={report.dividends} />} />
        <Item label="Trades" value={<span className="num">{report.trades}</span>} />
        <Item label="Invested in buys" value={<Money value={report.invested} />} note="shares × price + fees" />
        <Item label="Received from sells" value={<Money value={report.proceeds} />} note="shares × price − fees" />
        <Item label="Fees paid" value={<Money value={report.fees} />} />
        <Item
          label="Stock transaction tax (estimate)"
          value={report.stockTransactionTax === null ? <span className="text-subtle">Unavailable</span> : <Money value={report.stockTransactionTax} />}
          note="already part of your fees if you entered it"
        />
      </dl>
      <Card className="mt-4">
        <h2 className="text-base font-semibold">How these numbers are calculated</h2>
        <ul className="mt-2 grid gap-1.5 text-sm text-muted">
          <li>Gains use the weighted average cost of the shares sold, with fees added to cost and taken out of proceeds.</li>
          <li>The tax estimate uses the rate in force on each sale date: 0.6% until June 30, 2025 and 0.1% from July 1, 2025 (RA 12214). Rates await review by a qualified tax adviser.</li>
          <li>This summary is for your records. It is not tax advice and does not replace your broker's documents.</li>
        </ul>
      </Card>
    </>
  )
}
