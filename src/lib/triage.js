'use strict';

// Pure triage logic for Datarion Flow. No Forge or network calls in this file,
// so it can be unit tested anywhere with: node --test
//
// Pipeline: normalizeSignal -> buildTriagePrompt -> (LLM) -> parseModelJson
//           -> validateTriage -> on failure retry once -> ruleBasedTriage.

const crypto = require('crypto');

const CHANNELS = ['gmail', 'slack', 'sales_dashboard', 'hiring_platform', 'manual'];
const ORIGINS = ['real', 'demo'];
const DEPARTMENTS = ['Investors', 'Sales', 'Hiring', 'Team', 'Ops'];
// Standard Jira Software projects have Task, Bug and Story. Do not use Incident here.
const ISSUE_TYPES = ['Task', 'Bug', 'Story'];
const PRIORITIES = ['Highest', 'High', 'Medium', 'Low', 'Lowest'];

const MAX_TEXT = 4000;

function normalizeSignal(input, now = new Date()) {
  if (!input || typeof input !== 'object') {
    throw new Error('signal must be an object');
  }
  const text = typeof input.text === 'string' ? input.text.trim() : '';
  if (!text) throw new Error('signal.text is required');

  const channel = CHANNELS.includes(input.channel) ? input.channel : 'manual';
  const origin = ORIGINS.includes(input.origin) ? input.origin : 'real';
  const sender = typeof input.sender === 'string' && input.sender.trim() ? input.sender.trim() : 'unknown';

  let timestamp = now.toISOString();
  if (input.timestamp) {
    const d = new Date(input.timestamp);
    if (!Number.isNaN(d.getTime())) timestamp = d.toISOString();
  }

  const clipped = text.slice(0, MAX_TEXT);
  const id =
    typeof input.id === 'string' && input.id.trim()
      ? input.id.trim()
      : 'sig_' + crypto.createHash('sha256').update(`${channel}|${sender}|${clipped}|${timestamp}`).digest('hex').slice(0, 16);

  return { id, channel, sender, text: clipped, timestamp, origin };
}

function priorityFromUrgency(urgency) {
  if (urgency >= 9) return 'Highest';
  if (urgency >= 7) return 'High';
  if (urgency >= 4) return 'Medium';
  if (urgency >= 2) return 'Low';
  return 'Lowest';
}

function buildTriagePrompt(signal, relatedIssues = []) {
  const related = relatedIssues.length
    ? relatedIssues.map((r) => `- ${r.key}: ${r.summary}`).join('\n')
    : '- none';
  return [
    'You triage business signals for a startup founder. Decide if the signal needs action,',
    'and explain why in plain words. Reply with ONE JSON object and nothing else.',
    '',
    'Allowed values:',
    `department: ${DEPARTMENTS.join(' | ')}`,
    `issue_type: ${ISSUE_TYPES.join(' | ')}`,
    `priority: ${PRIORITIES.join(' | ')}`,
    'urgency: integer 1 to 10',
    'confidence: number 0 to 1',
    'dedup_key: lowercase words joined by hyphens, max 80 chars. Use the SAME key for two signals about the same topic.',
    '',
    'JSON shape:',
    '{"is_actionable":boolean,"department":string,"urgency":number,"issue_type":string,"priority":string,' +
      '"summary":string,"why_it_matters":string,"recommended_next_action":string,"dedup_key":string,"confidence":number}',
    '',
    'If the signal is chatter with no business action, set is_actionable to false and put the reason in why_it_matters.',
    '',
    'Open issues that may be related (reuse the topic in dedup_key if it is the same topic):',
    related,
    '',
    `Signal channel: ${signal.channel}`,
    `Signal sender: ${signal.sender}`,
    'Signal text:',
    signal.text,
  ].join('\n');
}

function parseModelJson(raw) {
  if (typeof raw !== 'string') throw new Error('model output is not text');
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) throw new Error('no JSON object found');
  return JSON.parse(s.slice(start, end + 1));
}

