import type { LedgerEvent } from '../calculations/ledger'
import type { PriceQuote } from '../calculations/valuation'
import { isIsoDate, type IsoDate } from '../dates'
import { D } from '../decimal'

/** localStorage key of the legacy app (docs/09 legacy contract). */
export const LEGACY_STORAGE_KEY = 'pse-v3'

export type MigrationSeverity = 'error' | 'warning' | 'info'

export type MigrationFlagCode =
  | 'NOT_AN_OBJECT'
  | 'INVALID_FIELD'
  | 'INVALID_TRANSACTION'
  | 'DUPLICATE_LEGACY_ID'
  | 'INJECTED_DEMO_TRADE'
  | 'DEMO_LEDGER'
  | 'POSSIBLY_REWRITTEN_DATE'
  | 'SUSPICIOUS_DATE'
  | 'AMOUNT_BELOW_GROSS'
  | 'SELL_FEES_UNKNOWN'
  | 'PRICE_AS_OF_UNKNOWN'
  | 'DIVIDENDS_GROSS_OR_NET_UNKNOWN'
  | 'NEGATIVE_CASH'
  | 'UNKNOWN_FIELDS_KEPT'
  | 'SECRET_FIELD_DROPPED'

export interface MigrationFlag {
  readonly code: MigrationFlagCode
  readonly severity: MigrationSeverity
  readonly message: string
  /** Id of the migrated record the flag refers to. */
  readonly ref?: string
}

export interface CashFlowEntry {
  readonly id: string
  readonly kind: 'income' | 'expense'
  readonly date: IsoDate
  readonly category: string
  readonly description: string
  readonly amount: string
  readonly recurring: boolean
  readonly notes: string
}

export interface NetWorthSnapshot {
  readonly date: IsoDate
  readonly cash: string
  readonly investmentValue: string
  readonly netWorth: string
}

export interface DividendEvent {
  readonly symbol: string
  readonly exDate: IsoDate
  readonly payDate: IsoDate
  readonly ratePerShare: string
  readonly type: string
  readonly source: string
}

export interface SymbolProfile {
  readonly name?: string
  readonly sector?: string
  readonly color?: string
}

interface Tally {
  found: number
  migrated: number
  rejected: number
}

export interface MigrationCounts {
  readonly transactions: Tally
  readonly cashFlow: Tally
  readonly snapshots: Tally
  readonly quotes: number
  readonly dividendEvents: number
}

export interface MigratedPortfolio {
  readonly events: readonly LedgerEvent[]
  readonly quotes: readonly PriceQuote[]
  readonly dividendYearTotals: readonly { readonly year: string; readonly amount: string }[]
  readonly dividendSymbolTotals: readonly { readonly symbol: string; readonly amount: string }[]
  readonly dividendEvents: readonly DividendEvent[]
  readonly cash: string
  readonly snapshots: readonly NetWorthSnapshot[]
  readonly cashFlow: readonly CashFlowEntry[]
  readonly targets: readonly { readonly symbol: string; readonly weightPct: string }[]
  readonly profiles: Readonly<Record<string, SymbolProfile>>
  /** Kept for review, never applied: sheet link, legacy counters, rejected rows, unknown fields. */
  readonly preserved: Readonly<Record<string, unknown>>
  readonly flags: readonly MigrationFlag[]
  readonly counts: MigrationCounts
}

export interface MigrationOptions {
  /** ISO timestamp of the import; used as the as-of time of imported prices. */
  readonly importedAt: string
  /** Manila calendar date of the import, for future-date checks. */
  readonly today: IsoDate
}

const KNOWN_KEYS = new Set([
  'txs', 'prices', 'dividendsByYear', 'dividends', 'dividendsByStock', 'sheetDivEvents', 'nextId', 'autoLive', 'gid',
  'cash', 'snapshots', 'divCalendar', 'targets', 'expenses', 'income', 'nextExpId', 'nextIncId', 'meta',
])
const SECRET_KEY = /api.?key|secret|token|password|credential/i
const SYMBOL = /^[A-Z][A-Z0-9]{0,11}$/
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/
const MAX_TEXT = 200
// FNV-1a hashes of the legacy app's built-in demo trades (sym|d|t|p|n|a); values are not repeated here.
const DEMO_TRADE_HASHES = new Set(['f4c730bb', 'b5fbc67f', '12d4a09c', '9ae76000', '12bd69fd', '385ffb56', 'b1785e73', '544c7ebd', '90c9e816', '7b795dbb'])

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const text = (value: unknown): string => (typeof value === 'string' ? value.slice(0, MAX_TEXT) : '')
const normalizeSymbol = (value: unknown): string | null => {
  const symbol = typeof value === 'string' ? value.trim().toUpperCase() : ''
  return SYMBOL.test(symbol) ? symbol : null
}

