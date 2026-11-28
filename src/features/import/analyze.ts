import type { IsoDate } from '../../core/dates'
import { detectBackupKind, verifyBackup, type BackupEnvelope, type BackupProblem } from '../../core/migration/backup'
import { LEGACY_STORAGE_KEY, migrateLegacy, type MigratedPortfolio } from '../../core/migration/legacy'

/** The previous app's saved data in this browser (same address only). Reads `pse-v3` only, never the API key. */
export function readLegacyStorage(storage: Pick<Storage, 'getItem'> | undefined): string | null {
  try {
    return storage?.getItem(LEGACY_STORAGE_KEY) ?? null
  } catch {
    return null // storage blocked: the file import still works
  }
}

/** Larger files cannot be a personal portfolio and would freeze the page. */
export const MAX_IMPORT_CHARS = 20 * 1024 * 1024

export type ImportAnalysis =
  | { readonly kind: 'legacy'; readonly migrated: MigratedPortfolio; readonly raw: string }
  | { readonly kind: 'ipon-backup'; readonly envelope: BackupEnvelope; readonly raw: string }
  | { readonly kind: 'error'; readonly message: string }

const BACKUP_PROBLEMS: Record<BackupProblem, string> = {
  CHECKSUM_MISMATCH: 'This backup is damaged: its checksum does not match its contents. Use another copy.',
  UNSUPPORTED_VERSION: 'This backup was made by a newer version of IPON. Update IPON and try again.',
  NOT_AN_ENVELOPE: 'This backup file is incomplete.',
}

/** Reads a chosen file's text and says what it is, without saving anything. */
export async function analyzeImportText(text: string, options: { readonly importedAt: string; readonly today: IsoDate }): Promise<ImportAnalysis> {
  if (text.length > MAX_IMPORT_CHARS) return { kind: 'error', message: 'This file is too large to be an IPON portfolio (over 20 MB).' }
  if (text.trim() === '') return { kind: 'error', message: 'This file is empty.' }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { kind: 'error', message: 'This file is not valid JSON. Choose the .json file you exported from IPON.' }
  }
  switch (detectBackupKind(parsed)) {
    case 'ipon-backup': {
      const verified = await verifyBackup(parsed)
      return verified.ok ? { kind: 'ipon-backup', envelope: verified.envelope, raw: text } : { kind: 'error', message: BACKUP_PROBLEMS[verified.reason] }
    }
    case 'legacy':
      return { kind: 'legacy', migrated: migrateLegacy(parsed, options), raw: text }
    default:
      return { kind: 'error', message: "This file isn't an IPON backup or data from the previous IPON app." }
  }
}
