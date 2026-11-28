# 22 Skills and MCP Setup
Snapshot 2026-11-28. Statuses change; re-check at the start of each stage.

## Skill sources
| Source | Location | Contents |
|---|---|---|
| Global | `C:\Users\felix\.claude\skills` | ui-ux-pro-max, design, design-system, ui-styling, brand, banner-design, slides, webapp-testing, skill-creator, reverse-engineer-anything (`learned/` empty, `synced/` one bundle) |
| Plugins | `~/.claude/plugins/cache` | ecc 2.2.3 (314 skills plus agents), caveman 4.2.0 (29), ponytail 5.3.3 (7) |
| Built-in | Claude Code | code-review, security-review, simplify, dataviz, run, and others |
| Project | `.agents/skills/apple-design` | Motion and interaction rules; not auto-loaded by Claude Code, read directly |
| Project (Claude Code) | `.claude/skills/` | Not present |

## MCP servers (session status)
| Server | Status | Use in IPON | Next step |
|---|---|---|---|
| Context7 | Connected | Version-specific docs (decimal.js, Vitest, Vite, React, Tailwind, Firebase, PWA) | Use per task |
| Playwright | Connected; can only write inside the repo (`.playwright-mcp/`) | Journeys, screenshots, responsive checks | Use for docs/23 gates |
| Chrome DevTools | Connected | Console, network, performance traces, Lighthouse | Use for docs/23 gates |
| Claude VS Code | Connected | TypeScript diagnostics | Optional |
| Claude Docs, REA | Connected | Not needed | — |
| Vercel | Needs OAuth | Answer Q-01 (existing Vercel deployment) | Owner authorizes via `/mcp` |
| GitHub | Failed: authorization header rejected (401) | Repo, pull requests, reviews | Owner replaces the token, or approves installing `gh` |
| Sentry | Failed to connect | Monitoring from Stage 07 | Reconnect before beta |
| Figma | Failed to connect | Optional design handoff | Only if Figma designs exist |
| Supabase, Notion, 21st | Failed to connect | Not in plan (Firebase chosen) | Leave unused |
| Firebase | Not configured | Auth, Firestore rules, emulators, hosting (Stage 04+) | Proposal: Firebase CLI MCP server (`firebase-tools` `mcp` command); confirm exact install syntax in official docs at approval |
| shadcn | Not configured | Component discovery (Stage 02) | Proposal: shadcn MCP (`shadcn mcp init`); confirm syntax at approval |

## Project skills proposal (not created; needs owner approval, Q-08)
The nine suggested skills overlap; five cover them without duplicating installed skills. Structure: `.claude/skills/<name>/SKILL.md` (frontmatter `name`, `description`; under 150 lines; links to docs instead of copying them), optional `references/` for checklists.
| Skill | Covers | Responsibilities | Builds on |
|---|---|---|---|
| `ipon-financial-engine` | financial engine, calculation validation | docs/08 policy, Decimal rules, fixtures, dated PH rates with sources, reconciliation checklist | `ecc:tdd-workflow` |
| `ipon-data-migration` | data migration | `pse-v3` contract, legacy flags (injected RFM, rewritten AREIT dates, duplicate ids, demo ledgers), backup envelope, rollback rehearsal | `ecc:database-migrations` |
| `ipon-design-director` | design director, feature presentation | IPON tokens and identity, anti-generic rubric, value-first presentation checklist, screen review script | `ui-ux-pro-max`, `design-system`, `dataviz`, apple-design |
| `ipon-growth` | commercialization, SEO growth | Honest pricing and Free vs Pro copy, calculator SEO, landing page rubric, banned claims | `ecc:seo`, `ecc:marketing-agent` |
| `ipon-qa-release` | quality assurance, security auditor, release manager | docs/23 gates, docs/14 matrix, docs/11 security checklist, docs/15–16 release and rollback checklist | `ecc:browser-qa`, `security-review`, `ecc:verification-loop` |
Also proposed: mirror `.agents/skills/apple-design` into `.claude/skills/` so Claude Code discovers it automatically.
