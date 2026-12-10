# STATUS

Rule: README and the Devpost story may only claim what is under "Works".

Last updated: 2026-12-10

## Works (tested live, development install unless noted)
- Webtrigger intake with token creates Jira issues.
- AI triage chain Gemini -> Groq -> rules fallback, with a time budget (`triage_source: llm` seen live).
- Noise filter and dedup: a second signal on the same topic became a comment on the first issue (MOBL-58).
- Flow Agent (`rovo:agent`) in Rovo chat: create issue from text, list urgent signals, explain a signal.
- `rovo:mcp` tools called by a custom Rovo Studio agent; its answer cited `list-urgent-signals` and `explain-signal`.
- Teamwork Graph connector connected; an indexed object shown.
- 29 local tests pass (`node --test`).
- Production: deployed (v2.x), Distribution set to Sharing (Jira), installed on datarionsystems.atlassian.net, install link made.

## Partial
- Production end-to-end test (agent creating an issue on the production install) still open. Rovo was not visible on the datarionsystems site in the mobile view.

## Not built
- Command Center page
- Gmail forwarder
- Slack / sales / hiring connectors (signals are pasted in or sent to the webtrigger)
- External MCP client access

## Open items
- Privacy policy gist must name Google (Gemini), Groq and OpenRouter.
- Devpost entry editable until Dec 22 2026 3pm EST.
- Do not regenerate the install link, and keep Distribution on Sharing.

## History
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
