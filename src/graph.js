import { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { graph } from '@forge/teamwork-graph';
import { jira, searchIssues } from './jira.js';
import { graphObject } from './graph-object.js';

const KEY = 'graph-connection-id';

// Never throws: a Graph problem must not stop Jira work.
export async function publish(items) {
  try {
    const connectionId = await kvs.get(KEY);
    if (!connectionId) return 'not_connected';
    const site = (await jira('GET', route`/rest/api/3/serverInfo`)).data.baseUrl;
    const objects = items.map((i) => graphObject({ ...i, url: `${site}/browse/${i.key}` }));
    const r = await graph.setObjects({ connectionId, objects });
    if (!r.success || (r.results && r.results.rejected && r.results.rejected.length)) {
      console.log('graph rejected:', JSON.stringify(r).slice(0, 800));
      return 'failed';
    }
    console.log('graph stored:', objects.length);
    return 'stored';
  } catch (e) {
    console.log('graph error:', String(e));
    return 'failed';
  }
}

export async function onConnectionChange(request) {
  const body = request.body || request;
  const event = typeof body === 'string' ? JSON.parse(body) : body;
  console.log('graph connection:', event.action);
  if (event.action === 'DELETED') {
    await kvs.delete(KEY);
    return { success: true };
  }
  await kvs.set(KEY, event.connectionId);
  // Send the signals that already exist.
  const open = await searchIssues('labels = "datarion-flow" ORDER BY created DESC');
  if (open.length) {
    await publish(open.map((i) => ({
      key: i.key,
      dept: ((i.fields.labels || []).find((l) => l.startsWith('dept-')) || 'dept-ops').slice(5),
      priority: (i.fields.priority && i.fields.priority.name) || 'Medium',
    })));
  }
  return { success: true };
}
