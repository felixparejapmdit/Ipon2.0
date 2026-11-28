import { useEffect, useState, type FormEvent } from 'react'
import { CloudOff, RefreshCw } from 'lucide-react'
import { useApp } from '../../app/state'
import { parseDecimal } from '../../core/decimal'
import { CLOUD_CONFIG } from '../../data/firebaseConfig'
import { formatDate, formatPeso, formatShares } from '../../lib/format'
import { bindSync, syncBinding, unbindSync } from '../../data/repository'
import { dexieLocal } from '../../data/syncLocal'
import { Badge, Button, Card, EmptyState, Field, PageHeader, Sheet, Skeleton } from '../../components/ui'
import { resolveConflict } from '../sync/engine'
import type { Conflict } from '../sync/ports'
import { loadCloudKit, type CloudKit } from './cloud'
import { refreshCounts, setSyncStatus, startAutoSync, stopAutoSync, syncNow, useSyncStatus } from './syncStatus'

const EMAIL_KEY = 'ipon-signin-email'
const rememberEmail = (email: string | null) => {
  try {
    if (email === null) localStorage.removeItem(EMAIL_KEY)
    else localStorage.setItem(EMAIL_KEY, email)
  } catch {
    // Storage can be blocked; the person is asked for the email again.
  }
}
const savedEmail = (): string | null => {
  try {
    return localStorage.getItem(EMAIL_KEY)
  } catch {
    return null
  }
}
const ago = (time: number | null) => {
  if (time === null) return 'not yet'
  const minutes = Math.round((Date.now() - time) / 60_000)
  return minutes < 1 ? 'just now' : minutes === 1 ? '1 minute ago' : minutes < 60 ? `${minutes} minutes ago` : new Date(time).toLocaleString('en-PH')
}

/** A peso amount as the app shows it; sub-centavo values stay exact so two versions never look the same when they differ. */
const exactPeso = (value: unknown): string => {
  const parsed = parseDecimal(String(value))
  return parsed === null ? String(value) : parsed.decimalPlaces() > 2 ? `₱${parsed.toString()}` : formatPeso(parsed)
}

/** A short human description of a held record, for choosing between the two versions. */
function describe(data: unknown): string {
  if (data === null || typeof data !== 'object') return 'Deleted'
  const d = data as Record<string, unknown>
  if (d['kind'] === 'TRADE') {
    const quantity = parseDecimal(String(d['quantity']))
    const fees = parseDecimal(String(d['fees']))
    return `${String(d['side']) === 'SELL' ? 'Sell' : 'Buy'} ${quantity === null ? String(d['quantity']) : formatShares(quantity)} ${String(d['symbol'])} at ${exactPeso(d['price'])} on ${formatDate(String(d['date']))}${fees !== null && !fees.isZero() ? `, fees ${exactPeso(d['fees'])}` : ''}`
  }
  if (typeof d['ratePerShare'] === 'string') return `${String(d['symbol'])} ${exactPeso(d['ratePerShare'])} a share, ex ${formatDate(String(d['exDate']))}, pays ${formatDate(String(d['payDate']))}`
  return `${String(d['symbol'] ?? d['id'] ?? 'Record')} (${Object.keys(d).length} details)`
}

