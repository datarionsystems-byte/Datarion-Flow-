import * as triageNs from './lib/triage.js';
import { RANK, clean, labelOf } from './util.js';
const lib = triageNs.default || triageNs;

// Forge web triggers must answer in about 25 seconds. Give the LLM a shared time
// budget (all providers together); when it runs out, triage falls back to rules instead of the call dying.
function withBudget(fn, ms) {
  const end = Date.now() + ms;
  return async (prompt) => {
    const left = end - Date.now();
    if (left <= 0) throw new Error('LLM time budget used up');
    let timer;
    try {
      return await Promise.race([
        fn(prompt),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('LLM timed out')), left); }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  };
}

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
    ? withBudget(async (p) => {
        const out = await deps.callLlm(p);
        usedLlm = true;
        return out;
      }, deps.llmBudgetMs || 16000)
    : null;
  const result = await lib.triageWithFallback(signal, callLlm, related);
  const t = (result && result.triage) || result || {};
  const source = (result && result.source) || (usedLlm ? 'gemini' : 'rules');
  const errors = ((result && result.errors) || []).slice(0, 3).map((e) => clean(e, 260));
  if (errors.length) console.log('triage fallback reasons:', JSON.stringify(errors));
  const extra = { triage_source: source, triage_errors: errors };

  if (t.is_actionable === false) {
    return { status: 200, body: { ok: true, action: 'filtered', reason: clean(t.why_it_matters || t.summary, 200), ...extra } };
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
    return { status: 200, body: { ok: true, action: 'commented', issue: dup[0].key, ...extra } };
  }

  const r = await deps.createIssue({ key, signal, t, dept, priority, dedup: topic, hash, related, source });
  if (!r.ok) return { status: 502, body: { error: 'jira_error', status: r.status, detail: r.data } };
  const graph = deps.publish
    ? await deps.publish([{ key: r.data.key, dept, priority, summary: clean(t.summary || signal.text, 150), source: signal.source }])
    : 'off';
  return { status: 200, body: { ok: true, action: 'created', issue: r.data.key, department: dept, priority, graph, ...extra } };
}
