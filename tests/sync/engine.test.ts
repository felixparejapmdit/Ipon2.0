import { describe, expect, it } from 'vitest'
import { canSync, resolveConflict, syncOnce } from '../../src/features/sync/engine'
import { MemoryCloud, MemoryLocal } from './fakes'

// Fictional records only.
const trade = (price: string) => ({ id: 'e1', symbol: 'XBNK', side: 'BUY', quantity: '100', price })

describe('syncOnce', () => {
  it('carries a record from one device to another', async () => {
    const cloud = new MemoryCloud()
    const [a, b] = [new MemoryLocal('a'), new MemoryLocal('b')]
    a.write('events', 'e1', trade('100'), 1)
    expect(await syncOnce(a, cloud)).toMatchObject({ pushed: 1, pulled: 0, conflicts: 0 })
    expect(await syncOnce(b, cloud)).toMatchObject({ pushed: 0, pulled: 1 })
    expect(b.get('events', 'e1')).toEqual(trade('100'))
    expect([a.box.length, await a.rev('events', 'e1'), await b.rev('events', 'e1')]).toEqual([0, 1, 1])
  })

  it('spreads a deletion as a tombstone', async () => {
    const cloud = new MemoryCloud()
    const [a, b] = [new MemoryLocal('a'), new MemoryLocal('b')]
    a.write('events', 'e1', trade('100'), 1)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    a.write('events', 'e1', null, 2)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    expect(b.get('events', 'e1')).toBeUndefined()
    expect(cloud.docs.get('events/e1')).toMatchObject({ rev: 2, data: null })
  })

  it('never silently overwrites concurrent ledger edits and holds them for the owner', async () => {
    const cloud = new MemoryCloud()
    const [a, b] = [new MemoryLocal('a'), new MemoryLocal('b')]
    a.write('events', 'e1', trade('100'), 1)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    a.write('events', 'e1', trade('101'), 2)
    b.write('events', 'e1', trade('102'), 3)
    await syncOnce(a, cloud)
    expect(await syncOnce(b, cloud)).toMatchObject({ conflicts: 1 })
    const [conflict] = await b.conflicts()
    expect(conflict).toMatchObject({ collection: 'events', docId: 'e1', local: trade('102') })
    expect(conflict?.remote.data).toEqual(trade('101'))
    // Held: further pulls leave the owner's version alone until resolved.
    expect(b.get('events', 'e1')).toEqual(trade('102'))
    await syncOnce(b, cloud)
    expect(b.get('events', 'e1')).toEqual(trade('102'))
  })

  it('resolves a held conflict with the owner’s choice: keep mine', async () => {
    const cloud = new MemoryCloud()
    const [a, b] = [new MemoryLocal('a'), new MemoryLocal('b')]
    a.write('events', 'e1', trade('100'), 1)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    a.write('events', 'e1', trade('101'), 2)
    b.write('events', 'e1', trade('102'), 3)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    const [conflict] = await b.conflicts()
    if (conflict === undefined) throw new Error('expected a conflict')
    await resolveConflict(b, conflict, 'mine', 4)
    await syncOnce(b, cloud)
    await syncOnce(a, cloud)
    expect([a.get('events', 'e1'), cloud.docs.get('events/e1')?.rev, (await b.conflicts()).length]).toEqual([trade('102'), 3, 0])
  })

  it('resolves a held conflict with the owner’s choice: keep theirs', async () => {
    const cloud = new MemoryCloud()
    const [a, b] = [new MemoryLocal('a'), new MemoryLocal('b')]
    a.write('events', 'e1', trade('100'), 1)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    a.write('events', 'e1', trade('101'), 2)
    b.write('events', 'e1', trade('102'), 3)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    const [conflict] = await b.conflicts()
    if (conflict === undefined) throw new Error('expected a conflict')
    await resolveConflict(b, conflict, 'theirs', 4)
    expect([b.get('events', 'e1'), await b.rev('events', 'e1'), b.box.length]).toEqual([trade('101'), 2, 0])
    expect(await syncOnce(b, cloud)).toMatchObject({ pushed: 0, conflicts: 0 })
  })

  it('lets the most recent write win for non-ledger data', async () => {
    const cloud = new MemoryCloud()
    const [a, b] = [new MemoryLocal('a'), new MemoryLocal('b')]
    a.write('quotes', 'XBNK', { price: '130' }, 10)
    b.write('quotes', 'XBNK', { price: '135' }, 20)
    await syncOnce(a, cloud)
    expect(await syncOnce(b, cloud)).toMatchObject({ pushed: 1, conflicts: 0 })
    await syncOnce(a, cloud)
    expect([a.get('quotes', 'XBNK'), b.get('quotes', 'XBNK')]).toEqual([{ price: '135' }, { price: '135' }])

    const older = new MemoryLocal('c')
    older.write('quotes', 'XBNK', { price: '120' }, 5)
    await syncOnce(older, cloud)
    expect([older.get('quotes', 'XBNK'), cloud.docs.get('quotes/XBNK')?.data, older.box.length]).toEqual([{ price: '135' }, { price: '135' }, 0])
  })

  it('does not apply a write twice when the response was lost', async () => {
    const cloud = new MemoryCloud()
    const a = new MemoryLocal('a')
    a.write('events', 'e1', trade('100'), 1)
    cloud.failAfterApply = true
    await expect(syncOnce(a, cloud)).rejects.toThrow('network lost')
    expect(a.box).toHaveLength(1)
    expect(await syncOnce(a, cloud)).toMatchObject({ pushed: 0, duplicates: 1, conflicts: 0 })
    expect([cloud.docs.get('events/e1')?.rev, a.box.length, await a.rev('events', 'e1')]).toEqual([1, 0, 1])
  })

  it('treats an upload the cloud already has as in sync, not as a conflict', async () => {
    // Turning sync off and on again, or a second device with the same backup or import, uploads records the cloud already has.
    const cloud = new MemoryCloud()
    const [a, b] = [new MemoryLocal('a'), new MemoryLocal('b')]
    a.write('events', 'e1', { ...trade('100'), createdAt: '2026-11-28T09:00:00+08:00' }, 1)
    a.write('events', 'e2', trade('200'), 1)
    await syncOnce(a, cloud)
    a.write('events', 'e2', null, 2)
    await syncOnce(a, cloud)
    const { price, ...rest } = trade('100')
    // The same trade with its keys in another order, recorded on this device at another time.
    b.write('events', 'e1', { createdAt: '2026-11-29T10:00:00+08:00', price, ...rest }, 3)
    b.write('events', 'e2', null, 3)
    expect(await syncOnce(b, cloud)).toMatchObject({ pushed: 0, conflicts: 0, duplicates: 2 })
    expect([b.box.length, await b.rev('events', 'e1'), await b.rev('events', 'e2'), cloud.docs.get('events/e1')?.rev]).toEqual([0, 1, 2, 1])
  })
})

describe('canSync', () => {
  it.each([
    [null, 'u1', 'bind'],
    ['u1', 'u1', 'ok'],
    ['u1', 'u2', 'other-account'],
  ] as const)('local data bound to %s, signed in as %s: %s', (bound, uid, expected) => {
    expect(canSync(bound, uid)).toBe(expected)
  })
})
