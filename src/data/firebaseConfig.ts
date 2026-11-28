/** Firebase web app settings: public identifiers set at build time (docs/11), never secrets. */
export interface CloudConfig {
  readonly apiKey: string
  readonly authDomain: string
  readonly projectId: string
  readonly appId: string
  /** Use the local Firebase emulators (development and tests only). */
  readonly emulators: boolean
}

/** Null when the build has no Firebase project: IPON then runs local-only and says so. */
export function readCloudConfig(env: Readonly<Record<string, unknown>>): CloudConfig | null {
  const get = (key: string): string | null => {
    const value = env[key]
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
  }
  const apiKey = get('VITE_FIREBASE_API_KEY')
  const authDomain = get('VITE_FIREBASE_AUTH_DOMAIN')
  const projectId = get('VITE_FIREBASE_PROJECT_ID')
  const appId = get('VITE_FIREBASE_APP_ID')
  if (apiKey === null || authDomain === null || projectId === null || appId === null) return null
  return { apiKey, authDomain, projectId, appId, emulators: get('VITE_FIREBASE_EMULATORS') === '1' }
}

/** This build's cloud settings. */
export const CLOUD_CONFIG: CloudConfig | null = readCloudConfig(import.meta.env as Readonly<Record<string, unknown>>)
