# IPON 2.0

Private, local-first portfolio tracker for Philippine Stock Exchange investors: trades, average cost, realized and unrealized gains, dividends and net worth. Not a brokerage and not investment advice.

## Status
In development. Stage progress and evidence: `docs/19_DEVELOPMENT_TRACKER.md`; decisions: `docs/20_DECISION_LOG.md`; plan: `PLAN.md`.

## Develop
```bash
npm install
npm run dev        # http://localhost:5317
npm test           # Vitest: engine, migration, storage, forms
npm run typecheck
npm run build      # static build in dist/, with offline service worker and web app manifest
npm run preview    # serve the build at http://localhost:4317 (service worker active here, not in dev)
```
Run `npm test` from PowerShell or cmd; under Git Bash the Vitest suites fail to start (environment issue).

## Layout
- `src/core` – financial engine (Decimal, weighted average cost), dates, dated PH rates, legacy migration, backups
- `src/data` – IndexedDB storage (real and demo data kept in separate databases)
- `src/features`, `src/components`, `src/app` – the React app
- `tests` – unit and reconciliation tests (fictional data only)
- `legacy/` – the previous single-file app, kept for reconciliation and migration
- `docs/` – product, design, engineering, QA and launch documentation

## Data
Records stay in the browser on the user's device. Imports keep the original file untouched; credentials are never imported.
