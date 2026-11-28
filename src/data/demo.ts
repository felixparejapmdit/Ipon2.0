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
    // Year totals equal what the dividend dates below add up to (net of 10% tax), paid as of 2026-11-29.
    await db.dividendYearTotals.bulkPut([{ year: '2025', amount: '561.60' }, { year: '2026', amount: '6966.00' }])
    const dividend = (id: string, symbol: string, exDate: string, payDate: string, ratePerShare: string) => ({ id, symbol, exDate, payDate, ratePerShare, type: 'Cash', source: 'Demo (fictional)' })
    await db.dividendEvents.bulkPut([
      dividend('demo-div-4', 'XREIT', '2025-11-20', '2025-12-10', '0.052'),
      dividend('demo-div-5', 'XREIT', '2026-02-20', '2026-03-12', '0.053'),
      dividend('demo-div-6', 'XTEL', '2026-03-05', '2026-03-27', '40'),
      dividend('demo-div-7', 'XBNK', '2026-04-08', '2026-04-29', '1.10'),
      dividend('demo-div-8', 'XREIT', '2026-05-20', '2026-06-11', '0.053'),
      dividend('demo-div-1', 'XREIT', '2026-08-20', '2026-09-12', '0.054'),
      dividend('demo-div-2', 'XTEL', '2026-08-28', '2026-09-18', '48'),
      dividend('demo-div-3', 'XBNK', '2026-10-09', '2026-10-30', '1.25'),
      dividend('demo-div-9', 'XPWR', '2026-11-05', '2026-11-20', '0.35'),
      // Declared: ex-date passed (shares fixed), and one whose ex-date is still ahead.
      dividend('demo-div-10', 'XREIT', '2026-11-20', '2026-12-11', '0.055'),
      dividend('demo-div-11', 'XFOOD', '2026-12-15', '2027-01-08', '0.40'),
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
