/**
 * Which Overview cards come first for each investor focus (docs/01: dividend investor, long-term investor, active
 * trader, beginner). A per-device view preference: it never changes the records behind the cards.
 */
export type Focus = 'income' | 'growth' | 'trading' | 'starting'
/** Wide cards, in the main column. */
export type MainWidget = 'result' | 'income' | 'trading'
/** Compact cards, in the side column. */
export type SideWidget = 'allocation' | 'health'
export type WidgetId = MainWidget | SideWidget

const MAIN: readonly MainWidget[] = ['result', 'income', 'trading']
const SIDE: readonly SideWidget[] = ['allocation', 'health']

export interface FocusPreset {
  readonly id: Focus
  readonly label: string
  readonly description: string
  readonly main: readonly MainWidget[]
  readonly side: readonly SideWidget[]
  readonly hidden: readonly WidgetId[]
}

export const FOCUSES: readonly FocusPreset[] = [
  { id: 'income', label: 'Dividend income', description: 'What your stocks pay and when, ahead of your overall result.', main: ['income', 'result', 'trading'], side: ['allocation', 'health'], hidden: [] },
  { id: 'growth', label: 'Long-term growth', description: 'Your overall return and how your money is spread.', main: ['result', 'income', 'trading'], side: ['allocation', 'health'], hidden: [] },
  { id: 'trading', label: 'Active trading', description: 'Closed trades, fees and your latest activity first.', main: ['trading', 'result', 'income'], side: ['allocation', 'health'], hidden: [] },
  { id: 'starting', label: 'Just starting', description: 'A simpler page: your result, where your money is and your income.', main: ['result', 'income', 'trading'], side: ['allocation', 'health'], hidden: ['trading', 'health'] },
]

export interface DashboardLayout {
  readonly focus: Focus
  /** True once the owner picked a focus; the setup checklist counts it. */
  readonly chosen: boolean
  readonly main: readonly MainWidget[]
  readonly side: readonly SideWidget[]
  readonly hidden: readonly WidgetId[]
}

const preset = (focus: Focus): FocusPreset => FOCUSES.find((f) => f.id === focus) ?? (FOCUSES[1] as FocusPreset)

export function layoutFor(focus: Focus, chosen = true): DashboardLayout {
  const { main, side, hidden } = preset(focus)
  return { focus, chosen, main, side, hidden }
}

export const DEFAULT_LAYOUT: DashboardLayout = layoutFor('growth', false)

/** Moves a card one place up (−1) or down (+1) within its own column. */
export function moveWidget(layout: DashboardLayout, id: WidgetId, delta: -1 | 1): DashboardLayout {
  const shift = <T extends WidgetId>(list: readonly T[]): readonly T[] => {
    const from = list.indexOf(id as T)
    const to = from + delta
    if (from < 0 || to < 0 || to >= list.length) return list
    const next = [...list]
    ;[next[from], next[to]] = [next[to] as T, next[from] as T]
    return next
  }
  return { ...layout, main: shift(layout.main), side: shift(layout.side) }
}

/** Shows or hides a card. The net result always stays: it is what the Overview is for. */
export function toggleWidget(layout: DashboardLayout, id: WidgetId): DashboardLayout {
  if (id === 'result') return layout
  return { ...layout, hidden: layout.hidden.includes(id) ? layout.hidden.filter((h) => h !== id) : [...layout.hidden, id] }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
/** The list when it holds every expected card exactly once, else null. */
function sameCards<T extends string>(value: unknown, expected: readonly T[]): readonly T[] | null {
  if (!Array.isArray(value) || value.length !== expected.length) return null
  return expected.every((id) => value.includes(id)) ? (value as T[]) : null
}

/** A layout read from storage, which anyone can edit: anything malformed falls back to safe values. */
export function parseLayout(raw: unknown): DashboardLayout {
  if (!isRecord(raw)) return DEFAULT_LAYOUT
  const base = FOCUSES.find((f) => f.id === raw['focus'])
  if (base === undefined) return DEFAULT_LAYOUT
  const hidden = Array.isArray(raw['hidden']) ? (raw['hidden'] as unknown[]).filter((id): id is WidgetId => [...MAIN, ...SIDE].includes(id as WidgetId) && id !== 'result') : base.hidden
  return {
    focus: base.id,
    chosen: raw['chosen'] === true,
    main: sameCards(raw['main'], MAIN) ?? base.main,
    side: sameCards(raw['side'], SIDE) ?? base.side,
    hidden,
  }
}
