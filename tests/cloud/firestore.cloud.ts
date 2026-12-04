import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut, type Auth } from 'firebase/auth'
import { addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getDocs, initializeFirestore, memoryLocalCache, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { firestoreCloud, recordId } from '../../src/data/firestoreCloud'
import { syncOnce } from '../../src/features/sync/engine'
import { MemoryLocal } from '../sync/fakes'

// Runs only inside the Firebase emulators (npm run test:cloud): offline demo project, fictional data.
interface Client {
  readonly auth: Auth
  readonly fs: Firestore
  readonly uid: string
}
const run = Date.now().toString(36)
const apps: FirebaseApp[] = []
async function client(name: string): Promise<Client> {
  const app = initializeApp({ projectId: 'demo-ipon', apiKey: 'demo-key', authDomain: 'demo-ipon.firebaseapp.com' }, `${name}-${run}`)
  apps.push(app)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9317', { disableWarnings: true })
  const fs = initializeFirestore(app, { localCache: memoryLocalCache() })
  connectFirestoreEmulator(fs, '127.0.0.1', 8317)
  const { user } = await createUserWithEmailAndPassword(auth, `${name}-${run}@example.test`, 'fictional-pass-1')
  return { auth, fs, uid: user.uid }
}

let alice: Client
let bob: Client
beforeAll(async () => {
  alice = await client('alice')
  bob = await client('bob')
})
afterAll(async () => {
  await Promise.all(apps.map((app) => deleteApp(app)))
})

const trade = (price: string) => ({ symbol: 'XBNK', side: 'BUY', quantity: '100', price })
const denied = { code: 'permission-denied' }

describe('Firestore cloud port in the emulator', () => {
  it('syncs between two devices of one account, deletions included', async () => {
    const cloud = firestoreCloud(alice.fs, alice.uid)
    const [a, b] = [new MemoryLocal('a'), new MemoryLocal('b')]
    a.write('events', 'e1', trade('100'), 1)
    expect(await syncOnce(a, cloud)).toMatchObject({ pushed: 1, conflicts: 0 })
    expect(await syncOnce(b, cloud)).toMatchObject({ pulled: 1 })
    expect(b.get('events', 'e1')).toEqual(trade('100'))
    a.write('events', 'e1', null, 2)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    expect(b.get('events', 'e1')).toBeUndefined()
  })

  it('holds concurrent ledger edits and recognises a retried write', async () => {
    const cloud = firestoreCloud(alice.fs, alice.uid)
    const [a, b] = [new MemoryLocal('c'), new MemoryLocal('d')]
    a.write('events', 'e2', trade('100'), 1)
    await syncOnce(a, cloud)
    await syncOnce(b, cloud)
    a.write('events', 'e2', trade('101'), 2)
    b.write('events', 'e2', trade('102'), 3)
    await syncOnce(a, cloud)
    expect(await syncOnce(b, cloud)).toMatchObject({ conflicts: 1 })
    expect(b.get('events', 'e2')).toEqual(trade('102'))
    const retried = await cloud.commit({ collection: 'events', docId: 'e2', baseRev: 1, opId: 'c-2', data: trade('101'), at: 2 })
    expect(retried).toMatchObject({ ok: false, current: { opId: 'c-2', rev: 2 } })
  })

  it('keeps each account’s records private', async () => {
    const aliceRecords = collection(bob.fs, 'users', alice.uid, 'records')
    await expect(getDocs(aliceRecords)).rejects.toMatchObject(denied)
    await expect(setDoc(doc(aliceRecords, recordId('events', 'x')), { collection: 'events', docId: 'x', rev: 1, data: null, opId: 'z', at: 1, updatedAt: serverTimestamp() })).rejects.toMatchObject(denied)
  })

  it('refuses revision skips and entitlement writes, even from the owner', async () => {
    const ref = doc(alice.fs, 'users', alice.uid, 'records', recordId('events', 'e2'))
    await expect(setDoc(ref, { collection: 'events', docId: 'e2', rev: 9, data: null, opId: 'skip', at: 9, updatedAt: serverTimestamp() })).rejects.toMatchObject(denied)
    await expect(setDoc(doc(alice.fs, 'users', alice.uid, 'entitlements', 'pro'), { active: true })).rejects.toMatchObject(denied)
  })

  it('lets only the owner erase their own records', async () => {
    const own = doc(alice.fs, 'users', alice.uid, 'records', recordId('events', 'e2'))
    await expect(deleteDoc(doc(bob.fs, 'users', alice.uid, 'records', recordId('events', 'e2')))).rejects.toMatchObject(denied)
    await expect(deleteDoc(own)).resolves.toBeUndefined()
  })

  it('accepts well-formed feedback from its own author and never lets anyone read it back', async () => {
    const feedback = { uid: alice.uid, kind: 'idea', message: 'Fictional suggestion', route: '#/dividends', version: '2.0.0-dev', setup: { minutesToFirstTrade: 2, stepsDone: 3 }, createdAt: serverTimestamp() }
    await expect(addDoc(collection(alice.fs, 'feedback'), feedback)).resolves.toBeDefined()
    await expect(getDocs(collection(alice.fs, 'feedback'))).rejects.toMatchObject(denied)
    await expect(addDoc(collection(bob.fs, 'feedback'), feedback)).rejects.toMatchObject(denied)
    await expect(addDoc(collection(alice.fs, 'feedback'), { ...feedback, message: 'x'.repeat(2001) })).rejects.toMatchObject(denied)
    await expect(addDoc(collection(alice.fs, 'feedback'), { ...feedback, portfolio: { cash: '1' } })).rejects.toMatchObject(denied)
  })

  it('keeps roadmap votes private to the voter and limited to listed features', async () => {
    const vote = doc(alice.fs, 'users', alice.uid, 'votes', 'wrapped')
    await expect(setDoc(vote, { at: serverTimestamp() })).resolves.toBeUndefined()
    await expect(getDocs(collection(alice.fs, 'users', alice.uid, 'votes'))).resolves.toHaveProperty('size', 1)
    await expect(getDocs(collection(bob.fs, 'users', alice.uid, 'votes'))).rejects.toMatchObject(denied)
    await expect(setDoc(doc(bob.fs, 'users', alice.uid, 'votes', 'learn'), { at: serverTimestamp() })).rejects.toMatchObject(denied)
    await expect(setDoc(doc(alice.fs, 'users', alice.uid, 'votes', 'crypto'), { at: serverTimestamp() })).rejects.toMatchObject(denied)
    await expect(deleteDoc(vote)).resolves.toBeUndefined()
  })

  it('takes one Founding Members application per account, only with consent', async () => {
    const application = { persona: 'income', broker: 'Fictional Securities', consent: true, createdAt: serverTimestamp() }
    await expect(setDoc(doc(alice.fs, 'foundingMembers', alice.uid), { ...application, consent: false })).rejects.toMatchObject(denied)
    await expect(setDoc(doc(alice.fs, 'foundingMembers', alice.uid), application)).resolves.toBeUndefined()
    await expect(setDoc(doc(alice.fs, 'foundingMembers', alice.uid), application)).rejects.toMatchObject(denied)
    await expect(setDoc(doc(bob.fs, 'foundingMembers', alice.uid), application)).rejects.toMatchObject(denied)
  })

  it('refuses everything when signed out', async () => {
    await signOut(bob.auth)
    await expect(getDocs(collection(bob.fs, 'users', bob.uid, 'records'))).rejects.toMatchObject(denied)
  })
})
