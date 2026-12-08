export const RANK = { Lowest: 1, Low: 2, Medium: 3, High: 4, Highest: 5 };

export const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': ['application/json'] },
  body: JSON.stringify(obj),
});

export const header = (req, name) => {
  const h = req.headers || {};
  const k = Object.keys(h).find((x) => x.toLowerCase() === name);
  const v = k ? h[k] : undefined;
  return Array.isArray(v) ? v[0] : v;
};

export const queryParam = (req, name) => {
  const v = (req.queryParameters || {})[name];
  return Array.isArray(v) ? v[0] : v;
};

export const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
export const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text: clean(text, 3000) || '-' }] });
export const heading = (text) => ({ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text }] });
export const doc = (blocks) => ({ type: 'doc', version: 1, content: blocks });
export const labelOf = (k) =>
  'flow-' + (String(k || 'general').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'general');

// Flatten Atlassian Document Format (ADF) to plain text.
export function textOfAdf(node) {
  if (!node) return '';
  if (typeof node.text === 'string') return node.text;
  const inner = Array.isArray(node.content) ? node.content.map(textOfAdf).join(node.type === 'doc' ? '' : '') : '';
  return ['paragraph', 'heading', 'listItem'].includes(node.type) ? inner + '\n' : inner;
}
