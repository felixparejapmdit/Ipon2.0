import type { LedgerEvent } from '../core/calculations/ledger'
import type { PriceQuote } from '../core/calculations/valuation'
import type { CashFlowEntry, MigratedPortfolio, NetWorthSnapshot, SymbolProfile } from '../core/migration/legacy'
import type { ImportBatch, IponDatabase, StoredDividendEvent, StoredEvent, StoredQuote, YearTotal } from './db'

export interface PortfolioData {
  readonly events: readonly StoredEvent[]
  readonly quotes: readonly StoredQuote[]
  readonly profiles: Readonly<Record<string, SymbolProfile>>
  readonly cashFlow: readonly CashFlowEntry[]
  readonly snapshots: readonly NetWorthSnapshot[]
  readonly dividendYearTotals: readonly YearTotal[]
  readonly dividendEvents: readonly StoredDividendEvent[]
  readonly cash: string
  readonly importBatches: readonly ImportBatch[]
  /** Allocation targets as percentages of the portfolio. */
  readonly targets: readonly Target[]
}

export interface Target {
  readonly symbol: string
  readonly weightPct: string
}

export interface PortfolioPayload extends Omit<PortfolioData, 'quotes'> {
  readonly schema: 'ipon-portfolio'
  readonly schemaVersion: 1
  readonly quotes: readonly PriceQuote[]
}

