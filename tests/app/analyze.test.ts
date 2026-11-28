import { describe, expect, it } from 'vitest'
import { createBackup } from '../../src/core/migration/backup'
import { analyzeImportText, readLegacyStorage } from '../../src/features/import/analyze'

describe('readLegacyStorage', () => {
  it('reads only the legacy pse-v3 key and never the API key', () => {
    const asked: string[] = []
    const storage = { getItem: (key: string) => (asked.push(key), key === 'pse-v3' ? '{"txs":[]}' : 'secret') }
    expect(readLegacyStorage(storage)).toBe('{"txs":[]}')
    expect(asked).toEqual(['pse-v3'])
  })

  it('returns null when storage is missing, empty or blocked', () => {
    expect(readLegacyStorage(undefined)).toBeNull()
    expect(readLegacyStorage({ getItem: () => null })).toBeNull()
    expect(readLegacyStorage({ getItem: () => { throw new Error('blocked') } })).toBeNull()
  })
})

const OPTIONS = { importedAt: '2026-11-28T09:00:00+08:00', today: '2026-11-28' }

describe('analyzeImportText', () => {
  it('reads data from the previous IPON app', async () => {
    const text = JSON.stringify({ txs: [{ id: 1, sym: 'XBNK', d: '2025-01-10', t: 'Buy', p: 100, n: 10 }] })
    const result = await analyzeImportText(text, OPTIONS)
    expect(result.kind).toBe('legacy')
    if (result.kind === 'legacy') {
      expect(result.migrated.counts.transactions.migrated).toBe(1)
      expect(result.raw).toBe(text)
    }
  })

  it('accepts an intact IPON backup', async () => {
    const backup = await createBackup({ schema: 'ipon-portfolio' }, { exportedAt: OPTIONS.importedAt, app: 'ipon', counts: {} })
    const result = await analyzeImportText(JSON.stringify(backup), OPTIONS)
    expect(result.kind).toBe('ipon-backup')
  })

  it.each([
    ['not JSON', 'not json at all', /not valid JSON/],
    ['an unrelated file', JSON.stringify({ hello: 'world' }), /isn't an IPON backup/],
    ['an empty file', '', /empty/],
  ])('explains %s', async (_label, text, message) => {
    const result = await analyzeImportText(text, OPTIONS)
    expect(result.kind).toBe('error')
    if (result.kind === 'error') expect(result.message).toMatch(message)
  })

  it('refuses a damaged backup', async () => {
    const backup = await createBackup({ schema: 'ipon-portfolio', cash: '1' }, { exportedAt: OPTIONS.importedAt, app: 'ipon', counts: {} })
    const damaged = { ...backup, payload: { schema: 'ipon-portfolio', cash: '999' } }
    const result = await analyzeImportText(JSON.stringify(damaged), OPTIONS)
    expect(result.kind).toBe('error')
    if (result.kind === 'error') expect(result.message).toMatch(/damaged/)
  })

  it('refuses files that are too large to be a portfolio', async () => {
    const result = await analyzeImportText(' '.repeat(25 * 1024 * 1024), OPTIONS)
    expect(result.kind).toBe('error')
  })
})
