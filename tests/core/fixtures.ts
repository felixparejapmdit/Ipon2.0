// Fictional ledger builders for engine tests. Tickers are invented; never use real portfolios here.
import type { LedgerEvent, ShareAdjustmentEvent, TradeSide } from '../../src/core/calculations/ledger'

let counter = 0
const next = (): number => (counter += 1)

interface EventOverrides {
  id?: string
  sequence?: number
}

export function trade(
  side: TradeSide,
  symbol: string,
  date: string,
  quantity: string,
  price: string,
  fees = '0',
  overrides: EventOverrides = {},
): LedgerEvent {
  const n = next()
  return { kind: 'TRADE', id: overrides.id ?? `t${n}`, sequence: overrides.sequence ?? n, symbol, side, date, quantity, price, fees }
}

export function adjust(
  symbol: string,
  date: string,
  numerator: string,
  denominator: string,
  reason: ShareAdjustmentEvent['reason'] = 'SPLIT',
): LedgerEvent {
  const n = next()
  return { kind: 'SHARE_ADJUSTMENT', id: `a${n}`, sequence: n, symbol, date, reason, numerator, denominator }
}

export function rename(symbol: string, date: string, newSymbol: string): LedgerEvent {
  const n = next()
  return { kind: 'SYMBOL_CHANGE', id: `r${n}`, sequence: n, symbol, date, newSymbol }
}

/** docs/08 fixture: Buy 100 @ 10 with fee 10, then Sell 40 @ 12 with fee 5. */
export const docs08Trades = (): LedgerEvent[] => [
  trade('BUY', 'FIX', '2026-01-05', '100', '10', '10'),
  trade('SELL', 'FIX', '2026-02-05', '40', '12', '5'),
]
