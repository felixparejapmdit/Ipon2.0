import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { useApp } from '../../app/state'
import { readPortfolio, type PortfolioData } from '../../data/repository'
import { buildPortfolioView, type PortfolioView } from './model'

export interface PortfolioState {
  /** undefined while the on-device database is loading */
  readonly data: PortfolioData | undefined
  readonly view: PortfolioView | undefined
}

/** Live portfolio from IndexedDB, recalculated by the engine whenever records change. */
export function usePortfolio(): PortfolioState {
  const { db } = useApp()
  const data = useLiveQuery(() => readPortfolio(db), [db])
  const view = useMemo(() => (data === undefined ? undefined : buildPortfolioView(data)), [data])
  return { data, view }
}
