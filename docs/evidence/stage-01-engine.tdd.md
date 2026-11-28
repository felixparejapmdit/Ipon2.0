# Stage 01 · checkpoint 1 — financial engine TDD evidence (2026-11-28)
Source plan: Stage 00 report §13 (approved 2026-11-28); policy and fixtures from docs/08. Fictional data only.

## User journeys
- My average cost and remaining basis include buy fees, so break-even is correct.
- Realized gains are net of sell fees and taxes, so reported profit is real.
- A missing price shows as unknown, never as cost or zero.
- Impossible entries (oversell, bad dates, fractional trade quantities) are rejected with a reason.
- Dividend entitlement uses shares held before the ex-date.
- Splits and stock dividends change shares, not cost basis.
- "Today" and months follow Manila time.
- Tax rates are versioned by effective date and carry their source.

## RED → GREEN
| Gate | Commit | Command | Result |
|---|---|---|---|
| RED | `d74e183` | `npm test` | 4 test files failed: `Cannot find module '../../src/core/calculations/ledger'` (not implemented yet) |
| GREEN | `45c9c54` | `npm test` · `npm run typecheck` · `npm run test:coverage` | 66/66 passed · TypeScript 7.0.2 strict, no errors · statements 97.7%, branches 91.33%, functions 95.83%, lines 98% |

Five tests were added after the first GREEN run to cover validation branches (unparseable quote timestamp, malformed dividends amount, symbol change without a position, invalid new symbol, id tie-break). They passed against the existing implementation. Remaining uncovered lines are unreachable `assertNever` guards.

## Guarantees
| # | Guarantee | Test file |
|---|---|---|
| 1 | Buy 100 @ 10 + fee 10 → basis 1010, average 10.10 | ledger.test.ts |
| 2 | Sell 40 @ 12 − fee 5 → net 475, removed basis 404, realized 71; remaining 60 shares at 606 | ledger.test.ts |
| 3 | Split 2:1 → 120 shares, basis 606, average 5.05; stock dividend 11:10 changes shares only | ledger.test.ts |
| 4 | Price 11 → value 660, unrealized 54; net result 145 with 20 net dividends | valuation.test.ts |
| 5 | Missing, non-positive, malformed or undated quotes are unknown; coverage flags incomplete totals | valuation.test.ts |
| 6 | Oversell and a same-day sell sequenced before its buy are rejected (`OVERSELL`), never capped silently | ledger.test.ts |
| 7 | Order is date, then sequence, then id; input order never changes results | ledger.test.ts |
| 8 | Full liquidation leaves no basis residue; exact decimals (realized 270 and 200 where floats fail) | ledger.test.ts |
| 9 | Negative returns are reported (realized −205) | ledger.test.ts |
| 10 | Invalid quantity, price, fees, date, symbol and ratio are rejected and not applied | ledger.test.ts |
| 11 | Fractional results and adjustments without a position are warnings; symbol conflicts are errors | ledger.test.ts |
| 12 | Entitlement: buy before ex-date counts; buy on ex-date does not; sell on ex-date keeps it; earlier splits count | dividends.test.ts |
| 13 | Dividend estimate 1,000 × ₱0.25 at 10% → 250 / 25 / 225; impossible inputs throw `RangeError` | dividends.test.ts |
| 14 | Manila dates are correct at 07:30 local, 23:30 UTC and the day boundary; month on the 1st | dates-rates.test.ts |
| 15 | Stock transaction tax 0.6% to 2025-06-30, 0.1% from 2025-07-01; no rate before 2018; dividend final tax 10%; periods ordered and sourced | dates-rates.test.ts |

## Intentional differences from legacy (to reconcile in checkpoint 2)
Sell fees reduce realized gains (legacy ignored them: 76 vs 71). Missing prices are unknown (legacy used cost). Oversells are rejected (legacy capped them silently). Ex-date entitlement is strict (legacy counted buys on the ex-date). Dates follow Manila time (legacy used UTC). Exact decimals replace binary floats.

## Checkpoint 2 — legacy migration and reconciliation (2026-11-28)
| Gate | Commit | Command | Result |
|---|---|---|---|
| RED | `b562cb5` | `npm test` | 3 migration files failed: modules `src/core/migration/legacy` and `…/backup` missing; 66 engine tests passed |
| GREEN | `7ed728a` | `npm test` · `npm run typecheck` · `npm run test:coverage` | 102/102 passed · no type errors · statements 97.5%, branches 90.37%, functions 98.21%, lines 97.9% |

| # | Guarantee | Test file |
|---|---|---|
| 16 | Every legacy `pse-v3` field maps to v2 records or is preserved for review; nothing is dropped silently | legacy.test.ts |
| 17 | Buy fees come from the recorded amount; sells are flagged as fee-unknown; legacy ordering (date, id, position) is kept | legacy.test.ts |
| 18 | Invalid rows (including script-like symbols) are rejected with a reason and kept in `preserved.rejectedTransactions` | legacy.test.ts |
| 19 | Injected demo trades, demo-only ledgers, AREIT dates rewritten to 2025-02-14, 2001/future dates and duplicate ids are flagged for the user | legacy.test.ts |
| 20 | Credential-like fields are never imported; unknown fields are kept unused | legacy.test.ts |
| 21 | Backups carry version, counts and a SHA-256 checksum; corrupted or future-version files are refused | backup.test.ts |
| 22 | Legacy `computeHoldings()` run verbatim and v2 on migrated data agree on shares, cost basis, realized gain, market value and unrealized gain (within 1e-6) | reconciliation.test.ts |
| 23 | By-design differences are asserted: legacy caps an oversell silently and values unpriced holdings at cost; v2 reports both | reconciliation.test.ts |

## Known gaps
- Done in checkpoint 2: legacy `pse-v3` migration adapter and the legacy-vs-engine reconciliation.
- Rates await qualified review; broker commission, VAT and exchange/clearing fee schedules are not modeled (fees are entered per trade).
- Cash in lieu for fractional shares is a warning only; rights exercise has no dedicated event yet (record it as a BUY).
