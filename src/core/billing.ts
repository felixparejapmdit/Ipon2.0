/**
 * Subscription entitlement (docs/12), for the server that receives payment webhooks. Provider-neutral: mapping
 * PayMongo event names onto these events waits for the owner's account and its test events (D-044).
 */
export type PlanStatus = 'none' | 'active' | 'past_due' | 'canceled' | 'revoked'

export interface Entitlement {
  readonly status: PlanStatus
  /** End of the paid period (ms); Pro lasts until then while active, past due or canceled. */
  readonly periodEnd: number | null
  /** Time of the newest event applied, so an older event arriving late cannot undo it. */
  readonly lastEventAt: number
  /** Recent event ids, so a replayed webhook is applied once. */
  readonly seen: readonly string[]
}

export type BillingEvent =
  | { readonly id: string; readonly at: number; readonly type: 'paid'; readonly periodEnd: number }
  | { readonly id: string; readonly at: number; readonly type: 'failed' | 'canceled' | 'refunded' | 'chargeback' }

export const NO_PLAN: Entitlement = { status: 'none', periodEnd: null, lastEventAt: 0, seen: [] }

export function applyEvent(state: Entitlement, event: BillingEvent): Entitlement {
  if (state.seen.includes(event.id)) return state
  const seen = [...state.seen, event.id].slice(-200)
  const moneyReturned = event.type === 'refunded' || event.type === 'chargeback'
  // Out of order: an older event never undoes a newer one, except money returned, which always ends access.
  if (event.at < state.lastEventAt && !moneyReturned) return { ...state, seen }
  const lastEventAt = Math.max(state.lastEventAt, event.at)
  switch (event.type) {
    case 'paid':
      return { status: 'active', periodEnd: Math.max(state.periodEnd ?? 0, event.periodEnd), lastEventAt, seen }
    case 'failed':
      return { ...state, status: state.status === 'active' ? 'past_due' : state.status, lastEventAt, seen }
    case 'canceled':
      return { ...state, status: state.status === 'none' ? 'none' : 'canceled', lastEventAt, seen }
    case 'refunded':
    case 'chargeback':
      return { status: 'revoked', periodEnd: null, lastEventAt, seen }
  }
}

/** Pro until the paid period ends; a failed renewal or a cancel keeps the time already paid for. */
export function hasPro(state: Entitlement, now: number): boolean {
  return (state.status === 'active' || state.status === 'past_due' || state.status === 'canceled') && state.periodEnd !== null && now < state.periodEnd
}

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')

/**
 * PayMongo's `Paymongo-Signature: t=<seconds>,te=<test sig>,li=<live sig>`, where each signature is HMAC-SHA256 of
 * `<t>.<raw body>` with the webhook's signing secret. The docs disagree on details, so confirm with a live test event
 * before going live. Timestamps older than the tolerance are refused against replays.
 */
export async function verifyPaymongoSignature(header: string, rawBody: string, secret: string, mode: 'test' | 'live', now: number, toleranceSeconds = 300): Promise<boolean> {
  const parts = new Map(header.split(',').map((part) => part.trim().split('=') as [string, string | undefined]))
  const t = Number(parts.get('t'))
  const given = parts.get(mode === 'live' ? 'li' : 'te') ?? ''
  if (!Number.isFinite(t) || given === '' || Math.abs(now / 1000 - t) > toleranceSeconds) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${rawBody}`)))
  if (expected.length !== given.length) return false
  let difference = 0
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ given.charCodeAt(i)
  return difference === 0
}
