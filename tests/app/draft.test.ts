import { describe, expect, it } from 'vitest'
import type { LedgerEvent } from '../../src/core/calculations/ledger'
import { checkTradeDraft, type TradeDraft } from '../../src/features/trade/draft'

const existing: LedgerEvent[] = [
  { kind: 'TRADE', id: 'a', side: 'BUY', symbol: 'XBNK', date: '2025-01-10', quantity: '100', price: '100', fees: '10', sequence: 1 },
  { kind: 'TRADE', id: 'b', side: 'SELL', symbol: 'XBNK', date: '2025-06-10', quantity: '60', price: '120', fees: '0', sequence: 2 },
]
const context = { events: existing, today: '2026-11-28', id: 'new', sequence: 3 }
const draft = (overrides: Partial<TradeDraft>): TradeDraft => ({
  side: 'BUY', symbol: 'XBNK', date: '2026-11-27', quantity: '10', price: '110', fees: '', ...overrides,
})

describe('checkTradeDraft', () => {
  it('accepts a valid buy and previews the new average cost', () => {
    const check = checkTradeDraft(draft({ symbol: ' xbnk ', fees: '5' }), context)
    expect(check.errors).toEqual({})
    expect(check.event).toMatchObject({ kind: 'TRADE', id: 'new', sequence: 3, side: 'BUY', symbol: 'XBNK', quantity: '10', price: '110', fees: '5' })
    expect(check.preview?.gross.toString()).toBe('1100')
    expect(check.preview?.total.toString()).toBe('1105')
    // Held before: 40 shares at basis 4004 (avg 100.10); after: 50 shares at 4004 + 1100 + 5 = 5109.
    expect(check.preview?.averageBefore?.toFixed(2)).toBe('100.10')
    expect(check.preview?.averageAfter?.toFixed(2)).toBe('102.18')
  })

  it('previews the realized gain of a sell', () => {
    const check = checkTradeDraft(draft({ side: 'SELL', quantity: '40', price: '130', fees: '20' }), context)
    expect(check.errors).toEqual({})
    expect(check.preview?.total.toString()).toBe('5180')
    // Full liquidation of 40 shares: net 5180 − basis 4004.
    expect(check.preview?.realized?.toString()).toBe('1176')
  })

  it('blocks selling more than you hold on that date', () => {
    const check = checkTradeDraft(draft({ side: 'SELL', quantity: '41' }), context)
    expect(check.event).toBeNull()
    expect(check.errors.form).toMatch(/hold 40 XBNK/)
  })

  it('blocks a back-dated sell that would break a later sale', () => {
    const check = checkTradeDraft(draft({ side: 'SELL', date: '2025-03-01', quantity: '50' }), context)
    expect(check.event).toBeNull()
    expect(check.errors.form).toMatch(/later sale/i)
  })

  it.each([
    ['symbol', { symbol: 'AB-C' }],
    ['symbol', { symbol: '' }],
    ['date', { date: '2026-11-29' }],
    ['date', { date: '' }],
    ['quantity', { quantity: '1.5' }],
    ['quantity', { quantity: '0' }],
    ['price', { price: '0' }],
    ['price', { price: 'abc' }],
    ['fees', { fees: '-1' }],
  ] as const)('reports a %s problem next to the field', (field, overrides) => {
    const check = checkTradeDraft(draft(overrides), context)
    expect(check.event).toBeNull()
    expect(check.errors[field]).toBeTypeOf('string')
  })
})
