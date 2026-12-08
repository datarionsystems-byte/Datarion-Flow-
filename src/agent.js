import * as triageNs from './lib/triage.js';
import { processSignal } from './pipeline.js';
import { clean, textOfAdf } from './util.js';
const lib = triageNs.default || triageNs;

const ISSUE_KEY = /^[A-Za-z][A-Za-z0-9]+-\d+$/;

const brief = (i) => ({
  key: i.key,
  summary: clean(i.fields && i.fields.summary, 160),
  priority: i.fields && i.fields.priority && i.fields.priority.name,
  status: i.fields && i.fields.status && i.fields.status.name,
  labels: ((i.fields && i.fields.labels) || []).filter((l) => l.startsWith('dept-') || l.startsWith('origin-')),
});

// Actions the Flow Agent can call. Same data and same pipeline as the intake webtrigger.
export function makeAgentActions(deps) {
  return {
    async listUrgent(payload) {
      const key = await deps.projectKey();
      const asked = clean(payload && payload.department, 30).toLowerCase();
      const dept = lib.DEPARTMENTS.map((d) => d.toLowerCase()).includes(asked) ? asked : '';
      const issues = await deps.searchIssues(
        `project = "${key}" AND labels = "datarion-flow"${dept ? ` AND labels = "dept-${dept}"` : ''} AND statusCategory != Done ORDER BY priority DESC, created DESC`
      );
      return { count: issues.length, items: issues.map(brief) };
    },

    async explainSignal(payload) {
      const issueKey = clean(payload && payload.issueKey, 40).toUpperCase();
      if (!ISSUE_KEY.test(issueKey)) return { error: 'Please give a Jira issue key like KAN-5.' };
      const issue = await deps.getIssue(issueKey);
      if (!issue) return { error: `Issue ${issueKey} was not found.` };
      if (!((issue.fields && issue.fields.labels) || []).includes('datarion-flow')) {
        return { error: `${issueKey} is not a Datarion Flow issue.` };
      }
      return { ...brief(issue), details: clean(textOfAdf(issue.fields && issue.fields.description), 1800) };
    },

    async createFromText(payload) {
      const text = clean(payload && payload.text, 4000);
      if (!text) return { error: 'Please give the message text.' };
      const signal = lib.normalizeSignal({
        channel: 'manual',
        sender: clean(payload && payload.sender, 80) || 'agent user',
        text,
        origin: 'real',
      });
      const out = await processSignal(signal, deps);
      return out.body;
    },
  };
}
