import { BriefcaseBusiness, Cloud, Eye, EyeOff, FileText, FlaskConical, HandCoins, HeartPulse, History, Landmark, LayoutDashboard, LayoutGrid, Plus, Scale, Settings2, Target, Upload, Wallet, X, type LucideIcon } from 'lucide-react'
import { href, type Route } from '../app/router'
import { useApp } from '../app/state'
import { Button, IconButton, cn } from './ui'

export function Logo({ compact = false }: { readonly compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg aria-hidden="true" viewBox="0 0 64 64" className={compact ? 'size-7' : 'size-8'}>
        <rect width="64" height="64" rx="15" fill="#0a0e1a" />
        <circle cx="32" cy="32" r="19" fill="none" stroke="#f0b429" strokeWidth="3.5" />
        <rect x="22" y="33" width="5.5" height="9" rx="2.5" fill="#f0b429" />
        <rect x="29.25" y="28" width="5.5" height="14" rx="2.5" fill="#f0b429" />
        <rect x="36.5" y="22.5" width="5.5" height="19.5" rx="2.5" fill="#f0b429" />
      </svg>
      <span className="font-wide text-[17px] font-bold tracking-[0.12em]">IPON</span>
    </span>
  )
}

interface NavItem {
  readonly name: Route['name']
  readonly label: string
  readonly href: string
  readonly icon: LucideIcon
}

const PORTFOLIO: readonly NavItem[] = [
  { name: 'overview', label: 'Overview', href: href.overview, icon: LayoutDashboard },
  { name: 'holdings', label: 'Holdings', href: href.holdings, icon: BriefcaseBusiness },
  { name: 'activity', label: 'Activity', href: href.activity, icon: History },
  { name: 'dividends', label: 'Dividends', href: href.dividends, icon: HandCoins },
  { name: 'health', label: 'Health', href: href.health, icon: HeartPulse },
  { name: 'rebalance', label: 'Rebalance', href: href.rebalance, icon: Scale },
  { name: 'simulator', label: 'What-if', href: href.simulator, icon: FlaskConical },
]
const MONEY: readonly NavItem[] = [
  { name: 'cashflow', label: 'Cash flow', href: href.cashflow, icon: Wallet },
  { name: 'networth', label: 'Net worth', href: href.networth, icon: Landmark },
  { name: 'freedom', label: 'Freedom journey', href: href.freedom, icon: Target },
  { name: 'report', label: 'Annual report', href: href.report, icon: FileText },
]
const DATA: readonly NavItem[] = [
  { name: 'import', label: 'Import data', href: href.import, icon: Upload },
  { name: 'account', label: 'Account & sync', href: href.account, icon: Cloud },
  { name: 'more', label: 'Settings & backup', href: href.more, icon: Settings2 },
]

function PrivacyToggle({ withLabel = false }: { readonly withLabel?: boolean }) {
  const { privacy, setPrivacy } = useApp()
  if (!withLabel) return <IconButton label={privacy ? 'Show amounts' : 'Hide amounts'} icon={privacy ? EyeOff : Eye} onClick={() => setPrivacy(!privacy)} aria-pressed={privacy} />
  const Icon = privacy ? EyeOff : Eye
  return (
    <button
      type="button"
      aria-pressed={privacy}
      onClick={() => setPrivacy(!privacy)}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-muted transition hover:bg-surface-2 hover:text-ink"
    >
      <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
      {privacy ? 'Amounts hidden' : 'Hide amounts'}
    </button>
  )
}

export function Sidebar({ route }: { readonly route: Route }) {
  const { openTrade, demo } = useApp()
  const link = (item: NavItem) => {
    const active = route.name === item.name
    return (
      <a
        key={item.name}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition',
          active ? 'bg-surface-2 text-ink' : 'text-muted hover:bg-surface-2/60 hover:text-ink',
        )}
      >
        {active && <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-[3px] rounded-full bg-gold" />}
        <item.icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
        {item.label}
      </a>
    )
  }
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-line px-4 py-6 [scrollbar-color:var(--line-strong)_transparent] [scrollbar-width:thin] print:hidden lg:flex">
      <a href={href.overview} className="mb-7 inline-flex px-2" aria-label="IPON home">
        <Logo />
      </a>
      <Button variant="primary" className="mb-7 w-full" onClick={() => openTrade()}>
        <Plus aria-hidden="true" className="size-5" strokeWidth={2.2} />
        Record trade
      </Button>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-6">
        <div>
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-subtle">Portfolio</p>
          <div className="flex flex-col gap-0.5">{PORTFOLIO.map(link)}</div>
        </div>
        <div>
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-subtle">Money</p>
          <div className="flex flex-col gap-0.5">{MONEY.map(link)}</div>
        </div>
        <div>
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-subtle">Your data</p>
          <div className="flex flex-col gap-0.5">{DATA.map(link)}</div>
        </div>
      </nav>
      <div className="border-t border-line pt-4">
        <PrivacyToggle withLabel />
        <p className="mt-3 px-3 text-xs leading-relaxed text-subtle">{demo ? 'Demo mode · fictional data' : 'Stored on this device only'}</p>
      </div>
    </aside>
  )
}

