import { useId, useState } from 'react'
import { BadgeCheck, MessageSquare, Vote } from 'lucide-react'
import { href } from '../../app/router'
import { useApp } from '../../app/state'
import { PHASE_2 } from '../../content/roadmap'
import { CLOUD_CONFIG } from '../../data/firebaseConfig'
import { Button, Card, Field, Segmented, Sheet, Switch, cn } from '../../components/ui'
import { minutesToFirstTrade, setupFlags } from '../overview/cards'
import { FOCUSES, parseLayout } from '../overview/dashboard'
import { usePortfolio } from '../portfolio/usePortfolio'
import { loadCloudKit, type CloudUser, type Feedback, type FoundingApplication } from './cloud'
import { useSyncStatus } from './syncStatus'

const VERSION = '2.0.0-dev'
const MAX = 2000
type Mode = 'feedback' | 'votes' | 'founding'
const TITLES: Record<Mode, string> = { feedback: 'Send feedback', votes: 'Vote on the roadmap', founding: 'Join the Founding Members' }

const layoutChosen = (): boolean => {
  try {
    return parseLayout(JSON.parse(localStorage.getItem('ipon-dashboard') ?? 'null')).chosen
  } catch {
    return false
  }
}

/**
 * Feedback, roadmap votes and Founding Members applications (docs/05, docs/16). Each needs sign-in so real people can
 * be told from spam; Firebase loads only when a sheet opens. Nothing sent includes records or amounts.
 */
