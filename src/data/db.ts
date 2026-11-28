import Dexie, { type EntityTable } from 'dexie'
import type { LedgerEvent } from '../core/calculations/ledger'
import type { PriceQuote } from '../core/calculations/valuation'
import type { CashFlowEntry, DividendEvent, MigrationCounts, MigrationFlag, NetWorthSnapshot, SymbolProfile } from '../core/migration/legacy'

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
  return db
}
