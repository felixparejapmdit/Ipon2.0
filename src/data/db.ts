import Dexie, { type EntityTable, type Table } from 'dexie'
import type { LedgerEvent } from '../core/calculations/ledger'
import type { PriceQuote } from '../core/calculations/valuation'
import type { CashFlowEntry, DividendEvent, MigrationCounts, MigrationFlag, NetWorthSnapshot, SymbolProfile } from '../core/migration/legacy'
import type { Collection, Conflict, OutboxEntry } from '../features/sync/ports'

/** Outbox row; `seq` is assigned by the database. */
export type OutboxRow = Omit<OutboxEntry, 'seq'> & { readonly seq?: number }
export interface SyncRev {
  readonly collection: Collection
  readonly docId: string
  readonly rev: number
}
/** Device-local sync state: the account this device's data belongs to, and the pull cursor. Never synced. */
export interface SyncStateRow {
  readonly key: 'boundUid' | 'cursor'
  readonly value: string | number
}

export type StoredEvent = LedgerEvent & { readonly createdAt: string }
export type StoredQuote = PriceQuote & { readonly id?: number }
export type StoredProfile = SymbolProfile & { readonly symbol: string }
export type StoredDividendEvent = DividendEvent & { readonly id: string }

export interface YearTotal {
  readonly year: string
  readonly amount: string
}

export interface Setting {
  readonly key: string
  readonly value: unknown
}

/** One import of a file, kept with its raw original so nothing is lost (docs/09). */
export interface ImportBatch {
  readonly id: string
  readonly importedAt: string
  readonly kind: 'legacy'
  readonly fileName: string
  readonly raw: string
  readonly counts: MigrationCounts
  readonly flags: readonly MigrationFlag[]
}

export type IponDatabase = Dexie & {
  events: EntityTable<StoredEvent, 'id'>
  quotes: EntityTable<StoredQuote, 'id'>
  profiles: EntityTable<StoredProfile, 'symbol'>
  cashFlow: EntityTable<CashFlowEntry, 'id'>
  snapshots: EntityTable<NetWorthSnapshot, 'date'>
  dividendYearTotals: EntityTable<YearTotal, 'year'>
  dividendEvents: EntityTable<StoredDividendEvent, 'id'>
  settings: EntityTable<Setting, 'key'>
  importBatches: EntityTable<ImportBatch, 'id'>
  outbox: EntityTable<OutboxRow, 'seq'>
  syncRevs: Table<SyncRev, [Collection, string]>
  conflicts: EntityTable<Conflict, 'id'>
  syncState: EntityTable<SyncStateRow, 'key'>
}

/** Real data and the fictional demo live in separate databases so they can never mix. */
export const REAL_DB_NAME = 'ipon'
export const DEMO_DB_NAME = 'ipon-demo'

export function openDatabase(name: string): IponDatabase {
  const db = new Dexie(name) as IponDatabase
  db.version(1).stores({
    events: 'id, symbol, date, sequence',
    quotes: '++id, symbol, asOf',
    profiles: 'symbol',
    cashFlow: 'id, date, kind',
    snapshots: 'date',
    dividendYearTotals: 'year',
    dividendEvents: 'id, symbol, exDate, payDate',
    settings: 'key',
    importBatches: 'id, importedAt',
  })
  // v2 (Stage 04, docs/07): additive only — sync stores; existing stores and rows are untouched.
  // Forward-only: IndexedDB cannot downgrade, so a rollback reverts the features, not this version.
  db.version(2).stores({
    outbox: '++seq, [collection+docId]',
    syncRevs: '[collection+docId]',
    conflicts: 'id, [collection+docId]',
    syncState: 'key',
  })
  return db
}
