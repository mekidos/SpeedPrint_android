// Texture/page leak check in the running program (port 9333): node tools/texturetest.js [prints]
// Prints many test viewers and reports how many GPU textures stay alive. With the fix the number levels off
// (about 4 pages x 2 textures + fixed ones); without it it grows by 2 for every new page.
(async () => {
  const N = Number(process.argv[2]) || 40;
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const t = list.find(p => p.type === 'page' && p.url.includes('game.html'));
  const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const ev = e => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: e, awaitPromise: true, returnByValue: true } })); }).then(r => r.result?.result?.value);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await ev("window.__lockOpts=true;Object.assign(__sp.opts,{coolSec:99999,mishapChance:0,visitorChance:0,specialChance:0,jamChance:0,misprintEvery:0,newStamp:false,inkInfinite:true,framesOn:false});__sp.onLike({count:900});1");
  const tex = () => ev('__sp.scene.renderer.info.memory.textures');
  const start = await tex(); let peak = start;
  console.log('start textures', start);
  for (let i = 0; i < N; i++) await ev(`__sp.onMessage({uid:'t${i}',user:'t${i}',text:'hi',test:true}).then(()=>1)`);
  for (let k = 0; k < 400; k++) {
    await wait(2000);
    const n = await tex(); peak = Math.max(peak, n);
    if (k % 5 === 0) console.log(k * 2 + 's queued', await ev('__sp.queued'), 'textures', n);
    if ((await ev('__sp.queued')) === 0 && !(await ev('__sp.busy')) && k > 5) break;
  }
  const end = await tex();
  console.log('start', start, 'peak', peak, 'end', end, 'err', await ev('window.__err||"none"'));
  console.log(end - start <= 10 ? 'PASS: textures level off' : 'FAIL: textures keep growing');
  process.exit(end - start <= 10 ? 0 : 1);
})();