export function TopBar() {
  return (
    <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/85 px-4 backdrop-blur-md print:hidden sm:px-6 lg:hidden">
      <a href={href.overview} aria-label="IPON home" className="inline-flex min-h-11 items-center">
        <Logo compact />
      </a>
      <PrivacyToggle />
    </div>
  )
}

export function BottomNav({ route }: { readonly route: Route }) {
  const { openTrade } = useApp()
  const item = (name: Route['name'] | 'more-group', label: string, target: string, Icon: LucideIcon) => {
    const active = name === 'more-group' ? ['more', 'activity', 'import', 'cashflow', 'networth', 'report', 'rebalance', 'simulator', 'health', 'freedom', 'account'].includes(route.name) : route.name === name
    return (
      <a
        href={target}
        aria-current={active ? 'page' : undefined}
        className={cn('flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition', active ? 'text-ink' : 'text-subtle hover:text-ink')}
      >
        <Icon aria-hidden="true" className="size-[22px]" strokeWidth={active ? 2.1 : 1.8} />
        {label}
        <span aria-hidden="true" className={cn('mt-0.5 size-1 rounded-full', active ? 'bg-gold' : 'bg-transparent')} />
      </a>
    )
  }
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md print:hidden lg:hidden">
      <div className="mx-auto grid max-w-xl grid-cols-5 px-2">
        {item('overview', 'Overview', href.overview, LayoutDashboard)}
        {item('holdings', 'Holdings', href.holdings, BriefcaseBusiness)}
        <div className="flex items-start justify-center">
          <button
            type="button"
            onClick={() => openTrade()}
            className="-mt-4 flex flex-col items-center gap-1 text-xs font-semibold text-ink"
          >
            <span className="flex size-[52px] items-center justify-center rounded-2xl bg-gold text-on-gold shadow-lg shadow-black/20 transition active:scale-95">
              <Plus aria-hidden="true" className="size-6" strokeWidth={2.4} />
            </span>
            Trade
          </button>
        </div>
        {item('dividends', 'Dividends', href.dividends, HandCoins)}
        {item('more-group', 'More', href.more, LayoutGrid)}
      </div>
    </nav>
  )
}

export function DemoBanner() {
  const { exitDemo, resetDemo, notify } = useApp()
  return (
    <div role="status" className="border-b border-line bg-gold-soft">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6 lg:px-10">
        <p className="text-sm font-medium text-gold-ink">
          <span className="font-semibold">Demo portfolio.</span> Fictional data, kept apart from yours.
        </p>
        <div className="flex gap-1">
          <Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={() => void resetDemo().then(() => notify('Demo portfolio reset.'))}>
            Reset
          </Button>
          <Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={exitDemo}>
            Exit demo
          </Button>
        </div>
      </div>
    </div>
  )
}

export function Toaster() {
  const { toast, dismissToast } = useApp()
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 lg:bottom-6 lg:justify-end lg:px-8"
    >
      {toast !== null && (
        <div key={toast.id} className="toast-in pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-2xl border border-line-strong bg-surface-2 py-2 pl-4 pr-2 shadow-xl">
          <p className="flex-1 text-[15px]">{toast.message}</p>
          {toast.actionLabel !== undefined && (
            <Button
              variant="ghost"
              className="min-h-10 px-3 text-gold-ink"
              onClick={() => {
                toast.onAction?.()
                dismissToast()
              }}
            >
              {toast.actionLabel}
            </Button>
          )}
          <IconButton label="Dismiss" icon={X} onClick={dismissToast} />
        </div>
      )}
    </div>
  )
}
