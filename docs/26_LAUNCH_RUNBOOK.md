# 26 Launch Runbook (Stage 08)

Prepared locally on 2026-12-05. Nothing here has been run against a live Firebase project. Every deploy step needs the owner's explicit approval.

## 1. What the owner provides
| Item | Where to find it | Used for |
|---|---|---|
| Firebase project ID | Firebase console → Project settings → General | `.firebaserc` alias `prod`, `VITE_FIREBASE_PROJECT_ID` |
| Web app config: apiKey, authDomain, projectId, appId | Project settings → Your apps → Web app → SDK setup and configuration (choose "Config") | `VITE_FIREBASE_*` at build (see `.env.example`). Public identifiers, not secrets |
| Sign-in providers on | Authentication → Sign-in method: Google; Email/Password with "Email link (passwordless sign-in)" | Sign-in on the Account screen |
| Authorized domains | Authentication → Settings → Authorized domains: the production domain, `<project>.web.app`, `<project>.firebaseapp.com` | Google sign-in and email links |
| Firestore database | Firestore → Create database, Native mode. Location cannot be changed later; recommended `asia-southeast1` (Singapore), the nearest region to the Philippines | Sync, feedback, votes, applications |
| Budget alerts | Google Cloud console → Billing → Budgets & alerts | Cost safeguard (section 6) |
| Production domain and DNS access | Your registrar | Custom domain on Firebase Hosting, `SITE_URL` |
| Support email | — | Pricing, privacy and app footers |

## 2. Before the first deploy (local)
1. `npm ci`, then `npm run typecheck`, `npm test`, `npm run test:cloud` (Java 21), `npm run build`: all must pass.
2. Create `.env.local` from `.env.example` with the web config and `SITE_URL=https://<domain>` (no trailing slash). Build again: `dist/sitemap.xml` and canonical links must appear; the build warns if `SITE_URL` is missing.
3. Check `dist/robots.txt` lists the sitemap, and that `dist/app/index.html` still has `<meta name="robots" content="noindex">`.

## 3. Deploy, in order (each step needs approval)
1. `npx firebase use --add` → pick the project, alias `prod`.
2. Rules: `npx firebase deploy --only firestore:rules`. Then in the console, Rules → confirm the version.
3. Preview channel: `npx firebase hosting:channel:deploy preview --expires 7d`. Run the smoke tests (section 7) on the preview URL, including headers.
4. Live: `npx firebase deploy --only hosting`.
5. Custom domain: Hosting → Add custom domain → add the DNS records it shows → wait for the certificate.
6. Add the domain to Authentication → Authorized domains.

## 4. Rollback
- Hosting: console → Hosting → Release history → the previous release → Roll back. Data is not touched; everyone's records live on their own devices or in Firestore.
- Rules: console → Firestore → Rules → history → restore the previous version, or deploy the previous `firestore.rules` from git.
- Service worker: a rolled-back release is picked up on the next visit; the app asks before reloading, so no half-entered trade is lost.

## 5. Hosting configuration (firebase.json)
Public pages are static files; `/app/**` falls back to the app shell. Headers: `no-cache` on pages and the service worker, one-year immutable cache on `/assets/**` (file names carry content hashes), `X-Robots-Tag: noindex` on `/app/**`, plus `nosniff`, `Referrer-Policy`, `Permissions-Policy` and `X-Frame-Options: DENY`. Source maps are excluded from upload. Checked on the local hosting emulator on 2026-12-05: status codes, `/tools` → `/tools/` redirect and the `/app/**` fallback work; the emulator did not apply custom headers or the upload exclusion, so both are smoke tests on the preview channel. A Content-Security-Policy is not set yet: it must allow Firebase Auth (`apis.google.com`, `*.googleapis.com`, the authDomain frame) and is tested on the preview channel before it goes live.

## 6. Cost safeguards (Blaze has no hard spending cap)
- Budget alerts at a monthly amount the owner chooses, with emails at 50%, 90% and 100%. Alerts warn; they do not stop spending.
- Watch Firestore usage (console → Firestore → Usage) daily during the beta. Sync writes one document per changed record and reads only changes since the last sync.
- Cloud Functions, when approved for payments: 2nd gen, region `asia-southeast1`, `maxInstances` 2, `minInstances` 0, secrets only in Secret Manager (`firebase functions:secrets:set PAYMONGO_WEBHOOK_SECRET`).
- Consider App Check before launch to reduce abuse of the web config. It needs reCAPTCHA Enterprise setup by the owner.
- Check the free quotas and prices on the official Firebase pricing page at setup time; they change.

## 7. Smoke tests after each deploy
1. `/`, `/tools/`, each calculator, `/pricing/`, `/trust/`, `/privacy/`, `/disclaimer/` load, and each has its own title.
2. Response headers on `/`, `/app/` and one `/assets/*.js` match section 5; `/assets/*.map` returns 404.
3. `/app/?demo` opens the demo; recording a trade works offline after one visit.
4. Sign in with Google and with an email link on the real domain; turn on sync on two devices; a trade reaches the other device.
5. Send feedback, cast a vote and apply as a Founding Member; check each in the Firestore console.
6. `https://<domain>/sitemap.xml` and `/robots.txt` are served; submit the sitemap in Search Console.
7. Lighthouse (mobile) on `/` and one calculator: accessibility, best practices and SEO stay at 100.

## 8. Search Console
Add a Domain property for the production domain, verify it with the DNS TXT record Google shows, then submit `https://<domain>/sitemap.xml`. Indexing is not guaranteed and takes days to weeks.

## 9. Moving existing users (origin change)
Browser storage belongs to one address, so the new domain cannot read data saved at the old one.
- People using the previous IPON app (GitHub Pages): in that app, Export → `pse-backup.json`; in IPON 2.0, Import data → choose the file. Keep the old app online and unchanged until the owner decides otherwise, and link to these steps from both.
- There is no Vercel deployment to preserve (Q-01).

## 10. Payments go-live (later, needs the owner)
PayMongo account and keys; Blaze plan; approval to add `firebase-functions` and `firebase-admin` in a `functions/` package; a webhook function that verifies the signature with `src/core/billing.ts`, maps PayMongo events to entitlement events, and writes `users/{uid}/entitlements/pro` (clients can only read it). Confirm the signature format with a sandbox test event first (D-044). Final prices, Free/Pro split and legal review come first (D-048).

## 11. Production security checklist
- [ ] Rules deployed and match `firestore.rules`; `npm run test:cloud` passed on that commit.
- [ ] No secret in any `VITE_` variable or in the repository.
- [ ] Authorized domains limited to the production domain and Firebase's own.
- [ ] Headers verified on the preview channel; CSP decided.
- [ ] Budget alerts set; Firestore usage checked.
- [ ] Privacy, Terms and Disclaimer reviewed by a lawyer; support contact shown.
- [ ] Market data: prices remain manual entry until a licensed source is approved.
