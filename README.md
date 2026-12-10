# Datarion Flow

**A founder command center inside Jira. Messy signals go in, triaged and tracked work comes out, and one Rovo agent answers "what needs me today?"**

Founders do not lack information. They lack a way to see what matters. An investor message, a stalled deal, a candidate who accepted, a team message about a broken server: each one lands in a different place, and the urgent one is buried under the noise.

Datarion Flow reads each signal with AI, decides if it matters, and turns it into an owned, prioritized Jira issue with a reason. A Rovo agent then tells you what needs you, and why.

> Built with Atlassian Forge for Codegeist 2026. Built from a phone, in Kenya.

- Category: Apps for Business Teams
- Bonus entries: Best Agents (Rovo), Best App with Atlassian MCP, Best Teamwork Graph Integration
- Privacy policy: https://gist.github.com/datarionsystems-byte/cefde78a7a79f4f44da724fedf4f9348

## How it works

```
 Signal (investor, team, sales, hiring)
        |
 Forge webtrigger  /  Rovo agent "create issue from text"
        |
 AI triage: Gemini, then Groq, then rules   (never fails silently)
        |
 Noise is filtered. Same topic again = a comment, not a duplicate.
        |
 Jira issue: priority, department, why it matters, next action
        |
 Teamwork Graph object (so Rovo can find the signal)
        |
 Flow Agent in Rovo  +  the same actions as rovo:mcp tools
```

## Status (honest)

Last updated: 2026-12-10. We only claim what we tested.

| Capability | Status |
| --- | --- |
| Secure webtrigger intake creates a Jira issue | Works (tested on a development install) |
| AI triage (Gemini, Groq, rules fallback) | Works (tested) |
| Noise filter and dedup (comment on existing issue) | Works (tested) |
| Flow Agent (`rovo:agent`, 3 actions) in Rovo chat | Works (tested on a development install) |
| `rovo:mcp` tools called by a Rovo Studio agent | Works (tested, answer cited the tools) |
| Teamwork Graph connector (`graph:connector`) | Works (tested, indexed object shown) |
| Triage unit tests | 29 passing (`node --test`) |
| Production deploy and install link | Deployed and installed. A full end-to-end test on the production install is still open. |
| Command Center page in Jira | Not built |
| Gmail forwarder for investor email | Not built |
| Slack, sales and hiring connectors | Not built. Signals are pasted in or sent to the webtrigger. |
| External MCP clients connecting to the app | Not enabled. The tools work inside Rovo only. |

## What the agent can do

- **List urgent signals:** the open issues that need you, most urgent first.
- **Explain a signal:** why it matters and the recommended next action.
- **Create an issue from text:** paste any message and watch it go through the real pipeline.

## How it is built

- **Platform:** Atlassian Forge (Node.js 22). No external servers.
- **Modules:** `webtrigger`, `function`, `rovo:agent`, `rovo:mcp`, `graph:connector`.
- **Atlassian APIs:** Jira REST API v3, `@forge/teamwork-graph`.
- **AI:** Gemini first, then Groq, then a rule-based fallback, with a time budget so Forge's limits are respected. Strict JSON output and validation.
- **Secrets:** encrypted Forge variables (`GEMINI_API_KEY`, `GROQ_API_KEY`, `INTAKE_TOKEN`). Nothing sensitive is in this repository. See `.env.example` for names only.
- **Data sent outside Atlassian:** signal text goes to Google (Gemini), Groq and OpenRouter for triage. Nothing else.

## Install and test (for judges)

You need a Jira Cloud site where you are an **admin**, with **Rovo turned on** and at least one Jira project.

1. Install with the installation link: https://tinyurl.com/n54857hd (choose your site, Jira).
2. Click **Ask Rovo** and choose **Datarion Flow Agent**.
3. Paste: `Staging server keeps overheating, please look at it today.` Confirm the action. A new Jira issue appears with a priority and a department.
4. Paste a message on the same topic again. It becomes a comment on the first issue, not a duplicate.
5. Ask: `What needs my attention now?` The agent lists the urgent issues and why.
6. **MCP:** in Rovo Studio choose Create agent, then Start from blank, then Tools, then Add tools. Add the Datarion Flow tools and ask `What needs me and why`. The answer cites `list-urgent-signals` and `explain-signal`.
7. **Teamwork Graph:** in Atlassian Administration open Connected apps, then datarion-flow, and connect the Datarion Flow connector. Open it from Connectors to see an indexed object.

If a feature is not available on a site (for example the graph connector is not connected), the core flow (intake, triage, Jira, Rovo agent) still works.

## Run the tests

```
npm install
node --test
```

## Roadmap

- A Command Center page in Jira.
- An email forwarder so investor email arrives on its own.
- External MCP client access.
- More connectors: Slack, calendar, payments.

## License

All rights reserved until a license file is added.

---

Built by Samuel at Datarion Systems.
