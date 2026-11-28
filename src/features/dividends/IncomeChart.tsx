import { useRef, useState, type KeyboardEvent } from 'react'
import type Decimal from 'decimal.js'
import { useApp } from '../../app/state'
import type { MonthIncome } from '../../core/calculations/dividendIncome'
import { Money } from '../../components/money'
import { cn } from '../../components/ui'
import { formatPeso } from '../../lib/format'

/** Bottom to top: most certain first. Colors are the ordinal gold ramp validated per theme. */
export const SERIES = [
  { key: 'received', label: 'Received', note: '', swatch: 'bg-income-received' },
  { key: 'declared', label: 'Declared', note: '', swatch: 'bg-income-declared' },
  { key: 'projected', label: 'Projected', note: 'estimate', swatch: 'bg-income-projected' },
] as const

const monthShort = new Intl.DateTimeFormat('en-PH', { month: 'short', timeZone: 'UTC' })
export const monthLong = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' })
export const monthDate = (month: string): Date => {
  const [year = 0, m = 1] = month.split('-').map(Number)
  return new Date(Date.UTC(year, m - 1, 1))
}
const compact = new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 })
const full = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 })

/** Clean axis step giving about three gridlines above zero. */
function niceStep(max: number): number {
  const raw = max / 3
  const power = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((unit) => unit * power >= raw) ?? 10) * power
}

const totalOf = (m: MonthIncome): Decimal => m.received.plus(m.declared).plus(m.projected)

/** Next-12-months dividend income as stacked columns, with per-month details on hover, tap or keyboard focus and a table view. */
export function IncomeChart({ months }: { readonly months: readonly MonthIncome[] }) {
  const { privacy } = useApp()
  const [active, setActive] = useState<number | null>(null)
  const [focusable, setFocusable] = useState(0)
  const [table, setTable] = useState(false)
  const columns = useRef<(HTMLButtonElement | null)[]>([])

  const totals = months.map(totalOf)
  const maxTotal = Math.max(0, ...totals.map((t) => t.toNumber()))
  const step = maxTotal > 0 ? niceStep(maxTotal) : 1
  const axisMax = maxTotal > 0 ? Math.ceil(maxTotal / step) * step : step
  const ticks = Array.from({ length: Math.round(axisMax / step) + 1 }, (_, i) => i * step)
  const tickLabel = (value: number) => `₱${axisMax >= 10_000 ? compact.format(value) : full.format(value)}`
  const amount = (value: Decimal) => (privacy ? 'hidden' : formatPeso(value))

  const move = (event: KeyboardEvent, index: number) => {
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: months.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const target = Math.min(months.length - 1, Math.max(0, next))
    setFocusable(target)
    columns.current[target]?.focus()
  }

  const shown = active === null ? null : months[active]
  return (
    <div>
      <div className="relative pl-[52px]" onPointerLeave={() => setActive(null)}>
        <div className="relative h-44">
          {ticks.map((value) => (
            <div key={value} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(value / axisMax) * 100}%` }}>
              {!privacy && <span className="absolute -left-[52px] w-12 -translate-y-1/2 text-right text-xs leading-none text-subtle">{tickLabel(value)}</span>}
            </div>
          ))}
          <div role="group" aria-label="Dividend income by month. Use the left and right arrow keys to move between months." className="absolute inset-0 grid grid-cols-12">
            {months.map((m, i) => {
              const total = totals[i] ?? m.received
              const parts = SERIES.map((s) => ({ ...s, value: m[s.key] })).filter((p) => p.value.gt(0))
              return (
                <button
                  key={m.month}
                  ref={(el) => {
                    columns.current[i] = el
                  }}
                  type="button"
                  tabIndex={i === focusable ? 0 : -1}
                  aria-label={`${monthLong.format(monthDate(m.month))}: received ${amount(m.received)}, declared ${amount(m.declared)}, projected ${amount(m.projected)}, total ${amount(total)}`}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') setActive(i)
                  }}
                  onClick={() => setActive(i)}
                  onFocus={() => {
                    setFocusable(i)
                    setActive(i)
                  }}
                  onBlur={() => setActive(null)}
                  onKeyDown={(event) => move(event, i)}
                  className="flex h-full items-end justify-center rounded-md"
                >
                  {parts.length > 0 && (
                    <span
                      className={cn('flex min-h-[3px] w-full max-w-6 flex-col-reverse overflow-hidden rounded-t-[4px] transition-opacity duration-150', active !== null && active !== i && 'opacity-45')}
                      style={{ height: `${(total.toNumber() / axisMax) * 100}%` }}
                    >
                      {parts.map((p, index) => (
                        <span
                          key={p.key}
                          className={cn('block w-full', p.swatch, index > 0 && 'border-b-2 border-surface')}
                          style={{ height: `${p.value.div(total).times(100).toFixed(4)}%` }}
                        />
                      ))}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {shown !== null && shown !== undefined && active !== null && (
            <div
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute bottom-full z-10 mb-2 w-48 rounded-xl border border-line-strong bg-surface-2 p-3 text-sm shadow-xl',
                active < 3 ? 'translate-x-0' : active > 8 ? '-translate-x-full' : '-translate-x-1/2',
              )}
              style={{ left: `${((active < 3 ? active : active > 8 ? active + 1 : active + 0.5) / 12) * 100}%` }}
            >
              <p className="mb-2 font-semibold">{monthLong.format(monthDate(shown.month))}</p>
              <ul className="grid gap-1">
                {SERIES.map((s) => (
                  <li key={s.key} className="flex items-center gap-2">
                    <span className={cn('h-0.5 w-3 shrink-0 rounded-full', s.swatch)} />
                    <Money value={shown[s.key]} className="font-semibold" />
                    <span className="truncate text-muted">{s.label.toLowerCase()}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 flex items-center gap-2 border-t border-line pt-2">
                <Money value={totalOf(shown)} className="font-semibold" />
                <span className="text-muted">total</span>
              </p>
            </div>
          )}
        </div>
        <div aria-hidden="true" className="mt-2 grid grid-cols-12 text-center text-xs leading-none text-subtle">
          {months.map((m, i) => (
            <span key={m.month} className={cn(i % 2 === 1 && 'max-sm:invisible')}>
              {monthShort.format(monthDate(m.month))}
            </span>
          ))}
        </div>
      </div>
      <button type="button" aria-expanded={table} onClick={() => setTable(!table)} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-gold-ink hover:underline">
        {table ? 'Hide table' : 'Show as table'}
      </button>
      {table && (
        <div className="relative mt-2 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <caption className="sr-only">Dividend income by month, after the final tax</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-[0.06em] text-subtle">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Month
                </th>
                {SERIES.map((s) => (
                  <th key={s.key} scope="col" className="py-2 pr-3 text-right font-semibold">
                    {s.label}
                  </th>
                ))}
                <th scope="col" className="py-2 text-right font-semibold">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {months.map((m, i) => (
                <tr key={m.month} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {monthLong.format(monthDate(m.month))}
                  </th>
                  {SERIES.map((s) => (
                    <td key={s.key} className="py-2 pr-3 text-right">
                      <Money value={m[s.key]} />
                    </td>
                  ))}
                  <td className="py-2 text-right font-semibold">
                    <Money value={totals[i] ?? null} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
