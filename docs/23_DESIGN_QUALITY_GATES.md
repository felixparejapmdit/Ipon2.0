# 23 Design Quality Gates
A UI task is complete only when every applicable gate passes in the running app. Source review or a green build is not enough.

## Procedure
1. Run the app locally with fictional fixtures (never real portfolios).
2. Playwright: open each changed screen at 360, 390, 768, 1024 and 1440 px in dark and light themes. Copy screenshots cited as evidence from `.playwright-mcp/` to `qa/evidence/<stage>/` (both gitignored).
3. Chrome DevTools: console with zero errors; network without failed, unexpected or personal-data-bearing requests; performance trace for key flows; Lighthouse for public pages.
4. Exercise every state: loading, empty, error, offline, stale price, success, zero and negative values, long amounts (₱9,999,999.99), privacy mask.
5. Review against the gates and the anti-generic questions; fix and repeat; record evidence in docs/19.

## Gates
| Area | Pass criteria |
|---|---|
| Layout | No horizontal overflow or clipped values at any width; no orphan cards; primary action reachable by thumb on mobile |
| Typography | Text ≥12px (footnotes ≥11px); money in tabular numerals; consistent type scale |
| Touch and focus | Targets ≥44×44px on touch; visible focus; complete keyboard path |
| Accessibility | WCAG 2.2 AA contrast; names and roles; charts have a text or table alternative; reduced motion honored |
| Identity | docs/03 tokens only; Lucide icons, no emoji UI; recognizably IPON, not a template |
| Data honesty | Source and as-of shown where relevant; estimates labeled; nothing simulated presented as live |
| Motion | Purposeful and interruptible; UI transitions ≤300ms; values never hidden by animation |
| Performance | docs/14 budgets (LCP ≤2.5s, INP ≤200ms, CLS ≤0.1, JS size budgets) |
| Themes | Dark and light complete, contrast checked in both |
| Console | Zero errors and no unhandled promise rejections |

## Anti-generic questions
Would a paying user recognize IPON at a glance? Is the most important number obvious within five seconds? Does any element exist only for decoration? Are there more than two card styles on one screen? Does every chart answer a question? Is the copy specific to Filipino investors (₱, PSE, board lots, ex-dates)?

## Legacy baseline
Measurements and screenshots from 2026-11-28 are in docs/03 ("Legacy UI baseline") and `qa/evidence/stage-00/`.
