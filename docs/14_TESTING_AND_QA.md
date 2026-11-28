# 14 Testing And Qa

## Test matrix
Vitest pure financial fixtures (docs/08), migration and schema validation; integration tests for import, sync, provider failures, billing and Firebase emulator rules; Playwright onboarding, transactions, dividends, privacy, export/restore, downgrade and demo isolation. Test offline/reconnect, two-device conflicts, cross-user denial, stale/missing prices, mobile Safari/Chrome and desktop browsers. Visual screenshots at 360/390/768/1024/1440 both themes; keyboard and screen reader checks. Use fictional data only.
## Budgets
Public initial JS <150KB compressed, app <350KB compressed; Lighthouse performance 90+, accessibility 95+, SEO 95+ public; LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 target. Measure representative mobile conditions; field INP when available. No critical financial or security defects. Document test commands, versions, results and exceptions; no fabricated pass status.

## Supplementary QA (approved 2026-11-28)
- UI definition of done includes the browser gates in docs/23 (running app, screenshots, console, overflow, states, accessibility, performance).
- Financial validation: docs/08 fixtures plus legacy characterization cases (Stage 00: 16 checks, 5 match spec, 11 differ by design). Every difference from legacy is explained in the Stage 01 reconciliation report.
- Commands (from Stage 01): `npm test` (Vitest, single run) and `npm run typecheck` (tsc --noEmit).
- Tools: skills `ecc:tdd-workflow` (engine), `webapp-testing` / `ecc:e2e-testing` / `ecc:browser-qa` (journeys), `ecc:accessibility` (WCAG), `dataviz` (charts), `code-review` and `security-review` before merge; MCP Playwright (journeys, screenshots) and Chrome DevTools (console, network, traces, Lighthouse).
- Stage 00 baseline: no automated tests existed; legacy smoke run had a clean console and reproduced the boot-time record mutations (docs/19).
