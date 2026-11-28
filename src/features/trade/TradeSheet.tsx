import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useApp, type TradePreset } from '../../app/state'
import { manilaDate } from '../../core/dates'
import { deleteEvent, recordTrade } from '../../data/repository'
import { Delta, Money } from '../../components/money'
import { Button, Field, Segmented, Sheet } from '../../components/ui'
import { formatShares } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'
import { checkTradeDraft, type TradeDraft, type TradePreview } from './draft'

type DraftKey = Exclude<keyof TradeDraft, 'side'>

function Preview({ side, preview }: { readonly side: TradeDraft['side']; readonly preview: TradePreview }) {
  const row = (label: string, value: React.ReactNode, strong = false) => (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={strong ? 'font-semibold' : 'text-sm'}>{value}</dd>
    </div>
  )
  return (
    <dl className="rounded-2xl border border-line bg-bg px-4 py-2" aria-live="polite">
      {row('Shares × price', <Money value={preview.gross} />)}
      {row('Fees', <Money value={preview.fees} />)}
      {row(side === 'BUY' ? 'Total you pay' : 'Total you receive', <Money value={preview.total} />, true)}
      {side === 'BUY' && preview.averageAfter !== null &&
        row(
          'Average cost',
          <span className="num">
            {preview.averageBefore !== null && (
              <>
                <Money value={preview.averageBefore} className="text-muted" /> →{' '}
              </>
            )}
            <Money value={preview.averageAfter} className="font-semibold" />
          </span>,
        )}
      {side === 'SELL' && row('Realized gain', <Delta value={preview.realized} className="font-semibold" />)}
    </dl>
  )
}

function TradeForm({ preset, onDone }: { readonly preset: TradePreset; readonly onDone: () => void }) {
  const { db, notify } = useApp()
  const { view, data } = usePortfolio()
  const today = manilaDate()
  const idRef = useRef(crypto.randomUUID())
  const [draft, setDraft] = useState<TradeDraft>({ side: preset.side ?? 'BUY', symbol: preset.symbol ?? '', date: today, quantity: '', price: '', fees: '' })
  const [touched, setTouched] = useState<Partial<Record<DraftKey, true>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const events = useMemo(() => data?.events ?? [], [data])
  const sequence = useMemo(() => events.reduce((max, event) => Math.max(max, event.sequence), 0) + 1, [events])
  const check = useMemo(() => checkTradeDraft(draft, { events, today, id: idRef.current, sequence }), [draft, events, today, sequence])
  const symbol = draft.symbol.trim().toUpperCase()
  const held = view?.holdings.find((holding) => holding.symbol === symbol)
  const lastPrice = data?.quotes.filter((quote) => quote.symbol === symbol).at(-1)?.price
  const errorFor = (field: DraftKey) => (submitted || touched[field] === true ? check.errors[field] : undefined)
  const bind = (field: DraftKey) => ({
    value: draft[field],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setDraft((current) => ({ ...current, [field]: event.target.value })),
    onBlur: () => setTouched((current) => ({ ...current, [field]: true })),
    error: errorFor(field),
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (check.event === null) return
    setSaving(true)
    setSaveError(null)
    const recorded = check.event
    try {
      await recordTrade(db, recorded, new Date().toISOString())
      notify(`${recorded.side === 'BUY' ? 'Bought' : 'Sold'} ${Number(recorded.quantity).toLocaleString('en-PH')} ${recorded.symbol}.`, {
        label: 'Undo',
        run: () => void deleteEvent(db, recorded.id),
      })
      onDone()
    } catch (error) {
      setSaveError(`The trade was not saved. ${error instanceof Error ? error.message : ''}`.trim())
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="grid gap-4">
      <Segmented
        label="Type"
        name="trade-side"
        value={draft.side}
        options={[
          { value: 'BUY', label: 'Buy', tone: 'gain' },
          { value: 'SELL', label: 'Sell', tone: 'loss' },
        ]}
        onChange={(side) => setDraft((current) => ({ ...current, side }))}
      />
      <Field
        label="Ticker"
        list="ipon-symbols"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="e.g. ALI"
        hint={held !== undefined ? `You hold ${formatShares(held.quantity)} shares` : 'Use the PSE ticker symbol'}
        {...bind('symbol')}
      />
      <datalist id="ipon-symbols">
        {view?.symbols.map((known) => (
          <option key={known} value={known} />
        ))}
      </datalist>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Shares" inputMode="numeric" autoComplete="off" placeholder="0" {...bind('quantity')} />
        <Field label="Price per share (₱)" inputMode="decimal" autoComplete="off" placeholder={lastPrice ?? '0.00'} {...bind('price')} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Trade date" type="date" max={today} {...bind('date')} />
        <Field label="Fees (₱)" inputMode="decimal" autoComplete="off" placeholder="0.00" hint="Optional" {...bind('fees')} />
      </div>
      {check.errors.form !== undefined && (
        <p role="alert" className="rounded-xl bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
          {check.errors.form}
        </p>
      )}
      {saveError !== null && (
        <p role="alert" className="rounded-xl bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
          {saveError}
        </p>
      )}
      {check.preview !== null && <Preview side={draft.side} preview={check.preview} />}
      <div className="sticky bottom-0 -mx-5 -mb-4 flex gap-2 border-t border-line bg-surface px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <Button className="flex-1" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={saving}>
          {draft.side === 'BUY' ? 'Record buy' : 'Record sell'}
        </Button>
      </div>
    </form>
  )
}

export function TradeSheet() {
  const { trade, closeTrade } = useApp()
  const [session, setSession] = useState(0)
  useEffect(() => {
    if (trade !== null) setSession((count) => count + 1)
  }, [trade])
  return (
    <Sheet open={trade !== null} onClose={closeTrade} title="Record a trade" description="Saved on this device. Fees: commission, VAT and exchange fees; for sells, also the stock transaction tax.">
      {trade !== null && <TradeForm key={session} preset={trade} onDone={closeTrade} />}
    </Sheet>
  )
}
