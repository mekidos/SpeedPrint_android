const fs=require('fs');
(async()=>{const list=await(await fetch('http://127.0.0.1:9333/json')).json();const t=list.find(p=>p.type==='page'&&p.url.includes('game.html'));
const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;const pend=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};await new Promise(r=>ws.onopen=r);
const call=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
const ev=async e=>{const r=await call('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});return r.result?.result?.value};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
await ev("window.__lockOpts=true;Object.assign(__sp.opts,{coolSec:99999,mishapChance:0,visitorChance:0,specialChance:0,jamChance:0,misprintEvery:0,newStamp:false,framesOn:true,frameName:true});1");
await wait(1500);
await ev("__sp.onMessage({uid:'f1',user:'FrameTester',text:'hi',test:true}).then(()=>1)");
for(const [n,ms] of [['a',5000],['b',9000]]){await wait(ms);await ev('__sp.pause(true)');await wait(200);const r=await call('Page.captureScreenshot',{format:'jpeg',quality:80});fs.writeFileSync('preview/fr-'+n+'.jpg',Buffer.from(r.result.data,'base64'));await ev('__sp.pause(false)');}
console.log(await ev('window.__err||"noerr"'));process.exit(0)})();
