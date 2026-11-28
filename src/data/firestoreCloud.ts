import { collection, doc, getDocs, orderBy, query, runTransaction, serverTimestamp, Timestamp, where, type DocumentData, type Firestore } from 'firebase/firestore'
import type { CloudPort, Collection, RemoteDoc } from '../features/sync/ports'

/** One Firestore document per synced record under users/{uid}/records (docs/07); ids may not contain "/". */
export const recordId = (collection: Collection, docId: string): string => `${collection}~${encodeURIComponent(docId)}`

function toRemote(data: DocumentData): RemoteDoc {
  const updatedAt = data['updatedAt'] instanceof Timestamp ? data['updatedAt'].toMillis() : 0
  return {
    collection: data['collection'] as Collection,
    docId: String(data['docId']),
    rev: Number(data['rev']),
    data: (data['data'] as unknown) ?? null,
    updatedAt,
    opId: String(data['opId']),
    at: Number(data['at']),
  }
}

/** Firestore implementation of the sync engine's cloud port; security rules enforce ownership and revisions. */
export function firestoreCloud(db: Firestore, uid: string): CloudPort {
  const records = collection(db, 'users', uid, 'records')
  return {
    async commit(input) {
      const ref = doc(records, recordId(input.collection, input.docId))
      // Firestore rejects undefined values; records are plain data, so a JSON round trip drops them safely.
      const data = input.data === null ? null : (JSON.parse(JSON.stringify(input.data)) as unknown)
      return runTransaction(db, async (tx) => {
        const snap = await tx.get(ref)
        const current = snap.exists() ? toRemote(snap.data()) : null
        if (current !== null && current.rev !== input.baseRev) return { ok: false as const, current }
        const rev = (current?.rev ?? 0) + 1
        tx.set(ref, { collection: input.collection, docId: input.docId, rev, data, opId: input.opId, at: input.at, updatedAt: serverTimestamp() })
        return { ok: true as const, rev, updatedAt: Date.now() }
      })
    },
    async changesSince(cursor) {
      const snap = await getDocs(query(records, where('updatedAt', '>', Timestamp.fromMillis(cursor)), orderBy('updatedAt')))
      return snap.docs.map((d) => toRemote(d.data()))
    },
  }
}
