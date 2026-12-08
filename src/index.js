import { json, header, queryParam, clean } from './util.js';
import { processSignal } from './pipeline.js';
import { projectKey, searchIssues } from './jira.js';
import { callGemini } from './gemini.js';
import { commentOnDuplicate, createIssue } from './actions.js';
import * as triageNs from './lib/triage.js';
const triageLib = triageNs.default || triageNs;

const { normalizeSignal } = triageLib;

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

    const out = await processSignal(signal, {
      projectKey,
      searchIssues,
      callLlm: process.env.GEMINI_API_KEY ? callGemini : null,
      createIssue,
      commentOnDuplicate,
    });
    return json(out.status, out.body);
  } catch (e) {
    console.log('intake error:', String((e && e.stack) || e));
    return json(500, { error: String((e && e.message) || e) });
  }
}
