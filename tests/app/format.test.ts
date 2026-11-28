import { describe, expect, it } from 'vitest'
import { D } from '../../src/core/decimal'
import { formatDate, formatPercent, formatPeso, formatRate, formatShares, MINUS } from '../../src/lib/format'

describe('formatPeso', () => {
  it.each([
    ['1234.5', {}, '₱1,234.50'],
    ['0', { signed: true }, '₱0.00'],
    ['1234.5', { signed: true }, '+₱1,234.50'],
    ['-1234.5', {}, `${MINUS}₱1,234.50`],
    ['0.005', {}, '₱0.01'],
    ['-0.004', { signed: true }, '₱0.00'],
  ])('%s %j → %s', (value, options, expected) => {
    expect(formatPeso(new D(value), options)).toBe(expected)
  })
})

describe('formatPercent', () => {
  it('formats a fraction as a percentage with sign when asked', () => {
    expect(formatPercent(new D('0.0891'))).toBe('8.91%')
    expect(formatPercent(new D('0.0891'), { signed: true })).toBe('+8.91%')
    expect(formatPercent(new D('-0.032'), { signed: true })).toBe(`${MINUS}3.20%`)
  })
})

describe('formatRate', () => {
  it('shows a fee or tax rate as written, never rounding it away', () => {
    expect([new D('0.00005'), new D('0.0001'), new D('0.001'), new D('0.12'), new D('0.0025')].map(formatRate)).toEqual(['0.005%', '0.01%', '0.1%', '12%', '0.25%'])
  })
})

describe('formatShares and formatDate', () => {
  it('groups share counts and prints calendar dates without time-zone shifts', () => {
    expect(formatShares(new D('1500'))).toBe('1,500')
    expect(formatShares(new D('1.5'))).toBe('1.5')
    expect(formatDate('2026-11-28')).toBe('Nov 28, 2026')
    expect(formatDate('2026-01-01')).toBe('Jan 1, 2026')
  })
})
