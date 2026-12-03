'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  normalizeSignal,
  parseModelJson,
  validateTriage,
  ruleBasedTriage,
  triageWithFallback,
  priorityFromUrgency,
  buildTriagePrompt,
} = require('../src/lib/triage');

const fixtures = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'signals.json'), 'utf8'));
const byId = Object.fromEntries(fixtures.map((s) => [s.id, normalizeSignal(s)]));

const goodTriage = {
  is_actionable: true,
  department: 'Investors',
  urgency: 8,
  issue_type: 'Task',
  priority: 'High',
  summary: 'Investor needs Q4 metrics before Friday',
  why_it_matters: 'Investor trust and follow-on funding.',
  recommended_next_action: 'Send the Q4 metrics pack today.',
  dedup_key: 'investors-q4-metrics',
  confidence: 0.9,
};

test('normalizeSignal fills defaults and rejects empty text', () => {
  const s = normalizeSignal({ text: '  hello team  ' }, new Date('2026-12-03T10:00:00Z'));
  assert.equal(s.text, 'hello team');
  assert.equal(s.channel, 'manual');
  assert.equal(s.origin, 'real');
  assert.equal(s.sender, 'unknown');
  assert.match(s.id, /^sig_[0-9a-f]{16}$/);
  assert.equal(s.timestamp, '2026-12-03T10:00:00.000Z');
  assert.throws(() => normalizeSignal({ text: '   ' }), /required/);
  assert.throws(() => normalizeSignal(null), /object/);
});

test('fixtures are all labeled demo', () => {
  for (const s of fixtures) assert.equal(s.origin, 'demo');
});

test('priorityFromUrgency maps ranges', () => {
  assert.equal(priorityFromUrgency(10), 'Highest');
  assert.equal(priorityFromUrgency(8), 'High');
  assert.equal(priorityFromUrgency(5), 'Medium');
  assert.equal(priorityFromUrgency(2), 'Low');
  assert.equal(priorityFromUrgency(1), 'Lowest');
});

test('parseModelJson handles fenced and chatty output', () => {
  const obj = parseModelJson('Sure!\n```json\n{"a":1}\n```\nDone.');
  assert.deepEqual(obj, { a: 1 });
  assert.deepEqual(parseModelJson('{"b":2}'), { b: 2 });
  assert.throws(() => parseModelJson('no json here'), /no JSON/);
});

test('validateTriage accepts a good object and rejects bad ones', () => {
  assert.equal(validateTriage(goodTriage).ok, true);
  assert.equal(validateTriage({ ...goodTriage, department: 'Legal' }).ok, false);
  assert.equal(validateTriage({ ...goodTriage, urgency: 11 }).ok, false);
  assert.equal(validateTriage({ ...goodTriage, urgency: 7.5 }).ok, false);
  assert.equal(validateTriage({ ...goodTriage, dedup_key: 'Has Spaces' }).ok, false);
  assert.equal(validateTriage({ ...goodTriage, confidence: 2 }).ok, false);
  assert.equal(validateTriage(null).ok, false);
});

test('validateTriage allows a minimal noise answer', () => {
  const r = validateTriage({ is_actionable: false, why_it_matters: 'Just chatter.' });
  assert.equal(r.ok, true);
  assert.equal(r.value.is_actionable, false);
  assert.equal(r.value.priority, 'Lowest');
});

test('rules: investor email with a deadline is Investors, High', () => {
  const t = ruleBasedTriage(byId['demo-investor-q4-1']);
  assert.equal(t.is_actionable, true);
  assert.equal(t.department, 'Investors');
  assert.equal(t.priority, 'High');
  assert.equal(validateTriage(t).ok, true);
});

test('rules: stalled deal is Sales, High', () => {
  const t = ruleBasedTriage(byId['demo-sales-stalled-deal']);
  assert.equal(t.department, 'Sales');
  assert.equal(t.priority, 'High');
  assert.equal(validateTriage(t).ok, true);
});

test('rules: accepted offer is Hiring, Medium', () => {
  const t = ruleBasedTriage(byId['demo-hiring-accepted']);
  assert.equal(t.department, 'Hiring');
  assert.equal(t.priority, 'Medium');
  assert.equal(validateTriage(t).ok, true);
});

test('rules: overheating server is Ops, High, Bug', () => {
  const t = ruleBasedTriage(byId['demo-ops-overheating']);
  assert.equal(t.department, 'Ops');
  assert.equal(t.priority, 'High');
  assert.equal(t.issue_type, 'Bug');
  assert.equal(validateTriage(t).ok, true);
});

test('rules: coffee chatter is filtered as noise', () => {
  const t = ruleBasedTriage(byId['demo-noise-coffee']);
  assert.equal(t.is_actionable, false);
  assert.equal(validateTriage(t).ok, true);
});

test('rules: second investor email gets the SAME dedup_key as the first', () => {
  const a = ruleBasedTriage(byId['demo-investor-q4-1']);
  const b = ruleBasedTriage(byId['demo-investor-q4-2']);
  assert.equal(a.dedup_key, b.dedup_key);
  assert.equal(a.dedup_key, 'investors-q4-metrics');
});

test('prompt contains the allowed values and the related issues', () => {
  const p = buildTriagePrompt(byId['demo-investor-q4-1'], [{ key: 'DF-1', summary: 'Send Q4 metrics' }]);
  assert.match(p, /Investors \| Sales \| Hiring \| Team \| Ops/);
  assert.match(p, /DF-1: Send Q4 metrics/);
  assert.match(p, /Can we get the Q4 metrics|can we get the Q4 metrics/i);
});

test('fallback: valid LLM answer on first try', async () => {
  const r = await triageWithFallback(byId['demo-investor-q4-1'], async () => JSON.stringify(goodTriage));
  assert.equal(r.source, 'llm');
  assert.equal(r.attempts, 1);
});

test('fallback: retries once, then accepts a valid answer', async () => {
  let calls = 0;
  const r = await triageWithFallback(byId['demo-investor-q4-1'], async () => {
    calls += 1;
    return calls === 1 ? 'not json' : '```json\n' + JSON.stringify(goodTriage) + '\n```';
  });
  assert.equal(r.source, 'llm');
  assert.equal(r.attempts, 2);
  assert.equal(r.errors.length, 1);
});

test('fallback: two bad answers fall back to rules', async () => {
  const r = await triageWithFallback(byId['demo-ops-overheating'], async () => '{"is_actionable":"yes"}');
  assert.equal(r.source, 'rules');
  assert.equal(r.attempts, 2);
  assert.equal(r.triage.department, 'Ops');
});

test('fallback: a throwing LLM (timeout, quota) still gives an answer', async () => {
  const r = await triageWithFallback(byId['demo-sales-stalled-deal'], async () => {
    throw new Error('429 quota');
  });
  assert.equal(r.source, 'rules');
  assert.equal(r.triage.department, 'Sales');
  assert.match(r.errors[0], /429/);
});

test('fallback: no LLM function at all uses rules', async () => {
  const r = await triageWithFallback(byId['demo-noise-coffee'], null);
  assert.equal(r.source, 'rules');
  assert.equal(r.triage.is_actionable, false);
});
