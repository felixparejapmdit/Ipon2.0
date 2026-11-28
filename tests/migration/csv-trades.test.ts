import { describe, expect, it } from 'vitest'
import { findDuplicates, guessColumns, guessDateOrder, parseCsv, readTrades, toEvents } from '../../src/core/migration/csvTrades'

// Fictional trades only.
const TODAY = '2026-11-29'

describe('parseCsv', () => {
  it('reads quoted cells, escaped quotes, CRLF, a byte-order mark and blank lines', () => {
    const table = parseCsv('﻿Date,Note,Price\r\n2025-02-13,"Bought, ""first"" lot",1,250.50\r\n\r\n2025-03-01,plain,9\r\n')
    expect(table.headers).toEqual(['Date', 'Note', 'Price'])
    expect(table.rows).toEqual([
      ['2025-02-13', 'Bought, "first" lot', '1', '250.50'],
      ['2025-03-01', 'plain', '9'],
    ])
  })

  it('detects semicolon and tab delimiters from the header', () => {
    expect(parseCsv('Date;Ticker\n2025-01-02;XBNK').rows).toEqual([['2025-01-02', 'XBNK']])
    expect(parseCsv('Date\tTicker\n2025-01-02\tXBNK').rows).toEqual([['2025-01-02', 'XBNK']])
  })
})

describe('guessColumns and guessDateOrder', () => {
  it('matches common header names, in English and as brokers label them', () => {
    expect(guessColumns(['Trade Date', 'Action', 'Stock Code', 'No. of Shares', 'Price', 'Total Charges'])).toEqual({ date: 0, side: 1, symbol: 2, quantity: 3, price: 4, fees: 5 })
    expect(guessColumns(['ticker', 'qty', 'buy/sell', 'date', 'price per share'])).toEqual({ symbol: 0, quantity: 1, side: 2, date: 3, price: 4 })
  })

  it('works out the date order when the values show it, and says so when they do not', () => {
    expect(guessDateOrder(['2025-02-13'])).toBe('YMD')
    expect(guessDateOrder(['02/13/2025', '03/01/2025'])).toBe('MDY')
    expect(guessDateOrder(['13/02/2025'])).toBe('DMY')
    expect(guessDateOrder(['02/03/2025', '04/05/2025'])).toBeNull()
  })
})

describe('readTrades', () => {
  const columns = { date: 0, side: 1, symbol: 2, quantity: 3, price: 4, fees: 5 }

  it('turns valid rows into trades and explains each problem with its row number', () => {
    const table = parseCsv(
      [
        'Date,Side,Ticker,Shares,Price,Fees',
        '02/13/2025,Bought,xbnk,"1,000",₱25.50,"64.03"',
        '13-Feb-2025,S,XBNK,500,P27,',
        '02/14/2025,Hold,XBNK,100,25,0',
        '02/14/2025,Buy,X BNK,100,25,0',
        '02/14/2025,Buy,XBNK,10.5,25,0',
        '02/14/2025,Buy,XBNK,100,-1,0',
        '12/01/2026,Buy,XBNK,100,25,0',
        '02/30/2025,Buy,XBNK,100,25,0',
      ].join('\n'),
    )
    const { trades, problems } = readTrades(table, columns, 'MDY', TODAY)
    expect(trades).toEqual([
      { row: 2, date: '2025-02-13', side: 'BUY', symbol: 'XBNK', quantity: '1000', price: '25.5', fees: '64.03' },
      { row: 3, date: '2025-02-13', side: 'SELL', symbol: 'XBNK', quantity: '500', price: '27', fees: '0' },
    ])
    expect(problems.map((p) => [p.row, p.message])).toEqual([
      [4, 'Buy or sell not recognized: “Hold”.'],
      [5, 'Ticker not recognized: “X BNK”.'],
      [6, 'Shares must be a whole number above zero.'],
      [7, 'Price must be a number above zero.'],
      [8, 'The date is after today.'],
      [9, 'Date not recognized: “02/30/2025”.'],
    ])
  })
})

describe('duplicates and events', () => {
  const trade = (row: number, price = '25') => ({ row, date: '2025-02-13', side: 'BUY' as const, symbol: 'XBNK', quantity: '1000', price, fees: '0' })

  it('skips only as many identical rows as are already recorded', () => {
    const existing = [{ kind: 'TRADE' as const, id: 'e1', sequence: 1, date: '2025-02-13', side: 'BUY' as const, symbol: 'XBNK', quantity: '1000', price: '25.00', fees: '0' }]
    expect([...findDuplicates([trade(2), trade(3), trade(4, '26')], existing)]).toEqual([2])
  })

  it('gives the same trades the same ids on every device, with sequences after the existing ones', () => {
    const events = toEvents([trade(2), trade(3)], 41)
    expect(events.map((e) => [e.sequence, e.id.startsWith('csv-2025-02-13-XBNK-')])).toEqual([
      [41, true],
      [42, true],
    ])
    expect(events[0]?.id).not.toBe(events[1]?.id)
    expect(toEvents([trade(2), trade(3)], 7).map((e) => e.id)).toEqual(events.map((e) => e.id))
  })

  it('never reuses an id already recorded, so a second identical fill imports beside the first', () => {
    const [first] = toEvents([trade(2)], 1)
    const [second] = toEvents([trade(3)], 2, new Set([first?.id ?? '']))
    expect(second?.id).toBe(`${first?.id}-2`)
  })
})
