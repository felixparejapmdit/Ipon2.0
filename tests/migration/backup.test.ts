import { describe, expect, it } from 'vitest'
import { createBackup, detectBackupKind, verifyBackup } from '../../src/core/migration/backup'

const META = { exportedAt: '2026-11-28T09:00:00+08:00', app: 'ipon-2.0.0-dev', counts: { events: 1 } }
const PAYLOAD = { events: [{ id: 'e1', symbol: 'FIX', quantity: '100', price: '10', fees: '10' }] }

describe('backup envelope', () => {
  it('round-trips a payload with a SHA-256 checksum and counts', async () => {
    const backup = await createBackup(PAYLOAD, META)
    expect(backup).toMatchObject({ format: 'ipon-backup', version: 1, exportedAt: META.exportedAt, app: META.app, counts: META.counts })
    expect(backup.checksum).toMatch(/^[0-9a-f]{64}$/)
    expect(await verifyBackup(JSON.parse(JSON.stringify(backup)))).toEqual({ ok: true, envelope: backup })
  })

  it('detects tampering', async () => {
    const backup = await createBackup(PAYLOAD, META)
    const tampered = { ...backup, payload: { events: [{ ...PAYLOAD.events[0], quantity: '1000' }] } }
    expect(await verifyBackup(tampered)).toEqual({ ok: false, reason: 'CHECKSUM_MISMATCH' })
  })

  it.each([
    ['not an object', null, 'NOT_AN_ENVELOPE'],
    ['wrong format', { format: 'other', version: 1, checksum: 'x', payload: {} }, 'NOT_AN_ENVELOPE'],
    ['missing checksum', { format: 'ipon-backup', version: 1, payload: {} }, 'NOT_AN_ENVELOPE'],
    ['future version', { format: 'ipon-backup', version: 99, checksum: 'x', payload: {} }, 'UNSUPPORTED_VERSION'],
  ])('rejects %s', async (_label, raw, reason) => {
    expect(await verifyBackup(raw)).toEqual({ ok: false, reason })
  })

  it('tells IPON backups, legacy app data and unknown files apart', async () => {
    expect(detectBackupKind(await createBackup(PAYLOAD, META))).toBe('ipon-backup')
    expect(detectBackupKind({ txs: [], prices: {} })).toBe('legacy')
    expect(detectBackupKind({ expenses: [] })).toBe('legacy')
    expect(detectBackupKind({ hello: 1 })).toBe('unknown')
    expect(detectBackupKind([1, 2])).toBe('unknown')
  })
})
