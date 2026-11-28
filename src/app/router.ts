import { useSyncExternalStore } from 'react'

export type Route =
  | { readonly name: 'overview' }
  | { readonly name: 'holdings'; readonly symbol: string | null }
  | { readonly name: 'activity' }
  | { readonly name: 'dividends' }
  | { readonly name: 'import' }
  | { readonly name: 'more' }

/** Hash routes keep every screen deep-linkable on any static host, with no server rewrites. */
export function parseRoute(hash: string): Route {
  const [page = '', detail = ''] = hash.replace(/^#\/?/, '').split('/')
  switch (page) {
    case 'holdings':
      return { name: 'holdings', symbol: detail === '' ? null : decodeURIComponent(detail).toUpperCase() }
    case 'activity':
      return { name: 'activity' }
    case 'dividends':
      return { name: 'dividends' }
    case 'import':
      return { name: 'import' }
    case 'more':
      return { name: 'more' }
    default:
      return { name: 'overview' }
  }
}

export const href = {
  overview: '#/',
  holdings: '#/holdings',
  holding: (symbol: string) => `#/holdings/${encodeURIComponent(symbol)}`,
  activity: '#/activity',
  dividends: '#/dividends',
  import: '#/import',
  more: '#/more',
} as const

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash, () => ''))
}
