import { route } from '@forge/api';
import { jira } from './jira.js';
import { RANK, clean, para, heading, doc } from './util.js';

export async function commentOnDuplicate(first, signal, t, priority, source) {
  await jira('POST', route`/rest/api/3/issue/${first.key}/comment`, {
    body: doc([
      para(`Repeat signal (${signal.channel} from ${signal.sender}): ${signal.text}`),
      para(`Triage: ${t.summary || 'n/a'} | priority ${priority} | source ${source}`),
    ]),
  });
  const cur = first.fields && first.fields.priority && first.fields.priority.name;
  if ((RANK[priority] || 0) > (RANK[cur] || 0)) {
    await jira('PUT', route`/rest/api/3/issue/${first.key}`, { fields: { priority: { name: priority } } });
  }
}

export async function createIssue({ key, signal, t, dept, priority, dedup, hash, related, source }) {
  const fields = {
    project: { key },
    issuetype: { name: t.issue_type || 'Task' },
    summary: clean(t.summary || signal.text, 200),
    description: doc([
      heading('Signal'),
      para(`${signal.channel} | ${signal.sender} | origin: ${signal.origin}`),
      para(signal.text),
      heading('Why it matters'),
      para(t.why_it_matters),
      heading('Recommended next action'),
      para(t.recommended_next_action),
      heading('Related'),
      para(related.length ? related.slice(0, 3).map((i) => `${i.key}: ${i.summary}`).join(' | ') : 'No related open issues found.'),
      heading('Triage'),
      para(`Department ${dept}, urgency ${t.urgency == null ? 'n/a' : t.urgency}/10, confidence ${t.confidence == null ? 'n/a' : t.confidence}, source ${source}.`),
    ]),
    labels: ['datarion-flow', `dept-${dept.toLowerCase()}`, dedup, hash, `origin-${signal.origin}`],
    priority: { name: priority },
  };
  let r = await jira('POST', route`/rest/api/3/issue`, { fields });
  // Some projects have no Bug or Story type.
  if (!r.ok && fields.issuetype.name !== 'Task' && JSON.stringify(r.data).toLowerCase().includes('issue')) {
    fields.issuetype = { name: 'Task' };
    r = await jira('POST', route`/rest/api/3/issue`, { fields });
  }
  if (!r.ok && JSON.stringify(r.data).toLowerCase().includes('priority')) {
    delete fields.priority;
    r = await jira('POST', route`/rest/api/3/issue`, { fields });
  }
  return r;
}
