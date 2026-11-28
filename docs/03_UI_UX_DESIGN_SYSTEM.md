# 03 Ui Ux Design System

## Visual direction
Premium fintech, distinctive rather than copied. Midnight navy #0A0E1A, surface #131A2C, primary #3B82F6, gold #F0B429, positive #34D399, negative #FB7185. Define accessible light equivalents and semantic tokens; never rely on color alone. Archivo or Inter, IBM Plex Mono for selected numbers; tabular numerals. Lucide icons, 4/8 spacing rhythm, restrained borders/shadows, clear hierarchy. Avoid emoji navigation, excessive gradients, clutter and generic shadcn defaults.
## Interaction
Mobile bottom nav: Overview, Holdings, Trade, Dividends, More. Desktop grouped sidebar and content workspace. Tablet adaptive layout. Primary actions prominent, destructive actions confirmed, undo where safe. Skeletons, empty/error/offline/stale states, keyboard focus, reduced motion, screen-reader labels, accessible chart tables. WCAG 2.2 AA target, 44px touch target design goal. Privacy mask covers charts, tooltips, reports previews and notifications where applicable.
## Design review
Review 360/390/768/1024/1440px widths and both themes. No clipped currency, accidental overflow or dead controls. Use fictional realistic data, negative and zero states. Capture browser screenshots; owner approves key screens before broad implementation. Landing page must show real product previews, concise benefits and honest pricing.

## Quality bar (supplementary, approved 2026-11-28)
- Original IPON identity: use professional fintech products as a quality benchmark only; never copy layouts, brands or assets. A user should recognize IPON at a glance.
- Hierarchy first: one primary number per view, supporting context second. Group related metrics instead of uniform card grids; avoid orphan cards and decoration-only elements.
- Typography: text ≥12px (footnotes ≥11px); money in tabular numerals with ₱, separators and sign. Gains/losses use color plus sign, icon or label.
- Charts answer a question, support hover/tap/focus tooltips and have a text or table alternative; palette and marks follow the `dataviz` skill.
- Motion is purposeful, interruptible and short, honoring reduced motion (`.agents/skills/apple-design`, `ecc:motion-foundations`).
- Every data view designs loading, empty, error, offline, stale-price and success states; prices show source and as-of time.
- Lucide icons only; no emoji in navigation, KPIs or buttons.
- Mobile feels native: bottom navigation, sheets, thumb-reachable primary actions; no single long scrolling page.
- Trust: never present simulated automation or unverified data as live.
- Gates and anti-generic review: docs/23.

## Legacy UI baseline (2026-11-28)
Measured in the running legacy app with fictional data: at 390px, 96 of 149 visible interactive elements are under 44px and 196 text nodes are under 11px (smallest 8.5px); 15 sections sit on one 14,480px page. Desktop shows an orphan KPI card, emoji icons (one renders as an empty box) and an underlined primary CTA. The dividend calendar shows simulated "Auto-Pilot/Sync Active" claims, a clipped tab row and contradictory counts. No horizontal page overflow. Screenshots: `qa/evidence/stage-00/` (local).
