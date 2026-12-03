# DATARION FLOW: BUILD BRIEF FOR AI CODING AGENTS (Codegeist 2026)

Read all of this before writing code. The human is a founder who orchestrates and does NOT code. Give copy-paste steps for anything he must do by hand. Save this file as AGENTS.md (and CLAUDE.md) at the repo root.

ENVIRONMENT: The founder works from a PHONE. There is no local terminal or laptop. All work runs in the cloud (GitHub Codespaces, or Google Cloud Shell as backup). Never tell him to open a local terminal, install desktop software, or run a local browser flow. Use `forge login --email <email>` with an Atlassian scoped API token typed at the prompt (never ask him to paste the token into a chat). Keep every command to short, single-line, copy-paste blocks. Do all the typing and command running yourself where the tool allows, and ask him only to approve or paste a secret. Free-tier minutes are limited: do not leave processes running, and stop the codespace when idle.

## 0. Official facts (from the Devpost rules page, read Dec 3; re-check codegeist2026.devpost.com/rules)
- Deadline: Tue 22 Dec 2026, 12:00 PT = 23:00 Nairobi. Our deadline: submit Mon 21 Dec evening.
- Build a Forge app that integrates at least one of Jira, Confluence, JSM, Bitbucket, Teamwork Graph, Rovo.
- Our category: Apps for Business Teams (sales, HR, finance, support need context to act).
- Judging, 20% each:
  1. Technological Implementation: a genuine, working, non-trivial app when tested. NOT a shallow wrapper or a single hardcoded demo path.
  2. Design: a complete, coherent product experience, not a proof of concept.
  3. Potential Impact: a credible, specific case for a real problem and a real audience, shown in the demo.
  4. Innovation: creative, and different from existing concepts.
  5. Presentation: the video shows it working end to end; clear pitch of problem, audience, why it matters.
- Bonus ($1,500 x 6 each). We target THREE: Rovo agents (rovo:agent, rovo:agentConnector, or reusable rovo:skill / rovo:action), Atlassian MCP (a Forge app exposing an MCP server), Teamwork Graph (connects data into the graph and/or consumes the TWG API). SKIP the Marketplace bonus: an app submitted for Marketplace listing cannot be shared by installation link.
- Submit: installation link plus instructions, public YouTube video under 5 min, category and bonus choices with materials, an explanation of how the project meets the Forge/Atlassian requirement.
- Forge LLMs are optional, no credits. Calling Gemini from the app is allowed. Rovo can also do AI work, so use the Rovo agent for chat reasoning.
- Atlassian already ships a Jira Triage Agent. We differ by bringing OUTSIDE signals into the graph and reasoning across them.
- The challenge text calls Teamwork Graph "associative memory for your organization" and asks for apps that turn organizational data into a decision that moves work forward. Our memory/brain/action pitch matches this. Use their words in the README and video.

### Installation link (judges use this: get it right)
1. Deploy to PRODUCTION (`forge deploy -e production`). Judges use production, not development.
2. Developer console > your app > Distribution > Edit > choose "Sharing" (NOT "Sharing within organization") > select ONLY the Atlassian products we need (if two are selected, installers must install on both) > Save > copy the link.
3. The installing user must be an admin of their site. Say this in the judge instructions.
4. Before submitting, test the link from a second Atlassian account on a clean site.
5. Do not submit the app for Marketplace listing or add a license to the manifest: that disables installation links.

## 1. Product
Datarion Flow is a founder's command center on Atlassian. It brings founder signals (investor email, team chat, sales numbers, hiring pipeline) into the Teamwork Graph, lets a Rovo agent reason across them, and creates tracked work in Jira.

Roles (this is the pitch, keep it true in code):
- Teamwork Graph connector = MEMORY. Signals are ingested as graph objects, linked to people and Jira work.
- Rovo agent + rovo:mcp tools = BRAIN. Reads the graph, triages, explains why, acts.
- Jira = ACTION. Every important signal becomes an owned, prioritized issue with a context pack.

Each piece must be NECESSARY, never decorative. If a piece can be removed with no loss, redesign it.

## 2. Architecture (Forge only)
- No Python server, no external hosting. All code runs in Forge (Node.js).
- Modules (confirm exact names and fields in current docs): webtrigger (intake), graph:connector (+ @forge/teamwork-graph setObjects), rovo:agent, rovo:mcp with action tools, a Jira page for the Command Center, trigger on Jira issue events, Forge Storage.
- Teamwork Graph connector: needs scopes such as write:object:jira, read:object:jira, delete:object:jira (verify). Read the docs for supported object types (for example documents and messages) and map each signal type to the best fit. Use externalId = a stable signal id so re-ingest is idempotent.
- Jira: api.asApp().requestJira. No Jira email or API token. REST v3, descriptions and comments in ADF.
- LLM wrapper `llm.js`: Gemini primary (encrypted Forge variable GEMINI_API_KEY), OpenRouter fallback (OPENROUTER_API_KEY). Declare egress permissions. Strict JSON, validate, retry once, then rule-based fallback.
- Secrets: `forge variables set --encrypt`. Never in the repo. Only .env.example with names.
- Intake security: secret webtrigger URL plus a token parameter.
- GRACEFUL DEGRADATION: if Teamwork Graph or MCP is not enabled on a site, the app must detect it, show a clear message, and still run intake, triage, Jira and the Rovo agent using Forge Storage. This is a fallback only. The main path uses the graph.

