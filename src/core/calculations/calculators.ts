import type Decimal from 'decimal.js'
import type { IsoDate } from '../dates'
import { D, ZERO, parseDecimal, type DecimalInput } from '../decimal'
import { PSE_TRANSACTION_FEE, SCCP_CLEARING_FEE, STOCK_TRANSACTION_TAX, VAT_ON_COMMISSION, rateOn, type RatePeriod } from '../rates'

/** What a broker charges: commission as a fraction of the gross amount, and its minimum per trade (zero when none). */
export interface BrokerTerms {
  readonly commissionRate: DecimalInput
  readonly minimumCommission: DecimalInput
}

/** 0.25% with no minimum, the online commission on COL Financial's published schedule (2025-07-10). Every broker sets its own. */
export const COMMON_ONLINE_BROKER: BrokerTerms = { commissionRate: '0.0025', minimumCommission: '0' }

export interface ChargeRates {
  readonly vat: RatePeriod
  readonly pse: RatePeriod
  readonly sccp: RatePeriod
  readonly salesTax: RatePeriod
}

export interface FeeBreakdown {
  readonly gross: Decimal
  readonly commission: Decimal
  readonly vat: Decimal
  readonly pseFee: Decimal
  readonly sccpFee: Decimal
  /** Stock transaction tax, on sells only. */
  readonly salesTax: Decimal
  readonly total: Decimal
  /** What a buy costs in all, or what a sale brings in after charges. */
  readonly net: Decimal
}

/** The charge rates in force on a date, or null when a checked rate does not cover it. */
export function chargeRates(date: IsoDate): ChargeRates | null {
  const vat = rateOn(VAT_ON_COMMISSION, date)
  const pse = rateOn(PSE_TRANSACTION_FEE, date)
  const sccp = rateOn(SCCP_CLEARING_FEE, date)
  const salesTax = rateOn(STOCK_TRANSACTION_TAX, date)
  return vat !== null && pse !== null && sccp !== null && salesTax !== null ? { vat, pse, sccp, salesTax } : null
}

const nonNegative = (value: DecimalInput): Decimal | null => {
  const parsed = parseDecimal(value)
  return parsed === null || parsed.isNegative() ? null : parsed
}
const positive = (value: DecimalInput): Decimal | null => {
  const parsed = nonNegative(value)
  return parsed === null || parsed.isZero() ? null : parsed
}
/** A rate between 0 and 1 inclusive. */
const fraction = (value: DecimalInput): Decimal | null => {
  const parsed = nonNegative(value)
  return parsed === null || parsed.gt(1) ? null : parsed
}

interface Terms {
  readonly rate: Decimal
  readonly minimum: Decimal
}
function terms(broker: BrokerTerms): Terms | null {
  const rate = nonNegative(broker.commissionRate)
  const minimum = nonNegative(broker.minimumCommission)
  return rate === null || minimum === null || rate.gte(1) ? null : { rate, minimum }
}

function charges(side: 'BUY' | 'SELL', gross: Decimal, broker: Terms, rates: ChargeRates): FeeBreakdown {
  const commission = gross.isZero() ? ZERO : D.max(gross.times(broker.rate), broker.minimum)
  const vat = commission.times(rates.vat.rate)
  const pseFee = gross.times(rates.pse.rate)
  const sccpFee = gross.times(rates.sccp.rate)
  const salesTax = side === 'SELL' ? gross.times(rates.salesTax.rate) : ZERO
  const total = commission.plus(vat).plus(pseFee).plus(sccpFee).plus(salesTax)
  return { gross, commission, vat, pseFee, sccpFee, salesTax, total, net: side === 'BUY' ? gross.plus(total) : gross.minus(total) }
}

interface TradeInput {
  readonly shares: DecimalInput
  readonly broker: BrokerTerms
  readonly date: IsoDate
}

/**
 * Every charge on one trade. Amounts are exact; brokers round each charge to centavos, so a confirmation
 * can differ by a few centavos. Null when an input is unusable or a rate is not known for the date.
 */
export function tradeFees(input: TradeInput & { readonly side: 'BUY' | 'SELL'; readonly price: DecimalInput }): FeeBreakdown | null {
  const shares = nonNegative(input.shares)
  const price = nonNegative(input.price)
  const broker = terms(input.broker)
  const rates = chargeRates(input.date)
  if (shares === null || price === null || broker === null || rates === null) return null
  return charges(input.side, shares.times(price), broker, rates)
}

/** Buying and later selling the same shares: profit after both sides' charges, and return on the whole cost. */
export function roundTrip(input: TradeInput & { readonly buyPrice: DecimalInput; readonly sellPrice: DecimalInput }) {
  const buy = tradeFees({ ...input, side: 'BUY', price: input.buyPrice })
  const sell = tradeFees({ ...input, side: 'SELL', price: input.sellPrice })
  if (buy === null || sell === null) return null
  const profit = sell.net.minus(buy.net)
  return { buy, sell, profit, returnRate: buy.net.isZero() ? null : profit.div(buy.net) }
}

/**
 * The selling price at which proceeds after charges repay the whole cost of a buy. Proceeds rise with the price, so
 * the answer is in the proportional-commission range when that range reaches the cost, else where the minimum applies.
 */
