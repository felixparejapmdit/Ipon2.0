# 24 AI Development Workflow

## Session loop
1. Read CLAUDE.md, AGENTS.md, PLAN.md and docs/19–20; then only the specs for the current stage (PLAN reading map).
2. Check `git status`; work on `develop/ipon-v2` or a feature branch from it; never discard uncommitted work.
3. Pick skills and MCP tools for the task (docs/21); invoke and apply them.
4. Plan the smallest complete change; write failing tests first for financial logic.
5. Implement; run `npm test` and `npm run typecheck`; for UI, pass docs/23.
6. Record evidence in docs/19 and decisions in docs/20.
7. Report and stop at the stage gate.

## Report format
Done · files changed · commands with actual results · skills and MCP actually used · screenshots (paths) · risks · decisions needed · rollback · next step.

## Token efficiency
- Targeted reads (search, line ranges) over whole-file reads; do not re-read unchanged files.
- One skill per task type; no overlapping skills.
- Batch independent tool calls; screenshots only for gates; avoid repeated MCP snapshots.
- Short reports; the tracker carries history between sessions.
- Never trade quality, security, financial accuracy or tests for tokens.

## Stop and ask
Installing tools, MCP servers or dependencies outside the approved stack; major architecture changes; paid services; production infrastructure; pushes; deployments; deleting data; scope changes; conflicting instructions.

## Environment notes
- The GateGuard hook asks for facts before the first edit of each file and before destructive commands; answer them, never bypass the hook.
- Playwright MCP writes only inside the repo, in `.playwright-mcp/` (gitignored).
- Git uses `core.autocrlf=true`; `.gitattributes` keeps text files LF.
