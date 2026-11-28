# IPON 2.0

Private, local-first portfolio tracker for Philippine Stock Exchange investors: trades, average cost, realized and unrealized gains, dividends and net worth. Not a brokerage and not investment advice.

## Status
In development. Stage progress and evidence: `docs/19_DEVELOPMENT_TRACKER.md`; decisions: `docs/20_DECISION_LOG.md`; plan: `PLAN.md`.

## Develop
```bash
npm install
npm run dev        # public site http://localhost:5317/ · app http://localhost:5317/app/
npm test           # Vitest: engine, calculators, migration, storage, sync, public pages
npm run test:cloud # Firestore security rules on the local emulators (needs Java 21)
npm run typecheck
npm run build      # dist/: pre-rendered public pages, the app under /app/, offline service worker
npm run preview    # serve the build at http://localhost:4317 (service worker active here, not in dev)
```
Run `npm test` from PowerShell or cmd; under Git Bash the Vitest suites fail to start (environment issue).

`npm run build` first bundles `src/public/server.tsx` for Node (dist-ssr/), then the client build writes every public page as static HTML. Set `SITE_URL` (for example `https://your-domain.ph`) when building for production to add canonical links, social URLs and `sitemap.xml`. `?demo` on the app's address opens the fictional demo.

## Layout
- `src/core` – financial engine (Decimal, weighted average cost), dates, dated PH rates, legacy migration, backups
- `src/data` – IndexedDB storage (real and demo data kept in separate databases)
- `src/features`, `src/components`, `src/app` – the React app (served at `/app/`, entry `app/index.html`)
- `src/public` – the public website and calculators (pre-rendered at build, entry `index.html`)
- `tests` – unit and reconciliation tests (fictional data only)
- `legacy/` – the previous single-file app, kept for reconciliation and migration
- `docs/` – product, design, engineering, QA and launch documentation

## Data
Records stay in the browser on the user's device. Imports keep the original file untouched; credentials are never imported.
