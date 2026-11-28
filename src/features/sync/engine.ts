import { LEDGER_COLLECTIONS, type CloudPort, type Conflict, type LocalPort } from './ports'

export interface SyncReport {
  readonly pushed: number
  readonly pulled: number
  /** Ledger edits held for the owner because the cloud changed meanwhile. */
  readonly conflicts: number
  /** Uploads the cloud already had: one that landed before a lost response (same opId), or the same record. */
  readonly duplicates: number
}

/**
 * Same record whatever the key order. createdAt only says when a device first saved it, so two devices
 * holding the same trade (one backup or import on both, or sync turned off and on) are in sync, not in conflict.
 */
const sameRecord = (a: unknown, b: unknown): boolean => {
  const canonical = (value: unknown) =>
    JSON.stringify(value, (key, v: unknown) =>
      key === 'createdAt' ? undefined : v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))) : v,
    )
  return canonical(a) === canonical(b)
}

/**
 * One sync round (docs/07): push the outbox with revision checks, then pull everything newer than the
 * cursor. Ledger conflicts are held for the owner; other data keeps the most recent write.
 */
export async function syncOnce(local: LocalPort, cloud: CloudPort): Promise<SyncReport> {
  let pushed = 0
  let pulled = 0
  let conflicts = 0
  let duplicates = 0

  for (const entry of await local.outbox()) {
    const { collection, docId, opId, data, at } = entry
    let result = await cloud.commit({ collection, docId, baseRev: await local.rev(collection, docId), opId, data, at })

    if (!result.ok && (result.current.opId === opId || sameRecord(result.current.data, data))) {
      await local.setRev(collection, docId, result.current.rev)
      await local.removeOutbox(entry.seq)
      duplicates++
      continue
    }
    if (!result.ok && !LEDGER_COLLECTIONS.has(collection)) {
      if (at < result.current.at) {
        await local.apply(collection, docId, result.current.data)
        await local.setRev(collection, docId, result.current.rev)
        await local.removeOutbox(entry.seq)
        continue
      }
      result = await cloud.commit({ collection, docId, baseRev: result.current.rev, opId, data, at })
      if (!result.ok) continue // changed again meanwhile; try on the next round
    }
    if (!result.ok) {
      await local.addConflict({ id: opId, collection, docId, local: data, remote: result.current })
      await local.removeOutbox(entry.seq)
      conflicts++
      continue
    }
    await local.setRev(collection, docId, result.rev)
    await local.removeOutbox(entry.seq)
    pushed++
  }

  let cursor = await local.cursor()
  for (const doc of await cloud.changesSince(cursor)) {
    cursor = Math.max(cursor, doc.updatedAt)
    if (await local.isHeld(doc.collection, doc.docId)) continue
    if ((await local.rev(doc.collection, doc.docId)) >= doc.rev) continue
    await local.apply(doc.collection, doc.docId, doc.data)
    await local.setRev(doc.collection, doc.docId, doc.rev)
    pulled++
  }
  await local.setCursor(cursor)
  return { pushed, pulled, conflicts, duplicates }
}

/** The owner's choice for a held ledger conflict: keep this device's version, or take the cloud's. */
export async function resolveConflict(local: LocalPort, conflict: Conflict, choice: 'mine' | 'theirs', at: number): Promise<void> {
  const { collection, docId, remote } = conflict
  if (choice === 'theirs') await local.apply(collection, docId, remote.data)
  else await local.enqueue({ opId: `${conflict.id}-kept`, collection, docId, data: conflict.local, at })
  // Either way this device is now based on the cloud's revision, so "mine" overwrites it deliberately.
  await local.setRev(collection, docId, remote.rev)
  await local.removeConflict(conflict.id)
}

/** A device's local data belongs to one account; it never merges silently into another (docs/07). */
export function canSync(boundUid: string | null, uid: string): 'ok' | 'bind' | 'other-account' {
  if (boundUid === null) return 'bind'
  return boundUid === uid ? 'ok' : 'other-account'
}
