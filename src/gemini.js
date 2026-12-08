import { fetch } from '@forge/api';

// gemini-2.5-flash was retired for new keys (404). The 'latest' alias keeps working.
const MODELS = [process.env.GEMINI_MODEL || 'gemini-flash-latest'];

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
          generationConfig: { temperature: 0.2, maxOutputTokens: 1024, responseMimeType: 'application/json', ...(model === 'gemini-2.5-flash' ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
        }),
      });
      if (!res.ok) {
        let detail = '';
        try { detail = (await res.text()).slice(0, 160); } catch (e) { detail = ''; }
        throw new Error(`Gemini ${model} HTTP ${res.status} ${detail}`);
      }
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
