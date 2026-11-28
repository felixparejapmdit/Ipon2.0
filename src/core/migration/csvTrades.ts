import type { LedgerEvent, TradeEvent } from '../calculations/ledger'
import { isIsoDate, type IsoDate } from '../dates'
import { parseDecimal } from '../decimal'

/**
 * Generic CSV trade import (docs/05, Multi-Broker Import). It reads any spreadsheet saved as CSV through a column
 * mapping the owner confirms; no broker format is claimed until tested with real samples.
 */
export interface CsvTable {
  readonly headers: readonly string[]
  readonly rows: readonly (readonly string[])[]
}

const count = (text: string, char: string) => text.split(char).length - 1

/** RFC 4180 CSV: quoted cells may hold delimiters, doubled quotes and line breaks. The header line picks the delimiter. */
export function parseCsv(text: string): CsvTable {
  const source = text.replace(/^﻿/, '')
  const end = source.search(/\r?\n/)
  const firstLine = end < 0 ? source : source.slice(0, end)
  const delimiter = [';', '\t'].reduce((best, candidate) => (count(firstLine, candidate) > count(firstLine, best) ? candidate : best), ',')
  const records: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const char = source[i] as string
    if (quoted) {
      if (char !== '"') cell += char
      else if (source[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (char === '"' && cell.trim() === '') {
      quoted = true
      cell = ''
    } else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++
      row.push(cell)
      records.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell !== '' || row.length > 0) records.push([...row, cell])
  const [headers = [], ...rows] = records.filter((record) => record.some((value) => value.trim() !== ''))
  return { headers: headers.map((h) => h.trim()), rows: rows.map((r) => r.map((value) => value.trim())) }
}

export type Field = 'date' | 'side' | 'symbol' | 'quantity' | 'price' | 'fees'
/** Column index for each field; fees are optional. */
export type ColumnMap = Partial<Record<Field, number>>
export const REQUIRED_FIELDS: readonly Field[] = ['date', 'side', 'symbol', 'quantity', 'price']

const HEADER_NAMES: Record<Field, readonly string[]> = {
  date: ['date', 'trade date', 'transaction date', 'trans date', 'date traded'],
  side: ['side', 'action', 'type', 'buy/sell', 'b/s', 'transaction', 'transaction type'],
  symbol: ['symbol', 'ticker', 'stock', 'stock code', 'code', 'security'],
  quantity: ['quantity', 'shares', 'qty', 'volume', 'no. of shares', 'number of shares', 'units'],
  price: ['price', 'price per share', 'unit price', 'avg price', 'average price', 'executed price'],
  fees: ['fees', 'charges', 'total charges', 'total fees', 'commission', 'fees and charges'],
}

/** A first guess at the mapping from common header names; the owner confirms or changes it. */
export function guessColumns(headers: readonly string[]): ColumnMap {
  const normalized = headers.map((h) => h.toLowerCase().replace(/\s+/g, ' ').trim())
  const map: ColumnMap = {}
  for (const field of Object.keys(HEADER_NAMES) as Field[]) {
    const index = normalized.findIndex((header, i) => HEADER_NAMES[field].includes(header) && !Object.values(map).includes(i))
    if (index >= 0) map[field] = index
  }
  return map
}

export type DateOrder = 'YMD' | 'MDY' | 'DMY'

const withoutTime = (value: string) => value.trim().replace(/[ T]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?\s*(am|pm)?$/i, '')
const DAY_FIRST_OR_MONTH_FIRST = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/

/** The order of numeric dates when the values settle it (a part above 12 must be the day); null when they do not. */
export function guessDateOrder(values: readonly string[]): DateOrder | null {
  let monthFirst = true
  let dayFirst = true
  let ambiguousSeen = false
  for (const value of values) {
    const match = DAY_FIRST_OR_MONTH_FIRST.exec(withoutTime(value))
    if (match === null) continue
    ambiguousSeen = true
    if (Number(match[1]) > 12) monthFirst = false
    if (Number(match[2]) > 12) dayFirst = false
  }
  if (!ambiguousSeen) return 'YMD'
  if (monthFirst !== dayFirst) return monthFirst ? 'MDY' : 'DMY'
  return null
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (part: string | number) => String(part).padStart(2, '0')

/** A calendar date from the common spreadsheet formats; null when it is not a real date. */
function parseDate(raw: string, order: DateOrder): IsoDate | null {
  const value = withoutTime(raw)
  let parts: readonly [string, string | number, string] | null = null
  let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value)
  if (match !== null) parts = [match[1] as string, match[2] as string, match[3] as string]
  else if ((match = DAY_FIRST_OR_MONTH_FIRST.exec(value)) !== null) {
    const [first, second] = [match[1] as string, match[2] as string]
    parts = order === 'DMY' ? [match[3] as string, second, first] : [match[3] as string, first, second]
  } else if ((match = /^(\d{1,2})[-\s]([a-z]{3})[a-z]*\.?[-\s,]+(\d{4})$/i.exec(value)) !== null) {
    parts = [match[3] as string, MONTHS.indexOf((match[2] as string).toLowerCase()) + 1, match[1] as string]
  } else if ((match = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(value)) !== null) {
    parts = [match[3] as string, MONTHS.indexOf((match[1] as string).toLowerCase()) + 1, match[2] as string]
  }
  if (parts === null) return null
  const iso = `${parts[0]}-${pad(parts[1])}-${pad(parts[2])}`
  return isIsoDate(iso) ? iso : null
}

const BUY = new Set(['BUY', 'B', 'BOUGHT', 'PURCHASE', 'BUYING'])
const SELL = new Set(['SELL', 'S', 'SOLD', 'SALE', 'SELLING'])
const TICKER = /^[A-Z][A-Z0-9]{0,11}$/

/** A peso amount as written in spreadsheets (₱, PHP, P, thousands separators) in canonical form. */
function amount(raw: string): string | null {
  const cleaned = raw.replace(/₱|PHP|\s|,/gi, '').replace(/^P(?=[\d.])/i, '')
  return cleaned === '' ? null : (parseDecimal(cleaned)?.toString() ?? null)
}

export interface CsvTrade {
  /** Row in the file, counting the header as row 1. */
  readonly row: number
  readonly date: IsoDate
  readonly side: 'BUY' | 'SELL'
  readonly symbol: string
  readonly quantity: string
  readonly price: string
  readonly fees: string
}

export interface RowProblem {
  readonly row: number
  readonly message: string
}

/** Validates each row on its own; a row with a problem is reported and left out, never guessed. */
export function readTrades(table: CsvTable, columns: ColumnMap, order: DateOrder, today: IsoDate): { readonly trades: readonly CsvTrade[]; readonly problems: readonly RowProblem[] } {
  const trades: CsvTrade[] = []
  const problems: RowProblem[] = []
  table.rows.forEach((cells, index) => {
    const row = index + 2
    const value = (field: Field) => {
      const column = columns[field]
      return column === undefined ? '' : (cells[column] ?? '').trim()
    }
    const problem = (message: string) => problems.push({ row, message })
    const rawDate = value('date')
    const date = rawDate === '' ? null : parseDate(rawDate, order)
    if (date === null) return problem(rawDate === '' ? 'The date is missing.' : `Date not recognized: “${rawDate}”.`)
    if (date > today) return problem('The date is after today.')
    const rawSide = value('side')
    const upperSide = rawSide.toUpperCase()
    const side = BUY.has(upperSide) ? 'BUY' : SELL.has(upperSide) ? 'SELL' : null
    if (side === null) return problem(rawSide === '' ? 'Buy or sell is missing.' : `Buy or sell not recognized: “${rawSide}”.`)
    const rawSymbol = value('symbol')
    const symbol = rawSymbol.toUpperCase()
    if (!TICKER.test(symbol)) return problem(rawSymbol === '' ? 'The ticker is missing.' : `Ticker not recognized: “${rawSymbol}”.`)
    const quantity = parseDecimal(value('quantity').replace(/[,\s]/g, ''))
    if (quantity === null || !quantity.isInteger() || !quantity.isPositive() || quantity.isZero()) return problem('Shares must be a whole number above zero.')
    const price = amount(value('price'))
    if (price === null || !parseDecimal(price)?.gt(0)) return problem('Price must be a number above zero.')
    const rawFees = value('fees')
    const fees = rawFees === '' ? '0' : amount(rawFees)
    if (fees === null || parseDecimal(fees)?.isNegative() === true) return problem('Fees must be a number, zero or more.')
    trades.push({ row, date, side, symbol, quantity: quantity.toString(), price, fees })
  })
  return { trades, problems }
}

const canonical = (value: string) => parseDecimal(value)?.toString() ?? value
const tradeKey = (t: { readonly date: string; readonly side: string; readonly symbol: string; readonly quantity: string; readonly price: string; readonly fees: string }) =>
  [t.date, t.side, t.symbol, canonical(t.quantity), canonical(t.price), canonical(t.fees)].join('|')

/** Rows already recorded: each recorded trade matches at most one identical row, so repeated real fills survive. */
export function findDuplicates(trades: readonly CsvTrade[], existing: readonly LedgerEvent[]): ReadonlySet<number> {
  const available = new Map<string, number>()
  for (const event of existing) if (event.kind === 'TRADE') available.set(tradeKey(event), (available.get(tradeKey(event)) ?? 0) + 1)
  const duplicates = new Set<number>()
  for (const trade of trades) {
    const left = available.get(tradeKey(trade)) ?? 0
    if (left > 0) {
      duplicates.add(trade.row)
      available.set(tradeKey(trade), left - 1)
    }
  }
  return duplicates
}

/** 32-bit FNV-1a, enough to tell apart trades on the same date and ticker. */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0
  return hash.toString(16).padStart(8, '0')
}

/**
 * Ledger events with ids taken from each trade's content, so the same file imported on two devices syncs without
 * doubling anything; identical rows get -2, -3… in file order, skipping ids already recorded (`taken`).
 */
export function toEvents(trades: readonly CsvTrade[], firstSequence: number, taken: ReadonlySet<string> = new Set()): TradeEvent[] {
  const seen = new Map<string, number>()
  return trades.map((trade, index) => {
    const base = `csv-${trade.date}-${trade.symbol}-${fnv1a(tradeKey(trade))}`
    let occurrence = seen.get(base) ?? 0
    let id: string
    do {
      occurrence++
      id = occurrence === 1 ? base : `${base}-${occurrence}`
    } while (taken.has(id))
    seen.set(base, occurrence)
    return {
      kind: 'TRADE',
      id,
      sequence: firstSequence + index,
      date: trade.date,
      symbol: trade.symbol,
      side: trade.side,
      quantity: trade.quantity,
      price: trade.price,
      fees: trade.fees,
    }
  })
}
