import type { Table } from 'dexie'
import type { LedgerEvent } from '../core/calculations/ledger'
import type { PriceQuote } from '../core/calculations/valuation'
import type { CashFlowEntry, MigratedPortfolio, NetWorthSnapshot, SymbolProfile } from '../core/migration/legacy'
import type { Collection } from '../features/sync/ports'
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

// ---- Sync outbox (docs/07): while this device is bound to an account, every write queues itself in the same transaction.
const SYNCED_SETTINGS = ['cash', 'targets'] as const
const withSync = (db: IponDatabase, ...tables: readonly Table[]) => [...tables, db.outbox, db.syncState]

/** The account this device's data is bound to, or null while sync is off. */
export async function syncBinding(db: IponDatabase): Promise<string | null> {
  const row = await db.syncState.get('boundUid')
  return typeof row?.value === 'string' ? row.value : null
}

async function queue(db: IponDatabase, collection: Collection, docId: string, data: unknown | null): Promise<void> {
  if ((await syncBinding(db)) === null) return
  await db.outbox.add({ opId: crypto.randomUUID(), collection, docId, data, at: Date.now() })
}

/** Every record that syncs, by collection and id; quotes sync by symbol with the latest price. Import archives never sync. */
async function syncRecords(db: IponDatabase): Promise<Map<string, { readonly collection: Collection; readonly docId: string; readonly data: unknown }>> {
  const out = new Map<string, { readonly collection: Collection; readonly docId: string; readonly data: unknown }>()
  const add = (collection: Collection, docId: string, data: unknown) => out.set(`${collection}/${docId}`, { collection, docId, data })
  for (const e of await db.events.toArray()) add('events', e.id, e)
  const latest = new Map<string, StoredQuote>()
  for (const q of await db.quotes.orderBy('asOf').toArray()) latest.set(q.symbol, q)
  for (const [symbol, { id: _id, ...q }] of latest) add('quotes', symbol, q)
  for (const p of await db.profiles.toArray()) add('profiles', p.symbol, p)
  for (const c of await db.cashFlow.toArray()) add('cashFlow', c.id, c)
  for (const s of await db.snapshots.toArray()) add('snapshots', s.date, s)
  for (const y of await db.dividendYearTotals.toArray()) add('dividendYearTotals', y.year, y)
  for (const d of await db.dividendEvents.toArray()) add('dividendEvents', d.id, d)
  for (const key of SYNCED_SETTINGS) {
    const row = await db.settings.get(key)
    if (row !== undefined) add('settings', key, row)
  }
  return out
}

/** After a whole-portfolio replacement: deletions for records that went away, puts for everything now present. */
async function queueReplacement(db: IponDatabase, before: Map<string, { readonly collection: Collection; readonly docId: string }>): Promise<void> {
  const after = await syncRecords(db)
  for (const [key, rec] of before) if (!after.has(key)) await queue(db, rec.collection, rec.docId, null)
  for (const rec of after.values()) await queue(db, rec.collection, rec.docId, rec.data)
}

/** Turns sync on for this device: binds its data to the account and queues every record for upload. */
export async function bindSync(db: IponDatabase, uid: string): Promise<void> {
  await db.transaction('rw', withSync(db, ...allTables(db)), async () => {
    const current = await syncBinding(db)
    if (current !== null && current !== uid) throw new Error('This device’s data belongs to another account.')
    await db.syncState.put({ key: 'boundUid', value: uid })
    if (current === null) for (const rec of (await syncRecords(db)).values()) await queue(db, rec.collection, rec.docId, rec.data)
  })
}

