import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import type { LedgerEvent } from '../../src/core/calculations/ledger'
import { openDatabase, type IponDatabase } from '../../src/data/db'
import { bindSync, deleteAllData, deleteEvent, exportPayload, readPortfolio, recordTrade, restoreEvent, restorePayload, saveCashFlowEntry, setCash, setPrice, syncBinding } from '../../src/data/repository'
import { dexieLocal } from '../../src/data/syncLocal'
import { resolveConflict, syncOnce } from '../../src/features/sync/engine'
import { MemoryCloud } from './fakes'

// Fictional records only.
const opened: Dexie[] = []
let count = 0
const fresh = (): IponDatabase => {
  const db = openDatabase(`sync-test-${++count}`)
  opened.push(db)
  return db
}
afterEach(async () => {
  for (const db of opened.splice(0)) {
    db.close()
    await Dexie.delete(db.name)
  }
})

const trade = (id: string, price: string, sequence: number): LedgerEvent => ({ id, symbol: 'XBNK', date: '2026-01-10', sequence, kind: 'TRADE', side: 'BUY', quantity: '100', price, fees: '0' })
const quote = { symbol: 'XBNK', price: '130', asOf: '2026-11-29T01:00:00.000Z', source: 'manual' }
const priceOf = async (db: IponDatabase, id: string) => {
  const event = await db.events.get(id)
  return event?.kind === 'TRADE' ? event.price : undefined
}
const keys = async (db: IponDatabase) => (await db.outbox.toArray()).map((o) => `${o.collection}/${o.docId}${o.data === null ? ' (deleted)' : ''}`).sort()

describe('schema v2', () => {
  it('opens a v1 database with its data intact and adds empty sync stores', async () => {
    const name = `sync-test-${++count}`
    const v1 = new Dexie(name)
    v1.version(1).stores({ events: 'id, symbol, date, sequence', quotes: '++id, symbol, asOf', profiles: 'symbol', cashFlow: 'id, date, kind', snapshots: 'date', dividendYearTotals: 'year', dividendEvents: 'id, symbol, exDate, payDate', settings: 'key', importBatches: 'id, importedAt' })
    await v1.table('events').put({ ...trade('e1', '100', 1), createdAt: '2026-01-10T00:00:00.000Z' })
    v1.close()
    const db = openDatabase(name)
    opened.push(db)
    expect((await readPortfolio(db)).events.map((e) => e.id)).toEqual(['e1'])
    expect([await db.outbox.count(), await db.syncState.count(), db.verno]).toEqual([0, 0, 2])
  })
})

describe('outbox', () => {
  it('queues nothing until the owner turns sync on', async () => {
    const db = fresh()
    await recordTrade(db, trade('e1', '100', 1), 'now')
    expect(await db.outbox.count()).toBe(0)
    expect(await syncBinding(db)).toBeNull()
  })

  it('queues every record when sync is turned on, then each change with the write', async () => {
    const db = fresh()
    await recordTrade(db, trade('e1', '100', 1), 'now')
    await setCash(db, '5000')
    await setPrice(db, quote)
    await bindSync(db, 'u1')
    expect(await syncBinding(db)).toBe('u1')
    expect(await keys(db)).toEqual(['events/e1', 'quotes/XBNK', 'settings/cash'])
    await deleteEvent(db, 'e1')
    expect(await keys(db)).toContain('events/e1 (deleted)')
  })

  it('queues deletions for records a restore replaces', async () => {
    const db = fresh()
    await recordTrade(db, trade('e1', '100', 1), 'now')
    const payload = await exportPayload(db)
    await bindSync(db, 'u1')
    await db.outbox.clear()
    await restorePayload(db, { ...payload, events: [{ ...trade('e2', '90', 2), createdAt: 'now' }] })
    expect(await keys(db)).toEqual(['events/e1 (deleted)', 'events/e2', 'settings/cash', 'settings/targets'])
  })
})

describe('two devices through the Dexie adapter', () => {
  it('syncs trades, cash flow, prices and deletions', async () => {
    const cloud = new MemoryCloud()
    const [a, b] = [fresh(), fresh()]
    await recordTrade(a, trade('e1', '100', 1), 'now')
    await saveCashFlowEntry(a, { id: 'c1', kind: 'expense', date: '2026-11-05', category: 'Rent', description: '', amount: '18000', recurring: true, notes: '' })
    await setPrice(a, quote)
    await bindSync(a, 'u1')
    await syncOnce(dexieLocal(a), cloud)
    await bindSync(b, 'u1')
    await syncOnce(dexieLocal(b), cloud)
    const onB = await readPortfolio(b)
    expect([onB.events.map((e) => e.id), onB.cashFlow.map((c) => c.id), onB.quotes.map((q) => q.price)]).toEqual([['e1'], ['c1'], ['130']])

    await deleteEvent(b, 'e1')
    await syncOnce(dexieLocal(b), cloud)
    await syncOnce(dexieLocal(a), cloud)
    expect((await readPortfolio(a)).events).toEqual([])
    expect(await a.outbox.count()).toBe(0)
  })

  it('holds concurrent ledger edits and applies the owner’s choice', async () => {
    const cloud = new MemoryCloud()
    const [a, b] = [fresh(), fresh()]
    await recordTrade(a, trade('e1', '100', 1), 'now')
    await bindSync(a, 'u1')
    await syncOnce(dexieLocal(a), cloud)
    await bindSync(b, 'u1')
    await syncOnce(dexieLocal(b), cloud)
    await restoreEvent(a, { ...trade('e1', '101', 1), createdAt: 'now' })
    await restoreEvent(b, { ...trade('e1', '102', 1), createdAt: 'now' })
    await syncOnce(dexieLocal(a), cloud)
    expect(await syncOnce(dexieLocal(b), cloud)).toMatchObject({ conflicts: 1 })
    expect(await priceOf(b, 'e1')).toBe('102')
    const [conflict] = await b.conflicts.toArray()
    if (conflict === undefined) throw new Error('expected a conflict')
    await resolveConflict(dexieLocal(b), conflict, 'theirs', Date.now())
    expect([await priceOf(b, 'e1'), await b.conflicts.count()]).toEqual(['101', 0])
  })

  it('deleting this device’s data unbinds it and leaves the cloud alone', async () => {
    const cloud = new MemoryCloud()
    const a = fresh()
    await recordTrade(a, trade('e1', '100', 1), 'now')
    await bindSync(a, 'u1')
    await syncOnce(dexieLocal(a), cloud)
    await deleteAllData(a)
    expect([await syncBinding(a), await a.outbox.count(), await a.syncRevs.count(), cloud.docs.has('events/e1')]).toEqual([null, 0, 0, true])
  })
})
