import type { CloudConfig } from '../../data/firebaseConfig'
import type { CloudPort } from '../sync/ports'

export interface CloudUser {
  readonly uid: string
  readonly email: string | null
  readonly name: string | null
}

/** Feedback for the owner to review (firestore.rules); it never holds records or amounts. */
export interface Feedback {
  readonly kind: 'idea' | 'problem' | 'other'
  readonly message: string
  readonly route: string
  readonly version: string
  readonly setup?: { readonly minutesToFirstTrade: number | null; readonly stepsDone: number }
}

/** Everything the app needs from Firebase, loaded on demand so it never weighs on the first visit. */
export interface CloudKit {
  onUser(listener: (user: CloudUser | null) => void): () => void
  signInWithGoogle(): Promise<void>
  sendSignInLink(email: string, returnUrl: string): Promise<void>
  isSignInLink(href: string): boolean
  completeSignInLink(href: string, email: string): Promise<void>
  signOut(): Promise<void>
  cloudFor(uid: string): Promise<CloudPort>
  /** Erases every synced record of this account; returns how many were removed. */
  deleteCloudData(uid: string): Promise<number>
  /** Deletes the sign-in account itself (Firebase may ask to sign in again first). */
  deleteAccount(): Promise<void>
  sendFeedback(uid: string, feedback: Feedback): Promise<void>
  /** Roadmap features this account voted for. */
  votes(uid: string): Promise<readonly string[]>
  setVote(uid: string, featureId: string, on: boolean): Promise<void>
  /** This account's Founding Members application, or null. */
  foundingApplication(uid: string): Promise<FoundingApplication | null>
  applyFounding(uid: string, application: FoundingApplication): Promise<void>
}

export interface FoundingApplication {
  readonly persona: 'income' | 'growth' | 'trading' | 'starting'
  readonly broker: string
}

let kit: Promise<CloudKit> | null = null

export function loadCloudKit(config: CloudConfig): Promise<CloudKit> {
  kit ??= build(config)
  return kit
}

async function build(config: CloudConfig): Promise<CloudKit> {
  const [{ initializeApp }, A, F, { firestoreCloud }] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore'), import('../../data/firestoreCloud')])
  const app = initializeApp({ apiKey: config.apiKey, authDomain: config.authDomain, projectId: config.projectId, appId: config.appId })
  const auth = A.getAuth(app)
  // Memory-only cache: IPON's own outbox keeps offline data, so personal data is not cached twice.
  const fs = F.initializeFirestore(app, { localCache: F.memoryLocalCache() })
  if (config.emulators) {
    A.connectAuthEmulator(auth, 'http://127.0.0.1:9317', { disableWarnings: true })
    F.connectFirestoreEmulator(fs, '127.0.0.1', 8317)
  }
  const toUser = (user: { uid: string; email: string | null; displayName: string | null } | null): CloudUser | null =>
    user === null ? null : { uid: user.uid, email: user.email, name: user.displayName }

  return {
    onUser: (listener) => A.onAuthStateChanged(auth, (user) => listener(toUser(user))),
    signInWithGoogle: async () => {
      await A.signInWithPopup(auth, new A.GoogleAuthProvider())
    },
    sendSignInLink: (email, returnUrl) => A.sendSignInLinkToEmail(auth, email, { url: returnUrl, handleCodeInApp: true }),
    isSignInLink: (href) => A.isSignInWithEmailLink(auth, href),
    completeSignInLink: async (href, email) => {
      await A.signInWithEmailLink(auth, email, href)
    },
    signOut: () => A.signOut(auth),
    cloudFor: async (uid) => firestoreCloud(fs, uid),
    deleteCloudData: async (uid) => {
      const snap = await F.getDocs(F.collection(fs, 'users', uid, 'records'))
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = F.writeBatch(fs)
        for (const d of snap.docs.slice(i, i + 400)) batch.delete(d.ref)
        await batch.commit()
      }
      return snap.size
    },
    deleteAccount: async () => {
      if (auth.currentUser !== null) await A.deleteUser(auth.currentUser)
    },
    sendFeedback: async (uid, feedback) => {
      await F.addDoc(F.collection(fs, 'feedback'), { uid, ...feedback, createdAt: F.serverTimestamp() })
    },
    votes: async (uid) => (await F.getDocs(F.collection(fs, 'users', uid, 'votes'))).docs.map((d) => d.id),
    setVote: async (uid, featureId, on) => {
      const ref = F.doc(fs, 'users', uid, 'votes', featureId)
      if (on) await F.setDoc(ref, { at: F.serverTimestamp() })
      else await F.deleteDoc(ref)
    },
    foundingApplication: async (uid) => {
      const snap = await F.getDoc(F.doc(fs, 'foundingMembers', uid))
      return snap.exists() ? { persona: snap.get('persona') as FoundingApplication['persona'], broker: String(snap.get('broker') ?? '') } : null
    },
    applyFounding: async (uid, application) => {
      await F.setDoc(F.doc(fs, 'foundingMembers', uid), { ...application, consent: true, createdAt: F.serverTimestamp() })
    },
  }
}
