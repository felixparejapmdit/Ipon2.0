# Claude Code project instructions
Read PLAN.md, AGENTS.md and docs/19_DEVELOPMENT_TRACKER.md first; load only relevant documents for the current stage. Treat approved scope as binding. Inspect the actual repository and git status before changes; never discard uncommitted work. Do not expose secrets or personal portfolio data in logs, screenshots, commits or prompts.

Start with read-only Stage 00. Report findings and wait for owner approval before implementation, each major stage, paid service activation, deployment or destructive action. Preserve the legacy application and data. Do not silently change formulas, remove features, invent prices or use mock data as live data. Use fictional fixtures for demos. Maintain rollback, tests and migration evidence. Keep dependencies lean; avoid Docker/VPS unless approved. Never claim a test passed unless executed. Update tracker and decision log after approved work. Use premium design specifications, not generic component defaults. No production writes, pushes or deployments without explicit approval. If instructions conflict, stop and ask.

## Supplementary instructions (approved 2026-11-28)
- Stage 00 is complete. Continue from docs/19; never restart or rewrite working, approved implementations.
- Before each task, load the skills and MCP tools mapped to the stage in docs/21, read and apply their instructions, and report only skills and tools actually used. Inventory, status and gaps: docs/22.
- UI work is complete only after the browser gates in docs/23 pass in the running app (screenshots at 360/390/768/1024/1440 px in both themes, console, overflow and clipping, all states, accessibility, performance). Fictional fixtures only.
- Present every feature by customer value with the checklist in docs/05. No fabricated testimonials, statistics or misleading financial claims.
- Follow the session loop, report format and token rules in docs/24. Never trade quality, security, financial accuracy or tests for tokens.
- Ask before installing tools, MCP servers or dependencies outside the approved stack, major architecture changes, paid services, production infrastructure changes, scope expansion, pushes or deployments.
- The initial commercial release is PSE-only; global expansion is a possible future Stage 10, not to be built (D-046).
- Playwright MCP writes to `.playwright-mcp/` (gitignored). Keep cited evidence screenshots in `qa/evidence/<stage>/` (gitignored, local only).
