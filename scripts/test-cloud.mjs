// Runs the cloud tests inside the Firebase emulators (offline demo project, nothing deployed).
// The emulators need Java: JAVA_HOME, Java on PATH, or IPON's portable JRE in %LOCALAPPDATA%\IPON\tools\jre-21.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const java = process.platform === 'win32' ? 'java.exe' : 'java'
const candidates = [process.env.JAVA_HOME && join(process.env.JAVA_HOME, 'bin'), process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'IPON', 'tools', 'jre-21', 'bin')].filter(Boolean)
const javaDir = candidates.find((dir) => existsSync(join(dir, java)))
const pathKey = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH'
const env = { ...process.env, [pathKey]: javaDir ? `${javaDir}${delimiter}${process.env[pathKey] ?? ''}` : process.env[pathKey] }

const firebase = fileURLToPath(new URL('../node_modules/firebase-tools/lib/bin/firebase.js', import.meta.url))
const result = spawnSync(process.execPath, [firebase, 'emulators:exec', '--only', 'auth,firestore', 'npx vitest run --config vitest.cloud.config.ts'], { stdio: 'inherit', env })
process.exit(result.status ?? 1)