export function FeedbackCard() {
  const { notify } = useApp()
  const { data, view } = usePortfolio()
  const status = useSyncStatus()
  const messageId = useId()
  const [mode, setMode] = useState<Mode | null>(null)
  // undefined while checking who is signed in.
  const [user, setUser] = useState<CloudUser | null | undefined>(undefined)
  const [kind, setKind] = useState<Feedback['kind']>('idea')
  const [message, setMessage] = useState('')
  const [shareSetup, setShareSetup] = useState(false)
  const [votes, setVotes] = useState<readonly string[]>([])
  const [application, setApplication] = useState<FoundingApplication | null>(null)
  const [persona, setPersona] = useState<FoundingApplication['persona']>('income')
  const [broker, setBroker] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (CLOUD_CONFIG === null) return null
  const config = CLOUD_CONFIG
  const kit = () => loadCloudKit(config)

  async function open(next: Mode) {
    setMode(next)
    setError(null)
    setUser(undefined)
    try {
      const loaded = await kit()
      const current = await new Promise<CloudUser | null>((resolve) => {
        const off = loaded.onUser((signedIn) => {
          queueMicrotask(() => off())
          resolve(signedIn)
        })
      })
      if (current !== null && next === 'votes') setVotes(await loaded.votes(current.uid))
      if (current !== null && next === 'founding') setApplication(await loaded.foundingApplication(current.uid))
      setUser(current)
    } catch {
      setUser(null)
      setError('This could not be opened. Check your connection and try again.')
    }
  }

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(`${failure} ${e instanceof Error ? e.message : ''}`.trim())
    } finally {
      setBusy(false)
    }
  }

  const signedIn = user !== null && user !== undefined ? user : null

  const sendFeedback = () =>
    run(async () => {
      const text = message.trim()
      if (signedIn === null) return
      if (text === '') throw new Error('Write a few words first.')
      const setup = shareSetup && data !== undefined && view !== undefined ? { minutesToFirstTrade: minutesToFirstTrade(data), stepsDone: setupFlags(data, view, layoutChosen(), status.bound !== null).filter(Boolean).length } : undefined
      await (await kit()).sendFeedback(signedIn.uid, { kind, message: text.slice(0, MAX), route: window.location.hash.slice(0, 60) || '#/', version: VERSION, ...(setup === undefined ? {} : { setup }) })
      notify('Thank you. Your feedback was sent.')
      setMode(null)
      setMessage('')
      setShareSetup(false)
    }, 'It was not sent.')

  const toggleVote = (id: string, on: boolean) =>
    run(async () => {
      if (signedIn === null) return
      await (await kit()).setVote(signedIn.uid, id, on)
      setVotes((all) => (on ? [...all, id] : all.filter((v) => v !== id)))
    }, 'Your vote was not saved.')

  const apply = () =>
    run(async () => {
      if (signedIn === null) return
      if (!consent) throw new Error('Tick the consent switch to apply.')
      const next = { persona, broker: broker.trim().slice(0, 40) }
      await (await kit()).applyFounding(signedIn.uid, next)
      setApplication(next)
      notify('Thank you. Your application was received.')
    }, 'Your application was not sent.')

  const body = () => {
    if (user === undefined) return <p className="text-[15px] text-muted">Checking your sign-in…</p>
    if (signedIn === null)
      return (
        <p className="text-[15px] text-muted">
          Sign in under{' '}
          <a href={href.account} onClick={() => setMode(null)} className="font-semibold text-gold-ink underline underline-offset-2">
            Account &amp; sync
          </a>{' '}
          first, so we can tell real people from spam. Signing in does not turn on sync.
        </p>
      )
    if (mode === 'votes')
      return (
        <div>
          <p className="mb-2 text-[15px] text-muted">Pick what you want first. Your votes are private; only totals guide the order.</p>
          <ul className="divide-y divide-line">
            {PHASE_2.map((item) => (
              <li key={item.id} className="py-1">
                <Switch label={item.title} description={item.text} checked={votes.includes(item.id)} onChange={(on) => void toggleVote(item.id, on)} />
              </li>
            ))}
          </ul>
        </div>
      )
    if (mode === 'founding')
      return application !== null ? (
        <p className="flex items-start gap-2 text-[15px] text-muted">
          <BadgeCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-gain" />
          You have applied. We will contact you at your sign-in email when places open. Founding Members get every Pro feature during the beta and the founding price after it.
        </p>
      ) : (
        <div className="grid gap-4">
          <p className="text-[15px] text-muted">A small group of Filipino investors tries IPON before launch and tells us what to fix. Places are limited.</p>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">What do you care about most?</legend>
            <div className="grid gap-2">
              {FOCUSES.map((focus) => (
                <label key={focus.id} className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus', persona === focus.id ? 'border-gold bg-gold-soft' : 'border-line')}>
                  <input type="radio" name="founding-persona" className="sr-only" checked={persona === focus.id} onChange={() => setPersona(focus.id)} />
                  <span className="font-semibold">{focus.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Your broker (optional)" value={broker} maxLength={40} onChange={(e) => setBroker(e.target.value)} hint="For testing imports later. No account numbers." />
          <Switch label="I agree to be contacted about the beta" description="By email, about testing and feedback. You can leave the program at any time." checked={consent} onChange={(on) => { setConsent(on); setError(null) }} />
        </div>
      )
    return (
      <div className="grid gap-4">
        <Segmented<Feedback['kind']>
          label="What is it about?"
          name="feedback-kind"
          value={kind}
          options={[
            { value: 'idea', label: 'Idea' },
            { value: 'problem', label: 'Problem' },
            { value: 'other', label: 'Other' },
          ]}
          onChange={setKind}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={messageId} className="text-sm font-semibold">
            Your message
          </label>
          <textarea
            id={messageId}
            value={message}
            maxLength={MAX}
            rows={5}
            onChange={(e) => setMessage(e.target.value)}
            aria-describedby={`${messageId}-hint`}
            className="w-full rounded-xl border border-line-strong bg-bg px-3.5 py-3 text-base text-ink placeholder:text-subtle transition focus:border-focus"
          />
          <p id={`${messageId}-hint`} className="text-[13px] text-subtle">
            Please leave out account numbers and amounts. {message.length.toLocaleString('en-PH')} of {MAX.toLocaleString('en-PH')} characters.
          </p>
        </div>
        <Switch label="Include my setup progress" description="How many setup steps you have done and how long your first trade took. No records or amounts." checked={shareSetup} onChange={setShareSetup} />
      </div>
    )
  }

  // Signed out there is nothing to send, so the sheet only offers Done.
  const action = signedIn === null ? null : mode === 'feedback' ? { label: 'Send', run: sendFeedback } : mode === 'founding' && application === null ? { label: 'Apply', run: apply } : null

  return (
    <>
      <Card>
        <h2 className="text-base font-semibold">Help shape IPON</h2>
        <p className="mt-1 text-sm text-muted">Tell us what to fix, vote for what comes next, or join the Founding Members beta. Nothing you send includes your records or amounts.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => void open('feedback')}>
            <MessageSquare aria-hidden="true" className="size-5" strokeWidth={1.8} />
            Send feedback
          </Button>
          <Button onClick={() => void open('votes')}>
            <Vote aria-hidden="true" className="size-5" strokeWidth={1.8} />
            Vote on the roadmap
          </Button>
          <Button onClick={() => void open('founding')}>
            <BadgeCheck aria-hidden="true" className="size-5" strokeWidth={1.8} />
            Founding Members
          </Button>
        </div>
      </Card>
      <Sheet
        open={mode !== null}
        onClose={() => setMode(null)}
        title={mode === null ? '' : TITLES[mode]}
        footer={
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setMode(null)} data-autofocus>
              {action === null ? 'Done' : 'Cancel'}
            </Button>
            {action !== null && (
              <Button variant="primary" className="flex-1" disabled={busy || signedIn === null} onClick={() => void action.run()}>
                {action.label}
              </Button>
            )}
          </div>
        }
      >
        {body()}
        {error !== null && (
          <p role="alert" className="mt-4 rounded-xl bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
            {error}
          </p>
        )}
      </Sheet>
    </>
  )
}
