import api, { route } from '@forge/api';

const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': ['application/json'] },
  body: JSON.stringify(obj),
});
const header = (req, name) => {
  const h = req.headers || {};
  const k = Object.keys(h).find((x) => x.toLowerCase() === name);
  const v = k ? h[k] : undefined;
  return Array.isArray(v) ? v[0] : v;
};
const queryParam = (req, name) => {
  const v = (req.queryParameters || {})[name];
  return Array.isArray(v) ? v[0] : v;
};
const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

let cachedKey;
async function projectKey() {
  if (cachedKey) return cachedKey;
  const res = await api.asApp().requestJira(route`/rest/api/3/project/search?query=Datarion`);
  const data = await res.json();
  const first = data.values && data.values[0];
  if (!first) throw new Error('No Jira project matching "Datarion" is visible to the app');
  cachedKey = first.key;
  return cachedKey;
}

export async function intake(req) {
  try {
    const expected = process.env.INTAKE_TOKEN;
    const got = header(req, 'x-flow-token') || queryParam(req, 'token');
    if (!expected || got !== expected) return json(401, { error: 'unauthorized' });

    const body = JSON.parse(req.body || '{}');
    const text = String(body.text || '').trim();
    if (!text) return json(400, { error: 'text is required' });

    const key = await projectKey();
    const res = await api.asApp().requestJira(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          project: { key },
          issuetype: { name: 'Task' },
          summary: text.slice(0, 120),
          description: adf(`Signal (${body.channel || 'unknown'} from ${body.sender || 'unknown'}): ${text}`),
          labels: ['datarion-flow'],
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) return json(502, { error: 'jira_error', status: res.status, detail: data });
    return json(200, { ok: true, issue: data.key });
  } catch (e) {
    return json(500, { error: String((e && e.message) || e) });
  }
}
