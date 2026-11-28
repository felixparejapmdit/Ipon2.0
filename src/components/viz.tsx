import type Decimal from 'decimal.js'
import { ChevronRight } from 'lucide-react'
import { href } from '../app/router'
import { ZERO } from '../core/decimal'
import type { HoldingView } from '../features/portfolio/model'
import { formatPercent } from '../lib/format'
import { Delta, Money, toneOf } from './money'
import { cn } from './ui'

export interface Contribution {
  readonly label: string
  readonly hint: string
  readonly value: Decimal
}

/**
 * IPON's signature: how the net result is built. Bars diverge from zero when any part is a loss,
 * and holdings without a price get a hatched row instead of being silently counted at cost.
 */
export function ContributionBars({ items, unpriced }: { readonly items: readonly Contribution[]; readonly unpriced: Decimal }) {
  const max = items.reduce((m, item) => (item.value.abs().gt(m) ? item.value.abs() : m), ZERO)
  const diverging = items.some((item) => item.value.lt(0))
  return (
    <div className="space-y-3.5">
      {items.map((item) => {
        const share = max.isZero() ? 0 : item.value.abs().div(max).toNumber()
        const tone = toneOf(item.value)
        const width = diverging ? `${share * 50}%` : `${share * 100}%`
        const position = !diverging ? { left: 0 } : item.value.lt(0) ? { right: '50%' } : { left: '50%' }
        return (
          <div key={item.label} className="grid grid-cols-[minmax(84px,7.5rem)_minmax(24px,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold leading-tight">{item.label}</p>
              <p className="truncate text-xs text-subtle">{item.hint}</p>
            </div>
            <div aria-hidden="true" className="relative h-2 rounded-full bg-surface-2">
              {diverging && <span className="absolute -inset-y-1 left-1/2 w-px bg-line-strong" />}
              <span
                className={cn('absolute inset-y-0 rounded-full', tone === 'gain' ? 'bg-gain' : tone === 'loss' ? 'bg-loss' : 'bg-line-strong')}
                style={{ ...position, width }}
              />
            </div>
            <Delta value={item.value} className="justify-self-end text-[15px] font-semibold" />
          </div>
        )
      })}
      {unpriced.gt(0) && (
        <div className="grid grid-cols-[minmax(84px,7.5rem)_minmax(24px,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold leading-tight text-muted">Not priced</p>
            <p className="truncate text-xs text-subtle">excluded until priced</p>
          </div>
          <div aria-hidden="true" className="hatch h-2 rounded-full" />
          <Money value={unpriced} className="justify-self-end text-[15px] text-muted" />
        </div>
      )}
    </div>
  )
}

/** Where the money is: holdings by share of the amount invested, linking to each holding. */
export function AllocationBars({ holdings, limit = 6 }: { readonly holdings: readonly HoldingView[]; readonly limit?: number }) {
  const shown = holdings.slice(0, limit)
  const rest = holdings.slice(limit)
  const restWeight = rest.reduce((sum, holding) => sum.plus(holding.weight), ZERO)
  return (
    <ul className="-my-1 divide-y divide-line">
      {shown.map((holding) => (
        <li key={holding.symbol}>
          <a href={href.holding(holding.symbol)} className="group -mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: holding.color }} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">
                  <span className="font-mono text-sm font-medium">{holding.symbol}</span>
                  {holding.name !== null && <span className="ml-2 text-sm text-muted">{holding.name}</span>}
                </span>
                <span className="num text-sm font-semibold">{formatPercent(holding.weight)}</span>
              </span>
              <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                <span className="block h-full rounded-full" style={{ width: `${holding.weight.times(100).toFixed(2)}%`, background: holding.color }} />
              </span>
            </span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-subtle transition group-hover:translate-x-0.5" />
          </a>
        </li>
      ))}
      {rest.length > 0 && (
        <li className="flex min-h-12 items-center justify-between py-2.5 text-sm text-muted">
          <span>{rest.length} more</span>
          <span className="num font-semibold">{formatPercent(restWeight)}</span>
        </li>
      )}
    </ul>
  )
}
