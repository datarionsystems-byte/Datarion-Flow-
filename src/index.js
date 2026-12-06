import { RANK, json, header, queryParam, clean, labelOf } from './util.js';
import { projectKey, searchIssues } from './jira.js';
import { callGemini } from './gemini.js';
import { commentOnDuplicate, createIssue } from './actions.js';
import * as triageNs from './lib/triage.js';
const triageLib = triageNs.default || triageNs;

const { normalizeSignal, triageWithFallback } = triageLib;

const CHANNEL_MAP = {
  email: 'gmail', mail: 'gmail', gmail: 'gmail',
  slack: 'slack', chat: 'slack',
  sales: 'sales_dashboard', sales_dashboard: 'sales_dashboard',
  hiring: 'hiring_platform', hiring_platform: 'hiring_platform',
};

export async function intake(req) {
  try {
    const expected = process.env.INTAKE_TOKEN;
    const got = header(req, 'x-flow-token') || queryParam(req, 'token');
    if (!expected || got !== expected) return json(401, { error: 'unauthorized' });

    const body = JSON.parse(req.body || '{}');
    const text = clean(body.text, 4000);
    if (!text) return json(400, { error: 'text is required' });

    const signal = normalizeSignal({
      id: body.id,
      channel: CHANNEL_MAP[String(body.channel || 'manual').toLowerCase()] || 'manual',
      sender: clean(body.sender, 80) || 'unknown',
      text,
      timestamp: body.timestamp,
      origin: body.origin === 'demo' ? 'demo' : 'real',
    });

    const key = await projectKey();
    const open = await searchIssues(`project = "${key}" AND labels = "datarion-flow" AND statusCategory != Done ORDER BY created DESC`);
    const related = open.map((i) => ({
      key: i.key,
      summary: i.fields && i.fields.summary,
      status: i.fields && i.fields.status && i.fields.status.name,
    }));

    let usedLlm = false;
    const callLlm = async (p) => {
      const out = await callGemini(p);
      usedLlm = true;
      return out;
    };
    const result = await triageWithFallback(signal, callLlm, related);
    const t = (result && result.triage) || result || {};
    const source = (result && result.source) || (usedLlm ? 'gemini' : 'rules');

    if (t.is_actionable === false) {
      return json(200, { ok: true, action: 'filtered', reason: clean(t.why_it_matters || t.summary, 200), triage_source: source });
    }

    const dept = String(t.department || 'Ops');
    const priority = RANK[t.priority] ? t.priority : 'Medium';
    const dedup = labelOf(t.dedup_key);

    const dup = await searchIssues(`project = "${key}" AND labels = "${dedup}" AND statusCategory != Done ORDER BY created ASC`);
    if (dup.length) {
      await commentOnDuplicate(dup[0], signal, t, priority, source);
      return json(200, { ok: true, action: 'commented', issue: dup[0].key, triage_source: source });
    }

    const r = await createIssue({ key, signal, t, dept, priority, dedup, related, source });
    if (!r.ok) return json(502, { error: 'jira_error', status: r.status, detail: r.data });
    return json(200, { ok: true, action: 'created', issue: r.data.key, department: dept, priority, triage_source: source });
  } catch (e) {
    return json(500, { error: String((e && e.message) || e) });
  }
}
