// Screenshots of the 5 print sequences: each variant is printed and the picture is frozen at a few moments.
// node tools/variants.js   (program must run with --remote-debugging-port=9333)
const fs = require('fs');
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const t = list.find(p => p.type === 'page' && p.url.includes('game.html'));
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const call = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async e => (await call('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
  const shot = async f => { const r = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); fs.writeFileSync(f, Buffer.from(r.result.data, 'base64')); console.log('saved', f); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const names = ['Mia', 'Leon', 'Sofia Rossi', 'Noah', 'Emma'];
  await ev("__sp.onLike({count: 400})");
  for (let v = 1; v <= 5; v++) {
    await ev(`__sp.onMessage({uid:'v${v}-${Date.now()}', user:${JSON.stringify(names[v - 1])}, text:'hi', test:true, variant:${v}})`);
    // wait for the print to start, then freeze at about 25 %, 55 % and 85 % of its steps
    let info = null; for (let k = 0; k < 600 && !(info = await ev('__sp.stepInfo')); k++) await wait(30);
    const n = info.n, marks = [Math.max(1, Math.round(n * 0.25)), Math.round(n * 0.55), Math.max(1, Math.round(n * 0.85)) ].map(x => Math.min(n - 1, x));
    for (let m = 0; m < marks.length; m++) {
      for (let k = 0; k < 800; k++) { const s = await ev('__sp.stepInfo'); if (!s || s.i >= marks[m]) break; await wait(25); }
      await wait(250);
      await ev('__sp.pause(true)'); await wait(120);
      await shot(`preview/v${v}-${m + 1}.jpg`);
      await ev('__sp.pause(false)');
    }
    for (let k = 0; k < 800 && await ev('__sp.stepInfo'); k++) await wait(30);
  }
  ws.close();
})().catch(e => { console.error(e); process.exit(1); });
