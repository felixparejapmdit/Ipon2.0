import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { NO_PLAN, applyEvent, hasPro, verifyPaymongoSignature, type BillingEvent } from '../../src/core/billing'

const DAY = 86_400_000
const at = (day: number) => Date.UTC(2026, 11, 1) + day * DAY
const paid = (id: string, day: number, until: number): BillingEvent => ({ id, at: at(day), type: 'paid', periodEnd: at(until) })

describe('entitlement lifecycle (docs/12)', () => {
  it('grants Pro only after a paid event, for the paid period', () => {
    const state = applyEvent(NO_PLAN, paid('evt_1', 0, 30))
    expect([hasPro(NO_PLAN, at(1)), hasPro(state, at(1)), hasPro(state, at(31))]).toEqual([false, true, false])
  })

  it('applies a replayed event once', () => {
    const once = applyEvent(NO_PLAN, paid('evt_1', 0, 30))
    expect(applyEvent(once, paid('evt_1', 0, 30))).toBe(once)
  })

  it('keeps Pro until the period ends after a cancel or a failed renewal, and ends it at once on a refund or chargeback', () => {
    const active = applyEvent(NO_PLAN, paid('evt_1', 0, 30))
    const canceled = applyEvent(active, { id: 'evt_2', at: at(5), type: 'canceled' })
    expect([canceled.status, hasPro(canceled, at(29)), hasPro(canceled, at(31))]).toEqual(['canceled', true, false])
    const failed = applyEvent(active, { id: 'evt_3', at: at(30), type: 'failed' })
    expect(failed.status).toBe('past_due')
    for (const type of ['refunded', 'chargeback'] as const) {
      const revoked = applyEvent(active, { id: `evt_${type}`, at: at(6), type })
      expect([revoked.status, hasPro(revoked, at(7))]).toEqual(['revoked', false])
    }
  })

  it('never lets an older event undo a newer one, but money returned always ends access', () => {
    const renewed = applyEvent(applyEvent(NO_PLAN, paid('evt_1', 0, 30)), paid('evt_2', 30, 60))
    const lateFailure = applyEvent(renewed, { id: 'evt_old', at: at(29), type: 'failed' })
    expect([lateFailure.status, hasPro(lateFailure, at(45))]).toEqual(['active', true])
    const lateRefund = applyEvent(renewed, { id: 'evt_refund', at: at(10), type: 'refunded' })
    expect(hasPro(lateRefund, at(45))).toBe(false)
  })
})

describe('verifyPaymongoSignature', () => {
  const secret = 'whsk_fictional_secret'
  const body = '{"data":{"id":"evt_1"}}'
  const now = 1_800_000_000_000
  const t = now / 1000
  const sign = (payload: string, time = t) => createHmac('sha256', secret).update(`${time}.${payload}`).digest('hex')

  it('accepts a signature made with the endpoint secret over the timestamp and the raw body', async () => {
    await expect(verifyPaymongoSignature(`t=${t},te=${sign(body)},li=`, body, secret, 'test', now)).resolves.toBe(true)
    await expect(verifyPaymongoSignature(`t=${t},te=,li=${sign(body)}`, body, secret, 'live', now)).resolves.toBe(true)
  })

  it('rejects a changed body, the wrong mode, an old timestamp and a malformed header', async () => {
    await expect(verifyPaymongoSignature(`t=${t},te=${sign(body)},li=`, `${body} `, secret, 'test', now)).resolves.toBe(false)
    await expect(verifyPaymongoSignature(`t=${t},te=${sign(body)},li=`, body, secret, 'live', now)).resolves.toBe(false)
    const old = t - 600
    await expect(verifyPaymongoSignature(`t=${old},te=${sign(body, old)},li=`, body, secret, 'test', now)).resolves.toBe(false)
    await expect(verifyPaymongoSignature('nonsense', body, secret, 'test', now)).resolves.toBe(false)
  })
})
