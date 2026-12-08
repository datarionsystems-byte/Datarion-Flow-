import * as triageNs from './lib/triage.js';
import { RANK, clean, labelOf } from './util.js';
const lib = triageNs.default || triageNs;

// Core flow with injected dependencies so it can be tested without Forge.
// deps: { projectKey, searchIssues, callLlm, createIssue, commentOnDuplicate }
export async function processSignal(signal, deps) {
  const key = await deps.projectKey();
  const open = await deps.searchIssues(`project = "${key}" AND labels = "datarion-flow" AND statusCategory != Done ORDER BY created DESC`);
  const related = open.map((i) => ({
    key: i.key,
    summary: i.fields && i.fields.summary,
    status: i.fields && i.fields.status && i.fields.status.name,
  }));

  let usedLlm = false;
  const callLlm = deps.callLlm
    ? async (p) => {
        const out = await deps.callLlm(p);
        usedLlm = true;
        return out;
      }
    : null;
  const result = await lib.triageWithFallback(signal, callLlm, related);
  const t = (result && result.triage) || result || {};
  const source = (result && result.source) || (usedLlm ? 'gemini' : 'rules');

  if (t.is_actionable === false) {
    return { status: 200, body: { ok: true, action: 'filtered', reason: clean(t.why_it_matters || t.summary, 200), triage_source: source } };
  }

  const dept = String(t.department || 'Ops');
  const priority = RANK[t.priority] ? t.priority : 'Medium';
  const topic = labelOf(t.dedup_key);
  const hash = lib.signalHash(signal);

  const dup = await deps.searchIssues(
    `project = "${key}" AND labels in ("${hash}", "${topic}") AND statusCategory != Done ORDER BY created ASC`
  );
  if (dup.length) {
    await deps.commentOnDuplicate(dup[0], signal, t, priority, source);
    return { status: 200, body: { ok: true, action: 'commented', issue: dup[0].key, triage_source: source } };
  }

  const r = await deps.createIssue({ key, signal, t, dept, priority, dedup: topic, hash, related, source });
  if (!r.ok) return { status: 502, body: { error: 'jira_error', status: r.status, detail: r.data } };
  return { status: 200, body: { ok: true, action: 'created', issue: r.data.key, department: dept, priority, triage_source: source } };
}
