import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { TriangleAlert, WifiOff } from 'lucide-react'
import { BottomNav, DemoBanner, Sidebar, Toaster, TopBar } from '../components/nav'
import { Button, EmptyState, Skeleton } from '../components/ui'
import { OverviewPage } from '../features/overview/OverviewPage'
import { TradeSheet } from '../features/trade/TradeSheet'
import { useCloudSync } from '../features/account/useCloudSync'
import { usePwaUpdates } from './pwa'
import { useRoute, type Route } from './router'
import { AppProvider, useApp } from './state'

// Overview is the landing screen and stays in the main bundle; every other screen is its own chunk,
// fetched on first visit or ahead of time once the app is idle.
const screens = {
  holdings: () => import('../features/holdings/HoldingsPage'),
  activity: () => import('../features/activity/ActivityPage'),
  dividends: () => import('../features/dividends/DividendsPage'),
  importData: () => import('../features/import/ImportPage'),
  more: () => import('../features/more/MorePage'),
  cashflow: () => import('../features/cashflow/CashFlowPage'),
  networth: () => import('../features/networth/NetWorthPage'),
  report: () => import('../features/report/ReportPage'),
  rebalance: () => import('../features/rebalance/RebalancePage'),
  simulator: () => import('../features/simulator/SimulatorPage'),
  health: () => import('../features/health/HealthPage'),
  freedom: () => import('../features/freedom/FreedomPage'),
  account: () => import('../features/account/AccountPage'),
}
const HoldingsPage = lazy(() => screens.holdings().then((m) => ({ default: m.HoldingsPage })))
const ActivityPage = lazy(() => screens.activity().then((m) => ({ default: m.ActivityPage })))
const DividendsPage = lazy(() => screens.dividends().then((m) => ({ default: m.DividendsPage })))
const ImportPage = lazy(() => screens.importData().then((m) => ({ default: m.ImportPage })))
const MorePage = lazy(() => screens.more().then((m) => ({ default: m.MorePage })))
const CashFlowPage = lazy(() => screens.cashflow().then((m) => ({ default: m.CashFlowPage })))
const NetWorthPage = lazy(() => screens.networth().then((m) => ({ default: m.NetWorthPage })))
const ReportPage = lazy(() => screens.report().then((m) => ({ default: m.ReportPage })))
const RebalancePage = lazy(() => screens.rebalance().then((m) => ({ default: m.RebalancePage })))
const SimulatorPage = lazy(() => screens.simulator().then((m) => ({ default: m.SimulatorPage })))
const HealthPage = lazy(() => screens.health().then((m) => ({ default: m.HealthPage })))
const FreedomPage = lazy(() => screens.freedom().then((m) => ({ default: m.FreedomPage })))
const AccountPage = lazy(() => screens.account().then((m) => ({ default: m.AccountPage })))

/** A screen's code failed to download (e.g. first visit, then offline); storage was never touched. */
const isChunkError = (error: Error) => /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(error.message)

class ErrorBoundary extends Component<{ readonly children: ReactNode }, { readonly error: Error | null }> {
  override state: { readonly error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  override render() {
    if (this.state.error === null) return this.props.children
    if (isChunkError(this.state.error)) {
      return (
        <EmptyState
          icon={WifiOff}
          title="This screen couldn't load"
          actions={<Button variant="primary" onClick={() => window.location.reload()}>Reload IPON</Button>}
        >
          Check your connection, then reload. Your records are safe on this device.
        </EmptyState>
      )
    }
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
    case 'simulator':
      return <SimulatorPage />
    case 'health':
      return <HealthPage />
    case 'freedom':
      return <FreedomPage />
    case 'account':
      return <AccountPage />
  }
}

function Shell() {
  const route = useRoute()
  const { db, demo } = useApp()
  const main = useRef<HTMLElement>(null)
  usePwaUpdates()
  useCloudSync(db, demo)

  useEffect(() => {
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [route.name])

  useEffect(() => {
    const prefetch = () => Object.values(screens).forEach((load) => void load().catch(() => undefined))
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prefetch)
      return () => window.cancelIdleCallback(id)
    }
    const timer = window.setTimeout(prefetch, 2000)
    return () => window.clearTimeout(timer)
  }, [])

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
              <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
                <Page route={route} />
              </Suspense>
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
