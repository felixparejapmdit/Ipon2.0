import type Decimal from 'decimal.js'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { useApp } from '../app/state'
import { formatPercent, formatPeso } from '../lib/format'
import { cn } from './ui'

const HIDDEN = '₱ ••••••'

export type Tone = 'gain' | 'loss' | 'neutral'

export function toneOf(value: Decimal | null): Tone {
  if (value === null || value.isZero()) return 'neutral'
  return value.gt(0) ? 'gain' : 'loss'
}

/** A peso amount; hidden in privacy mode; null means unknown, never zero. */
export function Money({ value, signed = false, className, unknownLabel = 'Not priced yet' }: { readonly value: Decimal | null; readonly signed?: boolean; readonly className?: string | undefined; readonly unknownLabel?: string }) {
  const { privacy } = useApp()
  if (value === null) {
    return (
      <span className={cn('text-subtle', className)}>
        <span aria-hidden="true">—</span>
        <span className="sr-only">{unknownLabel}</span>
      </span>
    )
  }
  if (privacy) {
    return (
      <span className={cn('whitespace-nowrap', className)}>
        <span aria-hidden="true">{HIDDEN}</span>
        <span className="sr-only">Amount hidden</span>
      </span>
    )
  }
  return <span className={cn('num whitespace-nowrap', className)}>{formatPeso(value, { signed })}</span>
}

/** A gain or loss: sign, arrow and color together, never color alone. */
export function Delta({ value, percent = null, className }: { readonly value: Decimal | null; readonly percent?: Decimal | null; readonly className?: string | undefined }) {
  const { privacy } = useApp()
  if (value === null) return <Money value={null} className={className} />
  const tone = toneOf(value)
  const Icon = tone === 'gain' ? ArrowUpRight : tone === 'loss' ? ArrowDownRight : Minus
  return (
    <span className={cn('num inline-flex items-center gap-1 whitespace-nowrap', tone === 'gain' ? 'text-gain' : tone === 'loss' ? 'text-loss' : 'text-muted', className)}>
      <Icon aria-hidden="true" className="size-[1.05em] shrink-0" strokeWidth={2.2} />
      <span className="sr-only">{tone === 'gain' ? 'Gain' : tone === 'loss' ? 'Loss' : 'No change'}: </span>
      <span>{privacy ? HIDDEN : formatPeso(value, { signed: true })}</span>
      {percent !== null && <span className="font-normal opacity-90">({formatPercent(percent, { signed: true })})</span>}
    </span>
  )
}

/**
 * Headline amount sized from its card's width (needs an `@container` ancestor) and its own length,
 * so normal amounts stay large and ₱99,999,999.99 still fits a 280px card.
 */
export function HeroAmount({ value, delta = false, max = 52, className }: { readonly value: Decimal; readonly delta?: boolean; readonly max?: number; readonly className?: string }) {
  const { privacy } = useApp()
  // Archivo wide semibold, tabular figures, -0.03em tracking: 0.564em per glyph (measured); the delta arrow and gap add ~1.15em.
  const em = (privacy ? HIDDEN.length : formatPeso(value, { signed: delta }).length) * 0.564 + (delta ? 1.15 : 0)
  return (
    <p className={cn('font-wide font-semibold leading-none tracking-[-0.03em]', className)} style={{ fontSize: `clamp(24px, ${(96 / em).toFixed(2)}cqi, ${max}px)` }}>
      {delta ? <Delta value={value} /> : <Money value={value} />}
    </p>
  )
}

/** A percentage change with its arrow, for compact rows. */
export function PercentChange({ value, className }: { readonly value: Decimal | null; readonly className?: string | undefined }) {
  if (value === null) return <Money value={null} className={className} />
  const tone = toneOf(value)
  const Icon = tone === 'gain' ? ArrowUpRight : tone === 'loss' ? ArrowDownRight : Minus
  return (
    <span className={cn('num inline-flex items-center gap-0.5 whitespace-nowrap', tone === 'gain' ? 'text-gain' : tone === 'loss' ? 'text-loss' : 'text-muted', className)}>
      <Icon aria-hidden="true" className="size-[1.05em]" strokeWidth={2.2} />
      <span className="sr-only">{tone === 'gain' ? 'Up' : tone === 'loss' ? 'Down' : 'Unchanged'} </span>
      {formatPercent(value, { signed: true })}
    </span>
  )
}