## 3. Channels
- REAL: investor email threads. A small Google Apps Script forwards threads with a chosen Gmail label to the webtrigger. Agent writes the script. Founder pastes it and authorizes.
- SIMULATED (same format as a real connector, tagged origin = "demo", labeled in the UI): Slack team chat, sales dashboard numbers, hiring platform candidates. Store as JSON fixtures. A "Play sample feeds" button pushes them through the SAME pipeline with short delays.
- NO HARDCODED DEMO PATH (judges penalize it). The Command Center must also have a "Paste any message" box so a judge can type their own signal and watch it flow through the real pipeline. Fixtures are only examples; they must use the same code path as real input.
- Every signal: { id, channel, sender, text, timestamp, origin: real|demo }.

## 4. Modules to build
1. Intake webtrigger: validates, normalizes, pushes the signal to the graph connector, then calls triage.
2. Graph ingestion: setObjects for each signal, with relationships (sender, related Jira issue when created).
3. Triage (LLM, strict JSON): is_actionable, department (Investors|Sales|Hiring|Team|Ops), urgency 1-10, issue_type, priority, summary, why_it_matters, recommended_next_action, dedup_key, confidence.
4. Context pack: before acting, gather related signals (graph query if available) and related open issues (JQL). Include top matches in the LLM prompt and in the issue.
5. Jira action: not actionable -> log as noise. Matches dedup_key -> comment and raise priority if needed. Otherwise create the issue (labels datarion-flow + department; ADF sections: Signal, Why it matters, Recommended next action, Related, Confidence). Link related issues.
6. Rovo agent "Flow Agent" with actions: list_urgent_signals, explain_signal, search_signals (graph/Storage), create_issue_from_text.
7. rovo:mcp: expose the same actions as tools. Document the endpoint and how an admin enables it.
8. Command Center page (dark-mode friendly): counters (signals, noise filtered, issues created, deduped), live feed (raw -> reasoning -> issue key), "Play sample feeds" button, status panel showing which Atlassian pieces are active on this site.
9. Sync back: on Jira issue update, add an outbound line to the signal log. Say honestly in UI and README that outbound messages are logged or simulated unless a real channel is connected.

## 5. Phases (Nairobi dates)
- Phase 0 (Dec 3-4): SPIKES, each proven on the live dev site and reported in 3 lines: (a) Forge hello world installed with an installation link; (b) graph:connector pushes one object and it shows in Rovo Search/Chat; (c) rovo:agent visible in Rovo chat; (d) rovo:mcp tool callable from a custom agent; (e) Jira issue created through requestJira; (f) production deploy plus Sharing link installed from a second account on a clean site. Decide what is blocked, then adapt.
- Phase 1 (Dec 5-8): intake -> graph -> triage -> Jira issue, from one test call.
- Phase 2 (Dec 9-12): Command Center, sample feeds, dedup, comments, sync-back log.
- Phase 3 (Dec 13-16): context pack, Flow Agent, MCP tools.
- Phase 4 (Dec 17-19): polish, clean-site install test, README, video script.
- Phase 5 (Dec 20-21): record video, fill Devpost, submit. Dec 22 = buffer.

## 6. Demo scenarios (no real names or places)
1. Investor email: "Can we get Q4 metrics before Friday?" -> Investors, High.
2. Sales: pipeline dashboard shows a large deal stalled 10 days -> Sales, High.
3. Hiring: "Senior ML candidate accepted the offer, needs onboarding." -> Hiring, Medium.
4. Team chat: "Staging server keeps overheating." -> Ops, High.
5. Noise: "Anyone want coffee?" -> filtered.
6. Duplicate: second investor email about Q4 metrics -> comment on the first issue.
7. Agent question: "What needs me today and why?" -> answer ties items across channels.

## 7. Rules for you (the agent)
- First reply: confirm you understood, check the current Forge docs (do not trust memory), then do Phase 0 only. Report in 3 lines: done, broken, next.
- Human-only steps: Atlassian developer site, `forge login`, API keys, Apps Script authorization. Give exact copy-paste steps, then wait.
- Keep STATUS.md: Works / Partial / Not built. README and Devpost story may only claim what is under "Works".
- After each phase: forge lint, forge deploy, test on the live site, report.
- Small commits. No secrets in the repo. Never invent or pre-fill numbers shown in the UI. Demo data is always labeled demo.
- Keep README.md "Status" and "Install and test" sections up to date.
- Score map: Design and Presentation are 40% of the score. Plan a clean, coherent UI from Phase 2 (Atlassian Design System look, with empty and error states handled). Write the video script in Phase 4 and show: problem, real input, graph, agent answer, Jira issue, MCP tool call.
