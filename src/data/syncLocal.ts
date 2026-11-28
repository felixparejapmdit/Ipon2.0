import type { PriceQuote } from '../core/calculations/valuation'
import type { Collection, LocalPort } from '../features/sync/ports'
import type { IponDatabase } from './db'

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Writes a pulled record without queueing it. The key field is always set from the document id, so a
 * record can never land under a different key than the one it synced as. Malformed data is ignored.
 */
async function applyRecord(db: IponDatabase, collection: Collection, docId: string, data: unknown | null): Promise<void> {
  if (data !== null && !isObject(data)) return
  switch (collection) {
    case 'events':
      return void (data === null ? await db.events.delete(docId) : await db.events.put({ ...(data as object), id: docId } as never))
    case 'quotes': {
      if (data === null) return void (await db.quotes.where('symbol').equals(docId).delete())
      const q = data as unknown as PriceQuote
      const same = await db.quotes.where('symbol').equals(docId).filter((x) => x.asOf === q.asOf && x.price === q.price).count()
      if (same === 0) await db.quotes.add({ symbol: docId, price: String(q.price), asOf: String(q.asOf), source: String(q.source) })
      return
    }
    case 'profiles':
      return void (data === null ? await db.profiles.delete(docId) : await db.profiles.put({ ...(data as object), symbol: docId } as never))
    case 'cashFlow':
      return void (data === null ? await db.cashFlow.delete(docId) : await db.cashFlow.put({ ...(data as object), id: docId } as never))
    case 'snapshots':
      return void (data === null ? await db.snapshots.delete(docId) : await db.snapshots.put({ ...(data as object), date: docId } as never))
    case 'dividendYearTotals':
      return void (data === null ? await db.dividendYearTotals.delete(docId) : await db.dividendYearTotals.put({ ...(data as object), year: docId } as never))
    case 'dividendEvents':
      return void (data === null ? await db.dividendEvents.delete(docId) : await db.dividendEvents.put({ ...(data as object), id: docId } as never))
    case 'settings':
      if (docId !== 'cash' && docId !== 'targets') return
      return void (data === null ? await db.settings.delete(docId) : await db.settings.put({ key: docId, value: (data as { value?: unknown }).value }))
  }
}

/** Dexie implementation of the sync engine's local port (docs/07). */
export function dexieLocal(db: IponDatabase): LocalPort {
  return {
    async outbox() {
      return (await db.outbox.orderBy('seq').toArray()).map((row) => ({ ...row, seq: row.seq ?? 0 }))
    },
    async removeOutbox(seq) {
      await db.outbox.delete(seq)
    },
    async enqueue(entry) {
      await db.outbox.add({ ...entry })
    },
    async rev(collection, docId) {
      return (await db.syncRevs.get([collection, docId]))?.rev ?? 0
    },
    async setRev(collection, docId, rev) {
      await db.syncRevs.put({ collection, docId, rev })
    },
    async isHeld(collection, docId) {
      const pending = await db.outbox.where('[collection+docId]').equals([collection, docId]).count()
      return pending > 0 || (await db.conflicts.where('[collection+docId]').equals([collection, docId]).count()) > 0
    },
    async apply(collection, docId, data) {
      await applyRecord(db, collection, docId, data)
    },
    async cursor() {
      const row = await db.syncState.get('cursor')
      return typeof row?.value === 'number' ? row.value : 0
    },
    async setCursor(cursor) {
      await db.syncState.put({ key: 'cursor', value: cursor })
    },
    async conflicts() {
      return db.conflicts.toArray()
    },
    async addConflict(conflict) {
      await db.conflicts.put(conflict)
    },
    async removeConflict(id) {
      await db.conflicts.delete(id)
    },
  }
}
