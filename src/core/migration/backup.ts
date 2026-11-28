export const BACKUP_FORMAT = 'ipon-backup'
export const BACKUP_VERSION = 1

export interface BackupMeta {
  readonly exportedAt: string
  readonly app: string
  readonly counts: Readonly<Record<string, number>>
}

export interface BackupEnvelope<T = unknown> extends BackupMeta {
  readonly format: typeof BACKUP_FORMAT
  readonly version: typeof BACKUP_VERSION
  /** SHA-256 (hex) of JSON.stringify(payload): detects corruption, not deliberate edits that recompute it. */
  readonly checksum: string
  readonly payload: T
}

export type BackupProblem = 'NOT_AN_ENVELOPE' | 'UNSUPPORTED_VERSION' | 'CHECKSUM_MISMATCH'

export type VerifyResult =
  | { readonly ok: true; readonly envelope: BackupEnvelope }
  | { readonly ok: false; readonly reason: BackupProblem }

export type BackupKind = 'ipon-backup' | 'legacy' | 'unknown'

const LEGACY_KEYS = ['txs', 'prices', 'expenses', 'income', 'snapshots', 'divCalendar', 'targets', 'dividendsByYear', 'cash']

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

async function sha256Hex(input: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Versioned backup with counts and a checksum (docs/09). */
export async function createBackup<T>(payload: T, meta: BackupMeta): Promise<BackupEnvelope<T>> {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: meta.exportedAt,
    app: meta.app,
    counts: meta.counts,
    checksum: await sha256Hex(JSON.stringify(payload)),
    payload,
  }
}

/** Validates a parsed backup file before anything is restored from it. */
export async function verifyBackup(raw: unknown): Promise<VerifyResult> {
  if (!isRecord(raw) || raw['format'] !== BACKUP_FORMAT || typeof raw['version'] !== 'number' || typeof raw['checksum'] !== 'string' || !('payload' in raw)) {
    return { ok: false, reason: 'NOT_AN_ENVELOPE' }
  }
  if (raw['version'] !== BACKUP_VERSION) return { ok: false, reason: 'UNSUPPORTED_VERSION' }
  if (typeof raw['exportedAt'] !== 'string' || typeof raw['app'] !== 'string' || !isRecord(raw['counts'])) {
    return { ok: false, reason: 'NOT_AN_ENVELOPE' }
  }
  if ((await sha256Hex(JSON.stringify(raw['payload']))) !== raw['checksum']) return { ok: false, reason: 'CHECKSUM_MISMATCH' }
  // Every envelope field was checked above.
  return { ok: true, envelope: raw as unknown as BackupEnvelope }
}

/** Tells an IPON backup, legacy app data and unrelated files apart. */
export function detectBackupKind(raw: unknown): BackupKind {
  if (!isRecord(raw)) return 'unknown'
  if (raw['format'] === BACKUP_FORMAT) return 'ipon-backup'
  return LEGACY_KEYS.some((key) => key in raw) ? 'legacy' : 'unknown'
}
