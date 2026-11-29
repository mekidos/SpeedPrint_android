// Queue tests in the running program (port 9333): node tools/gametest.js
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const t = list.find(p => p.type === 'page' && p.url.includes('game.html'));
  const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const ev = e => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: e, awaitPromise: true, returnByValue: true } })); }).then(r => r.result?.result?.value);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let fails = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + ' ' + (cond ? '' : extra)); if (!cond) fails++; };
  const q = () => ev('JSON.stringify(__sp.q)').then(JSON.parse);
  const msg = (uid, extra = '') => `__sp.onMessage({uid:'${uid}',user:'${uid}',text:'hallo',test:true${extra}}).then(()=>1)`;
  const rose = (uid, count = 1, diamonds = 1) => `__sp.onGift({uid:'${uid}',user:'${uid}',gift:'Rose',count:${count},diamonds:${diamonds},test:true}).then(()=>1)`;
  await ev("window.__lockOpts=true;Object.assign(__sp.opts,{coolSec:99999,mishapChance:0,visitorChance:0,specialChance:0,jamChance:0,misprintEvery:0,newStamp:false,inkInfinite:true,framesOn:false});1");
  await ev('__sp.hold = true'); await wait(300);

  // 2: the same viewer twice at once
  await ev(`Promise.all([${msg('d1')}, ${msg('d1')}, ${msg('d1')}])`);
  let s = await q(); ok('2: three simultaneous messages -> one job', s.fresh.filter(u => u === 'd1').length === 1, JSON.stringify(s));

  // 1: gifts
  await ev(rose('g1')); s = await q();
  ok('1: first rose -> one gift job', s.gifts.filter(x => x === 'g1:small').length === 1, JSON.stringify(s));
  await ev('__sp.hold = false'); for (let i = 0; i < 200 && (await q()).gifts.length + (await q()).fresh.length; i++) await wait(500);
  await ev('__sp.hold = true'); await wait(200);
  await ev(msg('g1')); s = await q(); ok('1: printed viewer, chat again -> queued as repeat', s.again.includes('g1'), JSON.stringify(s));
  await ev(rose('g1')); s = await q();
  ok('1: second rose (no new print) keeps the waiting chat job', s.again.includes('g1') && !s.gifts.some(x => x.startsWith('g1')), JSON.stringify(s));
  await ev(rose('g1', 17)); s = await q(); // total 19
  ok('1: 19 roses: still no new print, chat job kept', s.again.includes('g1') && !s.gifts.some(x => x.startsWith('g1')), JSON.stringify(s));
  await ev(rose('g1')); s = await q(); // total 20
  ok('1: 20th rose -> gift job, chat job replaced', !s.again.includes('g1') && s.gifts.filter(x => x === 'g1:small').length === 1, JSON.stringify(s));
  await ev(msg('g2')); await ev(rose('g2', 1, 30)); s = await q();
  ok('1: big gift (doughnut) -> full job first, chat job replaced', !s.fresh.includes('g2') && s.gifts.includes('g2:full'), JSON.stringify(s));
  await ev(rose('g3', 1, 100)); s = await q();
  ok('1: premium gift queued before full and small', s.gifts[0] === 'g3:premium', JSON.stringify(s));

  // 4: new stream
  await ev(msg('n1'));
  const p = ev(msg('n2')); await ev('__sp.startNewStream()'); await p; s = await q();
  ok('4: chat jobs of the old stream are dropped', !s.fresh.includes('n1') && !s.fresh.includes('n2'), JSON.stringify(s));
  ok('4: paid gift jobs stay after the stream change', s.gifts.length >= 2, JSON.stringify(s));

  // 2: viewer whose print is running
  await ev('__sp.hold = false');
  for (let i = 0; i < 200 && !(await q()).current; i++) await wait(100);
  const cur = (await q()).current; await ev(msg(cur)); s = await q();
  ok('2: message of the viewer being printed is not queued', !s.fresh.includes(cur) && !s.again.includes(cur), JSON.stringify(s) + ' cur=' + cur);
  console.log('errors:', await ev('window.__err||"none"'));
  console.log(fails ? 'FAILED ' + fails : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
