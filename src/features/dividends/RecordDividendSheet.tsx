import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useApp } from '../../app/state'
import { isIsoDate } from '../../core/dates'
import { parseDecimal } from '../../core/decimal'
import { saveDividendEvent } from '../../data/repository'
import { Button, Field, Sheet } from '../../components/ui'

type Key = 'symbol' | 'rate' | 'exDate' | 'payDate'
const EMPTY: Record<Key, string> = { symbol: '', rate: '', exDate: '', payDate: '' }
const TICKER = /^[A-Z][A-Z0-9]{0,11}$/

/** Records a declared or paid cash dividend; IPON works out the owner's shares and tax from the trades. */
export function RecordDividendSheet({ open, onClose, symbols }: { readonly open: boolean; readonly onClose: () => void; readonly symbols: readonly string[] }) {
  const { db, notify } = useApp()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const bind = (key: Key) => ({
    value: values[key],
    error: errors[key],
    onChange: (event: ChangeEvent<HTMLInputElement>) => setValues({ ...values, [key]: event.target.value }),
  })
  const close = () => {
    setErrors({})
    setSaveError(null)
    onClose()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const symbol = values.symbol.trim().toUpperCase()
    const rate = parseDecimal(values.rate.trim())
    const found: Partial<Record<Key, string>> = {}
    if (!TICKER.test(symbol)) found.symbol = 'Enter the stock’s PSE ticker.'
    if (rate === null || rate.lte(0)) found.rate = 'Enter the cash dividend per share, above zero.'
    if (!isIsoDate(values.exDate)) found.exDate = 'Choose the ex-date.'
    if (!isIsoDate(values.payDate)) found.payDate = 'Choose the payment date.'
    else if (isIsoDate(values.exDate) && values.payDate < values.exDate) found.payDate = 'Payment comes on or after the ex-date.'
    setErrors(found)
    if (Object.keys(found).length > 0 || rate === null) return
    setSaving(true)
    setSaveError(null)
    try {
      await saveDividendEvent(db, { id: crypto.randomUUID(), symbol, exDate: values.exDate, payDate: values.payDate, ratePerShare: rate.toString(), type: 'Cash', source: 'Entered by you' })
      notify(`${symbol} dividend saved.`)
      setValues(EMPTY)
      close()
    } catch (error) {
      setSaveError(`The dividend was not saved. ${error instanceof Error ? error.message : ''}`.trim())
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={close} title="Record a cash dividend" description="Saved on this device. IPON works out your shares and the tax from your trades.">
      <form onSubmit={(event) => void submit(event)} noValidate className="grid gap-4">
        <Field label="Ticker" list="dividend-symbols" autoComplete="off" autoCapitalize="characters" spellCheck={false} {...bind('symbol')} />
        <datalist id="dividend-symbols">
          {symbols.map((symbol) => (
            <option key={symbol} value={symbol} />
          ))}
        </datalist>
        <Field label="Cash dividend per share (₱)" inputMode="decimal" autoComplete="off" placeholder="0.00" hint="From the company’s cash dividend disclosure on PSE EDGE." {...bind('rate')} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ex-date" type="date" {...bind('exDate')} />
          <Field label="Payment date" type="date" {...bind('payDate')} />
        </div>
        <p className="text-sm text-muted">You’re due the dividend on the shares you held at the end of the day before the ex-date.</p>
        {saveError !== null && (
          <p role="alert" className="rounded-xl bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
            {saveError}
          </p>
        )}
        <div className="sticky bottom-0 -mx-5 -mb-4 flex gap-2 border-t border-line bg-surface px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
          <Button className="flex-1" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" className="flex-1" disabled={saving}>
            Save dividend
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
