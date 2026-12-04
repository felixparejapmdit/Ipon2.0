# 25 Founding Members Beta (Stage 07)

Prepared 2026-12-05. No testers have been recruited and no beta results exist yet. Nothing in this file is a result.

## 1. Who and how many
30–50 Filipino investors across the four focuses (dividend income, long-term growth, active trading, just starting), recruited by the owner (docs/16). Testers apply in the app: Settings → Help shape IPON → Founding Members (sign-in, focus, optional broker name, consent). Applications land in Firestore `foundingMembers`; the owner reviews them in the console and contacts people at their sign-in email.

## 2. What testers are told
- IPON is free during the beta, Pro features included. Founding Members keep the ₱499 first-year price after it (provisional, D-048).
- Use fictional or your own records; never send statements with account numbers. Real statements are shared only with explicit consent through a secure channel the owner sets up (docs/16).
- Report through Settings → Send feedback ("Problem" for bugs). Optionally include setup progress (steps done, minutes to the first trade); never records or amounts.
- Vote on what comes next under "Vote on the roadmap".

## 3. Bug report template (for testers)
What you did, step by step · what you expected · what happened instead · phone or computer, browser · light or dark theme · screenshot with amounts hidden (eye icon) if possible.

## 4. Owner's weekly review
Firestore → `feedback` (newest first) → sort into: blocker, accuracy issue, usability, idea. Accuracy issues go first. Votes: collection-group query on `votes`, count per feature. Record decisions in docs/20 and fixes in docs/19.

## 5. Beta testing checklist (per tester)
- [ ] Opens the site and the demo without signing up
- [ ] Imports from the previous app, a CSV, or records first trades
- [ ] Enters prices; sees net result, realized, unrealized and dividends
- [ ] Records a dividend; sees it by month
- [ ] Picks a focus on the Overview
- [ ] Downloads a backup; optionally turns on sync on a second device
- [ ] Uses at least one calculator
- [ ] Sends at least one piece of feedback

## 6. Financial accuracy validation (owner or a tester with a broker confirmation)
Compare IPON with real broker confirmations; every mismatch is a blocker until explained.
- [ ] Charges on a buy and a sell match the confirmation within a few centavos (brokers round each charge). Reference: COL Financial's published examples are reproduced exactly in `tests/core/calculators.test.ts`.
- [ ] Average cost after several buys matches the broker's average (fees included).
- [ ] Realized gain on a sale matches proceeds − average cost × shares sold.
- [ ] Cash dividend: shares held before the ex-date × rate, less 10% final tax, matches the amount received.
- [ ] A split or stock dividend changes shares, not cost.
- [ ] Health score, Freedom journey and What-if show their formulas; testers can follow them (D-025–D-027 still await owner review).
- [ ] Board lots: not checked by IPON yet (D-037).

## 7. Acceptance scenarios
| # | Scenario | Pass when |
|---|---|---|
| 1 | New user, phone, no account: demo, then own first trade | Under 3 minutes to the first trade (measured with consent, not promised) |
| 2 | Legacy user imports `pse-backup.json` | Counts shown before saving; totals match the old app or differences are explained |
| 3 | CSV import from a broker export | Columns matched; problem rows listed; no duplicates on a second import |
| 4 | Two devices, same account | A trade on one appears on the other; conflicting edits ask for a choice |
| 5 | Offline on a phone | App opens; a trade recorded offline syncs later |
| 6 | Dividend investor | Next 12 months of income visible on the Overview |
| 7 | Privacy mode in public | All amounts hidden on every screen |
| 8 | Accessibility | Every flow works by keyboard; a screen reader pass by a person (still owed) |

## 8. Devices to cover
Android (Chrome) and iPhone (Safari) phones around 360–430 px wide; a tablet; Windows and Mac laptops at 1024–1440 px; light and dark themes. Check text fits with long amounts (₱9,999,999.99).

## 9. Targets (hypotheses, docs/16)
70% complete setup; simple setup under 3 minutes; 40% return within seven days; 10 paying customers after the beta. Measured, never promised.

## 10. Known issues before the beta
- Google sign-in, authorized domains and real-network sync are untested until the Firebase project exists.
- Prices are entered by hand; there is no licensed market data.
- No board-lot checks; broker presets wait for redacted samples.
- Security headers are not yet verified on a live preview channel (docs/26).
- Privacy, Terms and Disclaimer await legal review; there is no support contact yet.
- A manual screen-reader pass is still owed.

## 11. Promotion (honest copy for investing groups; owner posts it)
"I'm building IPON, a private tracker for PSE investors: trades, dividends and net worth, with fees and taxes worked out the way brokers charge. It's free during testing, and I'm looking for 30–50 Founding Members to try it and tell me what to fix. Your records stay on your device unless you turn on sync. Try the demo first: <site>/demo/." No testimonials, return claims or statistics until real ones exist; follow each group's rules on self-promotion.

## 12. Beta readiness (2026-12-05)
Ready locally: the app, demo, imports, calculators, feedback, votes, applications, rules tests (9/9), unit tests (267/267), build. Not ready: live Firebase project, legal review, support contact, recruitment. Stage 07 cannot be marked complete until real testers have gone through sections 5–7.
