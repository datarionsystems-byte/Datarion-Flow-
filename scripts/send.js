const [channel = 'manual', sender = 'Tester', ...rest] = process.argv.slice(2);
const text = rest.join(' ');
if (!text) { console.log('usage: node scripts/send.js <channel> <sender> <text...>'); process.exit(1); }
if (!process.env.U || !process.env.T) { console.log('Missing U (webtrigger URL) or T (intake token). Set them first, see docs/RUNBOOK.md'); process.exit(1); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (let i = 1; i <= 5; i++) {
    try {
      const r = await fetch(process.env.U, {
        method: 'POST',
        headers: { 'x-flow-token': process.env.T, 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, sender, text }),
        signal: AbortSignal.timeout(60000),
      });
      console.log(r.status, await r.text());
      return;
    } catch (e) {
      console.log(`try ${i} failed: ${(e.cause && (e.cause.code || e.cause.message)) || e.message}`);
      await sleep(2000);
    }
  }
  console.log('Could not reach the webtrigger after 5 tries. Check U, then your network.');
})();
