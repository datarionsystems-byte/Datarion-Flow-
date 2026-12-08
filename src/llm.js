import { fetch } from '@forge/api';
import { callGemini } from './gemini.js';
import * as chainNs from './lib/chain.js';
const { makeChain, pickModel } = chainNs.default || chainNs;

// OpenAI-style chat endpoint, used by Groq and OpenRouter.
async function chat({ url, key, model, prompt, json }) {
  const text = typeof prompt === 'string' ? prompt : JSON.stringify(prompt);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: text }],
      temperature: 0.2,
      max_tokens: 1024,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.text()).slice(0, 160); } catch (e) { detail = ''; }
    throw new Error(`HTTP ${res.status} ${detail}`);
  }
  const data = await res.json();
  const out = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!out) throw new Error('no text in answer');
  return out;
}

const GROQ_PREFERRED = ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'];
let groqModel;

// Ask Groq which models this key can use, so a renamed or retired model cannot break us.
async function groqModelFor(key) {
  if (process.env.GROQ_MODEL) return process.env.GROQ_MODEL;
  if (groqModel) return groqModel;
  let ids = [];
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${key}` } });
    if (res.ok) {
      const data = await res.json();
      ids = ((data && data.data) || []).map((m) => m.id);
    }
  } catch (e) {
    ids = [];
  }
  groqModel = pickModel(ids, GROQ_PREFERRED, GROQ_PREFERRED[0]);
  return groqModel;
}

export function providers() {
  const list = [];
  if (process.env.GEMINI_API_KEY) list.push({ name: 'gemini', call: callGemini });
  if (process.env.GROQ_API_KEY) {
    list.push({
      name: 'groq',
      call: async (prompt) => chat({ url: 'https://api.groq.com/openai/v1/chat/completions', key: process.env.GROQ_API_KEY, model: await groqModelFor(process.env.GROQ_API_KEY), prompt, json: false }),
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    list.push({
      name: 'openrouter',
      call: (prompt) => chat({ url: 'https://openrouter.ai/api/v1/chat/completions', key: process.env.OPENROUTER_API_KEY, model: 'openrouter/free', prompt, json: false }),
    });
  }
  return list;
}

// Returns a function(prompt) or null when no key is set (then rules triage runs).
export function llmChain() {
  const list = providers();
  return list.length ? makeChain(list, 5000) : null;
}
