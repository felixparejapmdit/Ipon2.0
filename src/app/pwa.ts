import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useApp } from './state'

/** Registers the offline service worker and tells the owner when IPON works offline or a new version is ready. */
export function usePwaUpdates(): void {
  const { notify } = useApp()
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    if (offlineReady) notify('IPON now works offline on this device.')
  }, [offlineReady, notify])

  useEffect(() => {
    if (needRefresh) notify('A new version of IPON is ready.', { label: 'Reload', run: () => void updateServiceWorker(true) })
  }, [needRefresh, notify, updateServiceWorker])
}
