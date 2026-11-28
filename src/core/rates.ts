import type { IsoDate } from './dates'

/** How far a rate has been checked. Release requires qualified Philippine tax review (docs/08, docs/20). */
export type ReviewStatus = 'secondary-source' | 'pending-qualified-review'

export interface RatePeriod {
  readonly from: IsoDate
  /** Inclusive end date; omitted while the rate is still in force. */
  readonly to?: IsoDate
  /** Decimal fraction, e.g. "0.001" = 0.1%. */
  readonly rate: string
  readonly basis: string
  readonly source: string
  readonly reviewStatus: ReviewStatus
}

/** Stock transaction tax on sales of PSE-listed shares, as a fraction of the gross selling price. */
export const STOCK_TRANSACTION_TAX: readonly RatePeriod[] = [
  {
    from: '2018-01-01',
    to: '2025-06-30',
    rate: '0.006',
    basis: 'NIRC Sec. 127(A) as amended by RA 10963 (TRAIN)',
    source: 'Statute; not yet independently verified',
    reviewStatus: 'pending-qualified-review',
  },
  {
    from: '2025-07-01',
    rate: '0.001',
    basis: 'RA 12214 (Capital Markets Efficiency Promotion Act)',
    source: 'PwC PH Tax Alert No. 14 (2025); RA 12214 text on lawphil.net',
    reviewStatus: 'secondary-source',
  },
]

/**
 * Final tax on cash dividends from domestic corporations received by resident citizens and resident aliens.
 * Other taxpayer classes, treaty rates and REIT-specific rules differ and are not covered here.
 */
export const CASH_DIVIDEND_FINAL_TAX_RESIDENT_INDIVIDUAL: readonly RatePeriod[] = [
  {
    from: '2000-01-01',
    rate: '0.10',
    basis: 'NIRC Sec. 24(B)(2)',
    source: 'Statute; not yet independently verified',
    reviewStatus: 'pending-qualified-review',
  },
]

/** The period in force on a date, or null when none covers it; callers must then use actual amounts. */
export function rateOn(periods: readonly RatePeriod[], date: IsoDate): RatePeriod | null {
  return periods.find((p) => p.from <= date && (p.to === undefined || date <= p.to)) ?? null
}
