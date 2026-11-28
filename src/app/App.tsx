import { Component, useEffect, useRef, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { BottomNav, DemoBanner, Sidebar, Toaster, TopBar } from '../components/nav'
import { Button, EmptyState } from '../components/ui'
import { ActivityPage } from '../features/activity/ActivityPage'
import { CashFlowPage } from '../features/cashflow/CashFlowPage'
import { NetWorthPage } from '../features/networth/NetWorthPage'
import { RebalancePage } from '../features/rebalance/RebalancePage'
import { ReportPage } from '../features/report/ReportPage'
import { DividendsPage } from '../features/dividends/DividendsPage'
import { HoldingsPage } from '../features/holdings/HoldingsPage'
import { ImportPage } from '../features/import/ImportPage'
import { MorePage } from '../features/more/MorePage'
import { OverviewPage } from '../features/overview/OverviewPage'
import { TradeSheet } from '../features/trade/TradeSheet'
import { usePwaUpdates } from './pwa'
import { useRoute, type Route } from './router'
import { AppProvider, useApp } from './state'

class ErrorBoundary extends Component<{ readonly children: ReactNode }, { readonly error: Error | null }> {
  override state: { readonly error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  override render() {
    if (this.state.error === null) return this.props.children
    return (
      <EmptyState
        icon={TriangleAlert}
        title="IPON couldn't open your data"
        actions={<Button variant="primary" onClick={() => window.location.reload()}>Reload IPON</Button>}
      >
        Your browser may be blocking on-device storage (for example in a private window). Nothing was changed. Details: {this.state.error.message}
      </EmptyState>
    )
  }
}

function Page({ route }: { readonly route: Route }) {
  switch (route.name) {
    case 'overview':
      return <OverviewPage />
    case 'holdings':
      return <HoldingsPage symbol={route.symbol} />
    case 'activity':
      return <ActivityPage />
    case 'dividends':
      return <DividendsPage />
    case 'import':
      return <ImportPage />
    case 'more':
      return <MorePage />
    case 'cashflow':
      return <CashFlowPage />
    case 'networth':
      return <NetWorthPage />
    case 'report':
      return <ReportPage />
    case 'rebalance':
      return <RebalancePage />
  }
}

function Shell() {
  const route = useRoute()
  const { demo } = useApp()
  const main = useRef<HTMLElement>(null)
  usePwaUpdates()

  useEffect(() => {
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [route.name])

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <button
        type="button"
        onClick={() => main.current?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold"
      >
        Skip to content
      </button>
      <div className="lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
        <Sidebar route={route} />
        <div className="min-w-0">
          <TopBar />
          {demo && <DemoBanner />}
          <main
            id="main"
            ref={main}
            tabIndex={-1}
            className="mx-auto w-full max-w-[1120px] px-4 pb-32 pt-5 outline-none sm:px-6 lg:px-10 lg:pb-16 lg:pt-10"
          >
            <ErrorBoundary>
              <Page route={route} />
            </ErrorBoundary>
          </main>
        </div>
      </div>
      <BottomNav route={route} />
      <TradeSheet />
      <Toaster />
    </div>
  )
}

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
