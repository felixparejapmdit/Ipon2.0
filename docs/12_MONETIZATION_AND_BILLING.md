# 12 Monetization And Billing

## Proposed entitlements
Free: one portfolio, unlimited manual trades, basic holdings/dividends/analytics, local storage, privacy, export, public calculators. Pro: multiple portfolios, cloud sync, advanced dividend/goal/health/simulation, supported broker imports, reports and rebalance. Preserve legacy access during transition; owner approves grandfathering policy before paywall. PHP 99/month, 999/year, founding PHP 499 first year for first 100 paid users; disclose renewal and cancellation. Validate prices in beta.
## Lifecycle
Server creates checkout; verified signed webhook with idempotency grants entitlement; handle pending, active, failed, canceled, expired, refunded and chargeback states. Never grant based on redirect alone. Test replay and out-of-order events. Downgrade preserves records and export, explain sync limits. No card storage. Admin access least privilege and audit trail. Ads optional on public pages only after approval. Gross revenue at 100 monthly subscribers = PHP 9,900 before costs; track net margin, churn, refunds and conversion. Provider and legal terms unresolved.
