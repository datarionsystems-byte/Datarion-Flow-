import api, { route } from '@forge/api';

export async function jira(method, path, body) {
  const res = await api.asApp().requestJira(path, {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    const t = await res.text();
    data = t ? JSON.parse(t) : {};
  } catch (e) {
    data = {};
  }
  return { ok: res.ok, status: res.status, data };
}

let cachedKey;
export async function projectKey() {
  if (cachedKey) return cachedKey;
  const r = await jira('GET', route`/rest/api/3/project/search?query=Datarion`);
  const first = r.data.values && r.data.values[0];
  if (!first) throw new Error('No Jira project matching "Datarion" is visible to the app');
  cachedKey = first.key;
  return cachedKey;
}

export async function searchIssues(jql) {
  const r = await jira('GET', route`/rest/api/3/search/jql?jql=${jql}&fields=summary,status,priority,labels,created&maxResults=10`);
  return r.ok && Array.isArray(r.data.issues) ? r.data.issues : [];
}

export async function getIssue(issueKey) {
  const r = await jira('GET', route`/rest/api/3/issue/${issueKey}?fields=summary,status,priority,labels,description`);
  return r.ok ? r.data : null;
}
