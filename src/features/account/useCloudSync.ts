import { useEffect } from 'react'
import type { IponDatabase } from '../../data/db'
import { CLOUD_CONFIG } from '../../data/firebaseConfig'
import { syncBinding } from '../../data/repository'
import { loadCloudKit } from './cloud'
import { refreshCounts, setSyncStatus, startAutoSync, stopAutoSync } from './syncStatus'

/**
 * App-wide: keeps a device with sync on in sync while its account is signed in. Firebase is loaded only for
 * such devices (or when the Account screen opens), so local-only use never downloads it.
 */
export function useCloudSync(db: IponDatabase, demo: boolean): void {
  useEffect(() => {
    // An emailed sign-in link lands on the app's address; finish it on the Account screen.
    const params = new URLSearchParams(window.location.search)
    if (params.get('mode') === 'signIn' && params.has('oobCode') && window.location.hash !== '#/account') window.location.hash = '#/account'
  }, [])

  useEffect(() => {
    if (CLOUD_CONFIG === null || demo) {
      stopAutoSync()
      setSyncStatus({ phase: 'off', bound: null })
      return
    }
    const config = CLOUD_CONFIG
    let off = () => {}
    let cancelled = false
    void (async () => {
      const bound = await syncBinding(db)
      setSyncStatus({ bound, phase: 'idle' })
      await refreshCounts(db)
      if (bound === null || cancelled) return
      const kit = await loadCloudKit(config)
      if (cancelled) return
      off = kit.onUser((user) => {
        setSyncStatus({ user })
        if (user?.uid === bound) startAutoSync(db, kit, bound)
        else stopAutoSync()
      })
    })()
    return () => {
      cancelled = true
      off()
      stopAutoSync()
    }
  }, [db, demo])
}
