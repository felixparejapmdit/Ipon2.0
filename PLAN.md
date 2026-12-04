# IPON 2.0 — Master plan
Status: approved scope; Stage 00 complete and approved 2026-11-28; Stage 01 in progress on local branch `develop/ipon-v2` (docs/19). Repository: https://github.com/felixparejapmdit/PSE-Portfolio-Tracker. Existing deployment: GitHub Pages serving `main` (owner confirmed 2026-11-28 that no Vercel deployment exists); it must remain intact until launch. Production target: Firebase Hosting (owner chose to keep v2 at the current address, D-017; confirm the hosting route before Stage 08, docs/20 Q-10). Product: Philippine investment tracking PWA, not a brokerage or advisory service.

## Objectives
Deliver a premium, conversion-oriented fintech experience for Filipino dividend investors, long-term investors, active traders and beginners. Preserve legacy records and capabilities; correct documented financial defects. Prioritize useful features, trust, lightweight delivery and sustainable revenue.

## Delivery gates
| Stage | Work | Exit evidence |
|---|---|---|
| 00 | Audit and preservation | Inventory, baseline, backup/rollback plan, unresolved decisions |
| 01 | Architecture and financial engine | Tested models, calculations, corporate actions |
| 02 | Design system and core migration | Responsive screens, legacy parity and reconciliation; docs/23 gate evidence |
| 03 | Signature features | Dividend intelligence, goals, health, simulator; docs/23 gate evidence |
| 04 | Local-first, accounts and cloud | Isolation, sync conflict and recovery tests |
| 05 | Onboarding, imports, public website | Demo, personalized dashboard, calculators, SEO; docs/23 gate evidence, Lighthouse |
| 06 | Commercialization | Billing, trust, feedback, roadmap, legal review; docs/23 gate evidence for pricing pages |
| 07 | Founding Members beta | Feedback, fixes, release evidence |
| 08 | Production launch | Owner approval, deployment and rollback readiness |
| 09 | Phase 2 growth | Alerts, Wrapped, Explorer, digest, referrals, Learn |
| 10 | Possible future: global expansion | Not approved for build. Other markets, multi-currency and international brokers are deferred; the initial commercial release is PSE-only (D-046) |

Target 6–8 weeks is a planning estimate, not a deadline. Do not sacrifice quality or launch gates. Phase 2 is post-launch. No native apps, actual trading, personalized buy/sell advice, crypto, MP2 or bonds in approved launch scope.

## Business model
Free local-first tier; proposed Pro PHP 99/month or 999/year; founding offer PHP 499 first year for first 100 paying customers, subject to validation. Subscriptions primary; optional ads on public content only. Google Search Console, useful calculators and community outreach drive acquisition; hosting does not guarantee search ranking or revenue.

## Supplementary requirements (approved 2026-11-28)
- Preserve progress: continue from docs/19; do not restart or rewrite working implementations; finish the current task at a safe checkpoint before changing direction.
- Premium commercial-grade UI/UX is non-negotiable: original IPON identity, strong hierarchy, professional interactive charts, native-app-like mobile navigation, complete dark/light themes, purposeful motion, polished states, privacy-first numbers; no generic admin-dashboard look (docs/03, docs/23).
- Every feature is presented by customer value and Pro upgrade logic without compromising accuracy or trust (docs/05 checklist). Features stay in their assigned stages.
- Public website sells honestly: strong hero, real product screenshots and interactive demo, Free vs Pro comparison, trust and privacy, SEO calculators, low-friction onboarding. No fabricated testimonials, fake statistics or deceptive techniques.
- Browser-based visual quality gates are mandatory for UI work (docs/23).
- Discover and use relevant skills and MCP servers; propose project skills before creating them (docs/21–22).
- Token-efficient workflow without lowering quality (docs/24).

## Reading map
Start with CLAUDE.md and EXECUTION_PROMPT.md. Read docs/01–05 for product/design, 06–11 for engineering, 12–16 for commercial release, 17 for later scope, 18–20 for gates and tracking, 21–24 for skills, MCP, design quality gates and AI workflow. Record decisions before changing scope. All 19 approved additions are mapped in docs/05 and 17. No implementation has been performed by this package.
