import { describe, expect, it } from 'vitest'
import { readCloudConfig } from '../../src/data/firebaseConfig'

const full = {
  VITE_FIREBASE_API_KEY: ' demo-key ',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-ipon.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo-ipon',
  VITE_FIREBASE_APP_ID: '1:123:web:abc',
}

describe('readCloudConfig', () => {
  it('reads a complete web config, trimmed', () => {
    expect(readCloudConfig(full)).toEqual({ apiKey: 'demo-key', authDomain: 'demo-ipon.firebaseapp.com', projectId: 'demo-ipon', appId: '1:123:web:abc', emulators: false })
  })

  it('turns on the local emulators only when asked', () => {
    expect(readCloudConfig({ ...full, VITE_FIREBASE_EMULATORS: '1' })?.emulators).toBe(true)
  })

  it.each(['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'])('stays local-only without %s', (key) => {
    expect(readCloudConfig({ ...full, [key]: '  ' })).toBeNull()
  })
})
