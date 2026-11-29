// Test run through the features with screenshots: node tools/tour.js heads|mishaps|visitors|deluxe|ink|stamp|fire
// (program must run with --remote-debugging-port=9333; see tools/restart.sh)
const fs = require('fs');
const part = process.argv[2] || 'heads';
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const t = list.find(p => p.type === 'page' && p.url.includes('game.html'));
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const call = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async e => { const r = await call('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) console.log('EXC', e.slice(0, 60), JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result?.result?.value; };
  const shot = async f => { const r = await call('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); fs.writeFileSync('preview/' + f, Buffer.from(r.result.data, 'base64')); console.log('saved', f); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (expr, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await wait(40); } console.log('TIMEOUT', expr); return false; };
  const frozen = async f => { await ev('__sp.pause(true)'); await wait(150); await shot(f); await ev('__sp.pause(false)'); };
  const idle = () => until('!__sp.stepInfo && !__sp.busy && !__sp.queued && !__sp.alert', 120000);
  let n = 0;
  const msg = (name, extra = '') => ev(`__sp.onMessage({uid:'u${Date.now()}-${++n}', user:${JSON.stringify(name)}, text:'hi', test:true${extra}}).then(()=>1)`);
  await ev("window.__lockOpts = true; Object.assign(__sp.opts, {coolSec: 99999, mishapChance: 0, visitorChance: 0, specialChance: 0, jamChance: 0, misprintEvery: 0, newStamp: false, inkPrints: 400}); __sp.onLike({count: 400}); 1");
  const names = ['Mia', 'Leon', 'Sofia Rossi', 'Noah', 'Emma', 'Jonas2009', 'Aylin', 'Mateo', 'Yuki', 'Omar', 'Chloe', 'Ivan'];

  if (part === 'heads') {
    const M = ['spiral', 'matrix', 'laser', 'inkjet', 'spray', 'type'];
    for (let i = 0; i < M.length; i++) {
      await ev(`__sp.opts.variant = '2'; 1`);
      await msg(names[i], `, method:'${M[i]}'`);
      await until(`__sp.stepInfo && __sp.stepInfo.kind === 'image'`);
      await wait(M[i] === 'spiral' ? 500 : 650);
      await frozen(`h-${M[i]}.jpg`);
      await until('!__sp.stepInfo'); await wait(300);
    }
    await idle();
  } else if (part === 'mishaps') {
    for (const k of ['misprint', 'hole', 'blot', 'scribble', 'ghost', 'wrong', 'smear', 'sparks']) {
      await ev(`__sp.mishap('${k}'); 1`);
      await msg(names[n % names.length], k === 'hole' ? ", method:'laser'" : '');
      if (k === 'hole' || k === 'sparks') { await until(`__sp.stepInfo && __sp.stepInfo.kind === 'pop' && __sp.stepInfo.mishap`, 30000); await wait(500); await frozen(`m-${k}-a.jpg`); }
      if (k === 'misprint') { await until(`__sp.stepInfo && __sp.stepInfo.mishap === 'misprint'`); await until(`__sp.stepInfo && !__sp.stepInfo.mishap`); await wait(900); await frozen('m-misprint-a.jpg'); }
      await idle(); await wait(200);
      await shot(`m-${k}.jpg`);
    }
    await ev(`__sp.mishap('fire'); 1`);
    await until(`document.querySelector('.toast') && /fire/.test(document.querySelector('.toast').textContent)`, 30000); await wait(1100);
    await frozen('m-fire-a.jpg'); await idle(); await shot('m-fire.jpg');
    await ev(`__sp.jamNow(); 1`);
    await until(`__sp.alert === 'jam'`); await wait(600); await frozen('m-jam.jpg');
    for (let i = 0; i < 6; i++) { await msg('Fixer' + i); await ev(`__sp.onMessage({uid:'fx${i}', user:'F${i}', text:'FIX', test:true}).then(()=>1)`); await wait(1300); }
    await idle();
  } else if (part === 'visitors') {
    for (const k of ['cat', 'frog', 'duck', 'plane', 'fly', 'snail', 'ufo', 'mouse', 'robot', 'butterfly', 'party']) {
      await ev(`__sp.visitor('${k}'); 1`);
      await msg(names[n % names.length]);
      await until(`!!document.querySelector('.toast > div') && !__sp.stepInfo && __sp.busy`, 40000);
      const ms = { cat: 1900, frog: 1700, duck: 1500, plane: 1300, fly: 2100, snail: 3300, ufo: 2300, mouse: 900, robot: 2100, butterfly: 2400, party: 900 }[k];
      await wait(ms + 600);
      await frozen(`v-${k}.jpg`);
      await idle();
    }
  } else if (part === 'deluxe') {
    const D = ['gold', 'roses', 'royal', 'wanted', 'stamp', 'magazine', 'card', 'polaroid', 'diploma', 'banknote'];
    for (let i = 0; i < D.length; i++) {
      await ev(`__sp.onGift({uid:'d${i}-${Date.now()}', user:${JSON.stringify(names[i])}, gift:'Hand Heart', count:1, diamonds:100, test:true, style:'${D[i]}'}).then(()=>1)`);
      await until(`__sp.stepInfo && __sp.stepInfo.style === '${D[i]}'`, 40000);
      await until('!__sp.stepInfo', 90000);
      await wait(2600);                 // stamp
      await shot(`d-${D[i]}.jpg`);
      await idle();
    }
  } else if (part === 'ink') {
    for (let v = 1; v <= 5; v++) {
      await ev(`__sp.opts.inkSwap = '${v}'; __sp.inkNow(); 1`);
      await until(`__sp.alert === 'ink'`); await wait(500);
      if (v === 1) await shot('i-empty.jpg');
      for (let i = 0; i < 4; i++) { await ev(`__sp.onMessage({uid:'fl${v}${i}', user:'Filler${i}', text:'fill', test:true}).then(()=>1)`); await wait(1300); }
      await until(`__sp.swap === ${v}`); await wait(v === 3 ? 1500 : 1150);
      await frozen(`i-swap${v}.jpg`);
      await idle();
    }
  } else if (part === 'stamp') {
    for (const k of ['arm', 'head']) {
      await ev(`__sp.opts.stamp = '${k}'; 1`);
      await ev(`__sp.onGift({uid:'s-${k}', user:'Stamp ${k}', gift:'Doughnut', count:1, diamonds:30, test:true}).then(()=>1)`);
      await until(`__sp.stepInfo`); await until('!__sp.stepInfo', 90000);
      await wait(k === 'arm' ? 1080 : 720);
      await frozen(`s-${k}.jpg`);
      await idle();
    }
  } else if (part === 'fire') {
    for (let k = 0; k < 5; k++) { await ev(`__sp.scene.setFire(${k}); document.querySelector('.cta').style.display='none'; 1`); await wait(700); await shot(`f-${k + 1}.jpg`); }
    await ev(`__sp.scene.setFire(0); 1`);
  }
  console.log('ERR', await ev('window.__err || null'));
  ws.close();
})().catch(e => { console.error(e); process.exit(1); });
