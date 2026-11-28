/**
 * Sync boundary (docs/07, hexagonal): the engine depends only on these ports. Dexie implements
 * LocalPort, Firestore implements CloudPort, and tests use in-memory fakes of both.
 */
export type Collection = 'events' | 'quotes' | 'profiles' | 'cashFlow' | 'snapshots' | 'dividendYearTotals' | 'dividendEvents' | 'settings'

/** Ledger edits are never resolved silently: a concurrent change waits for the owner's choice. */
export const LEDGER_COLLECTIONS: ReadonlySet<Collection> = new Set<Collection>(['events', 'dividendEvents'])

/** A local change waiting to upload. `data` null is a deletion (sent as a tombstone). */
export interface OutboxEntry {
  readonly seq: number
  /** Idempotency key: a retried upload with the same opId is recognised, not applied twice. */
  readonly opId: string
  readonly collection: Collection
  readonly docId: string
  readonly data: unknown | null
  /** Device time of the edit in ms, for "most recent wins" on non-ledger data. */
  readonly at: number
}

export interface RemoteDoc {
  readonly collection: Collection
  readonly docId: string
  /** Server revision, starting at 1; every accepted write adds 1. */
  readonly rev: number
  readonly data: unknown | null
  /** Server order for pulling changes. */
  readonly updatedAt: number
  /** The write that produced this revision. */
  readonly opId: string
  readonly at: number
}

export interface CommitInput {
  readonly collection: Collection
  readonly docId: string
  /** Revision this write was based on; 0 for a document the cloud has never seen. */
  readonly baseRev: number
  readonly opId: string
  readonly data: unknown | null
  readonly at: number
}

export type CommitResult = { readonly ok: true; readonly rev: number; readonly updatedAt: number } | { readonly ok: false; readonly current: RemoteDoc }

export interface Conflict {
  readonly id: string
  readonly collection: Collection
  readonly docId: string
  /** The owner's version on this device (null: deleted here). */
  readonly local: unknown | null
  readonly remote: RemoteDoc
}

export interface CloudPort {
  /**
   * Applies the write only if the document is still at `baseRev`, otherwise returns the current version.
   * A document the cloud does not have (never synced, or cloud data deleted) is created as revision 1.
   */
  commit(input: CommitInput): Promise<CommitResult>
  /** Every document changed after the cursor, oldest first. */
  changesSince(cursor: number): Promise<readonly RemoteDoc[]>
}

export interface LocalPort {
  outbox(): Promise<readonly OutboxEntry[]>
  removeOutbox(seq: number): Promise<void>
  enqueue(entry: Omit<OutboxEntry, 'seq'>): Promise<void>
  rev(collection: Collection, docId: string): Promise<number>
  setRev(collection: Collection, docId: string, rev: number): Promise<void>
  /** True while a document has unsent changes or an unresolved conflict; pulls leave it alone. */
  isHeld(collection: Collection, docId: string): Promise<boolean>
  /** Writes a record (null deletes) without queueing it for upload. */
  apply(collection: Collection, docId: string, data: unknown | null): Promise<void>
  cursor(): Promise<number>
  setCursor(cursor: number): Promise<void>
  conflicts(): Promise<readonly Conflict[]>
  addConflict(conflict: Conflict): Promise<void>
  removeConflict(id: string): Promise<void>
}
