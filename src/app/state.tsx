import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { TradeSide } from '../core/calculations/ledger'
import { DEMO_DB_NAME, openDatabase, REAL_DB_NAME, type IponDatabase } from '../data/db'
import { seedDemo } from '../data/demo'

export type ThemeChoice = 'system' | 'dark' | 'light'

export interface ToastMessage {
  readonly id: number
  readonly message: string
  readonly actionLabel?: string
  readonly onAction?: () => void
}

export interface TradePreset {
  readonly symbol?: string
  readonly side?: TradeSide
}

interface AppContextValue {
  readonly db: IponDatabase
  readonly demo: boolean
  readonly enterDemo: () => Promise<void>
  readonly exitDemo: () => void
  readonly resetDemo: () => Promise<void>
  readonly privacy: boolean
  readonly setPrivacy: (hidden: boolean) => void
  readonly theme: ThemeChoice
  readonly setTheme: (theme: ThemeChoice) => void
  readonly toast: ToastMessage | null
  readonly notify: (message: string, action?: { readonly label: string; readonly run: () => void }) => void
  readonly dismissToast: () => void
  readonly trade: TradePreset | null
  readonly openTrade: (preset?: TradePreset) => void
  readonly closeTrade: () => void
}

// Real records and the fictional demo use separate databases, so demo data can never mix with yours.
const realDb = openDatabase(REAL_DB_NAME)
const demoDb = openDatabase(DEMO_DB_NAME)

const AppContext = createContext<AppContextValue | null>(null)

function readPreference(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key)
  } catch {
    return null // storage blocked (private mode): fall back to defaults
  }
}

function writePreference(storage: () => Storage, key: string, value: string | null): void {
  try {
    if (value === null) storage().removeItem(key)
    else storage().setItem(key, value)
  } catch {
    // storage blocked: the preference lasts for this session only
  }
}

function applyTheme(choice: ThemeChoice): void {
  const light = choice === 'light' || (choice === 'system' && matchMedia('(prefers-color-scheme: light)').matches)
  document.documentElement.dataset['theme'] = light ? 'light' : 'dark'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f5f6f8' : '#0a0e1a')
}

export function AppProvider({ children }: { readonly children: ReactNode }) {
  const [demo, setDemo] = useState(() => readPreference(() => sessionStorage, 'ipon-demo') === '1')
  const [privacy, setPrivacyState] = useState(() => readPreference(() => localStorage, 'ipon-privacy') === '1')
  const [theme, setThemeState] = useState<ThemeChoice>(() => {
    const saved = readPreference(() => localStorage, 'ipon-theme')
    return saved === 'dark' || saved === 'light' ? saved : 'system'
  })
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [trade, setTrade] = useState<TradePreset | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return undefined
    const media = matchMedia('(prefers-color-scheme: light)')
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [theme])

  const dismissToast = useCallback(() => {
    window.clearTimeout(toastTimer.current)
    setToast(null)
  }, [])

  const notify = useCallback((message: string, action?: { readonly label: string; readonly run: () => void }) => {
    window.clearTimeout(toastTimer.current)
    setToast(action === undefined ? { id: Date.now(), message } : { id: Date.now(), message, actionLabel: action.label, onAction: action.run })
    toastTimer.current = window.setTimeout(() => setToast(null), 6000)
  }, [])

  const enterDemo = useCallback(async () => {
    if ((await demoDb.events.count()) === 0) await seedDemo(demoDb)
    writePreference(() => sessionStorage, 'ipon-demo', '1')
    setDemo(true)
  }, [])

  // The public site's "Try the demo" links to /app/?demo: open the fictional portfolio directly.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('demo')) return
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
    void enterDemo()
  }, [enterDemo])

  const exitDemo = useCallback(() => {
    writePreference(() => sessionStorage, 'ipon-demo', null)
    setDemo(false)
  }, [])

  const resetDemo = useCallback(async () => {
    await seedDemo(demoDb)
  }, [])

  const setPrivacy = useCallback((hidden: boolean) => {
    writePreference(() => localStorage, 'ipon-privacy', hidden ? '1' : null)
    setPrivacyState(hidden)
  }, [])

  const setTheme = useCallback((value: ThemeChoice) => {
    writePreference(() => localStorage, 'ipon-theme', value === 'system' ? null : value)
    setThemeState(value)
  }, [])

  const openTrade = useCallback((preset: TradePreset = {}) => setTrade(preset), [])
  const closeTrade = useCallback(() => setTrade(null), [])

  const value = useMemo<AppContextValue>(
    () => ({
      db: demo ? demoDb : realDb,
      demo,
      enterDemo,
      exitDemo,
      resetDemo,
      privacy,
      setPrivacy,
      theme,
      setTheme,
      toast,
      notify,
      dismissToast,
      trade,
      openTrade,
      closeTrade,
    }),
    [demo, enterDemo, exitDemo, resetDemo, privacy, setPrivacy, theme, setTheme, toast, notify, dismissToast, trade, openTrade, closeTrade],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (context === null) throw new Error('useApp must be used inside <AppProvider>')
  return context
}
