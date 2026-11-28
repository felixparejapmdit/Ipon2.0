import { describe, expect, it } from 'vitest'
import { computeLedger } from '../../src/core/calculations/ledger'
import { isLegacyDemoTrade, migrateLegacy, type MigrationFlag } from '../../src/core/migration/legacy'
import { legacyDemoTrades } from './legacy-app'

const OPTIONS = { importedAt: '2026-11-28T09:00:00+08:00', today: '2026-11-28' }
const codes = (flags: readonly MigrationFlag[]) => flags.map((f) => f.code)

// Fictional legacy `pse-v3` state (invented tickers and amounts).
const legacyState = () => ({
  txs: [
    { id: 1, sym: 'ALPHA', d: '2025-01-15', t: 'Buy', p: 12.5, n: 2000, a: 25056.25 },
    { id: 2, sym: 'BRAVO', d: '2025-02-03', t: 'Buy', p: 48, n: 500 },
    { id: 3, sym: 'ALPHA', d: '2025-06-05', t: 'Buy', p: 11.8, n: 1000, a: 11826.55 },
    { id: 4, sym: 'BRAVO', d: '2025-09-18', t: 'Sell', p: 55, n: 200 },
  ],
  prices: { ALPHA: 13.1, BRAVO: 51.2 },
  dividendsByYear: { '2025': 4850.25 },
  dividendsByStock: { ALPHA: 3200 },
  sheetDivEvents: [
    { sym: 'ALPHA', name: 'Alpha', exDate: '2025-03-10', payDate: '2025-03-28', rate: 0.25, type: 'Cash', status: 'Settled', source: 'Google Sheet (2025)' },
  ],
  nextId: 5,
  autoLive: true,
  gid: { id: 'fictional-sheet-id-000000000000', gids: { log: '0', dash: '' }, divRows: [] },
  cash: 85000,
  snapshots: [{ date: '2026-11-01', cash: 84000, invValue: 153400, netWorth: 237400 }],
  divCalendar: { BRAVO: { exDate: '2026-12-01', payDate: '2026-12-15', rate: '₱1.05/sh', source: 'PSE Edge' } },
  targets: { ALPHA: 25 },
  expenses: [{ id: 1, date: '2026-11-03', category: 'Food', description: 'Groceries', amount: 4200, recurring: false, notes: '' }],
  income: [{ id: 1, date: '2026-11-15', category: 'Salary', description: 'Payroll', amount: 45000, recurring: true }],
  nextExpId: 2,
  nextIncId: 2,
  meta: { brand: { ALPHA: '#2a78d6' }, company: { ALPHA: 'Alpha Holdings (fictional)' }, sector: { ALPHA: 'Holding Firms' } },
})

const tx = (id: number, sym: string, d: string, t: string, p: number, n: number, a?: number) =>
  a === undefined ? { id, sym, d, t, p, n } : { id, sym, d, t, p, n, a }

