import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { analyzeDividendIncome } from '../../src/core/calculations/dividendIncome'
import { createBackup, verifyBackup } from '../../src/core/migration/backup'
import { migrateLegacy } from '../../src/core/migration/legacy'
import { openDatabase, type IponDatabase } from '../../src/data/db'
import { seedDemo } from '../../src/data/demo'
import {
  addTrades,
  removeEvents,
  deleteCashFlowEntry,
  deleteDividendEvent,
  deleteEvent,
  saveDividendEvent,
  setSector,
  exportPayload,
  saveCashFlowEntry,
  saveSnapshot,
  setTargets,
  importLegacy,
  nextSequence,
  readPortfolio,
  recordTrade,
  restoreEvent,
  restorePayload,
  setCash,
  setPrice,
} from '../../src/data/repository'

const opened: IponDatabase[] = []
const freshDb = (): IponDatabase => {
  const db = openDatabase(`test-${Math.random().toString(36).slice(2)}`)
  opened.push(db)
  return db
}
afterEach(async () => {
  await Promise.all(opened.splice(0).map((db) => db.delete()))
})

const NOW = '2026-11-28T09:00:00+08:00'
// Fictional legacy data.
const legacy = {
  txs: [
    { id: 1, sym: 'XBNK', d: '2025-01-10', t: 'Buy', p: 100, n: 100, a: 10025 },
    { id: 2, sym: 'XBNK', d: '2025-06-10', t: 'Sell', p: 120, n: 50 },
  ],
  prices: { XBNK: 130 },
  cash: 5000,
  expenses: [{ id: 1, date: '2026-11-03', category: 'Food', description: 'Groceries', amount: 4200, recurring: false }],
  snapshots: [{ date: '2026-11-01', cash: 5000, invValue: 6500, netWorth: 11500 }],
  dividendsByYear: { '2025': 300 },
  sheetDivEvents: [{ sym: 'XBNK', exDate: '2025-03-10', payDate: '2025-03-28', rate: 1.5, type: 'Cash', source: 'Google Sheet (2025)' }],
  meta: { company: { XBNK: 'Bayanihan Bank (fictional)' } },
}
const importFixture = async (db: IponDatabase, data: unknown = legacy, id = 'batch-1') => {
  const migrated = migrateLegacy(data, { importedAt: NOW, today: '2026-11-28' })
  await importLegacy(db, migrated, { id, importedAt: NOW, fileName: 'pse-backup.json', raw: JSON.stringify(data) })
  return migrated
}
const tradeEvent = (id: string, sequence: number) =>
  ({ kind: 'TRADE', id, side: 'BUY', symbol: 'XNEW', date: '2026-11-27', quantity: '10', price: '5', fees: '1', sequence }) as const

