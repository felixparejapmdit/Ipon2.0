# 21 Skills and MCP Strategy
Use the smallest set that fits the task. Load a skill when its task starts, read its instructions and apply them; report only skills and MCP tools actually used. Inventory, status and setup: docs/22.

## Requested capability → installed skill
| Capability | Installed match | Gap |
|---|---|---|
| UI/UX Pro Max, responsive design | `ui-ux-pro-max` | — |
| Frontend design / direction | `ecc:frontend-design-direction`, `design`, `ecc:make-interfaces-feel-better` | — |
| Web design guidelines | `ui-ux-pro-max` (UX guidelines), `ecc:make-interfaces-feel-better` | No dedicated guidelines skill |
| Design system | `design-system`, `ecc:design-system` | — |
| Tailwind CSS / shadcn | `ui-styling` | shadcn MCP not configured |
| React best practices | `ecc:react-patterns`, `ecc:react-performance` (Vercel rules), `ecc:frontend-patterns` | — |
| TypeScript | `ecc:typescript-patterns` | — |
| Accessibility | `ecc:accessibility`, `ecc:frontend-a11y` | — |
| Data visualization | `dataviz` | — |
| Animation, micro-interactions | `.agents/skills/apple-design` (read directly), `ecc:motion-foundations`, `ecc:motion-patterns` | — |
| Software architecture | `ecc:hexagonal-architecture`, `ecc:architecture-decision-records` | — |
| Financial calculations / validation | `ecc:tdd-workflow` + docs/08 fixtures | Project skill proposed |
| Web app security, security audit | `security-review`, `ecc:security-review` | — |
| Database design | `ecc:database-migrations` (general) | No Firestore/IndexedDB skill |
| API integration | `ecc:api-design`, `ecc:error-handling` | — |
| Firebase | — | No skill; Firebase MCP not configured |
| PWA | — | No skill; use official docs via Context7 |
| Performance | `ecc:react-performance`, `ecc:vite-patterns` | — |
| SEO audit | `ecc:seo` | — |
| Copywriting, landing pages, CRO, product marketing | `ecc:marketing-agent` (agent), `brand`, `ecc:brand-voice` | No dedicated CRO, marketing-psychology or onboarding skill |
| Pricing strategy | `ecc:market-research`, `ecc:finance-billing-ops` | No dedicated pricing skill |
| Code review | `code-review`, `ecc:code-review` | — |
| Web/browser testing, visual regression | `webapp-testing`, `ecc:e2e-testing`, `ecc:browser-qa` | No visual-diff service |

## Stage plan
| Stage | Skills | MCP |
|---|---|---|
| 01 Engine | `ecc:tdd-workflow`, `ecc:typescript-patterns` | Context7 when an API is uncertain |
| 02 Design system, core migration | `ui-ux-pro-max`, `ecc:frontend-design-direction`, `design-system`, `ui-styling`, `dataviz`, `ecc:react-patterns`, `ecc:vite-patterns`, `ecc:accessibility`, apple-design | Playwright, Chrome DevTools, Context7; shadcn MCP if approved |
| 03 Signature features | `dataviz`, `ui-ux-pro-max`, `ecc:motion-patterns`, `ecc:react-performance`, `ecc:tdd-workflow` | Playwright, Chrome DevTools |
| 04 Local-first, accounts, cloud | `security-review`, `ecc:security-review`, `ecc:hexagonal-architecture`, `ecc:database-migrations`, `ecc:error-handling` | Firebase MCP if approved, Context7 |
| 05 Onboarding, imports, public site | `ecc:seo`, `ecc:marketing-agent`, `brand`, `ui-ux-pro-max`, `ecc:e2e-testing` | Playwright, Chrome DevTools (Lighthouse) |
| 06 Commercialization | `ecc:market-research`, `ecc:finance-billing-ops`, `security-review`, `ecc:marketing-agent` | Firebase MCP; GitHub MCP once fixed |
| 07–08 Beta, launch | `ecc:browser-qa`, `ecc:production-audit`, `ecc:verification-loop`, `ecc:deployment-patterns` | Playwright, Chrome DevTools, Sentry and Vercel/Firebase once available |
| 09 Growth | `ecc:seo`, `ecc:content-engine`, `ecc:market-research` | As needed |

## Rules
- At most three skills per task; avoid overlapping skills.
- MCP calls only when they produce evidence (docs, screenshots, console, traces).
- Never claim a skill or MCP server that was not invoked in the session.
- No installs, authorizations or new servers without owner approval (proposals in docs/22).
