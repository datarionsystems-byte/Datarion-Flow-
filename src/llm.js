import { fetch } from '@forge/api';
import { callGemini } from './gemini.js';
import * as chainNs from './lib/chain.js';
const { makeChain } = chainNs.default || chainNs;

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
    try { detail = (await res.text()).slice(0, 80); } catch (e) { detail = ''; }
    throw new Error(`HTTP ${res.status} ${detail}`);
  }
  const data = await res.json();
  const out = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!out) throw new Error('no text in answer');
  return out;
}

export function providers() {
  const list = [];
  if (process.env.GEMINI_API_KEY) list.push({ name: 'gemini', call: callGemini });
  if (process.env.GROQ_API_KEY) {
    list.push({
      name: 'groq',
      call: (prompt) => chat({ url: 'https://api.groq.com/openai/v1/chat/completions', key: process.env.GROQ_API_KEY, model: 'llama-3.3-70b-versatile', prompt, json: true }),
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
