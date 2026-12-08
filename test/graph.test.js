import test from 'node:test';
import assert from 'node:assert';
import { graphObject } from '../src/graph-object.js';

test('email text never goes into the graph', () => {
  const base = { key: 'A-1', url: 'https://x/browse/A-1', dept: 'Investors', priority: 'High', summary: 'secret words' };
  assert.ok(!JSON.stringify(graphObject({ ...base, source: 'gmail' })).includes('secret'));
  assert.ok(JSON.stringify(graphObject({ ...base, source: 'rovo' })).includes('secret'));
});
