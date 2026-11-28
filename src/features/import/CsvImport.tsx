import { useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { FileSpreadsheet, TriangleAlert } from 'lucide-react'
import { useApp } from '../../app/state'
import { computeLedger } from '../../core/calculations/ledger'
import { manilaDate } from '../../core/dates'
import { ZERO, parseDecimal } from '../../core/decimal'
import { REQUIRED_FIELDS, findDuplicates, guessColumns, guessDateOrder, parseCsv, readTrades, toEvents, type ColumnMap, type CsvTable, type DateOrder, type Field } from '../../core/migration/csvTrades'
import { addTrades, removeEvents } from '../../data/repository'
import { Badge, Button, Card } from '../../components/ui'
import { formatDate, formatPeso, formatShares } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'
import { MAX_IMPORT_CHARS } from './analyze'

const LABELS: Record<Field, string> = {
  date: 'Trade date',
  side: 'Buy or sell',
  symbol: 'Ticker',
  quantity: 'Shares',
  price: 'Price per share',
  fees: 'Fees (optional)',
}
const ORDERS: Record<DateOrder, string> = {
  MDY: 'Month/day/year, e.g. 02/13/2025',
  DMY: 'Day/month/year, e.g. 13/02/2025',
  YMD: 'Year-month-day, e.g. 2025-02-13',
}
const SELECT = 'min-h-12 w-full rounded-xl border border-line-strong bg-bg px-3 text-base text-ink transition focus:border-focus'

/** A peso amount as the app shows it; sub-centavo prices stay exact. */
const peso = (value: string) => {
  const parsed = parseDecimal(value) ?? ZERO
  return parsed.decimalPlaces() > 2 ? `₱${parsed.toString()}` : formatPeso(parsed)
}

function Choice({ id, label, value, onChange, children }: { readonly id: string; readonly label: string; readonly value: string; readonly onChange: (value: string) => void; readonly children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={SELECT}>
        {children}
      </select>
    </div>
  )
}

function Tile({ label, value, tone }: { readonly label: string; readonly value: number; readonly tone?: 'warn' }) {
  return (
    <div className="rounded-xl bg-bg px-3 py-2.5">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">{label}</p>
      <p className={tone === 'warn' && value > 0 ? 'mt-0.5 text-xl font-semibold text-warn' : 'mt-0.5 text-xl font-semibold'}>{value.toLocaleString('en-PH')}</p>
    </div>
  )
}

/**
 * Trades from any spreadsheet saved as CSV (docs/05): match the columns, see every row checked, then add the trades
 * in one step with undo. Nothing is saved until "Import", and the file never leaves the device.
 */
export function CsvImport() {
  const { db, notify } = useApp()
  const { data } = usePortfolio()
  const [file, setFile] = useState<{ readonly name: string; readonly table: CsvTable } | null>(null)
  const [columns, setColumns] = useState<ColumnMap>({})
  const [order, setOrder] = useState<DateOrder>('MDY')
  const [orderKnown, setOrderKnown] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const today = manilaDate()

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0]
    event.target.value = ''
    if (picked === undefined) return
    if (picked.size > MAX_IMPORT_CHARS) return setError('This file is too large for a list of trades. Save only the trades as CSV and try again.')
    const table = parseCsv(await picked.text())
    if (table.headers.length === 0 || table.rows.length === 0) return setError('No trades found. The first line should name the columns, with one trade on each line below it.')
    const guessed = guessColumns(table.headers)
    const dateColumn = guessed.date
    const detected = guessDateOrder(dateColumn === undefined ? [] : table.rows.map((row) => row[dateColumn] ?? ''))
    setError(null)
    setFile({ name: picked.name, table })
    setColumns(guessed)
    setOrder(detected ?? 'MDY')
    setOrderKnown(detected !== null)
  }

  const missing = REQUIRED_FIELDS.filter((field) => columns[field] === undefined)
  const review = useMemo(() => {
    if (file === null || data === undefined || missing.length > 0) return null
    const { trades, problems } = readTrades(file.table, columns, order, today)
    const duplicates = findDuplicates(trades, data.events)
    const fresh = trades.filter((trade) => !duplicates.has(trade.row))
    const firstSequence = data.events.reduce((max, event) => Math.max(max, event.sequence), 0) + 1
    const events = toEvents(fresh, firstSequence, new Set(data.events.map((event) => event.id)))
    // The same check the trade sheet makes: a sale larger than the shares held at the time would be rejected.
    const before = new Set(computeLedger(data.events).issues.map((issue) => issue.eventId))
    const rejected = computeLedger([...data.events, ...events]).issues.filter((issue) => issue.severity === 'error' && !before.has(issue.eventId)).length
    return { fresh, events, problems, duplicates: duplicates.size, rejected }
  }, [file, data, columns, order, today, missing.length])

  async function confirm() {
    if (review === null || review.events.length === 0) return
    setSaving(true)
    try {
      await addTrades(db, review.events, new Date().toISOString())
      const ids = review.events.map((event) => event.id)
      notify(`Imported ${ids.length.toLocaleString('en-PH')} trade${ids.length === 1 ? '' : 's'}.`, { label: 'Undo', run: () => void removeEvents(db, ids) })
      setFile(null)
    } catch (e) {
      setError(`Nothing was imported. ${e instanceof Error ? e.message : ''}`.trim())
    } finally {
      setSaving(false)
    }
  }

  const options = (optional: boolean) => (
    <>
      <option value="">{optional ? 'Not in my file' : 'Choose a column'}</option>
      {file?.table.headers.map((header, index) => (
        <option key={`${header}-${index}`} value={String(index)}>
          {header === '' ? `Column ${index + 1}` : header}
        </option>
      ))}
    </>
  )

  return (
    <Card>
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <FileSpreadsheet aria-hidden="true" className="size-5 text-gold-ink" strokeWidth={1.8} />
        Trades from a spreadsheet
      </h2>
      <p className="mt-1 text-sm text-muted">
        Save your list of trades as CSV, one trade per row (in Excel or Google Sheets: Save as or Download, then CSV). You match the columns and see every row checked before anything is saved.
      </p>

      {file === null ? (
        <>
          <label htmlFor="csv-file" className="mt-4 flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line-strong px-4 py-5 text-center transition hover:border-gold hover:bg-surface-2">
            <span className="font-semibold">Choose a .csv file</span>
            <span className="text-sm text-muted">Read on this device only</span>
          </label>
          <input id="csv-file" type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => void choose(event)} />
        </>
      ) : (
        <div className="mt-4 grid gap-5">
          <p className="text-sm text-muted">
            <span className="font-semibold text-ink [overflow-wrap:anywhere]">{file.name}</span> · {file.table.rows.length.toLocaleString('en-PH')} row{file.table.rows.length === 1 ? '' : 's'}
          </p>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-semibold text-muted">Which column holds each detail?</legend>
            {(Object.keys(LABELS) as Field[]).map((field) => (
              <Choice
                key={field}
                id={`csv-${field}`}
                label={LABELS[field]}
                value={columns[field] === undefined ? '' : String(columns[field])}
                onChange={(value) => {
                  const { [field]: _old, ...rest } = columns
                  setColumns(value === '' ? rest : { ...rest, [field]: Number(value) })
                }}
              >
                {options(field === 'fees')}
              </Choice>
            ))}
          </fieldset>
          <div>
            <Choice id="csv-date-order" label="Date format in your file" value={order} onChange={(value) => setOrder(value as DateOrder)}>
              {(Object.keys(ORDERS) as DateOrder[]).map((key) => (
                <option key={key} value={key}>
                  {ORDERS[key]}
                </option>
              ))}
            </Choice>
            {!orderKnown && <p className="mt-1.5 text-[13px] text-warn">Your dates could be read either way, for example 02/03 as February 3 or March 2. Check that this is the format your file uses.</p>}
          </div>

          {missing.length > 0 ? (
            <p className="rounded-xl bg-warn-soft px-3 py-2.5 text-sm text-warn">Choose a column for {missing.map((field) => LABELS[field].toLowerCase()).join(', ')}.</p>
          ) : review !== null ? (
            <section aria-live="polite" className="grid gap-4">
              <div className="grid grid-cols-3 gap-2">
                <Tile label="Ready" value={review.events.length} />
                <Tile label="Already recorded" value={review.duplicates} />
                <Tile label="Problems" value={review.problems.length} tone="warn" />
              </div>
              {columns.fees === undefined && <p className="text-sm text-muted">Your file has no fees column, so fees are recorded as ₱0 and your average cost will be lower than your broker’s.</p>}
              {review.rejected > 0 && (
                <p className="flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm text-warn">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {review.rejected} sale{review.rejected === 1 ? ' is' : 's are'} larger than the shares held at the time. They will be listed under Activity to fix after importing.
                </p>
              )}
              {review.problems.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold">Rows left out</h3>
                  <ul className="mt-1.5 grid gap-1 text-sm text-muted">
                    {review.problems.slice(0, 6).map((problem) => (
                      <li key={problem.row}>
                        <Badge tone="warn" className="mr-2">
                          Row {problem.row}
                        </Badge>
                        {problem.message}
                      </li>
                    ))}
                    {review.problems.length > 6 && <li>…and {review.problems.length - 6} more. Fix them in the file and choose it again.</li>}
                  </ul>
                </div>
              )}
              {review.fresh.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <caption className="sr-only">First trades that will be imported</caption>
                    <thead className="bg-surface-2 text-xs uppercase tracking-[0.06em] text-muted">
                      <tr>
                        {['Date', 'Trade', 'Shares', 'Price', 'Fees'].map((heading) => (
                          <th key={heading} scope="col" className="px-3 py-2 font-semibold">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {review.fresh.slice(0, 5).map((trade) => (
                        <tr key={trade.row} className="border-t border-line">
                          <td className="whitespace-nowrap px-3 py-2">{formatDate(trade.date)}</td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {trade.side === 'BUY' ? 'Buy' : 'Sell'} <span className="font-mono font-medium">{trade.symbol}</span>
                          </td>
                          <td className="px-3 py-2 font-mono tabular-nums">{formatShares(parseDecimal(trade.quantity) ?? ZERO)}</td>
                          <td className="px-3 py-2 font-mono tabular-nums">{peso(trade.price)}</td>
                          <td className="px-3 py-2 font-mono tabular-nums">{peso(trade.fees)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={saving || review === null || review.events.length === 0} onClick={() => void confirm()}>
              {review === null || review.events.length === 0 ? 'Nothing to import' : `Import ${review.events.length.toLocaleString('en-PH')} trade${review.events.length === 1 ? '' : 's'}`}
            </Button>
            <Button onClick={() => setFile(null)}>Choose another file</Button>
          </div>
        </div>
      )}
      {error !== null && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </Card>
  )
}