function SignIn({ kit }: { readonly kit: CloudKit }) {
  const { notify } = useApp()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  const [busy, setBusy] = useState(false)

  async function google() {
    setBusy(true)
    try {
      await kit.signInWithGoogle()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Google sign-in did not finish.')
    } finally {
      setBusy(false)
    }
  }
  async function link(event: FormEvent) {
    event.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter your email address.')
    setBusy(true)
    setError(undefined)
    try {
      await kit.sendSignInLink(email.trim(), `${window.location.origin}${window.location.pathname}`)
      rememberEmail(email.trim())
      setSent(true)
      notify('Sign-in link sent.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The link could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
      <Card>
        <h2 className="text-base font-semibold">Sign in to sync</h2>
        <p className="mt-1 text-sm text-muted">Use IPON on your phone and computer with the same records, and keep a copy in your account.</p>
        <Button variant="primary" className="mt-4 w-full" disabled={busy} onClick={() => void google()}>
          Continue with Google
        </Button>
        <form onSubmit={(event) => void link(event)} noValidate className="mt-4 grid gap-3 border-t border-line pt-4">
          <Field label="Or get a sign-in link by email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" disabled={busy}>
            Email me a link
          </Button>
          {sent && <p className="text-sm text-muted">Check your inbox for a link from IPON. Open it on this device to finish signing in.</p>}
        </form>
      </Card>
      <Card>
        <h2 className="text-base font-semibold">What sync does with your data</h2>
        <ul className="mt-2 grid gap-1.5 text-sm text-muted">
          <li>Nothing leaves this device until you turn sync on for it.</li>
          <li>Your records go to your own account in Google Firebase, which only you can read.</li>
          <li>Changes to the same trade on two devices are never merged silently: IPON asks you which to keep.</li>
          <li>You can turn sync off, delete your cloud copy or delete your account at any time.</li>
          <li>Signing in is free; no password is stored by IPON.</li>
        </ul>
      </Card>
    </div>
  )
}

export function AccountPage() {
  const { db, demo, notify } = useApp()
  const status = useSyncStatus()
  const [kit, setKit] = useState<CloudKit | null>(null)
  const [conflicts, setConflicts] = useState<readonly Conflict[]>([])
  const [confirm, setConfirm] = useState<'signout' | 'erase' | 'account' | null>(null)
  const [needEmail, setNeedEmail] = useState(false)
  const [linkEmail, setLinkEmail] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (CLOUD_CONFIG === null || demo) return
    let off = () => {}
    let cancelled = false
    void (async () => {
      const bound = await syncBinding(db)
      setSyncStatus({ bound })
      await refreshCounts(db)
      const loaded = await loadCloudKit(CLOUD_CONFIG)
      if (cancelled) return
      setKit(loaded)
      off = loaded.onUser((user) => {
        setSyncStatus({ user })
        // Signing back in on a device that already syncs for this account resumes syncing.
        void syncBinding(db).then((current) => {
          if (user !== null && current === user.uid) startAutoSync(db, loaded, user.uid)
        })
      })
      const href = window.location.href
      if (loaded.isSignInLink(href)) {
        const email = savedEmail()
        if (email === null) setNeedEmail(true)
        else await finishLink(loaded, href, email)
      }
    })()
    return () => {
      cancelled = true
      off()
    }
  }, [db, demo])

  useEffect(() => {
    void db.conflicts.toArray().then(setConflicts)
  }, [db, status.conflicts, status.lastSynced])

  async function finishLink(loaded: CloudKit, href: string, email: string) {
    try {
      await loaded.completeSignInLink(href, email)
      rememberEmail(null)
      window.history.replaceState(null, '', `${window.location.pathname}#/account`)
      setNeedEmail(false)
      notify('Signed in.')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'That sign-in link did not work. Request a new one.')
    }
  }

  const user = status.user
  async function turnOn() {
    if (kit === null || user === null) return
    setBusy(true)
    try {
      await bindSync(db, user.uid)
      setSyncStatus({ bound: user.uid })
      await refreshCounts(db)
      startAutoSync(db, kit, user.uid)
      notify('Sync is on for this device.')
    } finally {
      setBusy(false)
    }
  }
  async function turnOff() {
    stopAutoSync()
    await unbindSync(db)
    setSyncStatus({ bound: null, pending: 0, conflicts: 0 })
    notify('Sync is off for this device. Your records stay here.')
  }
  async function choose(conflict: Conflict, choice: 'mine' | 'theirs') {
    await resolveConflict(dexieLocal(db), conflict, choice, Date.now())
    await refreshCounts(db)
    if (kit !== null && user !== null) void syncNow(db, kit, user.uid)
  }
  async function confirmed() {
    if (kit === null) return
    setBusy(true)
    try {
      if (confirm === 'signout') {
        stopAutoSync()
        await kit.signOut()
        notify('Signed out. Your records stay on this device.')
      } else if (user !== null && (confirm === 'erase' || confirm === 'account')) {
        stopAutoSync()
        const removed = await kit.deleteCloudData(user.uid)
        await unbindSync(db)
        setSyncStatus({ bound: null })
        if (confirm === 'account') {
          await kit.deleteAccount()
          notify('Your account and its cloud copy are deleted. Your records stay on this device.')
        } else notify(`Deleted ${removed} records from your cloud copy. Sync is off; your records stay on this device.`)
      }
      setConfirm(null)
    } catch (e) {
      const recent = e instanceof Error && e.message.includes('requires-recent-login')
      notify(recent ? 'For your security, sign out and sign in again, then delete your account.' : e instanceof Error ? e.message : 'That did not finish.')
    } finally {
      setBusy(false)
    }
  }

  if (CLOUD_CONFIG === null) {
    return (
      <>
        <PageHeader title="Account & sync" />
        <Card>
          <EmptyState icon={CloudOff} title="This version keeps everything on this device">
            Cloud sync isn’t switched on in this build yet. Your records are safe here; to move them, download a backup in Settings and restore it on the other device.
          </EmptyState>
        </Card>
      </>
    )
  }
  if (demo) {
    return (
      <>
        <PageHeader title="Account & sync" />
        <Card>
          <EmptyState icon={CloudOff} title="Sync is off in the demo">
            The demo portfolio never leaves this device. Exit the demo to set up sync for your own records.
          </EmptyState>
        </Card>
      </>
    )
  }
  if (kit === null) return <Skeleton className="h-96 rounded-2xl" />

  return (
    <>
      <PageHeader title="Account & sync" description="Use IPON on more than one device. Sync is optional and you stay in control." />
      {needEmail && (
        <Card className="mb-4">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void finishLink(kit, window.location.href, linkEmail.trim())
            }}
            className="grid gap-3"
          >
            <Field label="Confirm the email that received the link" type="email" autoComplete="email" value={linkEmail} onChange={(e) => setLinkEmail(e.target.value)} />
            <Button type="submit" variant="primary">
              Finish signing in
            </Button>
          </form>
        </Card>
      )}
      {user === null ? (
        <SignIn kit={kit} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
          <Card>
            <p className="text-sm text-muted">Signed in as</p>
            <p className="mt-0.5 font-semibold [overflow-wrap:anywhere]">{user.email ?? user.name ?? 'your account'}</p>
            {status.bound === null ? (
              <div className="mt-4 border-t border-line pt-4">
                <h2 className="text-base font-semibold">Turn on sync for this device</h2>
                <p className="mt-1 text-sm text-muted">IPON uploads this device’s records to your account and keeps them up to date. Nothing else is shared.</p>
                <Button variant="primary" className="mt-3" disabled={busy} onClick={() => void turnOn()}>
                  Turn on sync
                </Button>
              </div>
            ) : status.bound !== user.uid ? (
              <div className="mt-4 rounded-xl bg-warn-soft px-3 py-3 text-sm text-warn">
                This device’s records belong to a different account, so IPON won’t mix them into this one. Sign out and back in with that account, or turn off sync for this device first.
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={() => void turnOff()}>Turn off sync for this device</Button>
                </div>
              </div>
            ) : (
              <div className="mt-4 border-t border-line pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={status.phase === 'error' ? 'warn' : status.conflicts > 0 ? 'gold' : 'gain'}>
                    {status.phase === 'syncing' ? 'Syncing…' : status.phase === 'error' ? 'Not synced' : status.conflicts > 0 ? 'Needs your choice' : 'Sync on'}
                  </Badge>
                  <span className="text-sm text-muted">Last synced {ago(status.lastSynced)}</span>
                </div>
                {status.message !== null && <p className="mt-2 text-sm text-warn">{status.message}</p>}
                <p className="mt-2 text-sm text-muted">
                  {status.phase === 'syncing'
                    ? 'Syncing with your account…'
                    : status.pending > 0
                      ? `${status.pending} ${status.pending === 1 ? 'change is' : 'changes are'} waiting to upload.`
                      : status.lastSynced !== null
                        ? 'Everything on this device is uploaded.'
                        : 'Not synced yet.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button disabled={status.phase === 'syncing'} onClick={() => void syncNow(db, kit, user.uid)}>
                    <RefreshCw aria-hidden="true" className="size-4" strokeWidth={2} />
                    Sync now
                  </Button>
                  <Button variant="ghost" onClick={() => void turnOff()}>
                    Turn off sync here
                  </Button>
                </div>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              <Button onClick={() => setConfirm('signout')}>Sign out</Button>
              <Button variant="ghost" className="text-loss" onClick={() => setConfirm('erase')}>
                Delete my cloud copy
              </Button>
              <Button variant="ghost" className="text-loss" onClick={() => setConfirm('account')}>
                Delete my account
              </Button>
            </div>
          </Card>

          <Card>
            <h2 className="text-base font-semibold">Changes that need your choice</h2>
            {conflicts.length === 0 ? (
              <p className="mt-2 text-sm text-muted">None. When the same trade or dividend date changes on two devices, IPON shows both versions here instead of guessing.</p>
            ) : (
              <ul className="mt-3 grid gap-3">
                {conflicts.map((conflict) => (
                  <li key={conflict.id} className="rounded-xl border border-line p-3">
                    <p className="text-sm font-semibold">{conflict.collection === 'events' ? 'A trade' : 'A dividend date'} changed on two devices</p>
                    <dl className="mt-2 grid gap-1.5 text-sm">
                      <div>
                        <dt className="text-xs uppercase tracking-[0.06em] text-subtle">This device</dt>
                        <dd>{describe(conflict.local)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs uppercase tracking-[0.06em] text-subtle">Other device</dt>
                        <dd>{describe(conflict.remote.data)}</dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button onClick={() => void choose(conflict, 'mine')}>Keep this device’s</Button>
                      <Button onClick={() => void choose(conflict, 'theirs')}>Keep the other device’s</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <Sheet
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'signout' ? 'Sign out?' : confirm === 'erase' ? 'Delete your cloud copy?' : 'Delete your account?'}
        footer={
          <div className="flex gap-2">
            <Button className="flex-1" data-autofocus onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button variant={confirm === 'signout' ? 'primary' : 'danger'} className="flex-1" disabled={busy} onClick={() => void confirmed()}>
              {confirm === 'signout' ? 'Sign out' : 'Delete'}
            </Button>
          </div>
        }
      >
        <p className="text-[15px] text-muted">
          {confirm === 'signout'
            ? status.pending > 0
              ? `${status.pending} ${status.pending === 1 ? 'change hasn’t' : 'changes haven’t'} uploaded yet. They stay on this device and upload when you sign in again. Your records stay here; on a shared device, delete them in Settings.`
              : 'Your records stay on this device. On a shared device, delete them in Settings.'
            : confirm === 'erase'
              ? 'This permanently removes every record from your account in the cloud and turns sync off. The records on this device stay. Other signed-in devices keep their own copies.'
              : 'This permanently removes your cloud copy and your sign-in account. The records on this device stay. It can’t be undone.'}
        </p>
      </Sheet>
    </>
  )
}
