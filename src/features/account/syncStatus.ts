import { useSyncExternalStore } from 'react'
import type { IponDatabase } from '../../data/db'
import { dexieLocal } from '../../data/syncLocal'
import { syncOnce } from '../sync/engine'
import type { CloudKit, CloudUser } from './cloud'

export interface SyncStatus {
  /** off: no cloud in this build or demo mode. */
  readonly phase: 'off' | 'idle' | 'syncing' | 'error'
  readonly user: CloudUser | null
  /** Account this device's data is bound to; null while sync is off on this device. */
  readonly bound: string | null
  readonly lastSynced: number | null
  /** Changes waiting to upload. */
  readonly pending: number
  readonly conflicts: number
  readonly message: string | null
}

let status: SyncStatus = { phase: 'off', user: null, bound: null, lastSynced: null, pending: 0, conflicts: 0, message: null }
const listeners = new Set<() => void>()

export function setSyncStatus(patch: Partial<SyncStatus>): void {
  status = { ...status, ...patch }
  for (const listener of listeners) listener()
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => status,
  )
}

/** Counts that the account screen shows, read from this device. */
export async function refreshCounts(db: IponDatabase): Promise<void> {
  setSyncStatus({ pending: await db.outbox.count(), conflicts: await db.conflicts.count() })
}

let running: Promise<void> | null = null

/** One sync round with status updates; concurrent calls share the round in progress. */
export function syncNow(db: IponDatabase, kit: CloudKit, uid: string): Promise<void> {
  running ??= (async () => {
    setSyncStatus({ phase: 'syncing', message: null })
    try {
      await syncOnce(dexieLocal(db), await kit.cloudFor(uid))
      setSyncStatus({ phase: 'idle', lastSynced: Date.now() })
    } catch (error) {
      setSyncStatus({ phase: 'error', message: navigator.onLine ? (error instanceof Error ? error.message : 'Sync failed.') : 'You’re offline. Changes stay on this device and upload when you’re back online.' })
    } finally {
      await refreshCounts(db)
      running = null
    }
  })()
  return running
}

let stop: (() => void) | null = null

/** Keeps a bound, signed-in device in sync: now, when back online or in view, and every minute while visible. */
export function startAutoSync(db: IponDatabase, kit: CloudKit, uid: string): void {
  stopAutoSync()
  const run = () => {
    if (navigator.onLine && document.visibilityState === 'visible') void syncNow(db, kit, uid)
  }
  const timer = window.setInterval(run, 60_000)
  window.addEventListener('online', run)
  document.addEventListener('visibilitychange', run)
  stop = () => {
    window.clearInterval(timer)
    window.removeEventListener('online', run)
    document.removeEventListener('visibilitychange', run)
  }
  run()
}

export function stopAutoSync(): void {
  stop?.()
  stop = null
}