function validateTriage(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object') return { ok: false, errors: ['not an object'] };

  if (typeof obj.is_actionable !== 'boolean') errors.push('is_actionable must be boolean');
  if (typeof obj.why_it_matters !== 'string' || !obj.why_it_matters.trim()) errors.push('why_it_matters is required');

  if (obj.is_actionable === false) {
    if (errors.length) return { ok: false, errors };
    return {
      ok: true,
      errors: [],
      value: {
        is_actionable: false,
        department: DEPARTMENTS.includes(obj.department) ? obj.department : 'Team',
        urgency: 1,
        issue_type: 'Task',
        priority: 'Lowest',
        summary: '',
        why_it_matters: obj.why_it_matters.trim(),
        recommended_next_action: '',
        dedup_key: '',
        confidence: typeof obj.confidence === 'number' ? Math.min(1, Math.max(0, obj.confidence)) : 0.5,
      },
    };
  }

  if (!DEPARTMENTS.includes(obj.department)) errors.push(`department must be one of ${DEPARTMENTS.join(', ')}`);
  if (!Number.isInteger(obj.urgency) || obj.urgency < 1 || obj.urgency > 10) errors.push('urgency must be an integer 1 to 10');
  if (!ISSUE_TYPES.includes(obj.issue_type)) errors.push(`issue_type must be one of ${ISSUE_TYPES.join(', ')}`);
  if (!PRIORITIES.includes(obj.priority)) errors.push(`priority must be one of ${PRIORITIES.join(', ')}`);
  if (typeof obj.summary !== 'string' || !obj.summary.trim() || obj.summary.length > 200) errors.push('summary must be 1 to 200 chars');
  if (typeof obj.recommended_next_action !== 'string' || !obj.recommended_next_action.trim()) errors.push('recommended_next_action is required');
  if (typeof obj.dedup_key !== 'string' || obj.dedup_key.length > 80 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(obj.dedup_key)) {
    errors.push('dedup_key must be lowercase words joined by hyphens, max 80 chars');
  }
  if (typeof obj.confidence !== 'number' || obj.confidence < 0 || obj.confidence > 1) errors.push('confidence must be a number 0 to 1');

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    errors: [],
    value: {
      is_actionable: true,
      department: obj.department,
      urgency: obj.urgency,
      issue_type: obj.issue_type,
      priority: obj.priority,
      summary: obj.summary.trim(),
      why_it_matters: obj.why_it_matters.trim(),
      recommended_next_action: obj.recommended_next_action.trim(),
      dedup_key: obj.dedup_key,
      confidence: obj.confidence,
    },
  };
}

// ---------- Rule based fallback (used only if the LLM fails twice) ----------

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'on', 'for', 'we', 'you', 'i', 'it', 'is', 'are', 'was', 'were', 'be',
  'can', 'any', 'our', 'your', 'my', 'this', 'that', 'with', 'about', 'up', 'update', 'please', 'hi', 'hello', 'get',
  'following', 'asked', 'meeting', 'has', 'have', 'had', 'not', 'no', 'at', 'as', 'by', 'from', 'before', 'after',
]);

const DEADLINE = /\b(before (mon|tues?|wed(nes)?|thu(rs)?|fri)\w*|by (mon|tues?|wed(nes)?|thu(rs)?|fri)\w*|monday|tuesday|wednesday|thursday|friday|asap|urgent|eod|tomorrow|today|deadline)\b/i;

function topicKey(text) {
  const q = text.match(/\bq([1-4])\s+(metrics|report|numbers|update)\b/i);
  if (q) return `q${q[1]}-${q[2].toLowerCase()}`;
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
  const picked = [];
  for (const t of tokens) {
    if (!picked.includes(t)) picked.push(t);
    if (picked.length === 3) break;
  }
  return picked.join('-') || 'general';
}

