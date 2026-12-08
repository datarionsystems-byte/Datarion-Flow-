# STATUS

Rule: README and the Devpost story may only claim what is under "Works".

Last updated: 2026-12-03

## Works (tested)
- Triage logic as pure code in `src/lib/triage.js`: signal normalizing, prompt building, strict JSON checks, retry once, rule-based fallback. Tested locally with `node --test` (no Forge needed).
- Demo signals in `fixtures/signals.json`, all labeled `origin: "demo"`.

## Partial
- Nothing yet.

## Not built
- Forge app (manifest, deploy, install link)
- Webtrigger intake
- Teamwork Graph connector
- LLM call (Gemini / OpenRouter wrapper) inside Forge
- Jira issue creation, dedup comments
- Rovo agent
- Rovo MCP tools
- Command Center page
- Gmail forwarder (Apps Script)

## Phase 0 spikes (from AGENTS.md)
- [ ] a. Forge hello world deployed and installed
- [ ] b. graph:connector pushes one object
- [ ] c. rovo:agent visible in Rovo chat (if not: use a Forge demo site)
- [ ] d. rovo:mcp tool callable from a custom agent
- [ ] e. Jira issue created through requestJira
- [ ] f. Production deploy plus Sharing link installed from a second account

## Notes for the agent that scaffolds Forge
- `forge create` makes its own folder. Create the app in a temp folder, then move `manifest.yml`, `package.json` and `src/` here. Keep `src/lib/triage.js`, `fixtures/` and `test/`.
- `src/lib/triage.js` is CommonJS and has no Forge imports. Call it from the Forge function and inject the LLM call.

## Update Dec 8 (11:30)
- Works live (dev): AI triage through Groq/Gemini chain (KAN-8, `triage_source: llm`).
- Built, NOT tested live: Flow Agent (rovo:agent) with 3 actions: list-urgent-signals, explain-signal, create-issue-from-text. Phase 0 spike (c) is open until it shows in Rovo chat.
- Still not built: Teamwork Graph connector, rovo:mcp, Command Center page.

## Update Dec 8 (11:20)
- Works live (dev): dedup. Second signal about the same topic added a comment to KAN-7 instead of a new issue.
- Found live: `gemini-2.5-flash` is retired (404) and Groq's `llama-3.3-70b-versatile` returned 404 for this key. Fix pushed: Gemini uses `gemini-flash-latest`; Groq model is discovered from `/models` (override with GROQ_MODEL / GEMINI_MODEL).

## Update Dec 8 (evening)
- Works live (dev): intake -> Jira issue KAN-5, KAN-6 created through the rules fallback (Gemini returned 503 overload). 424 fixed by the LLM time budget.
- Added (untested live): provider chain Gemini -> Groq -> OpenRouter, needs `GROQ_API_KEY`, then deploy + `forge install --upgrade`.

## Update Dec 8 (later)
- Live test of Stage 2 on Forge dev: token check passes, but the call returned 424 (function crash or timeout). Suspect: Gemini call too slow for the 25 s webtrigger limit.
- Fix pushed (untested live): 9 s shared LLM time budget, then rules fallback; answer now includes `triage_errors`; Gemini thinking off; `docs/RUNBOOK.md` added.

## Update Dec 8
- Works (code + 23 local tests): intake -> Gemini triage (rules fallback) -> noise filter -> dedup (signal hash + topic label) -> Jira issue or comment. Project key is looked up, not hardcoded.
- Not yet tested live: Gemini call on Forge (needs `forge variables set --encrypt GEMINI_API_KEY`, then `forge deploy` + `forge install --upgrade` because manifest egress changed).
- Not built: graph, Rovo agent, MCP, UI.

## Update Dec 6
- Works: Forge app deployed and installed (dev); webtrigger intake with token creates a Jira issue (tested: KAN-1, KAN-2).
- Not built yet: triage, graph, Rovo agent, MCP, UI.
