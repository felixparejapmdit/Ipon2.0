import { useState, type FormEvent } from 'react'
import { Trash2, Wallet } from 'lucide-react'
import { useApp } from '../../app/state'
import { isIsoDate, manilaDate, manilaMonth } from '../../core/dates'
import { parseDecimal, ZERO } from '../../core/decimal'
import type { CashFlowEntry } from '../../core/migration/legacy'
import { deleteCashFlowEntry, saveCashFlowEntry } from '../../data/repository'
import { Delta, Money } from '../../components/money'
import { Button, Card, cn, EmptyState, Field, IconButton, PageHeader, Segmented, Skeleton, Switch } from '../../components/ui'
import { formatDate } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'

const total = (entries: readonly CashFlowEntry[]) => entries.reduce((sum, entry) => sum.plus(parseDecimal(entry.amount) ?? ZERO), ZERO)
const signedAmount = (entry: CashFlowEntry) => {
  const amount = parseDecimal(entry.amount)
  return amount === null || entry.kind === 'income' ? amount : amount.neg()
}
const CATEGORIES = ['Salary', 'Business', 'Dividends', 'Food', 'Transport', 'Utilities', 'Rent', 'Health', 'Shopping', 'Entertainment', 'Other']

function EntryForm() {
  const { db, notify } = useApp()
  const today = manilaDate()
  const [kind, setKind] = useState<CashFlowEntry['kind']>('expense')
  const [date, setDate] = useState(today)
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [recurring, setRecurring] = useState(false)
  const [errors, setErrors] = useState<{ date?: string; amount?: string }>({})

  async function submit(event: FormEvent) {
    event.preventDefault()
    const value = parseDecimal(amount.trim())
    const found: { date?: string; amount?: string } = {}
    if (!isIsoDate(date) || date > today) found.date = 'Choose a date up to today.'
    if (value === null || value.lte(0)) found.amount = 'Enter an amount above zero.'
    setErrors(found)
    if (found.date !== undefined || found.amount !== undefined || value === null) return
    await saveCashFlowEntry(db, { id: crypto.randomUUID(), kind, date, category: category.trim() || 'Other', description: description.trim(), amount: value.toString(), recurring, notes: '' })
    setAmount('')
    setDescription('')
    notify(`${kind === 'income' ? 'Income' : 'Expense'} saved.`)
  }

  return (
    <Card>
      <form onSubmit={(event) => void submit(event)} noValidate className="grid gap-4">
        <h2 className="text-base font-semibold">Add an entry</h2>
        <Segmented
          label="Type"
          name="cashflow-kind"
          value={kind}
          options={[
            { value: 'expense', label: 'Expense', tone: 'loss' },
            { value: 'income', label: 'Income', tone: 'gain' },
          ]}
          onChange={setKind}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₱)" inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} error={errors.amount} />
          <Field label="Date" type="date" max={today} value={date} onChange={(event) => setDate(event.target.value)} error={errors.date} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category" list="cashflow-categories" autoComplete="off" placeholder={kind === 'income' ? 'Salary' : 'Food'} value={category} onChange={(event) => setCategory(event.target.value)} />
          <Field label="Description" autoComplete="off" placeholder="Optional" value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
        <datalist id="cashflow-categories">
          {CATEGORIES.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
        <Switch label="Repeats every month" checked={recurring} onChange={setRecurring} />
        <Button type="submit" variant="primary">
          Save entry
        </Button>
      </form>
    </Card>
  )
}

export function CashFlowPage() {
  const { data } = usePortfolio()
  const { db, notify } = useApp()
  if (data === undefined) return <Skeleton className="h-96 rounded-2xl" />

  const month = manilaMonth()
  const thisMonth = data.cashFlow.filter((entry) => entry.date.startsWith(month))
  const income = total(thisMonth.filter((entry) => entry.kind === 'income'))
  const expenses = total(thisMonth.filter((entry) => entry.kind === 'expense'))
  const entries = [...data.cashFlow].sort((a, b) => b.date.localeCompare(a.date))
  const remove = async (id: string) => {
    const removed = await deleteCashFlowEntry(db, id)
    if (removed !== undefined) notify('Entry deleted.', { label: 'Undo', run: () => void saveCashFlowEntry(db, removed) })
  }
  const label = 'text-xs font-semibold uppercase tracking-[0.08em] text-subtle'

  return (
    <>
      <PageHeader title="Cash flow" description="Income and expenses you record, kept separate from your investments." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] xl:gap-6">
        <div className="grid content-start gap-4">
          <Card>
            <h2 className="text-base font-semibold">This month</h2>
            <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-3">
              <div>
                <dt className={label}>Income</dt>
                <dd className="mt-1 font-semibold text-gain">
                  <Money value={income} />
                </dd>
              </div>
              <div>
                <dt className={label}>Expenses</dt>
                <dd className="mt-1 font-semibold text-loss">
                  <Money value={expenses} />
                </dd>
              </div>
              <div>
                <dt className={label}>Net</dt>
                <dd className="mt-1 font-semibold">
                  <Delta value={income.minus(expenses)} />
                </dd>
              </div>
            </dl>
          </Card>
          <EntryForm />
        </div>
        <Card>
          <h2 className="mb-2 text-base font-semibold">Entries</h2>
          {entries.length === 0 ? (
            <EmptyState icon={Wallet} title="No entries yet">
              Add income or expenses to see your monthly cash flow.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {entries.map((entry) => (
                <li key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-0.5 py-3">
                  <p className="font-medium [overflow-wrap:anywhere]">
                    {entry.category}
                    {entry.description !== '' && <span className="font-normal text-muted"> · {entry.description}</span>}
                  </p>
                  <Money value={signedAmount(entry)} signed className={cn('text-right font-semibold', entry.kind === 'income' ? 'text-gain' : 'text-loss')} />
                  <IconButton className="row-span-2" label={`Delete ${entry.kind} ${entry.category} on ${formatDate(entry.date)}`} icon={Trash2} onClick={() => void remove(entry.id)} />
                  <p className="col-span-2 text-sm text-subtle">
                    {entry.kind === 'income' ? 'Income' : 'Expense'} · {formatDate(entry.date)}
                    {entry.recurring ? ' · monthly' : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