export function breakEvenPrice(input: TradeInput & { readonly buyPrice: DecimalInput }) {
  const buy = tradeFees({ ...input, side: 'BUY', price: input.buyPrice })
  const shares = positive(input.shares)
  const broker = terms(input.broker)
  const rates = chargeRates(input.date)
  if (buy === null || shares === null || broker === null || rates === null) return null
  const withVat = new D(1).plus(rates.vat.rate)
  const keep = new D(1).minus(rates.pse.rate).minus(rates.sccp.rate).minus(rates.salesTax.rate)
  const proportional = keep.minus(broker.rate.times(withVat))
  if (!proportional.isPositive() || proportional.isZero()) return null
  let gross = buy.net.div(proportional)
  if (gross.times(broker.rate).lt(broker.minimum)) gross = buy.net.plus(broker.minimum.times(withVat)).div(keep)
  return { totalCost: buy.net, price: gross.div(shares), sell: charges('SELL', gross, broker, rates) }
}

/** Average cost per share across lots, with each lot's charges added to its cost. */
export function averageCost(lots: readonly { readonly shares: DecimalInput; readonly price: DecimalInput; readonly fees: DecimalInput }[]) {
  let shares = ZERO
  let totalCost = ZERO
  for (const lot of lots) {
    const lotShares = nonNegative(lot.shares)
    const price = nonNegative(lot.price)
    const fees = nonNegative(lot.fees)
    if (lotShares === null || price === null || fees === null) return null
    shares = shares.plus(lotShares)
    totalCost = totalCost.plus(lotShares.times(price)).plus(fees)
  }
  return shares.isZero() ? null : { shares, totalCost, average: totalCost.div(shares) }
}

/** A cash dividend before and after its final tax. */
export function dividendPayout(input: { readonly shares: DecimalInput; readonly perShare: DecimalInput; readonly taxRate: DecimalInput }) {
  const shares = nonNegative(input.shares)
  const perShare = nonNegative(input.perShare)
  const taxRate = fraction(input.taxRate)
  if (shares === null || perShare === null || taxRate === null) return null
  const gross = shares.times(perShare)
  const tax = gross.times(taxRate)
  return { gross, tax, net: gross.minus(tax) }
}

/** Yearly dividends per share as a fraction of the price. */
export function dividendYield(input: { readonly annualPerShare: DecimalInput; readonly price: DecimalInput }): Decimal | null {
  const perShare = nonNegative(input.annualPerShare)
  const price = positive(input.price)
  return perShare === null || price === null ? null : perShare.div(price)
}

/** Capital needed for a monthly income after the dividends' final tax (same formula as the Freedom Journey, D-026). */
export function capitalForIncome(input: { readonly monthly: DecimalInput; readonly yieldRate: DecimalInput; readonly taxRate: DecimalInput }): Decimal | null {
  const monthly = nonNegative(input.monthly)
  const yieldRate = nonNegative(input.yieldRate)
  const taxRate = fraction(input.taxRate)
  if (monthly === null || yieldRate === null || taxRate === null) return null
  const netYield = yieldRate.times(new D(1).minus(taxRate))
  return netYield.isZero() ? null : monthly.times(12).div(netYield)
}

/** Yearly and average monthly dividend income from a capital at a yield, after the final tax. */
export function incomeFromCapital(input: { readonly capital: DecimalInput; readonly yieldRate: DecimalInput; readonly taxRate: DecimalInput }) {
  const capital = nonNegative(input.capital)
  const yieldRate = nonNegative(input.yieldRate)
  const taxRate = fraction(input.taxRate)
  if (capital === null || yieldRate === null || taxRate === null) return null
  const annualGross = capital.times(yieldRate)
  const annualNet = annualGross.times(new D(1).minus(taxRate))
  return { annualGross, annualNet, monthlyNet: annualNet.div(12) }
}

/**
 * The most whole REIT shares an amount buys after charges, and their yearly dividends after tax at a stated
 * yearly dividend per share. Board-lot rounding is not applied (the lot table is unconfirmed, D-037).
 */
export function reitIncome(input: Omit<TradeInput, 'shares'> & { readonly amount: DecimalInput; readonly price: DecimalInput; readonly annualPerShare: DecimalInput; readonly taxRate: DecimalInput }) {
  const amount = nonNegative(input.amount)
  const price = positive(input.price)
  const perShare = nonNegative(input.annualPerShare)
  const taxRate = fraction(input.taxRate)
  const broker = terms(input.broker)
  const rates = chargeRates(input.date)
  if (amount === null || price === null || perShare === null || taxRate === null || broker === null || rates === null) return null
  const withVat = new D(1).plus(rates.vat.rate)
  const exchange = new D(rates.pse.rate).plus(rates.sccp.rate)
  let shares = amount.div(price.times(new D(1).plus(exchange).plus(broker.rate.times(withVat)))).floor()
  if (shares.times(price).times(broker.rate).lt(broker.minimum)) shares = D.max(ZERO, amount.minus(broker.minimum.times(withVat)).div(price.times(new D(1).plus(exchange))).floor())
  // The estimates above can overshoot by a share when a charge crosses its rounding edge.
  while (shares.isPositive() && !shares.isZero() && charges('BUY', shares.times(price), broker, rates).net.gt(amount)) shares = shares.minus(1)
  const cost = charges('BUY', shares.times(price), broker, rates).net
  const annualGross = shares.times(perShare)
  const annualNet = annualGross.times(new D(1).minus(taxRate))
  return { shares, cost, annualGross, annualNet, monthlyNet: annualNet.div(12), yieldOnPrice: perShare.div(price), yieldOnCost: cost.isZero() ? null : annualNet.div(cost) }
}