describe('migrateLegacy — mapping', () => {
  it('maps trades to ledger events, deriving buy fees from the recorded amount', () => {
    const { events } = migrateLegacy(legacyState(), OPTIONS)
    expect(events).toHaveLength(4)
    expect(events[0]).toMatchObject({ kind: 'TRADE', id: 'legacy-1', side: 'BUY', symbol: 'ALPHA', date: '2025-01-15', quantity: '2000', price: '12.5', fees: '56.25' })
    expect(events[1]).toMatchObject({ id: 'legacy-2', side: 'BUY', fees: '0' })
    expect(events[3]).toMatchObject({ id: 'legacy-4', side: 'SELL', quantity: '200', price: '55', fees: '0' })
  })

  it('keeps legacy ordering: same-day trades follow the legacy id', () => {
    const { events } = migrateLegacy({ txs: [tx(7, 'SAME', '2025-03-02', 'Sell', 10, 5), tx(3, 'SAME', '2025-03-02', 'Buy', 10, 5)] }, OPTIONS)
    const sequenceOf = (id: string) => events.find((e) => e.id === id)?.sequence ?? Number.NaN
    expect(sequenceOf('legacy-3')).toBeLessThan(sequenceOf('legacy-7'))
  })

  it('produces a ledger the engine accepts with the expected holdings', () => {
    const ledger = computeLedger(migrateLegacy(legacyState(), OPTIONS).events)
    expect(ledger.issues).toEqual([])
    expect(ledger.positions.map((p) => [p.symbol, p.quantity.toString(), p.costBasis.toString()])).toEqual([
      ['ALPHA', '3000', '36882.8'],
      ['BRAVO', '300', '14400'],
    ])
    expect(ledger.realizedTotal.toString()).toBe('1400')
  })

  it('migrates prices as imported quotes with unknown as-of time', () => {
    const { quotes, flags } = migrateLegacy(legacyState(), OPTIONS)
    expect(quotes).toEqual([
      { symbol: 'ALPHA', price: '13.1', asOf: OPTIONS.importedAt, source: 'legacy-import' },
      { symbol: 'BRAVO', price: '51.2', asOf: OPTIONS.importedAt, source: 'legacy-import' },
    ])
    expect(codes(flags)).toContain('PRICE_AS_OF_UNKNOWN')
  })

  it('migrates cash, snapshots, cash flow, targets, dividends and symbol profiles', () => {
    const result = migrateLegacy(legacyState(), OPTIONS)
    expect(result.cash).toBe('85000')
    expect(result.snapshots).toEqual([{ date: '2026-11-01', cash: '84000', investmentValue: '153400', netWorth: '237400' }])
    expect(result.cashFlow).toEqual([
      { id: 'legacy-expense-1', kind: 'expense', date: '2026-11-03', category: 'Food', description: 'Groceries', amount: '4200', recurring: false, notes: '' },
      { id: 'legacy-income-1', kind: 'income', date: '2026-11-15', category: 'Salary', description: 'Payroll', amount: '45000', recurring: true, notes: '' },
    ])
    expect(result.targets).toEqual([{ symbol: 'ALPHA', weightPct: '25' }])
    expect(result.dividendYearTotals).toEqual([{ year: '2025', amount: '4850.25' }])
    expect(result.dividendSymbolTotals).toEqual([{ symbol: 'ALPHA', amount: '3200' }])
    expect(result.dividendEvents).toEqual([
      { symbol: 'ALPHA', exDate: '2025-03-10', payDate: '2025-03-28', ratePerShare: '0.25', type: 'Cash', source: 'Google Sheet (2025)' },
      { symbol: 'BRAVO', exDate: '2026-12-01', payDate: '2026-12-15', ratePerShare: '1.05', type: 'Cash', source: 'PSE Edge' },
    ])
    expect(result.profiles['ALPHA']).toEqual({ name: 'Alpha Holdings (fictional)', sector: 'Holding Firms', color: '#2a78d6' })
  })

  it('flags what the legacy data cannot tell us', () => {
    expect(codes(migrateLegacy(legacyState(), OPTIONS).flags)).toEqual(
      expect.arrayContaining(['SELL_FEES_UNKNOWN', 'DIVIDENDS_GROSS_OR_NET_UNKNOWN', 'PRICE_AS_OF_UNKNOWN']),
    )
  })

  it('preserves the sheet link and legacy counters for review', () => {
    const { preserved } = migrateLegacy(legacyState(), OPTIONS)
    expect(preserved['sheetConfig']).toEqual(legacyState().gid)
    expect(preserved['legacyCounters']).toEqual({ nextId: 5, nextExpId: 2, nextIncId: 2, autoLive: true })
  })

  it('reports counts for reconciliation', () => {
    const { counts } = migrateLegacy(legacyState(), OPTIONS)
    expect(counts).toEqual({
      transactions: { found: 4, migrated: 4, rejected: 0 },
      cashFlow: { found: 2, migrated: 2, rejected: 0 },
      snapshots: { found: 1, migrated: 1, rejected: 0 },
      quotes: 2,
      dividendEvents: 2,
    })
  })

  it('supports the old numeric dividends field', () => {
    expect(migrateLegacy({ txs: [], dividends: 1234.5 }, OPTIONS).dividendYearTotals).toEqual([{ year: 'Total', amount: '1234.5' }])
  })
})

