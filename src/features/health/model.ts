import type { DividendIncome } from '../../core/calculations/dividendIncome'
import { scorePortfolioHealth, type HealthCheckName, type HealthScore } from '../../core/calculations/health'
import type { PortfolioData } from '../../data/repository'
import type { PortfolioView } from '../portfolio/model'

/** The Health Score from the portfolio, shared by the Health screen and the Overview card so both show the same score. */
export function portfolioHealth(view: PortfolioView, data: Pick<PortfolioData, 'dividendEvents' | 'targets'>, income: DividendIncome): HealthScore {
  // Market value when every holding is priced, else amounts invested (D-025).
  const byMarket = view.totals.coverage.complete
  return scorePortfolioHealth({
    holdings: view.holdings.map((h) => ({ symbol: h.symbol, sector: h.sector, value: byMarket && h.marketValue !== null ? h.marketValue : h.costBasis })),
    monthsWithIncome: data.dividendEvents.length === 0 ? null : income.last12Months.filter((m) => m.received.gt(0)).length,
    targets: data.targets,
  })
}

export const HEALTH_TITLES: Record<HealthCheckName, string> = {
  concentration: 'Largest holding',
  sector: 'Sector spread',
  income: 'Income consistency',
  drift: 'Distance from your targets',
}

export function healthBand(score: number): { readonly label: string; readonly tone: 'gain' | 'gold' | 'warn' | 'loss' } {
  if (score >= 80) return { label: 'Strong', tone: 'gain' }
  if (score >= 60) return { label: 'Fair', tone: 'gold' }
  if (score >= 40) return { label: 'Needs attention', tone: 'warn' }
  return { label: 'Weak', tone: 'loss' }
}
