import { describe, expect, it } from 'vitest'
import { averageCost, breakEvenPrice, capitalForIncome, dividendPayout, dividendYield, incomeFromCapital, reitIncome, roundTrip, tradeFees, type BrokerTerms } from '../../src/core/calculations/calculators'

// Fictional trades. The first two cases are the worked examples on COL Financial's published fee page (2025-07-10).
const ONLINE: BrokerTerms = { commissionRate: '0.0025', minimumCommission: '0' }
const WITH_MINIMUM: BrokerTerms = { commissionRate: '0.0025', minimumCommission: '20' }
const TODAY = '2026-11-29'
const fixed = (value: { toFixed: (dp: number) => string } | null | undefined, dp = 2) => value?.toFixed(dp)

describe('tradeFees', () => {
  it('matches the broker’s worked buy example: 20,000 shares at ₱5.00 cost ₱295.00 in charges', () => {
    const fees = tradeFees({ side: 'BUY', shares: '20000', price: '5', broker: ONLINE, date: TODAY })
    expect([fees?.gross, fees?.commission, fees?.vat, fees?.pseFee, fees?.sccpFee, fees?.salesTax, fees?.total, fees?.net].map((v) => fixed(v))).toEqual(
      ['100000.00', '250.00', '30.00', '5.00', '10.00', '0.00', '295.00', '100295.00'],
    )
  })

  it('matches the broker’s worked sell example: 20,000 shares at ₱5.20 cost ₱410.80 including ₱104.00 sales tax', () => {
    const fees = tradeFees({ side: 'SELL', shares: '20000', price: '5.20', broker: ONLINE, date: TODAY })
    expect([fees?.commission, fees?.vat, fees?.pseFee, fees?.sccpFee, fees?.salesTax, fees?.total, fees?.net].map((v) => fixed(v))).toEqual(
      ['260.00', '31.20', '5.20', '10.40', '104.00', '410.80', '103589.20'],
    )
  })

  it('charges the broker’s minimum commission on small trades', () => {
    const fees = tradeFees({ side: 'BUY', shares: '10', price: '50', broker: WITH_MINIMUM, date: TODAY })
    expect([fees?.commission, fees?.vat, fees?.total].map((v) => fixed(v, 3))).toEqual(['20.000', '2.400', '22.475'])
  })

  it('gives no answer for a date its checked rates do not cover, or for unusable input', () => {
    expect(tradeFees({ side: 'SELL', shares: '100', price: '5', broker: ONLINE, date: '2020-01-02' })).toBeNull()
    expect(tradeFees({ side: 'BUY', shares: 'abc', price: '5', broker: ONLINE, date: TODAY })).toBeNull()
    expect(tradeFees({ side: 'BUY', shares: '-5', price: '5', broker: ONLINE, date: TODAY })).toBeNull()
  })
})

describe('roundTrip', () => {
  it('nets both sides’ charges into the profit and return', () => {
    const result = roundTrip({ shares: '20000', buyPrice: '5', sellPrice: '5.20', broker: ONLINE, date: TODAY })
    expect(fixed(result?.profit)).toBe('3294.20')
    expect(fixed(result?.returnRate, 6)).toBe('0.032845')
  })
})

describe('breakEvenPrice', () => {
  it('finds the selling price whose proceeds after charges repay the whole cost', () => {
    const result = breakEvenPrice({ shares: '20000', buyPrice: '5', broker: ONLINE, date: TODAY })
    expect(fixed(result?.totalCost)).toBe('100295.00')
    expect(fixed(result?.price, 4)).toBe('5.0346')
    const check = tradeFees({ side: 'SELL', shares: '20000', price: result?.price ?? '0', broker: ONLINE, date: TODAY })
    expect(fixed(check?.net, 8)).toBe('100295.00000000')
  })

  it('accounts for a minimum commission on the sale', () => {
    const result = breakEvenPrice({ shares: '10', buyPrice: '50', broker: WITH_MINIMUM, date: TODAY })
    const check = tradeFees({ side: 'SELL', shares: '10', price: result?.price ?? '0', broker: WITH_MINIMUM, date: TODAY })
    expect(fixed(check?.commission)).toBe('20.00')
    expect(fixed(check?.net, 8)).toBe(fixed(result?.totalCost, 8))
  })
})

describe('averageCost', () => {
  it('spreads every lot’s cost and charges over all shares', () => {
    const result = averageCost([
      { shares: '100', price: '10', fees: '20' },
      { shares: '200', price: '8', fees: '20' },
    ])
    expect([result?.shares, result?.totalCost, result?.average].map((v) => fixed(v))).toEqual(['300.00', '2640.00', '8.80'])
  })

  it('gives no answer without shares', () => {
    expect(averageCost([])).toBeNull()
    expect(averageCost([{ shares: '0', price: '10', fees: '0' }])).toBeNull()
  })
})

describe('dividends and income', () => {
  it('splits a cash dividend into gross, final tax and net', () => {
    const result = dividendPayout({ shares: '1000', perShare: '1.50', taxRate: '0.10' })
    expect([result?.gross, result?.tax, result?.net].map((v) => fixed(v))).toEqual(['1500.00', '150.00', '1350.00'])
  })

  it('gives the yield of a yearly dividend at a price', () => {
    expect(fixed(dividendYield({ annualPerShare: '6', price: '120' }), 4)).toBe('0.0500')
    expect(dividendYield({ annualPerShare: '6', price: '0' })).toBeNull()
  })

  it('finds the capital a monthly income needs and the income a capital gives, after tax', () => {
    expect(fixed(capitalForIncome({ monthly: '20000', yieldRate: '0.05', taxRate: '0.10' }))).toBe('5333333.33')
    expect(capitalForIncome({ monthly: '20000', yieldRate: '0', taxRate: '0.10' })).toBeNull()
    const income = incomeFromCapital({ capital: '1000000', yieldRate: '0.05', taxRate: '0.10' })
    expect([income?.annualGross, income?.annualNet, income?.monthlyNet].map((v) => fixed(v))).toEqual(['50000.00', '45000.00', '3750.00'])
  })

  it('buys the most whole REIT shares an amount covers after charges and projects their dividends', () => {
    const result = reitIncome({ amount: '100000', price: '2.50', annualPerShare: '0.18', taxRate: '0.10', broker: ONLINE, date: TODAY })
    expect(result?.shares.toFixed(0)).toBe('39882')
    expect([result?.cost, result?.annualGross, result?.annualNet, result?.monthlyNet].map((v) => fixed(v))).toEqual(['99999.13', '7178.76', '6460.88', '538.41'])
    expect(fixed(result?.yieldOnPrice, 4)).toBe('0.0720')
    expect(reitIncome({ amount: '1', price: '2.50', annualPerShare: '0.18', taxRate: '0.10', broker: ONLINE, date: TODAY })?.shares.toFixed(0)).toBe('0')
  })
})