export interface ImportBatchInput {
  readonly id: string
  readonly importedAt: string
  readonly fileName: string
  readonly raw: string
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const allTables = (db: IponDatabase) => [
  db.events, db.quotes, db.profiles, db.cashFlow, db.snapshots, db.dividendYearTotals, db.dividendEvents, db.settings, db.importBatches,
]

async function clearPortfolio(db: IponDatabase): Promise<void> {
  await Promise.all([
    db.events.clear(), db.quotes.clear(), db.profiles.clear(), db.cashFlow.clear(), db.snapshots.clear(),
    db.dividendYearTotals.clear(), db.dividendEvents.clear(), db.settings.delete('cash'), db.settings.delete('targets'),
  ])
}

const asTargets = (value: unknown): Target[] =>
  Array.isArray(value)
    ? value.filter((t): t is Target => isRecord(t) && typeof t['symbol'] === 'string' && typeof t['weightPct'] === 'string')
    : []

export async function readPortfolio(db: IponDatabase): Promise<PortfolioData> {
  const [events, quotes, profiles, cashFlow, snapshots, dividendYearTotals, dividendEvents, cash, importBatches, targets] = await Promise.all([
    db.events.orderBy('date').toArray(),
    db.quotes.orderBy('id').toArray(),
    db.profiles.toArray(),
    db.cashFlow.orderBy('date').toArray(),
    db.snapshots.orderBy('date').toArray(),
    db.dividendYearTotals.orderBy('year').toArray(),
    db.dividendEvents.orderBy('payDate').toArray(),
    db.settings.get('cash'),
    db.importBatches.orderBy('importedAt').toArray(),
    db.settings.get('targets'),
  ])
  return {
    targets: asTargets(targets?.value),
    events,
    quotes,
    profiles: Object.fromEntries(profiles.map(({ symbol, ...profile }) => [symbol, profile])),
    cashFlow,
    snapshots,
    dividendYearTotals,
    dividendEvents,
    cash: typeof cash?.value === 'string' ? cash.value : '0',
    importBatches,
  }
}

/** Replaces the portfolio with migrated legacy data in one transaction and keeps the raw file (docs/09). */
export async function importLegacy(db: IponDatabase, migrated: MigratedPortfolio, batch: ImportBatchInput): Promise<void> {
  await db.transaction('rw', allTables(db), async () => {
    await clearPortfolio(db)
    await db.events.bulkPut(migrated.events.map((event) => ({ ...event, createdAt: batch.importedAt })))
    await db.quotes.bulkAdd(migrated.quotes.map((quote) => ({ ...quote })))
    await db.profiles.bulkPut(Object.entries(migrated.profiles).map(([symbol, profile]) => ({ symbol, ...profile })))
    await db.cashFlow.bulkPut([...migrated.cashFlow])
    await db.snapshots.bulkPut([...migrated.snapshots])
    await db.dividendYearTotals.bulkPut([...migrated.dividendYearTotals])
    await db.dividendEvents.bulkPut(migrated.dividendEvents.map((event, index) => ({ ...event, id: `${batch.id}-dividend-${index}` })))
    await db.settings.put({ key: 'cash', value: migrated.cash })
    await db.settings.put({ key: 'targets', value: migrated.targets.map((t) => ({ symbol: t.symbol, weightPct: t.weightPct })) })
    await db.importBatches.put({
      id: batch.id,
      importedAt: batch.importedAt,
      kind: 'legacy',
      fileName: batch.fileName,
      raw: batch.raw,
      counts: migrated.counts,
      flags: migrated.flags,
    })
  })
}

/** Adds a new event; an existing id is an error, never a silent overwrite. */
export async function recordTrade(db: IponDatabase, event: LedgerEvent, createdAt: string): Promise<void> {
  await db.events.add({ ...event, createdAt })
}

/** Deletes an event and returns it so the caller can offer undo. */
export async function deleteEvent(db: IponDatabase, id: string): Promise<StoredEvent | undefined> {
  return db.transaction('rw', db.events, async () => {
    const event = await db.events.get(id)
    if (event !== undefined) await db.events.delete(id)
    return event
  })
}

export async function restoreEvent(db: IponDatabase, event: StoredEvent): Promise<void> {
  await db.events.put(event)
}

export async function nextSequence(db: IponDatabase): Promise<number> {
  const last = await db.events.orderBy('sequence').last()
  return (last?.sequence ?? 0) + 1
}

/** Stores a price; history is kept and valuation uses the latest as-of time. */
export async function setPrice(db: IponDatabase, quote: PriceQuote): Promise<void> {
  await db.quotes.add({ ...quote })
}

export async function setCash(db: IponDatabase, amount: string): Promise<void> {
  await db.settings.put({ key: 'cash', value: amount })
}

export async function exportPayload(db: IponDatabase): Promise<PortfolioPayload> {
  const data = await readPortfolio(db)
  return { schema: 'ipon-portfolio', schemaVersion: 1, ...data, quotes: data.quotes.map(({ id: _id, ...quote }) => quote) }
}

function isPortfolioPayload(value: unknown): value is PortfolioPayload {
  if (!isRecord(value) || value['schema'] !== 'ipon-portfolio' || value['schemaVersion'] !== 1) return false
  const lists = ['events', 'quotes', 'cashFlow', 'snapshots', 'dividendYearTotals', 'dividendEvents', 'importBatches']
  return lists.every((key) => Array.isArray(value[key])) && isRecord(value['profiles']) && typeof value['cash'] === 'string'
}

/** Replaces the portfolio with a verified backup payload in one transaction. */
export async function restorePayload(db: IponDatabase, payload: unknown): Promise<void> {
  if (!isPortfolioPayload(payload)) throw new Error('This backup does not contain an IPON portfolio.')
  await db.transaction('rw', allTables(db), async () => {
    await clearPortfolio(db)
    await db.events.bulkPut([...payload.events])
    await db.quotes.bulkAdd(payload.quotes.map((quote) => ({ ...quote })))
    await db.profiles.bulkPut(Object.entries(payload.profiles).map(([symbol, profile]) => ({ symbol, ...profile })))
    await db.cashFlow.bulkPut([...payload.cashFlow])
    await db.snapshots.bulkPut([...payload.snapshots])
    await db.dividendYearTotals.bulkPut([...payload.dividendYearTotals])
    await db.dividendEvents.bulkPut([...payload.dividendEvents])
    await db.settings.put({ key: 'cash', value: payload.cash })
    await db.settings.put({ key: 'targets', value: asTargets((payload as { readonly targets?: unknown }).targets) })
    await db.importBatches.bulkPut([...payload.importBatches])
  })
}

export async function saveCashFlowEntry(db: IponDatabase, entry: CashFlowEntry): Promise<void> {
  await db.cashFlow.put(entry)
}

/** Deletes an income or expense entry and returns it so the caller can offer undo. */
export async function deleteCashFlowEntry(db: IponDatabase, id: string): Promise<CashFlowEntry | undefined> {
  return db.transaction('rw', db.cashFlow, async () => {
    const entry = await db.cashFlow.get(id)
    if (entry !== undefined) await db.cashFlow.delete(id)
    return entry
  })
}

/** Sets or clears (empty text) a stock's sector, keeping the rest of its profile. */
export async function setSector(db: IponDatabase, symbol: string, sector: string): Promise<void> {
  await db.transaction('rw', db.profiles, async () => {
    const { sector: _old, ...rest } = (await db.profiles.get(symbol)) ?? { symbol }
    const value = sector.trim()
    await db.profiles.put(value === '' ? { ...rest, symbol } : { ...rest, symbol, sector: value })
  })
}

/** Saves a dividend date (declared or paid), replacing a record with the same id. */
export async function saveDividendEvent(db: IponDatabase, record: StoredDividendEvent): Promise<void> {
  await db.dividendEvents.put(record)
}

/** Deletes a dividend date and returns it so the caller can offer undo. */
export async function deleteDividendEvent(db: IponDatabase, id: string): Promise<StoredDividendEvent | undefined> {
  return db.transaction('rw', db.dividendEvents, async () => {
    const record = await db.dividendEvents.get(id)
    if (record !== undefined) await db.dividendEvents.delete(id)
    return record
  })
}

/** Saves the net worth snapshot for a date, replacing an earlier one for the same date. */
export async function saveSnapshot(db: IponDatabase, snapshot: NetWorthSnapshot): Promise<void> {
  await db.snapshots.put(snapshot)
}

export async function setTargets(db: IponDatabase, targets: readonly Target[]): Promise<void> {
  await db.settings.put({ key: 'targets', value: targets.map((t) => ({ symbol: t.symbol, weightPct: t.weightPct })) })
}

/** Removes every record on this device for this database, including import archives. */
export async function deleteAllData(db: IponDatabase): Promise<void> {
  await db.transaction('rw', allTables(db), async () => {
    await clearPortfolio(db)
    await db.importBatches.clear()
  })
}