function ruleBasedTriage(signal) {
  const text = signal.text;
  const lower = text.toLowerCase();
  const hasDeadline = DEADLINE.test(text);

  let department = null;
  let urgency = 3;
  let issueType = 'Task';

  if (/\b(investor|term sheet|runway|valuation|board|due diligence|data room|cap table|q[1-4] (metrics|report|numbers))\b/i.test(text)) {
    department = 'Investors';
    urgency = 6 + (hasDeadline ? 2 : 0);
  } else if (/\b(deal|contract|pipeline|proposal|quote|renewal|churn|stalled|client wants)\b/i.test(text)) {
    department = 'Sales';
    urgency = 5 + (/(stalled|no activity|\d+ days|before signing|urgent)/i.test(text) ? 2 : 0);
  } else if (/\b(candidate|offer|interview|onboard\w*|hire|hiring|resume)\b/i.test(text)) {
    department = 'Hiring';
    urgency = 5 + (/(accepted|onboard)/i.test(text) ? 1 : 0);
  } else if (/\b(server|outage|down|overheat\w*|crash\w*|error|incident|latency|deploy\w*|bug|restarting)\b/i.test(text)) {
    department = 'Ops';
    urgency = 7 + (/(overheat|outage|down|production|lost work)/i.test(text) ? 1 : 0);
    issueType = /(overheat|crash|error|bug|restarting|outage|down)/i.test(text) ? 'Bug' : 'Task';
  } else if (/\b(please|can you|could you|need|urgent|deadline|asap)\b/i.test(text) && text.length > 25) {
    department = 'Team';
    urgency = 4 + (hasDeadline ? 1 : 0);
  }

  if (!department) {
    return {
      is_actionable: false,
      department: 'Team',
      urgency: 1,
      issue_type: 'Task',
      priority: 'Lowest',
      summary: '',
      why_it_matters: 'Looks like chatter with no business action.',
      recommended_next_action: '',
      dedup_key: '',
      confidence: 0.55,
    };
  }

  urgency = Math.min(10, Math.max(1, urgency));
  const why = {
    Investors: 'An investor is waiting on you. Slow replies can cost trust and funding momentum.',
    Sales: 'Revenue is at risk if this deal is left without a follow-up.',
    Hiring: 'Good candidates accept other offers fast. A slow next step can lose the hire.',
    Ops: 'A technical problem is slowing the team down and can affect customers.',
    Team: 'A teammate needs something from you to keep work moving.',
  }[department];
  const next = {
    Investors: 'Reply with the requested numbers or a date when you will send them.',
    Sales: 'Contact the client today and log the next step in the pipeline.',
    Hiring: 'Confirm the start date and send the onboarding checklist.',
    Ops: 'Assign an owner, check the cause, and post a status update.',
    Team: 'Reply and assign an owner for the request.',
  }[department];

  const oneLine = text.replace(/\s+/g, ' ');
  return {
    is_actionable: true,
    department,
    urgency,
    issue_type: issueType,
    priority: priorityFromUrgency(urgency),
    summary: oneLine.length > 120 ? oneLine.slice(0, 117) + '...' : oneLine,
    why_it_matters: why,
    recommended_next_action: next,
    dedup_key: `${department.toLowerCase()}-${topicKey(text)}`.slice(0, 80),
    confidence: 0.55,
  };
}

// callLlm(prompt) must return the model's raw text. It is injected so this file stays pure.
async function triageWithFallback(signal, callLlm, relatedIssues = []) {
  const prompt = buildTriagePrompt(signal, relatedIssues);
  const errors = [];
  let attempts = 0;

  if (typeof callLlm === 'function') {
    for (let i = 0; i < 2; i += 1) {
      attempts += 1;
      try {
        const raw = await callLlm(prompt);
        const parsed = parseModelJson(raw);
        const checked = validateTriage(parsed);
        if (checked.ok) return { triage: checked.value, source: 'llm', attempts, errors };
        errors.push(`attempt ${attempts}: ${checked.errors.join('; ')}`);
      } catch (e) {
        errors.push(`attempt ${attempts}: ${e.message}`);
      }
    }
  }

  return { triage: ruleBasedTriage(signal), source: 'rules', attempts, errors };
}

// Stable hash of the normalized signal (channel + text, no timestamps or sender).
function signalHash(signal) {
  const norm = String(signal.channel) + '|' + String(signal.text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return 'sig-' + crypto.createHash('sha256').update(norm).digest('hex').slice(0, 12);
}

module.exports = {
  signalHash,
  CHANNELS,
  ORIGINS,
  DEPARTMENTS,
  ISSUE_TYPES,
  PRIORITIES,
  normalizeSignal,
  priorityFromUrgency,
  buildTriagePrompt,
  parseModelJson,
  validateTriage,
  ruleBasedTriage,
  triageWithFallback,
};
