import { json, header, queryParam, clean } from './util.js';
import { processSignal } from './pipeline.js';
import { getIssue } from './jira.js';
import { makeDeps } from './deps.js';
import { makeAgentActions } from './agent.js';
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

    const out = await processSignal(signal, makeDeps());
    return json(out.status, out.body);
  } catch (e) {
    console.log('intake error:', String((e && e.stack) || e));
    return json(500, { error: String((e && e.message) || e) });
  }
}

// Rovo agent actions (see manifest.yml: action modules). They return plain objects.
const agent = () => makeAgentActions({ ...makeDeps(), getIssue });
export const listUrgent = (payload, context) => agent().listUrgent(payload, context);
export const explainSignal = (payload, context) => agent().explainSignal(payload, context);
export const createFromText = (payload, context) => agent().createFromText(payload, context);
export { onConnectionChange } from './graph.js';
