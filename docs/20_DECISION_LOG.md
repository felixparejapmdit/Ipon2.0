# 20 Decision Log

## Decisions and unresolved items
Approved: IPON 2.0 scope, premium UI/UX, legacy preservation, 19 additions with launch/Phase 2 separation, no coding during planning. Proposed technical baseline: React/Vite/TS, Firebase production, local-first Dexie, weighted-average engine, PHP 99/999 pricing and founding offer. Confirm detailed schema, entitlement/grandfathering, sync policy and provider choices during audit.
| Open decision | Required evidence |
|---|---|
| Market data rights | Written terms/permission for Phisix/PSE EDGE or replacement |
| Broker formats | Anonymized samples and parser tests |
| Payment provider | Fees, recurring support, webhook/refund policy |
| Trademark/domain | Availability and clearance |
| Firebase costs | Usage estimates, billing/quota plan |
| PWA behavior | Actual manifest/service worker review |
| Financial reconciliation | Independent fixtures and migration comparison |
| Legal/tax | Qualified Philippine review |
## Decision template
ID, date, status, context, options, chosen approach, rationale, consequences, owner approval, evidence. Do not treat a proposal as verified fact.

## Decisions recorded 2026-11-28
| ID | Status | Decision | Evidence / approval |
|---|---|---|---|
| D-001 | Approved | Stage 00 audit accepted; proceed to Stage 01 | Owner: "i approved please proceed" |
| D-002 | Approved | Supplementary instructions adopted (skills/MCP use, premium UI, value-first presentation, browser quality gates, docs 21–24) | Owner message 2026-11-28 |
| D-003 | Done (local) | Preservation: tag `legacy-v1` → `e52adab`; WIP on `wip/legacy-ui-polish`; work on `develop/ipon-v2`; nothing pushed | docs/19 session record |
| D-004 | Approved for v2 | Not carried into v2: boot-time record rewrites, demo data written into user storage, simulated "Auto-Pilot/Sync", unsourced dividend database shown as fact, BUY/DON'T BUY signal, personalized AI "analysis for my position" | Stage 00 critical findings |
| D-005 | Approved; rates pending qualified review | Tax and fee rates are versioned by effective date with sources. Stock transaction tax: 0.6% to 2025-06-30, 0.1% from 2025-07-01 (RA 12214). Dividend final tax 10% for resident individuals (other taxpayer classes differ) | PwC PH Tax Alert 14; RA 12214 text |
| D-006 | Approved | Stage 01 toolchain limited to TypeScript, Vitest and decimal.js; React/Vite app, Tailwind and PWA tooling start in Stage 02 | Stage 00 plan §13 |
| D-007 | Done | `.playwright-mcp/` removed; cited screenshots kept in `qa/evidence/stage-00/` (gitignored) | Owner approval of D10 |
| D-008 | Done | Stage 01 toolchain installed: decimal.js 10.6.0; TypeScript 7.0.2, Vitest 5.1.2 and its official coverage add-on @vitest/coverage-v8 5.1.2 (dev only, added for TDD coverage evidence) | docs/19; `npm audit` 0 vulnerabilities |
| D-010 | Done (local) | Legacy app files moved to `legacy/` on `develop/ipon-v2` so v2 owns the repo root; `main` (live Pages) unchanged until launch. Same-origin hosting would keep `/legacy/` reachable for exports | Commit `b562cb5` |
| D-011 | Adopted (docs/09 policy) | Migration never applies doubtful data silently: injected demo trades, rewritten AREIT dates, suspicious dates, duplicate ids and unknown sell fees become user-review flags; credential-like fields are never imported; raw legacy data stays untouched | docs/evidence/stage-01-engine.tdd.md |
| D-012 | Adopted | Stage 02 stack subset: React, Vite, Tailwind (own components, no shadcn defaults), Lucide, Dexie; hash routes for static hosting; real and demo data in separate IndexedDB databases; prices are manual until data rights are settled | Commit `4cf74f8` |
| D-013 | Adopted | IPON identity: midnight navy + gold, Archivo (wide display) + IBM Plex Mono tickers, gains/losses always sign + arrow + color; signature "Net result" contribution bars with a hatched unpriced row | qa/evidence/stage-02 (local) |
| D-014 | Approved | Stage 02 key screens approved by the owner (docs/03 gate); continue Stage 02 | Owner reply 2026-11-28 |
| D-015 | Done (deployed) | Legacy hotfix: startup no longer seeds demo trades, rewrites AREIT dates or injects RFM; dividend calendar has no demo fallback. `main` 1356c38 (tag `legacy-v1.0.1`), live on GitHub Pages 2026-11-28 15:14 UTC; same patch on `legacy/` (a99964f) | Browser test with fictional fixtures; Pages deployment sha 1356c38 |
| D-016 | Approved | Repository stays public; planning docs on `develop/ipon-v2` stay local until the owner asks to push | Owner reply (Q-05) |
| D-017 | Approved | v2 will run at the current address (same origin), so it can read the legacy `pse-v3` data in the browser and migrate without a file | Owner reply (Q-06) |
| D-018 | Done | IPON 2.0 development moves to the new public repo https://github.com/felixparejapmdit/Ipon2.0 (`main` ← `develop/ipon-v2`, history kept); the legacy repo keeps serving the live app. A Pages site there would share the origin `felixparejapmdit.github.io`, so in-browser migration from the legacy app still works. No v2 deployment yet (launch gate) | Owner message 2026-11-28; push 7b46f80 |
| D-019 | Done | Local dev and preview servers use project-specific ports 5317 and 4317 with `strictPort` (a clash fails instead of silently moving), so IPON never shares Vite's default 5173/4173 with other local apps | Owner message 2026-11-28 ("make sure the port is unique"); `vite.config.ts` |
| D-020 | Done | PWA shell with `vite-plugin-pwa` 2.0.0 (approved stack, docs/06): generated service worker precaches the app shell, icons and only the latin/latin-ext fonts (16 entries); updates use prompt mode, so a new version never reloads the app mid-entry (the owner taps Reload, or it applies on the next launch); scope and start URL are relative, so it works under a sub-path and never touches the legacy app's service worker | Offline test on the production preview: shell, 6 screens and a local save work offline; `vite.config.ts`, `src/app/pwa.ts` |
| D-021 | Accepted risk | `npm audit` reports 4 moderate advisories (glob, minimatch) inside workbox-build, a build-time-only dependency of vite-plugin-pwa. They need attacker-controlled glob patterns or timeouts; the build only globs its own `dist/` with fixed patterns. `npm audit --omit=dev`: 0 vulnerabilities. npm's suggested fix downgrades to vite-plugin-pwa 1.1.0, which does not support Vite 8. Re-check on each dependency update | `npm audit` 2026-11-29 |
| D-022 | Approved | Stage 02 legacy-parity screens (Cash flow, Net worth, Annual report, Rebalance) approved by the owner; Stage 02 closed; start Stage 03 signature features | Owner reply 2026-11-29: "I approve the parity screens, proceed" |
| D-023 | Proposed (owner review) | Dividend income method: amounts are shares held the day before the ex-date × cash rate, less the final tax dated by pay date; a declared dividend with its ex-date ahead assumes current shares and is labelled "If held on ex-date"; projections repeat each payment of the last 12 months one year later at current shares and are labelled estimates; a projection within 45 days of a declared payment for the same stock is dropped (no double counting); yield on cost = last-12-month rates × current shares ÷ cost basis, before tax; only types containing "cash" count, others are listed as "Not counted". Pro gating of projections and rankings (docs/05) waits for Stage 06 billing; nothing is gated now | `src/core/calculations/dividendIncome.ts`, tests |
| D-024 | Done | Demo dividend data: fictional quarterly and semi-annual payments, one paid this month, one declared and one with its ex-date ahead, so the demo shows every state; demo year totals changed to what those dates add up to (2025 ₱561.60, 2026 ₱6,966.00), which also lowers the demo Overview's dividend figure | `src/data/demo.ts`; test "keeps the demo year totals equal…" |
| D-025 | Proposed (owner review) | Portfolio Health Score: four checks of 25 points, linear between published thresholds — largest holding 20% (full) to 60% (none), largest sector 35% to 80%, dividends in 6 of the past 12 months for full marks, total distance from Rebalance targets 0% to 30%; weights use market value when every holding is priced, else amounts invested; a check without data is left out and the score rescaled with coverage shown; bands Strong ≥80, Fair ≥60, Needs attention ≥40, Weak below; wording describes spread, not advice. Owners can add a sector inline (PSE sector names suggested, free text allowed) | `src/core/calculations/health.ts`, tests |
| D-026 | Proposed (owner review) | Financial Freedom Journey: required capital = monthly goal × 12 ÷ (yield × (1 − final tax)); yearly projection worked out at each year's end with price change, monthly additions and optional reinvestment; range at ±1 yield point; 50-year horizon; default yield is the portfolio's own (last-12-month dividends ÷ value of priced holdings), default starting value excludes unpriced holdings; scenario inputs are per-device planning preferences kept in localStorage (separate for the demo), not records, so they are not in backups | `src/core/calculations/freedom.ts`, tests |
| D-032 | Approved | Sign-in for cloud sync: Google plus a passwordless email link (no IPON passwords). Sync is explicit opt-in per device; a device's data is bound to one account; local-only use stays fully available. Only the owner may erase their own cloud records (Data Privacy Act right to erasure); sync itself never hard-deletes | Owner answer 2026-11-29; `firestore.rules`, cloud tests |
| D-033 | Done | Sync design (docs/07): outbox written in the same Dexie transaction as each change; per-record revisions with opId idempotency; tombstones; ledger conflicts (trades, dividend dates) held for the owner, other data most-recent-wins; Dexie schema v2 additive and forward-only; Firestore records under users/{uid}/records with deny-by-default rules; memory-only Firestore cache | `src/features/sync`, `src/data/{db,repository,syncLocal,firestoreCloud}.ts`, tests incl. emulator |
| D-028 | Approved | Cloud for Stage 04: Firebase on the free Spark plan (Auth + Firestore). The owner creates the project and shares the web app config (public identifiers, not secrets). Cloud Functions need Blaze and wait for an explicit upgrade decision | Owner answer 2026-11-29 |
| D-029 | Approved | Tooling: `firebase` SDK (approved stack) and `firebase-tools` CLI for local emulator tests of sync and security rules, plus the Java runtime the emulators need; no Firebase MCP (Q-09 answered for Firebase) | Owner answer 2026-11-29 |
| D-030 | Approved (plan) | Payments for Stage 06: PayMongo (GCash, Maya, cards, peso billing). Activation, pricing and legal review return to the owner before anything goes live | Owner answer 2026-11-29 |
| D-031 | Approved | Launch hosting: Firebase Hosting with the owner's own domain (Q-10 closed). The address changes, so users move once with a guided export and import; supersedes D-017's same-address plan for launch | Owner answer 2026-11-29 |
| D-027 | Done | What-If Simulator scope: "buy more / average down" and "price move" scenarios; the hypothetical buy runs through the real ledger on a copy and nothing is saved; "Record this buy" only opens the trade sheet for that stock. Contributions and reinvestment over years live in the Freedom Journey, which shares that question | `src/core/calculations/whatIf.ts`, tests |
| D-009 | Adopted (docs/08 policy) | Engine rounding: decimal.js with 40 significant digits, half-up; no rounding inside calculations; full liquidation removes the whole remaining basis; presentation rounds to centavos. Missing prices are unknown; oversells are rejected; entitlement requires shares held before the ex-date | docs/evidence/stage-01-engine.tdd.md |

## Open questions for the owner (2026-11-28)
| ID | Question |
|---|---|
| Q-01 | Resolved 2026-11-28: no Vercel deployment exists. |
| Q-02 | Resolved 2026-11-28: approved and deployed (D-015). |
| Q-10 | Resolved 2026-11-29: Firebase Hosting with the owner's domain (D-031). |
| Q-03 | Are the legacy demo trades real holdings? If yes, they are public in the deployed source and history. |
| Q-04 | Is `PSE_DIVIDEND_DATABASE` sourced from real disclosures? If not, remove rather than relabel. |
| Q-05 | Repository visibility before pushing docs or branches (public repo; Pages serves `main`). |
| Q-06 | v2 origin: same origin (automatic local migration) or a new Firebase domain (manual export/import)? |
| Q-07 | Free vs Pro for generic CSV/Excel import and the personalized dashboard. |
| Q-08 | Approve the project skills proposal in docs/22? |
| Q-09 | Partly resolved 2026-11-29: no Firebase MCP; SDK + CLI approved (D-029). Still open: shadcn MCP, GitHub token fix, Vercel authorization. |