describe('repository', () => {
  it('imports migrated legacy data in one step and keeps the raw file untouched', async () => {
    const db = freshDb()
    const migrated = await importFixture(db)
    const data = await readPortfolio(db)
    expect(data.events.map((e) => e.id)).toEqual(['legacy-1', 'legacy-2'])
    expect(data.quotes.map((q) => [q.symbol, q.price, q.source])).toEqual([['XBNK', '130', 'legacy-import']])
    expect(data.profiles).toEqual({ XBNK: { name: 'Bayanihan Bank (fictional)' } })
    expect(data.cash).toBe('5000')
    expect(data.cashFlow).toHaveLength(1)
    expect(data.snapshots).toHaveLength(1)
    expect(data.dividendYearTotals).toEqual([{ year: '2025', amount: '300' }])
    expect(data.dividendEvents.map((e) => e.symbol)).toEqual(['XBNK'])
    expect(data.importBatches).toHaveLength(1)
    expect(data.importBatches[0]?.raw).toBe(JSON.stringify(legacy))
    expect(data.importBatches[0]?.counts).toEqual(migrated.counts)
  })

  it('gives imported dividend dates the same ids on every device, so syncing two imports of one file never doubles them', async () => {
    const [a, b] = [freshDb(), freshDb()]
    const repeated = { ...legacy, sheetDivEvents: [...legacy.sheetDivEvents, ...legacy.sheetDivEvents] }
    await importFixture(a, repeated, 'batch-a')
    await importFixture(b, repeated, 'batch-b')
    const ids = async (db: IponDatabase) => (await readPortfolio(db)).dividendEvents.map((e) => e.id).sort()
    expect(await ids(a)).toEqual(['legacy-dividend-XBNK-2025-03-10', 'legacy-dividend-XBNK-2025-03-10-dup2'])
    expect(await ids(b)).toEqual(await ids(a))
  })

  it('adds imported trades all at once, refuses to overwrite, and can take them back out', async () => {
    const db = freshDb()
    await recordTrade(db, tradeEvent('kept', 1), NOW)
    await addTrades(db, [tradeEvent('csv-a', 2), tradeEvent('csv-b', 3)], NOW)
    expect((await readPortfolio(db)).events.map((e) => e.id).sort()).toEqual(['csv-a', 'csv-b', 'kept'])
    // One clashing id fails the whole batch: nothing from it is written.
    await expect(addTrades(db, [tradeEvent('csv-c', 4), tradeEvent('kept', 5)], NOW)).rejects.toThrow()
    expect((await readPortfolio(db)).events).toHaveLength(3)
    await removeEvents(db, ['csv-a', 'csv-b', 'missing'])
    expect((await readPortfolio(db)).events.map((e) => e.id)).toEqual(['kept'])
  })

  it('replaces the previous portfolio on a new import but keeps every raw import', async () => {
    const db = freshDb()
    await importFixture(db)
    await importFixture(db, { txs: [{ id: 9, sym: 'XREIT', d: '2025-02-01', t: 'Buy', p: 20, n: 10 }] }, 'batch-2')
    const data = await readPortfolio(db)
    expect(data.events.map((e) => e.id)).toEqual(['legacy-9'])
    expect(data.cashFlow).toEqual([])
    expect(data.importBatches.map((b) => b.id).sort()).toEqual(['batch-1', 'batch-2'])
  })

  it('records, deletes and restores a trade', async () => {
    const db = freshDb()
    await recordTrade(db, tradeEvent('t-1', 1), NOW)
    expect((await readPortfolio(db)).events.map((e) => e.id)).toEqual(['t-1'])
    const removed = await deleteEvent(db, 't-1')
    expect((await readPortfolio(db)).events).toEqual([])
    expect(removed?.id).toBe('t-1')
    if (removed !== undefined) await restoreEvent(db, removed)
    expect((await readPortfolio(db)).events.map((e) => e.id)).toEqual(['t-1'])
  })

  it('gives new trades a sequence after every existing event', async () => {
    const db = freshDb()
    expect(await nextSequence(db)).toBe(1)
    await recordTrade(db, tradeEvent('t-1', 5), NOW)
    await recordTrade(db, tradeEvent('t-2', 200000), NOW)
    expect(await nextSequence(db)).toBe(200001)
  })

  it('keeps price history and stores the cash balance', async () => {
    const db = freshDb()
    await setPrice(db, { symbol: 'XNEW', price: '5', asOf: '2026-11-27T15:30:00+08:00', source: 'manual' })
    await setPrice(db, { symbol: 'XNEW', price: '6', asOf: '2026-11-28T15:30:00+08:00', source: 'manual' })
    await setCash(db, '1234.5')
    const data = await readPortfolio(db)
    expect(data.quotes.map((q) => q.price)).toEqual(['5', '6'])
    expect(data.cash).toBe('1234.5')
  })

  it('round-trips a full backup through the verified envelope', async () => {
    const source = freshDb()
    await importFixture(source)
    await recordTrade(source, tradeEvent('t-1', 300000), NOW)
    const envelope = await createBackup(await exportPayload(source), { exportedAt: NOW, app: 'ipon-test', counts: {} })
    const verified = await verifyBackup(JSON.parse(JSON.stringify(envelope)))
    expect(verified.ok).toBe(true)
    const target = freshDb()
    if (verified.ok) await restorePayload(target, verified.envelope.payload)
    const strip = (d: Awaited<ReturnType<typeof readPortfolio>>) => ({ ...d, quotes: d.quotes.map(({ id: _id, ...q }) => q) })
    expect(strip(await readPortfolio(target))).toEqual(strip(await readPortfolio(source)))
  })

  it('saves and deletes cash-flow entries, snapshots and targets', async () => {
    const db = freshDb()
    const entry = { id: 'c1', kind: 'expense', date: '2026-11-05', category: 'Rent', description: 'Rent', amount: '18000', recurring: true, notes: '' } as const
    await saveCashFlowEntry(db, entry)
    await saveSnapshot(db, { date: '2026-11-28', cash: '1000', investmentValue: '5000', netWorth: '6000' })
    await saveSnapshot(db, { date: '2026-11-28', cash: '1000', investmentValue: '5500', netWorth: '6500' })
    await setTargets(db, [{ symbol: 'XBNK', weightPct: '40' }])
    let data = await readPortfolio(db)
    expect(data.cashFlow).toEqual([entry])
    expect(data.snapshots.map((s) => s.netWorth)).toEqual(['6500'])
    expect(data.targets).toEqual([{ symbol: 'XBNK', weightPct: '40' }])
    expect((await deleteCashFlowEntry(db, 'c1'))?.id).toBe('c1')
    data = await readPortfolio(db)
    expect(data.cashFlow).toEqual([])
  })

  it('sets a sector without losing the rest of the profile, and clears it on empty input', async () => {
    const db = freshDb()
    await db.profiles.put({ symbol: 'XBNK', name: 'Bank (fictional)', color: '#123456' })
    await setSector(db, 'XBNK', ' Financials ')
    await setSector(db, 'XNEW', 'Property')
    let data = await readPortfolio(db)
    expect(data.profiles['XBNK']).toEqual({ name: 'Bank (fictional)', color: '#123456', sector: 'Financials' })
    expect(data.profiles['XNEW']).toEqual({ sector: 'Property' })
    await setSector(db, 'XBNK', '  ')
    data = await readPortfolio(db)
    expect(data.profiles['XBNK']).toEqual({ name: 'Bank (fictional)', color: '#123456' })
  })

  it('records a dividend date and deletes it with undo data', async () => {
    const db = freshDb()
    const record = { id: 'dv1', symbol: 'XBNK', exDate: '2026-12-10', payDate: '2026-12-28', ratePerShare: '1.30', type: 'Cash', source: 'Entered by you' }
    await saveDividendEvent(db, record)
    expect((await readPortfolio(db)).dividendEvents).toEqual([record])
    expect(await deleteDividendEvent(db, 'dv1')).toEqual(record)
    expect((await readPortfolio(db)).dividendEvents).toEqual([])
    expect(await deleteDividendEvent(db, 'missing')).toBeUndefined()
  })

  it('keeps legacy allocation targets on import', async () => {
    const db = freshDb()
    await importFixture(db, { ...legacy, targets: { XBNK: 30 } })
    expect((await readPortfolio(db)).targets).toEqual([{ symbol: 'XBNK', weightPct: '30' }])
  })

  it('refuses a restore payload with the wrong shape', async () => {
    await expect(restorePayload(freshDb(), { hello: 'world' })).rejects.toThrow()
  })
})

describe('demo portfolio', () => {
  it('seeds a fictional portfolio into its own database only', async () => {
    const real = freshDb()
    const demo = freshDb()
    await seedDemo(demo, new Date('2026-11-28T09:00:00+08:00'))
    const data = await readPortfolio(demo)
    expect(data.events.length).toBeGreaterThan(5)
    expect(data.events.every((e) => e.symbol.startsWith('X'))).toBe(true)
    expect(Object.values(data.profiles).every((p) => p.name?.includes('(fictional)'))).toBe(true)
    expect((await readPortfolio(real)).events).toEqual([])
  })

  it('keeps the demo year totals equal to what its dividend dates add up to', async () => {
    const demo = freshDb()
    await seedDemo(demo, new Date('2026-11-29T09:00:00+08:00'))
    const data = await readPortfolio(demo)
    const income = analyzeDividendIncome({ events: data.events, dividends: data.dividendEvents, today: '2026-11-29' })
    expect(income.byYear.map((y) => [y.year, y.net.toFixed(2)])).toEqual(data.dividendYearTotals.map((t) => [t.year, Number(t.amount).toFixed(2)]))
  })
})
