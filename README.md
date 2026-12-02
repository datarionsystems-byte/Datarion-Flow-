# Datarion Flow

**The founder's command center, built on Atlassian. Every signal that needs you lands in one graph, and gets acted on in Jira.**

Founders do not lack information. They lack a way to see what matters. An investor email, a stalled deal, a candidate who accepted, a team message about a broken system: each one lives in a different tool, and the urgent one is always buried under the noise.

Datarion Flow connects those channels to Atlassian's Teamwork Graph, lets a Rovo agent reason across all of them, and turns what matters into owned, tracked work in Jira.

> Built with Atlassian Forge for Codegeist 2026.

---

## The idea in one picture

```
 Gmail (investors)   Slack (team)   Sales dashboard   Hiring platform
        \                |                |                 /
         +---------- Datarion Flow connectors ------------+
                              |
                    TEAMWORK GRAPH  (the memory)
              every signal, person, issue and page, linked
                              |
                    ROVO AGENT + MCP TOOLS  (the brain)
            "What needs me today, and why?"  triage, explain, act
                              |
                           JIRA  (the action)
              owned, prioritized, tracked work with full context
```

## Why each Atlassian piece is essential

| Piece | Its job | Without it |
| --- | --- | --- |
| **Teamwork Graph connector** | Brings signals from outside tools into the graph, linked to the people and work already there | The agent only sees Jira. Cross-channel context, the whole point, is gone |
| **Rovo agent + Rovo MCP tools** | Reads the graph, decides what matters, explains why, and takes action. MCP tools let the founder ask from Rovo or from their own AI client | Just a static dashboard that someone has to read and sort |
| **Jira** | Turns a decision into an owned, prioritized, tracked issue | A smart inbox where nothing gets done |

Datarion Flow is not a bot that posts into Jira. Remove any one piece and the product stops working.

## What it does

- **Connects founder channels:** investor email, team chat, sales numbers, hiring pipeline.
- **Separates signal from noise** using an LLM (Gemini, with OpenRouter fallback), and explains the business reason behind every decision.
- **Builds context before acting:** related signals, related issues, and who owns them.
- **Creates or updates Jira issues** with a clear summary, priority, "why it matters", and the recommended next step. Repeat signals update the same issue instead of creating duplicates.
- **Answers in plain language** through a Rovo agent: "What do investors need from me before Friday?", "Which hires are waiting on a decision?"
- **Exposes its tools over MCP** so the same answers are available from other AI clients.

## Status (honest)

Last updated: _fill in after each work session_

| Capability | Status |
| --- | --- |
| Forge app installs from an installation link | Planned |
| Webhook intake of signals | Planned |
| Teamwork Graph connector (signals into the graph) | Planned |
| AI triage with structured output | Planned |
| Jira issue creation, dedup, comments | Planned |
| Rovo agent | Planned |
| Rovo MCP tools | Planned |
| Command Center screen in Jira | Planned |

_Update each row to Working, Partial or Not built as the work moves. Only claim what runs._

## Real versus simulated

- **Real:** the full pipeline: intake, graph ingestion, AI triage, Jira actions, agent answers.
- **Real source:** investor email threads through a Gmail forwarder (to be confirmed when built).
- **Simulated sources:** Slack, sales dashboard and hiring platform feeds use sample data in the same format a real connector would send. They run through the same pipeline and are labeled "demo" in the app.

## How it is built

- **Platform:** Atlassian Forge (Node.js). No external servers to host.
- **Modules:** `webtrigger` (intake), `graph:connector` (Teamwork Graph), `rovo:agent`, `rovo:mcp` plus `action`s (tools), `jira:projectPage` or `jira:globalPage` (Command Center), Forge Storage (dedup and state).
- **Atlassian APIs:** Jira REST API v3, `@forge/teamwork-graph`.
- **AI:** provider wrapper with Gemini primary and OpenRouter fallback. Strict JSON output, validation, and a rule-based fallback so the app never fails silently.
- **Secrets:** stored as encrypted Forge variables. Nothing sensitive is in this repository.

## Install and test (for judges)

_To be completed before submission._

1. Installation link: _add the link_
2. Install on your Atlassian Cloud site and open the **Datarion Flow** page in Jira.
3. Open the demo panel and press **Play sample feeds**.
4. Watch signals arrive, noise get filtered, and issues appear in Jira with context.
5. Open Rovo chat, pick **Flow Agent**, and ask: "What needs me today and why?"

Expected result: _describe what the judge should see_

Note: Teamwork Graph and Rovo MCP features may require early-access features to be enabled on the site. If a feature is not available, the core flow (intake, triage, Jira, Rovo agent) still works, and the app tells you what is off.

## Roadmap

- More connectors: calendar, payments, support desk.
- Weekly founder briefing delivered inside Jira.
- Predictive alerts for stalled deals and hiring bottlenecks.

## License

_Decision pending. See the repository owner's notes. Until a license file is added, all rights are reserved._

---

Built by Datarion.
