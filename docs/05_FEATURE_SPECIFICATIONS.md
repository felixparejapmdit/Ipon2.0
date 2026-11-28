# 05 Feature Specifications

## Approved launch additions
| Feature | Behavior and acceptance |
|---|---|
| Dividend Income Intelligence | Monthly/annual received, declared and projected income, yield on cost, growth, ranking; reconcile to ledger, label estimates |
| Financial Freedom Journey | Target monthly income, required capital, contribution and reinvestment scenarios; disclose assumptions and uncertainty |
| Portfolio Health Score | Transparent concentration, sector, income consistency and allocation drift; missing data reduces coverage, not fabricated score |
| Multi-Broker Statement Import | Validated Excel/CSV and supported broker formats; preview mapping, duplicates, errors and atomic commit; no passwords |
| What-If Investment Simulator | Additional buys, average down, price shock, contributions and reinvestment; no actual trades |
| Personalized Dashboard | Four investor types, editable widget priority; same underlying records |
| Guided Onboarding & Interactive Demo | Import, manual setup or fictional demo; progress and recovery |
| Philippine-Specific Financial Calculators | Stock P/L, average cost, dividend, fees, break-even, board lot, passive income, REIT; versioned rates |
| Corporate Actions Management | Splits, stock dividends, rights, symbol changes; auditable effective dates and cost basis |
| Privacy Mode & Local-First Support | Offline saved data, amount masking, explicit sync opt-in, export |
| Trust Center & Data Transparency | Data sources, timestamps, methodology, privacy and limitations |
| Feedback, Feature Voting & Public Roadmap | Moderated submissions, votes, status, changelog; no private data in public posts |
| Founding Members Beta Program | 30–50 testers, temporary Pro, feedback and willingness-to-pay validation |
## Core parity
Preserve all verified legacy modules in docs/02. Phase 2 approved six additions are in docs/17. Feature gating must never prevent users from exporting their own records. Preserve local access on downgrade; do not silently delete existing data.

## Feature presentation checklist (supplementary, approved 2026-11-28)
Answer before building or redesigning any major feature, and again at review:
1. What customer problem does it solve?
2. Is its value understandable within five seconds?
3. Is it visually appealing and intuitive?
4. Does it reduce the user's effort?
5. Does it encourage continued use?
6. Does it give a credible reason to upgrade to Pro?
7. Does it keep financial accuracy and trust intact?

## Customer value map
Stages follow PLAN.md; this table changes presentation, not scope. Free/Pro follows docs/12; "Owner" marks an open decision (docs/20).
| Feature (stage) | Customer problem | Value shown first | Free / Pro | Trust guard |
|---|---|---|---|---|
| Portfolio Overview (02) | "Am I actually making money?" | Net result split into realized, unrealized and dividends, with data freshness | Free | Unknown prices shown as unknown; coverage badge |
| Dividend Income Intelligence (03) | Irregular PSE payouts are hard to track and plan | Next 12 months of received vs declared vs projected income by month | History Free; projections and rankings Pro | Estimates labeled; reconciled to ledger; dated tax rates |
| Financial Freedom Journey (03) | "How far am I from living off dividends?" | Progress to a target monthly income | Pro | Assumptions visible; scenarios, not promises |
| Portfolio Health Score (03) | Hidden concentration and sector risk | Score with its top three drivers | Pro | Transparent formula; coverage instead of guesses |
| What-If Simulator (03) | Averaging down without seeing the effect | Before/after average cost and income | Pro | Sandbox only; never writes the ledger |
| Investment Analytics (02) | Not knowing what worked | Return by stock, closed trades, fees paid | Basic Free; advanced Pro | Labeled denominators; TWR/XIRR only when valid |
| Multi-Broker Import (05) | Manual entry is slow and error-prone | Preview with matched, duplicate and error counts before commit | Supported broker formats Pro; generic CSV/Excel tier: Owner | No passwords; atomic commit; support claimed only after tested samples |
| Personalized Dashboard (05) | A one-size dashboard buries what matters | Widgets ordered for the chosen investor type | Owner | Same underlying records |
| Guided Onboarding (05) | Setup friction | Short progress path with resume | Free | Setup time measured, not promised |
| Interactive Demo (05) | "Is it worth entering my data?" | Full app with a fictional portfolio, no signup | Free, public | Clearly fictional; isolated from real data |
| Philippine Calculators (05) | Fees, board lots and taxes are confusing | Instant answer with formula breakdown | Free, public (SEO) | Versioned rates with sources and effective dates |
| Professional Reports (02 parity; Pro per docs/12) | Year-end summaries are manual | One-click annual report and PDF | Pro | Methodology shown; estimates labeled; not tax advice |
| Pricing & Subscription (06) | Unclear what Pro adds | Free vs Pro comparison with renewal terms | — | Honest pricing; export always free |
