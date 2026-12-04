# 12 Monetization And Billing

## Proposed entitlements
Free: one portfolio, unlimited manual trades, basic holdings/dividends/analytics, local storage, privacy, export, public calculators. Pro: multiple portfolios, cloud sync, advanced dividend/goal/health/simulation, supported broker imports, reports and rebalance. Preserve legacy access during transition; owner approves grandfathering policy before paywall. PHP 99/month, 999/year, founding PHP 499 first year for first 100 paid users; disclose renewal and cancellation. Validate prices in beta.
## Recommended Free vs Pro matrix (for owner approval, 2026-12-05)
Not in force: the app stays free during testing. Rule of thumb: Free must fully solve tracking (so people adopt it and trust it); Pro carries what costs money to run (cloud sync) and the planning tools.
| Area | Free | Pro |
|---|---|---|
| Portfolio | One portfolio, unlimited manual trades, weighted average cost, realized and unrealized gains | Several portfolios (planned) |
| Dividends | Received payments, declared dates, monthly view | Projections, yield on cost, rankings |
| Planning | — | Health score, What-if simulator, Freedom journey, Rebalance targets |
| Money | Cash flow, net worth snapshots | Annual report (print/PDF) |
| Data | Backup, export, restore, legacy import, generic CSV import | Cloud sync between devices; broker statement presets once tested |
| Experience | Personalized overview, setup checklist, privacy mode, offline, all public calculators | IPON Wrapped (Phase 2) |
Recommended existing-user treatment: nothing a person has recorded is ever locked; export always works; testers and Founding Members get Pro free during the beta, then the ₱499 first-year price. Q-07 (generic CSV import, personalized dashboard) is answered here as Free, pending approval.
## Lifecycle
Server creates checkout; verified signed webhook with idempotency grants entitlement; handle pending, active, failed, canceled, expired, refunded and chargeback states. Never grant based on redirect alone. Test replay and out-of-order events. Downgrade preserves records and export, explain sync limits. No card storage. Admin access least privilege and audit trail. Ads optional on public pages only after approval. Gross revenue at 100 monthly subscribers = PHP 9,900 before costs; track net margin, churn, refunds and conversion. Provider and legal terms unresolved.
