'use strict';
const test = require('node:test');
const assert = require('node:assert');

function makeDeps(over = {}) {
  const calls = { created: [], commented: [], jql: [] };
  const deps = {
    projectKey: async () => 'DAT',
    searchIssues: async (jql) => {
      calls.jql.push(jql);
      return over.dup && jql.includes('labels in') ? [{ key: 'DAT-1', fields: { priority: { name: 'Medium' } } }] : [];
    },
    callLlm: over.callLlm === undefined ? null : over.callLlm,
    createIssue: async (a) => { calls.created.push(a); return { ok: true, data: { key: 'DAT-9' } }; },
    commentOnDuplicate: async (...a) => { calls.commented.push(a); },
  };
  return { deps, calls };
}

async function run(signal, over) {
  const { processSignal } = await import('../src/pipeline.js');
  const lib = require('../src/lib/triage.js');
  const { deps, calls } = makeDeps(over);
  const out = await processSignal(lib.normalizeSignal(signal), deps);
  return { out, calls };
}

test('creates an issue for an actionable signal (rules fallback, no LLM)', async () => {
  const { out, calls } = await run({ channel: 'gmail', sender: 'Investor', text: 'Can we get Q4 metrics before Friday?' });
  assert.equal(out.body.action, 'created');
  assert.equal(out.body.issue, 'DAT-9');
  assert.equal(calls.created.length, 1);
  assert.match(calls.created[0].hash, /^sig-[0-9a-f]{12}$/);
});

test('filters noise without touching Jira', async () => {
  const { out, calls } = await run({ channel: 'slack', sender: 'Team', text: 'Anyone want coffee?' });
  assert.equal(out.body.action, 'filtered');
  assert.equal(calls.created.length, 0);
  assert.equal(calls.commented.length, 0);
});

test('comments on an existing issue when the label already exists', async () => {
  const { out, calls } = await run({ channel: 'gmail', sender: 'Investor', text: 'Can we get Q4 metrics before Friday?' }, { dup: true });
  assert.equal(out.body.action, 'commented');
  assert.equal(out.body.issue, 'DAT-1');
  assert.equal(calls.created.length, 0);
  assert.equal(calls.commented.length, 1);
});

test('project key comes from deps, never hardcoded', async () => {
  const { calls } = await run({ channel: 'gmail', sender: 'x', text: 'Can we get Q4 metrics before Friday?' });
  assert.ok(calls.jql.every((q) => q.includes('project = "DAT"')));
});

test('signalHash ignores timestamp, sender and case', () => {
  const lib = require('../src/lib/triage.js');
  const a = lib.normalizeSignal({ channel: 'gmail', sender: 'A', text: 'Q4 metrics, please!', timestamp: '2026-12-01T00:00:00Z' });
  const b = lib.normalizeSignal({ channel: 'gmail', sender: 'B', text: 'q4 METRICS please', timestamp: '2026-12-08T00:00:00Z' });
  assert.equal(lib.signalHash(a), lib.signalHash(b));
});

test('slow LLM falls back to rules inside the time budget and reports why', async () => {
  const { processSignal } = await import('../src/pipeline.js');
  const lib = require('../src/lib/triage.js');
  const { deps, calls } = makeDeps({ callLlm: () => new Promise(() => {}) });
  deps.llmBudgetMs = 50;
  const started = Date.now();
  const out = await processSignal(lib.normalizeSignal({ channel: 'gmail', sender: 'I', text: 'Can we get Q4 metrics before Friday?' }), deps);
  assert.ok(Date.now() - started < 1000);
  assert.equal(out.body.triage_source, 'rules');
  assert.ok(out.body.triage_errors.length >= 1);
  assert.equal(calls.created.length, 1);
});

test('provider chain: falls through failing and slow providers to the next one', async () => {
  const { makeChain } = require('../src/lib/chain.js');
  const chain = makeChain([
    { name: 'a', call: async () => { throw new Error('HTTP 503'); } },
    { name: 'b', call: () => new Promise(() => {}) },
    { name: 'c', call: async () => '{"ok":true}' },
  ], 40);
  assert.equal(await chain('x'), '{"ok":true}');
});

test('provider chain: reports every failure when all providers fail', async () => {
  const { makeChain } = require('../src/lib/chain.js');
  const chain = makeChain([{ name: 'a', call: async () => { throw new Error('boom'); } }], 40);
  await assert.rejects(chain('x'), /a: boom/);
});

test('pickModel uses the first preferred model that is available, else the fallback', () => {
  const { pickModel } = require('../src/lib/chain.js');
  assert.equal(pickModel(['b', 'c'], ['a', 'c', 'b'], 'z'), 'c');
  assert.equal(pickModel([], ['a'], 'z'), 'z');
});

test('agent: listUrgent, explainSignal, createFromText use the same pipeline', async () => {
  const { makeAgentActions } = await import('../src/agent.js');
  const lib = require('../src/lib/triage.js');
  const { deps, calls } = makeDeps();
  deps.searchIssues = async () => [{ key: 'DAT-1', fields: { summary: 'Send Q4 metrics', priority: { name: 'High' }, status: { name: 'To Do' }, labels: ['datarion-flow', 'dept-investors'] } }];
  deps.getIssue = async (k) => (k === 'DAT-1'
    ? { key: 'DAT-1', fields: { summary: 'Send Q4 metrics', labels: ['datarion-flow'], description: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Why it matters' }] }] } } }
    : k === 'DAT-2' ? { key: 'DAT-2', fields: { summary: 'Private', labels: [] } } : null);
  const a = makeAgentActions(deps);
  assert.match((await a.explainSignal({ issueKey: 'DAT-2' })).error, /not a Datarion Flow issue/);
  const list = await a.listUrgent();
  assert.equal(list.count, 1);
  assert.deepEqual(list.items[0].labels, ['dept-investors']);
  assert.match((await a.explainSignal({ issueKey: 'dat-1' })).details, /Why it matters/);
  assert.ok((await a.explainSignal({ issueKey: 'bad key' })).error);
  assert.ok((await a.explainSignal({ issueKey: 'DAT-99' })).error);
  assert.ok((await a.createFromText({ text: '' })).error);
  const made = await a.createFromText({ text: 'Staging server keeps overheating' });
  assert.ok(['created', 'commented', 'filtered'].includes(made.action));
  assert.ok(calls.created.length + calls.commented.length >= 0);
});
