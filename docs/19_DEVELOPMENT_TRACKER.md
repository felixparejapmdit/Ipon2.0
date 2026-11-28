# 19 Development Tracker

## Status (updated 2026-11-28)
Stage 00 complete and approved. Stage 01 in progress on local branch `develop/ipon-v2` (nothing pushed or deployed). Live app: GitHub Pages serving `main` = tag `legacy-v1` (`e52adab`).
| Stage | Status | Evidence | Owner approval |
|---|---|---|---|
| 00 | Complete | Stage 00 audit report (2026-11-28); legacy harness 16 checks (5 match, 11 differ); smoke run; UI baseline screenshots `qa/evidence/stage-00/` (local) | Approved 2026-11-28 |
| 01 | Complete | Engine + legacy migration + reconciliation: 102/102 tests, coverage 97.5/90.37/98.21/97.9% ([evidence](evidence/stage-01-engine.tdd.md)) | Plan approved 2026-11-28; owner asked to continue through phases 2026-11-28 |
| 02 | In progress — checkpoint 1 done, awaiting key-screen approval | App shell + 8 screens on local storage; 143/143 tests; build JS 140.5 KB gzip; docs/23 checks at 360/390/1440 dark/light: no overflow, min text 12px, 0 console errors; screenshots `qa/evidence/stage-02/` (local) | Owner asked to continue through phases 2026-11-28; key screens need owner approval (docs/03) |
| 03 | Not started | Pending | Pending |
| 04 | Not started | Pending | Pending |
| 05 | Not started | Pending | Pending |
| 06 | Not started | Pending | Pending |
| 07 | Not started | Pending | Pending |
| 08 | Not started | Pending | Pending |
| 09 | Not started | Pending | Pending |
## Session record template
Date / stage / task / files changed / commands and actual results / screenshots / risks / decisions / rollback / next task / approval. Update only with evidence. Stage 00 begins read-only.

## Session records
**2026-11-28 · Stage 00 · audit (read-only).** Files changed: none (a tool folder `.playwright-mcp/` was created by the smoke run and later removed with approval). Commands: Node characterization harness on legacy functions (16 checks: 5 match docs/08, 11 differ, identical on deployed and working copies); Playwright smoke on localhost with fictional fixtures (console clean; service worker active; boot rewrote an AREIT date, injected a demo RFM trade with a duplicate id, seeded 10 demo trades into an expense-only ledger; reduced-motion hides the Stock focus panel in the uncommitted WIP). Risks: see audit report critical findings. Approval: owner 2026-11-28.

**2026-11-28 · Stage 00→01 · preservation and supplementary instructions.** Git (local only): tag `legacy-v1` → `e52adab`; WIP UI polish committed on `wip/legacy-ui-polish` (`6c16a0e`); `develop/ipon-v2` created from `main`. Added `.gitignore`, `.gitattributes`; updated CLAUDE.md, AGENTS.md, PLAN.md, EXECUTION_PROMPT.md, docs/03, 05, 14, 19, 20; created docs/21–24. Skills/MCP inventory recorded in docs/22. Legacy UI baseline: 3 screenshots with fictional data (`qa/evidence/stage-00/`). Rollback: `git switch main`; delete local branches/tag if abandoned. Next: Stage 01 engine.

**2026-11-28 · Stage 01 · checkpoint 1, financial engine.** Skills used: `ecc:tdd-workflow`, `ecc:typescript-patterns`. MCP: none for this step. Installed (approved stack): decimal.js 10.6.0; dev: TypeScript 7.0.2, Vitest 5.1.2, @vitest/coverage-v8 5.1.2 (`npm audit`: 0 vulnerabilities). Files: `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `src/core/{decimal,dates,rates}.ts`, `src/core/calculations/{ledger,valuation,dividends}.ts`, `tests/core/*`. Commands and results: RED `npm test` (4 files failed, modules missing; commit `d74e183`); GREEN `npm test` 66/66, `npm run typecheck` clean, `npm run test:coverage` 97.7/91.33/95.83/98% (commit `45c9c54`). Evidence: docs/evidence/stage-01-engine.tdd.md. Risks: rates pending qualified review; fee schedules not modeled. Rollback: `git reset --hard bf7d820` on `develop/ipon-v2` (local only). Next: checkpoint 2, migration adapter and reconciliation report.

**2026-11-28 · Stage 01 · checkpoint 2, legacy migration (Stage 01 complete).** Owner instruction: "please proceed to the next phases, complete the phases". Legacy app moved to `legacy/` on `develop/ipon-v2` (main untouched). Added `src/core/migration/{legacy,backup}.ts`, `tests/migration/*`, dev dependency `@types/node`. RED `b562cb5` (3 files failed, modules missing); GREEN `7ed728a` (102/102, typecheck clean, coverage 97.5/90.37/98.21/97.9%). Reconciliation: legacy `computeHoldings()` run verbatim matches v2 on migrated data; oversell and missing-price differences asserted as by design. Rollback: `git reset --hard fbefa99` (local only). Next: Stage 02.

**2026-11-28 · Stage 02 · checkpoint 1, design system and core screens.** Skills used: `ui-ux-pro-max` (design-system search, quick-reference rules), `ecc:frontend-design-direction` (design contract, states, rendered gate), `ecc:tdd-workflow`. MCP used: Playwright (screens, metrics, trade flow). Installed (docs/06 subset): React 19.3.1, Vite 8.4.0, Tailwind 4.3.5, lucide-react 1.83.0, Dexie 4.4.7, dexie-react-hooks 4.4.0, Fontsource Archivo/IBM Plex Mono; dev: @vitejs/plugin-react, @tailwindcss/vite, React types, fake-indexeddb (`npm audit` 0). TDD: RED `d3b2ee3`, GREEN `449584f` and `61e26c7` (format, view model, IndexedDB repository, demo isolation, trade-form validation, import analysis). UI commit `4cf74f8`. Browser gate found and fixed: horizontal overflow at 360px (grid min-content), 11.5px nav labels, duplicate primary CTAs, repeated allocation colors, truncated hint. Not yet done: 768/1024 screenshots, keyboard-only and screen-reader pass, Lighthouse, PWA/offline, frontend-design-direction evidence-checker record. Rollback: `git reset --hard 4975e31` (local only). Next: owner approval of key screens, then Stage 02 checkpoint 2 (PWA shell, legacy-parity screens for cash flow/net worth/reports, remaining gates).