function flag(code: MigrationFlagCode, severity: MigrationSeverity, message: string, ref?: string): MigrationFlag {
  return ref === undefined ? { code, severity, message } : { code, severity, message, ref }
}

function fnv1a(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/** True when a legacy trade is one of the demo trades the legacy app inserted on its own. */
export function isLegacyDemoTrade(trade: { sym: unknown; d: unknown; t: unknown; p: unknown; n: unknown; a?: unknown }): boolean {
  return DEMO_TRADE_HASHES.has(fnv1a([trade.sym, trade.d, trade.t, trade.p, trade.n, trade.a ?? ''].map(String).join('|')))
}

interface LegacyTrade {
  readonly id: number | null
  readonly symbol: string
  readonly date: IsoDate
  readonly side: 'BUY' | 'SELL'
  readonly price: number
  readonly shares: number
  readonly amount: number | null
}

function parseLegacyTrade(item: unknown): LegacyTrade | string {
  if (!isRecord(item)) return 'not a trade record'
  const symbol = normalizeSymbol(item['sym'])
  if (symbol === null) return 'invalid ticker symbol'
  const date = item['d']
  if (!isIsoDate(date)) return 'invalid trade date'
  const side = typeof item['t'] === 'string' ? item['t'].toLowerCase() : ''
  if (side !== 'buy' && side !== 'sell') return 'type must be Buy or Sell'
  const price = item['p']
  if (!isFiniteNumber(price) || price <= 0) return 'price must be above zero'
  const shares = item['n']
  if (!isFiniteNumber(shares) || shares <= 0 || !Number.isInteger(shares)) return 'shares must be a whole number above zero'
  const id = item['id']
  const amount = item['a']
  return {
    id: isFiniteNumber(id) ? id : null,
    symbol,
    date,
    side: side === 'buy' ? 'BUY' : 'SELL',
    price,
    shares,
    amount: isFiniteNumber(amount) ? amount : null,
  }
}

function migrateTransactions(raw: unknown, options: MigrationOptions, flags: MigrationFlag[]) {
  const tally: Tally = { found: 0, migrated: 0, rejected: 0 }
  const events: LedgerEvent[] = []
  const rejected: unknown[] = []
  if (raw === undefined) return { events, rejected, tally }
  if (!Array.isArray(raw)) {
    flags.push(flag('INVALID_FIELD', 'error', 'The saved trade list is not a list; no trades were imported.'))
    return { events, rejected, tally }
  }
  const usedIds = new Map<string, number>()
  let sells = 0
  let demoMatches = 0
  raw.forEach((item: unknown, index) => {
    tally.found += 1
    const trade = parseLegacyTrade(item)
    if (typeof trade === 'string') {
      tally.rejected += 1
      rejected.push(item)
      flags.push(flag('INVALID_TRANSACTION', 'error', `Trade #${index + 1} was not imported: ${trade}.`))
      return
    }
    const base = trade.id === null ? `legacy-idx-${index}` : `legacy-${trade.id}`
    const seen = usedIds.get(base) ?? 0
    usedIds.set(base, seen + 1)
    const id = seen === 0 ? base : `${base}-dup${seen + 1}`
    if (seen > 0) {
      flags.push(flag('DUPLICATE_LEGACY_ID', 'warning', `Two legacy trades shared one id, and the legacy delete button removed both together. This one is now ${id}.`, id))
    }

    let fees = '0'
    if (trade.side === 'BUY' && trade.amount !== null) {
      const difference = new D(trade.amount).minus(new D(trade.price).times(trade.shares))
      if (difference.lt(0)) {
        flags.push(flag('AMOUNT_BELOW_GROSS', 'warning', 'The recorded amount is below price × shares, so price × shares was used. Check this trade.', id))
      } else {
        fees = difference.toString()
      }
    }
    if (trade.side === 'SELL') sells += 1

    if (isRecord(item) && isLegacyDemoTrade({ sym: item['sym'], d: item['d'], t: item['t'], p: item['p'], n: item['n'], a: item['a'] })) {
      demoMatches += 1
      flags.push(flag('INJECTED_DEMO_TRADE', 'warning', 'This trade matches a demo trade the legacy app inserted on its own. Delete it if you never made it.', id))
    }
    if (trade.symbol === 'AREIT' && trade.date === '2025-02-14') {
      flags.push(flag('POSSIBLY_REWRITTEN_DATE', 'warning', 'The legacy app changed AREIT buy dates before 2025 to 2025-02-14. Confirm the real date in your broker records.', id))
    }
    if (trade.date > options.today || trade.date < '1990-01-01' || trade.date.startsWith('2001-')) {
      flags.push(flag('SUSPICIOUS_DATE', 'warning', `Check the date ${trade.date}: it is in the future or matches a known legacy import error.`, id))
    }

    events.push({
      kind: 'TRADE',
      id,
      symbol: trade.symbol,
      side: trade.side,
      date: trade.date,
      // Legacy order: date, then legacy id, then position in the saved list.
      sequence: (trade.id ?? 0) * 100000 + index,
      quantity: String(trade.shares),
      price: String(trade.price),
      fees,
    })
    tally.migrated += 1
  })
  if (sells > 0) {
    flags.push(flag('SELL_FEES_UNKNOWN', 'info', `${sells} sell(s) have no fee record in the legacy app; realized gains use gross proceeds until fees are added.`))
  }
  if (events.length > 0 && demoMatches === events.length) {
    flags.push(flag('DEMO_LEDGER', 'warning', 'Every trade matches the legacy demo portfolio. This is probably sample data, not your own.'))
  }
  return { events, rejected, tally }
}

function migratePrices(raw: unknown, options: MigrationOptions, flags: MigrationFlag[]): PriceQuote[] {
  if (raw === undefined) return []
  if (!isRecord(raw)) {
    flags.push(flag('INVALID_FIELD', 'warning', 'Saved prices were not readable and were skipped.'))
    return []
  }
  const quotes: PriceQuote[] = []
  for (const [key, value] of Object.entries(raw)) {
    const symbol = normalizeSymbol(key)
    if (symbol === null || !isFiniteNumber(value) || value <= 0) {
      flags.push(flag('INVALID_FIELD', 'warning', 'A saved price was not usable and was skipped.'))
      continue
    }
    quotes.push({ symbol, price: String(value), asOf: options.importedAt, source: 'legacy-import' })
  }
  if (quotes.length > 0) {
    flags.push(flag('PRICE_AS_OF_UNKNOWN', 'info', 'Saved prices came from the legacy app without a date; refresh them before relying on market values.'))
  }
  return quotes
}

function amountsBy<K extends string>(raw: unknown, keyName: K, normalize: (key: string) => string | null, field: string, flags: MigrationFlag[]) {
  const rows: Record<K | 'amount', string>[] = []
  if (raw === undefined) return rows
  if (!isRecord(raw)) {
    flags.push(flag('INVALID_FIELD', 'warning', `${field} were not readable and were skipped.`))
    return rows
  }
  for (const [key, value] of Object.entries(raw)) {
    const normalized = normalize(key)
    if (normalized === null || !isFiniteNumber(value) || value < 0) {
      flags.push(flag('INVALID_FIELD', 'warning', `An entry in ${field.toLowerCase()} was not usable and was skipped.`))
      continue
    }
    rows.push({ [keyName]: normalized, amount: String(value) } as Record<K | 'amount', string>)
  }
  return rows
}

function migrateDividendEvents(sheetEvents: unknown, calendar: unknown, flags: MigrationFlag[]): DividendEvent[] {
  const events: DividendEvent[] = []
  const invalid = () => flags.push(flag('INVALID_FIELD', 'warning', 'A saved dividend date entry was not usable and was skipped.'))
  if (Array.isArray(sheetEvents)) {
    for (const item of sheetEvents) {
      const symbol = isRecord(item) ? normalizeSymbol(item['sym']) : null
      if (!isRecord(item) || symbol === null || !isIsoDate(item['exDate']) || !isIsoDate(item['payDate']) || !isFiniteNumber(item['rate']) || item['rate'] < 0) {
        invalid()
        continue
      }
      events.push({ symbol, exDate: item['exDate'], payDate: item['payDate'], ratePerShare: String(item['rate']), type: text(item['type']) || 'Cash', source: text(item['source']) || 'Google Sheet' })
    }
  } else if (sheetEvents !== undefined) {
    invalid()
  }
  if (isRecord(calendar)) {
    for (const [key, item] of Object.entries(calendar)) {
      const symbol = normalizeSymbol(key)
      const rate = isRecord(item) ? /(\d+(\.\d+)?)/.exec(String(item['rate'] ?? '').replace(/,/g, ''))?.[1] : undefined
      if (symbol === null || !isRecord(item) || !isIsoDate(item['exDate']) || !isIsoDate(item['payDate']) || rate === undefined) {
        invalid()
        continue
      }
      events.push({ symbol, exDate: item['exDate'], payDate: item['payDate'], ratePerShare: rate, type: 'Cash', source: text(item['source']) || 'Manual' })
    }
  } else if (calendar !== undefined) {
    invalid()
  }
  return events
}

function migrateSnapshots(raw: unknown, flags: MigrationFlag[]) {
  const tally: Tally = { found: 0, migrated: 0, rejected: 0 }
  const snapshots: NetWorthSnapshot[] = []
  if (raw === undefined) return { snapshots, tally }
  if (!Array.isArray(raw)) {
    flags.push(flag('INVALID_FIELD', 'warning', 'Net worth history was not readable and was skipped.'))
    return { snapshots, tally }
  }
  for (const item of raw) {
    tally.found += 1
    if (!isRecord(item) || !isIsoDate(item['date']) || !isFiniteNumber(item['cash']) || !isFiniteNumber(item['invValue']) || !isFiniteNumber(item['netWorth'])) {
      tally.rejected += 1
      flags.push(flag('INVALID_FIELD', 'warning', 'A net worth history entry was not usable and was skipped.'))
      continue
    }
    snapshots.push({ date: item['date'], cash: String(item['cash']), investmentValue: String(item['invValue']), netWorth: String(item['netWorth']) })
    tally.migrated += 1
  }
  return { snapshots, tally }
}

function migrateCashFlow(expenses: unknown, income: unknown, flags: MigrationFlag[]) {
  const tally: Tally = { found: 0, migrated: 0, rejected: 0 }
  const entries: CashFlowEntry[] = []
  const collect = (raw: unknown, kind: CashFlowEntry['kind']) => {
    if (raw === undefined) return
    if (!Array.isArray(raw)) {
      flags.push(flag('INVALID_FIELD', 'warning', `Saved ${kind} entries were not readable and were skipped.`))
      return
    }
    raw.forEach((item: unknown, index) => {
      tally.found += 1
      if (!isRecord(item) || !isIsoDate(item['date']) || !isFiniteNumber(item['amount']) || item['amount'] <= 0) {
        tally.rejected += 1
        flags.push(flag('INVALID_FIELD', 'warning', `A saved ${kind} entry was not usable and was skipped.`))
        return
      }
      const id = isFiniteNumber(item['id']) ? `legacy-${kind}-${item['id']}` : `legacy-${kind}-idx-${index}`
      entries.push({
        id,
        kind,
        date: item['date'],
        category: text(item['category']) || 'Other',
        description: text(item['description']),
        amount: String(item['amount']),
        recurring: item['recurring'] === true,
        notes: text(item['notes']),
      })
      tally.migrated += 1
    })
  }
  collect(expenses, 'expense')
  collect(income, 'income')
  return { entries, tally }
}

function migrateProfiles(meta: unknown): Record<string, SymbolProfile> {
  const profiles: Record<string, SymbolProfile> = {}
  if (!isRecord(meta)) return profiles
  const names = isRecord(meta['company']) ? meta['company'] : {}
  const sectors = isRecord(meta['sector']) ? meta['sector'] : {}
  const colors = isRecord(meta['brand']) ? meta['brand'] : {}
  for (const key of new Set([...Object.keys(names), ...Object.keys(sectors), ...Object.keys(colors)])) {
    const symbol = normalizeSymbol(key)
    if (symbol === null) continue
    const name = text(names[key])
    const sector = text(sectors[key])
    const rawColor = colors[key]
    const color = typeof rawColor === 'string' && HEX_COLOR.test(rawColor) ? rawColor : ''
    profiles[symbol] = { ...(name ? { name } : {}), ...(sector ? { sector } : {}), ...(color ? { color } : {}) }
  }
  return profiles
}

function emptyPortfolio(flags: MigrationFlag[]): MigratedPortfolio {
  const none = (): Tally => ({ found: 0, migrated: 0, rejected: 0 })
  return {
    events: [], quotes: [], dividendYearTotals: [], dividendSymbolTotals: [], dividendEvents: [], cash: '0', snapshots: [],
    cashFlow: [], targets: [], profiles: {}, preserved: {}, flags,
    counts: { transactions: none(), cashFlow: none(), snapshots: none(), quotes: 0, dividendEvents: 0 },
  }
}

/**
 * Maps legacy `pse-v3` data (or a legacy backup file) to v2 records without changing the original.
 * Nothing is discarded silently: invalid rows are kept in `preserved` and every doubt becomes a flag (docs/09).
 */
export function migrateLegacy(raw: unknown, options: MigrationOptions): MigratedPortfolio {
  if (!isRecord(raw)) return emptyPortfolio([flag('NOT_AN_OBJECT', 'error', 'This file does not contain legacy IPON data.')])

  const flags: MigrationFlag[] = []
  const preserved: Record<string, unknown> = {}
  const unknownFields: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (SECRET_KEY.test(key)) {
      flags.push(flag('SECRET_FIELD_DROPPED', 'info', `Field "${key.slice(0, 40)}" looks like a credential and was not imported.`))
    } else if (!KNOWN_KEYS.has(key)) {
      unknownFields[key] = value
    }
  }

  const trades = migrateTransactions(raw['txs'], options, flags)
  const quotes = migratePrices(raw['prices'], options, flags)

  let dividendYearTotals = amountsBy(raw['dividendsByYear'], 'year', (key) => key.trim().slice(0, 20) || null, 'Dividend totals by year', flags)
  if (raw['dividendsByYear'] === undefined && isFiniteNumber(raw['dividends']) && raw['dividends'] >= 0) {
    dividendYearTotals = [{ year: 'Total', amount: String(raw['dividends']) }]
  }
  const dividendSymbolTotals = amountsBy(raw['dividendsByStock'], 'symbol', normalizeSymbol, 'Dividend totals by stock', flags)
  if (dividendYearTotals.length > 0 || dividendSymbolTotals.length > 0) {
    flags.push(flag('DIVIDENDS_GROSS_OR_NET_UNKNOWN', 'info', 'The legacy app did not record whether dividend totals are before or after tax.'))
  }
  const dividendEvents = migrateDividendEvents(raw['sheetDivEvents'], raw['divCalendar'], flags)

  let cash = '0'
  if (raw['cash'] !== undefined) {
    if (isFiniteNumber(raw['cash'])) {
      cash = String(raw['cash'])
      if (raw['cash'] < 0) flags.push(flag('NEGATIVE_CASH', 'warning', 'The saved cash balance is negative; the legacy app could not create that. Check it.'))
    } else {
      flags.push(flag('INVALID_FIELD', 'warning', 'The saved cash balance was not a number; it starts at zero.'))
    }
  }

  const history = migrateSnapshots(raw['snapshots'], flags)
  const cashFlow = migrateCashFlow(raw['expenses'], raw['income'], flags)
  const targets = amountsBy(raw['targets'], 'symbol', normalizeSymbol, 'Allocation targets', flags)
    .filter((row) => Number(row.amount) > 0 && Number(row.amount) <= 100)
    .map((row) => ({ symbol: row.symbol, weightPct: row.amount }))

  if (raw['gid'] !== undefined && raw['gid'] !== null) preserved['sheetConfig'] = raw['gid']
  const counters: Record<string, unknown> = {}
  for (const key of ['nextId', 'nextExpId', 'nextIncId', 'autoLive']) if (raw[key] !== undefined) counters[key] = raw[key]
  if (Object.keys(counters).length > 0) preserved['legacyCounters'] = counters
  if (trades.rejected.length > 0) preserved['rejectedTransactions'] = trades.rejected
  if (Object.keys(unknownFields).length > 0) {
    preserved['unknownFields'] = unknownFields
    flags.push(flag('UNKNOWN_FIELDS_KEPT', 'info', `Kept ${Object.keys(unknownFields).length} unrecognized field(s) for review without using them.`))
  }

  return {
    events: trades.events,
    quotes,
    dividendYearTotals,
    dividendSymbolTotals,
    dividendEvents,
    cash,
    snapshots: history.snapshots,
    cashFlow: cashFlow.entries,
    targets,
    profiles: migrateProfiles(raw['meta']),
    preserved,
    flags,
    counts: {
      transactions: trades.tally,
      cashFlow: cashFlow.tally,
      snapshots: history.tally,
      quotes: quotes.length,
      dividendEvents: dividendEvents.length,
    },
  }
}
