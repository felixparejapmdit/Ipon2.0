import type { CloudPort, Collection, CommitInput, CommitResult, Conflict, LocalPort, OutboxEntry, RemoteDoc } from '../../src/features/sync/ports'

const key = (collection: Collection, docId: string) => `${collection}/${docId}`

/** Cloud with revision checks and a monotonic server clock; `failAfterApply` simulates a lost response. */
export class MemoryCloud implements CloudPort {
  readonly docs = new Map<string, RemoteDoc>()
  private clock = 0
  failAfterApply = false

  async commit(input: CommitInput): Promise<CommitResult> {
    const current = this.docs.get(key(input.collection, input.docId))
    // A document the cloud does not have is created whatever the base: there is nothing to conflict with.
    if (current !== undefined && current.rev !== input.baseRev) return { ok: false, current }
    const doc: RemoteDoc = { collection: input.collection, docId: input.docId, rev: (current?.rev ?? 0) + 1, data: input.data, updatedAt: ++this.clock, opId: input.opId, at: input.at }
    this.docs.set(key(input.collection, input.docId), doc)
    if (this.failAfterApply) {
      this.failAfterApply = false
      throw new Error('network lost after the write was applied')
    }
    return { ok: true, rev: doc.rev, updatedAt: doc.updatedAt }
  }

  async changesSince(cursor: number): Promise<readonly RemoteDoc[]> {
    return [...this.docs.values()].filter((d) => d.updatedAt > cursor).sort((a, b) => a.updatedAt - b.updatedAt)
  }
}

/** One device's local store: records, outbox, revisions, cursor and held conflicts. */
export class MemoryLocal implements LocalPort {
  readonly records = new Map<string, unknown>()
  readonly box: OutboxEntry[] = []
  readonly revs = new Map<string, number>()
  readonly open: Conflict[] = []
  private seq = 0
  private cur = 0
  private ops = 0

  constructor(private readonly device: string) {}

  /** A user edit: change the record and queue it, as the repository does in one transaction. */
  write(collection: Collection, docId: string, data: unknown | null, at: number): void {
    if (data === null) this.records.delete(key(collection, docId))
    else this.records.set(key(collection, docId), data)
    this.box.push({ seq: ++this.seq, opId: `${this.device}-${++this.ops}`, collection, docId, data, at })
  }

  get(collection: Collection, docId: string): unknown {
    return this.records.get(key(collection, docId))
  }

  async outbox() {
    return [...this.box].sort((a, b) => a.seq - b.seq)
  }
  async removeOutbox(seq: number) {
    const index = this.box.findIndex((e) => e.seq === seq)
    if (index >= 0) this.box.splice(index, 1)
  }
  async enqueue(entry: Omit<OutboxEntry, 'seq'>) {
    this.box.push({ ...entry, seq: ++this.seq })
  }
  async rev(collection: Collection, docId: string) {
    return this.revs.get(key(collection, docId)) ?? 0
  }
  async setRev(collection: Collection, docId: string, rev: number) {
    this.revs.set(key(collection, docId), rev)
  }
  async isHeld(collection: Collection, docId: string) {
    return this.box.some((e) => e.collection === collection && e.docId === docId) || this.open.some((c) => c.collection === collection && c.docId === docId)
  }
  async apply(collection: Collection, docId: string, data: unknown | null) {
    if (data === null) this.records.delete(key(collection, docId))
    else this.records.set(key(collection, docId), data)
  }
  async cursor() {
    return this.cur
  }
  async setCursor(cursor: number) {
    this.cur = cursor
  }
  async conflicts() {
    return [...this.open]
  }
  async addConflict(conflict: Conflict) {
    this.open.push(conflict)
  }
  async removeConflict(id: string) {
    const index = this.open.findIndex((c) => c.id === id)
    if (index >= 0) this.open.splice(index, 1)
  }
}
