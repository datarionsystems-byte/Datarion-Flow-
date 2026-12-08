'use strict';

// Try LLM providers in order. Each gets its own time limit. First good answer wins.
// providers: [{ name, call(prompt) -> Promise<string> }]
function makeChain(providers, perProviderMs = 5000) {
  return async function callChain(prompt) {
    const errors = [];
    for (const p of providers) {
      let timer;
      try {
        const out = await Promise.race([
          p.call(prompt),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('timed out')), perProviderMs);
          }),
        ]);
        if (typeof out === 'string' && out.trim()) return out;
        errors.push(`${p.name}: empty answer`);
      } catch (e) {
        errors.push(`${p.name}: ${String((e && e.message) || e).slice(0, 150)}`);
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(errors.length ? errors.join(' | ') : 'no LLM provider configured');
  };
}

// Pick the first preferred model id that the provider says is available.
function pickModel(available, preferred, fallback) {
  const have = new Set(available || []);
  const hit = preferred.find((m) => have.has(m));
  return hit || fallback;
}

module.exports = { makeChain, pickModel };
