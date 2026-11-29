const fs=require('fs');
(async()=>{const list=await(await fetch('http://127.0.0.1:9333/json')).json();const t=list.find(p=>p.type==='page'&&p.url.includes('game.html'));
const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;const pend=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};await new Promise(r=>ws.onopen=r);
const call=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
const ev=e=>call('Runtime.evaluate',{expression:e,returnByValue:true});
await ev('__sp.pause(true)');
for(const f of [0,0.5,0.95]){await ev(`__sp.scene.setFeed(${f});1`);await new Promise(r=>setTimeout(r,400));const r=await call('Page.captureScreenshot',{format:'jpeg',quality:80});fs.writeFileSync('preview/feed-'+f+'.jpg',Buffer.from(r.result.data,'base64'));}
process.exit(0)})();
