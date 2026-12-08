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

// No caching: one running instance can serve several sites, and each has its own projects.
export async function projectKey() {
  // Prefer a "Datarion" project, else the first software project, else any project.
  const tries = [
    route`/rest/api/3/project/search?query=Datarion&maxResults=1`,
    route`/rest/api/3/project/search?typeKey=software&orderBy=key&maxResults=1`,
    route`/rest/api/3/project/search?orderBy=key&maxResults=1`,
  ];
  for (const path of tries) {
    const r = await jira('GET', path);
    const first = r.data.values && r.data.values[0];
    if (first) return first.key;
  }
  throw new Error('No Jira project is visible to the app. Create one, then try again.');
}

export async function searchIssues(jql) {
  const r = await jira('GET', route`/rest/api/3/search/jql?jql=${jql}&fields=summary,status,priority,labels,created&maxResults=10`);
  return r.ok && Array.isArray(r.data.issues) ? r.data.issues : [];
}

export async function getIssue(issueKey) {
  const r = await jira('GET', route`/rest/api/3/issue/${issueKey}?fields=summary,status,priority,labels,description`);
  return r.ok ? r.data : null;
}