/** Turns sync off for this device; records stay, unsent changes and sync state are dropped. */
export async function unbindSync(db: IponDatabase): Promise<void> {
  await db.transaction('rw', [db.outbox, db.syncRevs, db.conflicts, db.syncState], async () => {
    await Promise.all([db.outbox.clear(), db.syncRevs.clear(), db.conflicts.clear(), db.syncState.clear()])
  })
}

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
  await db.transaction('rw', withSync(db, ...allTables(db)), async () => {
    const before = await syncRecords(db)
    await clearPortfolio(db)
    await db.events.bulkPut(migrated.events.map((event) => ({ ...event, createdAt: batch.importedAt })))
    await db.quotes.bulkAdd(migrated.quotes.map((quote) => ({ ...quote })))
    await db.profiles.bulkPut(Object.entries(migrated.profiles).map(([symbol, profile]) => ({ symbol, ...profile })))
    await db.cashFlow.bulkPut([...migrated.cashFlow])
    await db.snapshots.bulkPut([...migrated.snapshots])
    await db.dividendYearTotals.bulkPut([...migrated.dividendYearTotals])
    // Ids come from the content, so the same file imported on two devices syncs without doubling any dividend date.
    const seen = new Map<string, number>()
    await db.dividendEvents.bulkPut(
      migrated.dividendEvents.map((event) => {
        const base = `legacy-dividend-${event.symbol}-${event.exDate}`
        const count = (seen.get(base) ?? 0) + 1
        seen.set(base, count)
        return { ...event, id: count === 1 ? base : `${base}-dup${count}` }
      }),
    )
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
    await queueReplacement(db, before)
  })
}

/** Adds a new event; an existing id is an error, never a silent overwrite. */
export async function recordTrade(db: IponDatabase, event: LedgerEvent, createdAt: string): Promise<void> {
  await db.transaction('rw', withSync(db, db.events), async () => {
    const row = { ...event, createdAt }
    await db.events.add(row)
    await queue(db, 'events', event.id, row)
  })
}

/** Adds imported trades in one transaction: all or nothing, and an existing id fails the whole import instead of overwriting. */
export async function addTrades(db: IponDatabase, events: readonly LedgerEvent[], createdAt: string): Promise<void> {
  await db.transaction('rw', withSync(db, db.events), async () => {
    const rows = events.map((event) => ({ ...event, createdAt }))
    await db.events.bulkAdd(rows)
    for (const row of rows) await queue(db, 'events', row.id, row)
  })
}

/** Removes events by id in one transaction, for undoing an import. */
export async function removeEvents(db: IponDatabase, ids: readonly string[]): Promise<void> {
  await db.transaction('rw', withSync(db, db.events), async () => {
    const present = (await db.events.bulkGet([...ids])).filter((event): event is StoredEvent => event !== undefined)
    await db.events.bulkDelete(present.map((event) => event.id))
    for (const event of present) await queue(db, 'events', event.id, null)
  })
}

/** Deletes an event and returns it so the caller can offer undo. */
export async function deleteEvent(db: IponDatabase, id: string): Promise<StoredEvent | undefined> {
  return db.transaction('rw', withSync(db, db.events), async () => {
    const event = await db.events.get(id)
    if (event !== undefined) {
      await db.events.delete(id)
      await queue(db, 'events', id, null)
    }
    return event
  })
}

export async function restoreEvent(db: IponDatabase, event: StoredEvent): Promise<void> {
  await db.transaction('rw', withSync(db, db.events), async () => {
    await db.events.put(event)
    await queue(db, 'events', event.id, event)
  })
}

export async function nextSequence(db: IponDatabase): Promise<number> {
  const last = await db.events.orderBy('sequence').last()
  return (last?.sequence ?? 0) + 1
}

/** Stores a price; history is kept and valuation uses the latest as-of time. */
export async function setPrice(db: IponDatabase, quote: PriceQuote): Promise<void> {
  await db.transaction('rw', withSync(db, db.quotes), async () => {
    await db.quotes.add({ ...quote })
    await queue(db, 'quotes', quote.symbol, { ...quote })
  })
}

