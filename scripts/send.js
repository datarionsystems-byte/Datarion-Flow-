const [channel = 'manual', sender = 'Tester', ...rest] = process.argv.slice(2);
const text = rest.join(' ');
if (!text) { console.log('usage: node scripts/send.js <channel> <sender> <text...>'); process.exit(1); }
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
      console.log(`try ${i} failed: ${(e.cause && e.cause.code) || e.message}`);
      await sleep(2000);
    }
  }
  console.log('Network is blocking Atlassian right now. Switch Wi-Fi or mobile data and run again.');
})();
