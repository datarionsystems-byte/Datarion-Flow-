// What goes into Teamwork Graph. Atlassian's connector terms forbid storing email
// data there, so message text is left out for email signals.
export function graphObject({ key, url, dept, priority, summary, source }) {
  const now = new Date().toISOString();
  const isEmail = !source || /mail/i.test(source);
  const title = isEmail ? `${key}: ${dept} signal` : `${key}: ${summary}`;
  return {
    schemaVersion: '2.0',
    id: key,
    updateSequenceNumber: Date.now(),
    displayName: title.slice(0, 200),
    url,
    createdAt: now,
    lastUpdatedAt: now,
    permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
    'atlassian:document': {
      type: { category: 'DOCUMENT', mimeType: 'text/plain' },
      content: { mimeType: 'text/plain', text: `${title}. Department: ${dept}. Priority: ${priority}. Tracked in Jira as ${key} by Datarion Flow.` },
      labels: ['datarion-flow', dept],
    },
  };
}