describe('migrateLegacy — validation and flags', () => {
  it('rejects invalid trades with a reason and keeps the originals for review', () => {
    const bad = [
      tx(1, '<img src=x onerror=alert(1)>', '2025-01-05', 'Buy', 10, 10),
      tx(2, 'GOOD', '2025-13-01', 'Buy', 10, 10),
      tx(3, 'GOOD', '2025-01-05', 'Hold', 10, 10),
      tx(4, 'GOOD', '2025-01-05', 'Buy', 0, 10),
      tx(5, 'GOOD', '2025-01-05', 'Buy', 10, 1.5),
    ]
    const result = migrateLegacy({ txs: bad }, OPTIONS)
    expect(result.events).toEqual([])
    expect(result.counts.transactions).toEqual({ found: 5, migrated: 0, rejected: 5 })
    expect(result.flags.filter((f) => f.code === 'INVALID_TRANSACTION')).toHaveLength(5)
    expect(result.preserved['rejectedTransactions']).toEqual(bad)
  })

  it('gives duplicate legacy ids unique, traceable ids', () => {
    const result = migrateLegacy({ txs: [tx(3, 'DUP', '2025-01-05', 'Buy', 10, 10), tx(3, 'DUP', '2025-01-06', 'Buy', 10, 10)] }, OPTIONS)
    expect(result.events.map((e) => e.id)).toEqual(['legacy-3', 'legacy-3-dup2'])
    expect(codes(result.flags)).toContain('DUPLICATE_LEGACY_ID')
  })

  it('recognizes every built-in legacy demo trade and nothing else', () => {
    expect(legacyDemoTrades().every((t) => isLegacyDemoTrade(t))).toBe(true)
    expect(isLegacyDemoTrade(tx(1, 'ALPHA', '2025-01-15', 'Buy', 12.5, 2000))).toBe(false)
  })

  it('flags demo trades the legacy app inserted into a real ledger', () => {
    const [demo] = legacyDemoTrades()
    const result = migrateLegacy({ txs: [{ ...demo, id: 99 }, tx(1, 'ALPHA', '2025-01-15', 'Buy', 12.5, 2000)] }, OPTIONS)
    const injected = result.flags.filter((f) => f.code === 'INJECTED_DEMO_TRADE')
    expect(injected.map((f) => f.ref)).toEqual(['legacy-99'])
    expect(codes(result.flags)).not.toContain('DEMO_LEDGER')
  })

  it('flags a ledger that is entirely the legacy demo set', () => {
    expect(codes(migrateLegacy({ txs: legacyDemoTrades() }, OPTIONS).flags)).toContain('DEMO_LEDGER')
  })

  it('flags AREIT buys dated 2025-02-14, the date the legacy app forced on earlier AREIT trades', () => {
    const result = migrateLegacy({ txs: [tx(1, 'AREIT', '2025-02-14', 'Buy', 30, 100)] }, OPTIONS)
    expect(result.flags.find((f) => f.code === 'POSSIBLY_REWRITTEN_DATE')?.ref).toBe('legacy-1')
  })

  it('flags dates the legacy importer may have corrupted and dates in the future', () => {
    const result = migrateLegacy({ txs: [tx(1, 'OLD', '2001-03-09', 'Buy', 3.1, 100), tx(2, 'NEW', '2027-01-04', 'Buy', 10, 10)] }, OPTIONS)
    expect(result.flags.filter((f) => f.code === 'SUSPICIOUS_DATE').map((f) => f.ref)).toEqual(['legacy-1', 'legacy-2'])
  })

  it('flags a recorded amount below price × shares and keeps price × shares', () => {
    const result = migrateLegacy({ txs: [tx(1, 'LOW', '2025-01-05', 'Buy', 10, 100, 990)] }, OPTIONS)
    expect(result.events[0]).toMatchObject({ fees: '0' })
    expect(codes(result.flags)).toContain('AMOUNT_BELOW_GROSS')
  })

  it('keeps unknown fields for review and drops anything that looks like a secret', () => {
    const result = migrateLegacy({ txs: [], futureField: { x: 1 }, apiKey: 'sk-ant-fictional-0000' }, OPTIONS)
    expect(result.preserved['unknownFields']).toEqual({ futureField: { x: 1 } })
    expect(JSON.stringify(result)).not.toContain('sk-ant')
    expect(codes(result.flags)).toEqual(expect.arrayContaining(['SECRET_FIELD_DROPPED', 'UNKNOWN_FIELDS_KEPT']))
  })

  it.each([[null], ['pse-v3'], [[1, 2, 3]]])('rejects input that is not an object: %j', (raw) => {
    const result = migrateLegacy(raw, OPTIONS)
    expect(codes(result.flags)).toEqual(['NOT_AN_OBJECT'])
    expect(result.events).toEqual([])
  })

  it('reports corrupt field types instead of crashing', () => {
    const result = migrateLegacy({ txs: 'oops', prices: [1, 2], cash: 'lots', snapshots: [{ date: 'x' }] }, OPTIONS)
    expect(result.flags.filter((f) => f.code === 'INVALID_FIELD').length).toBeGreaterThanOrEqual(4)
    expect(result.cash).toBe('0')
  })

  it('skips corrupt dividend, cash-flow, history and target entries with a flag each', () => {
    const result = migrateLegacy(
      {
        sheetDivEvents: [{ sym: 'OK1', exDate: '2025-01-01', payDate: 'soon', rate: 1 }],
        divCalendar: { OK2: { exDate: '2025-01-01', payDate: '2025-01-20', rate: 'tbd' } },
        expenses: [{ id: 1, date: '2025-01-01', amount: -5 }],
        income: 'monthly',
        snapshots: 'daily',
        targets: { OK3: 'half' },
        dividendsByStock: ['x'],
      },
      OPTIONS,
    )
    expect(result.dividendEvents).toEqual([])
    expect(result.cashFlow).toEqual([])
    expect(result.targets).toEqual([])
    expect(result.flags.filter((f) => f.code === 'INVALID_FIELD')).toHaveLength(7)
  })

  it('keeps negative cash but flags it', () => {
    const result = migrateLegacy({ txs: [], cash: -500 }, OPTIONS)
    expect(result.cash).toBe('-500')
    expect(codes(result.flags)).toContain('NEGATIVE_CASH')
  })
})
