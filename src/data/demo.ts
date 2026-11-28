import type { LedgerEvent } from '../core/calculations/ledger'
import type { IponDatabase } from './db'

// Fictional demo portfolio. Tickers start with X and names say "(fictional)": none of this is real market data.
const PROFILES: Record<string, { name: string; sector: string }> = {
  XBNK: { name: 'Bayanihan Bank (fictional)', sector: 'Banks' },
  XREIT: { name: 'Luzon Offices REIT (fictional)', sector: 'REIT' },
  XPWR: { name: 'Visayas Power (fictional)', sector: 'Utilities' },
  XTEL: { name: 'Archipelago Telecom (fictional)', sector: 'Telecom' },
  XFOOD: { name: 'Kain Foods (fictional)', sector: 'Consumer' },
  XMIN: { name: 'Sierra Mining (fictional)', sector: 'Mining' },
}

const TRADES: readonly [string, 'BUY' | 'SELL', string, string, string, string][] = [
  ['XREIT', 'BUY', '2025-01-20', '8000', '3.12', '62.40'],
  ['XBNK', 'BUY', '2025-02-12', '500', '128.40', '160.50'],
  ['XPWR', 'BUY', '2025-03-03', '2000', '9.85', '49.25'],
  ['XTEL', 'BUY', '2025-04-10', '40', '1320', '132.00'],
  ['XFOOD', 'BUY', '2025-05-19', '1500', '18.60', '69.75'],
  ['XMIN', 'BUY', '2025-06-02', '600', '34.50', '51.75'],
  ['XBNK', 'BUY', '2025-07-08', '300', '121.90', '91.43'],
  ['XREIT', 'BUY', '2025-09-15', '4000', '2.98', '29.80'],
  ['XPWR', 'SELL', '2025-10-21', '800', '11.20', '33.60'],
]

// XMIN deliberately has no price, to show how IPON treats unknown values.
const PRICES: Record<string, string> = { XBNK: '136.20', XREIT: '3.21', XPWR: '10.45', XTEL: '1286', XFOOD: '19.94' }

/** Replaces the demo database with the fictional portfolio. Never touches the real database. */
export async function seedDemo(db: IponDatabase, now: Date = new Date()): Promise<void> {
  const createdAt = now.toISOString()
  const asOf = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString()
  const events: (LedgerEvent & { createdAt: string })[] = TRADES.map(([symbol, side, date, quantity, price, fees], index) => ({
    kind: 'TRADE', id: `demo-${index + 1}`, sequence: index + 1, symbol, side, date, quantity, price, fees, createdAt,
  }))
  await db.transaction('rw', [db.events, db.quotes, db.profiles, db.cashFlow, db.snapshots, db.dividendYearTotals, db.dividendEvents, db.settings], async () => {
    await Promise.all([db.events.clear(), db.quotes.clear(), db.profiles.clear(), db.cashFlow.clear(), db.snapshots.clear(), db.dividendYearTotals.clear(), db.dividendEvents.clear()])
    await db.events.bulkPut(events)
    await db.quotes.bulkAdd(Object.entries(PRICES).map(([symbol, price]) => ({ symbol, price, asOf, source: 'demo (fictional)' })))
    await db.profiles.bulkPut(Object.entries(PROFILES).map(([symbol, profile]) => ({ symbol, ...profile })))
    await db.dividendYearTotals.bulkPut([{ year: '2025', amount: '18450.75' }, { year: '2026', amount: '21980.40' }])
    await db.dividendEvents.bulkPut([
      { id: 'demo-div-1', symbol: 'XREIT', exDate: '2026-08-20', payDate: '2026-09-12', ratePerShare: '0.054', type: 'Cash', source: 'Demo (fictional)' },
      { id: 'demo-div-2', symbol: 'XTEL', exDate: '2026-08-28', payDate: '2026-09-18', ratePerShare: '48', type: 'Cash', source: 'Demo (fictional)' },
      { id: 'demo-div-3', symbol: 'XBNK', exDate: '2026-10-09', payDate: '2026-10-30', ratePerShare: '1.25', type: 'Cash', source: 'Demo (fictional)' },
    ])
    await db.cashFlow.bulkPut([
      { id: 'demo-income-1', kind: 'income', date: '2026-11-15', category: 'Salary', description: 'Payroll', amount: '52000', recurring: true, notes: '' },
      { id: 'demo-expense-1', kind: 'expense', date: '2026-11-05', category: 'Rent', description: 'Condo rent', amount: '18000', recurring: true, notes: '' },
    ])
    await db.snapshots.bulkPut(
      ['2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01'].map((date, index) => {
        const investments = 238000 + index * 2650
        return { date, cash: '64250', investmentValue: String(investments), netWorth: String(investments + 64250) }
      }),
    )
    await db.settings.put({ key: 'cash', value: '64250' })
  })
}
