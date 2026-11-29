// Small helper for checks: node tools/cdp.js "<js expression>" [screenshot.jpg] [titlePart]
// Needs the program started with --remote-debugging-port=9333
const [, , expr, shot, titlePart = 'Game'] = process.argv;
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const t = list.find(p => p.type === 'page' && p.title.includes(titlePart)) || list.find(p => p.url.includes(titlePart === 'Game' ? 'game.html' : 'control.html'));
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const call = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  if (expr) { const r = await call('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); console.log(JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails ?? r.result)); }
  if (shot) { const r = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); require('fs').writeFileSync(shot, Buffer.from(r.result.data, 'base64')); console.log('saved', shot); }
  ws.close();
})().catch(e => { console.error(e); process.exit(1); });