export async function setCash(db: IponDatabase, amount: string): Promise<void> {
  await db.transaction('rw', withSync(db, db.settings), async () => {
    const row = { key: 'cash', value: amount }
    await db.settings.put(row)
    await queue(db, 'settings', 'cash', row)
  })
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
  await db.transaction('rw', withSync(db, ...allTables(db)), async () => {
    const before = await syncRecords(db)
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
    await queueReplacement(db, before)
  })
}

export async function saveCashFlowEntry(db: IponDatabase, entry: CashFlowEntry): Promise<void> {
  await db.transaction('rw', withSync(db, db.cashFlow), async () => {
    await db.cashFlow.put(entry)
    await queue(db, 'cashFlow', entry.id, entry)
  })
}

/** Deletes an income or expense entry and returns it so the caller can offer undo. */
export async function deleteCashFlowEntry(db: IponDatabase, id: string): Promise<CashFlowEntry | undefined> {
  return db.transaction('rw', withSync(db, db.cashFlow), async () => {
    const entry = await db.cashFlow.get(id)
    if (entry !== undefined) {
      await db.cashFlow.delete(id)
      await queue(db, 'cashFlow', id, null)
    }
    return entry
  })
}

/** Sets or clears (empty text) a stock's sector, keeping the rest of its profile. */
export async function setSector(db: IponDatabase, symbol: string, sector: string): Promise<void> {
  await db.transaction('rw', withSync(db, db.profiles), async () => {
    const { sector: _old, ...rest } = (await db.profiles.get(symbol)) ?? { symbol }
    const value = sector.trim()
    const row = value === '' ? { ...rest, symbol } : { ...rest, symbol, sector: value }
    await db.profiles.put(row)
    await queue(db, 'profiles', symbol, row)
  })
}

/** Saves a dividend date (declared or paid), replacing a record with the same id. */
export async function saveDividendEvent(db: IponDatabase, record: StoredDividendEvent): Promise<void> {
  await db.transaction('rw', withSync(db, db.dividendEvents), async () => {
    await db.dividendEvents.put(record)
    await queue(db, 'dividendEvents', record.id, record)
  })
}

/** Deletes a dividend date and returns it so the caller can offer undo. */
export async function deleteDividendEvent(db: IponDatabase, id: string): Promise<StoredDividendEvent | undefined> {
  return db.transaction('rw', withSync(db, db.dividendEvents), async () => {
    const record = await db.dividendEvents.get(id)
    if (record !== undefined) {
      await db.dividendEvents.delete(id)
      await queue(db, 'dividendEvents', id, null)
    }
    return record
  })
}

/** Saves the net worth snapshot for a date, replacing an earlier one for the same date. */
export async function saveSnapshot(db: IponDatabase, snapshot: NetWorthSnapshot): Promise<void> {
  await db.transaction('rw', withSync(db, db.snapshots), async () => {
    await db.snapshots.put(snapshot)
    await queue(db, 'snapshots', snapshot.date, snapshot)
  })
}

export async function setTargets(db: IponDatabase, targets: readonly Target[]): Promise<void> {
  await db.transaction('rw', withSync(db, db.settings), async () => {
    const row = { key: 'targets', value: targets.map((t) => ({ symbol: t.symbol, weightPct: t.weightPct })) }
    await db.settings.put(row)
    await queue(db, 'settings', 'targets', row)
  })
}

/**
 * Removes every record on this device for this database, including import archives, and turns sync off for it.
 * Cloud copies are untouched; deleting those is a separate, explicit account action.
 */
export async function deleteAllData(db: IponDatabase): Promise<void> {
  await db.transaction('rw', [...allTables(db), db.outbox, db.syncRevs, db.conflicts, db.syncState], async () => {
    await clearPortfolio(db)
    await db.importBatches.clear()
    await Promise.all([db.outbox.clear(), db.syncRevs.clear(), db.conflicts.clear(), db.syncState.clear()])
  })
}
