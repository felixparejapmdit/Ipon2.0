// Test-only bridge to the legacy app: runs its own code from legacy/index.html, unmodified.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../../legacy/index.html', import.meta.url), 'utf8')
const script = source.slice(source.indexOf("'use strict';"), source.lastIndexOf('</script>'))

function section(start: string, end: string): string {
  const from = script.indexOf(start)
  const to = script.indexOf(end, from + start.length)
  if (from < 0 || to < 0) throw new Error(`Legacy source marker not found: ${start}`)
  return script.slice(from, to)
}

export interface LegacyTx {
  id: number
  sym: string
  d: string
  t: 'Buy' | 'Sell'
  p: number
  n: number
  a?: number
}

export interface LegacyRow {
  sym: string
  shares: number
  capital: number
  cost: number
  price: number
  value: number
  pl: number
}

export interface LegacyHoldings {
  rows: LegacyRow[]
  realized: number
}

const MATH = section('/* ── MATH', '/* ── CLOSED TRADES')

/** The legacy computeHoldings(), unmodified, applied to the given ledger and prices. */
export function legacyHoldings(txs: readonly LegacyTx[], prices: Readonly<Record<string, number>>): LegacyHoldings {
  const context: { inputTxs: unknown; inputPrices: unknown; output?: unknown } = {
    inputTxs: structuredClone(txs),
    inputPrices: { ...prices },
  }
  runInNewContext(`let txs = inputTxs, prices = inputPrices;\n${MATH}\noutput = computeHoldings();`, context)
  // The legacy function returns {rows, realized}; this test bridge trusts that documented shape.
  return context.output as LegacyHoldings
}

/** The legacy app's built-in demo trades, read from the legacy source at test time (never copied into tests). */
export function legacyDemoTrades(): LegacyTx[] {
  const context: { output?: unknown } = {}
  runInNewContext(section('const DEFAULT_DEMO_TXS', 'const DEFAULT_DEMO_PRICES').replace('const DEFAULT_DEMO_TXS', 'output'), context)
  return context.output as LegacyTx[]
}
