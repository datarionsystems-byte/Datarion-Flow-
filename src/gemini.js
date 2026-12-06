import { fetch } from '@forge/api';

const MODELS = ['gemini-2.5-flash', 'gemini-flash-latest'];

export async function callGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY not set');
  const text = typeof prompt === 'string' ? prompt : JSON.stringify(prompt);
  let lastErr;
  for (const model of MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) throw new Error(`Gemini ${model} HTTP ${res.status}`);
      const data = await res.json();
      const c = data && data.candidates && data.candidates[0];
      const parts = c && c.content && c.content.parts;
      const out = parts && parts.map((p) => p.text || '').join('');
      if (!out) throw new Error('Gemini returned no text');
      return out;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}
