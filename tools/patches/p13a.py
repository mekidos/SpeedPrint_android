def sub(s, a, b):
    assert s.count(a) == 1, (a[:70], s.count(a))
    return s.replace(a, b)

# ---------------- main.js ----------------
s = open('main.js', encoding='utf-8').read()
s = sub(s, "const { pathToFileURL } = require('url');\n",
 "const { pathToFileURL } = require('url');\nconst store = require('./lib/store');\nconst { createStats } = require('./lib/stats');\nconst { createSeen } = require('./lib/seen');\nconst { createChat } = require('./lib/chat');\n\n// tests run with their own data folder\nif (process.env.SP_USERDATA) app.setPath('userData', process.env.SP_USERDATA);\n")
s = sub(s, "let tiktok = null;\nlet chatSeq = 0;\n", "")
s = sub(s, "function readCfg() { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8').replace(/^﻿/, '')); } catch { return {}; } }\nfunction writeCfg(patch) { fs.writeFileSync(cfgFile(), JSON.stringify({ ...readCfg(), ...patch }, null, 2)); }",
 """// damaged files are reported, kept and restored from their backup (see lib/store.js)
const pendingWarn = [];
function flushWarn() { if (ctlWin && !ctlWin.isDestroyed() && !ctlWin.webContents.isLoading()) while (pendingWarn.length) ctlWin.webContents.send('warn', pendingWarn.shift()); }
store.setWarn(m => { console.error(m); pendingWarn.push(m); flushWarn(); });
const isObj = d => d && typeof d === 'object' && !Array.isArray(d);
function readCfg() { return store.readJson(cfgFile(), { validate: isObj }).data || {}; }
function writeCfg(patch) { store.writeJson(cfgFile(), { ...readCfg(), ...patch }, 2); }""")
s = sub(s, "  ctlWin.loadFile('control.html');\n", "  ctlWin.loadFile('control.html');\n  ctlWin.webContents.on('did-finish-load', flushWarn);\n")
s = sub(s, "app.on('window-all-closed', () => { flushSession(); stopChat(); app.quit(); });",
 "app.on('window-all-closed', () => { chat.stop(true); stats.flush(); seen.flush(); app.quit(); });\napp.on('before-quit', () => { stats.flush(); seen.flush(); });")
# frames.json
s = sub(s, "const frMeta = () => { try { return JSON.parse(fs.readFileSync(path.join(frDir(), 'frames.json'), 'utf8')) || {}; } catch { return {}; } };",
 "const frMeta = () => store.readJson(path.join(frDir(), 'frames.json'), { validate: isObj }).data || {};")
s = sub(s, "const frSave = m => { try { fs.writeFileSync(path.join(frDir(), 'frames.json'), JSON.stringify(m)); } catch {} toGame('ctl', { type: 'framesChanged' }); };",
 "const frSave = m => { try { store.writeJson(path.join(frDir(), 'frames.json'), m); } catch (e) { console.error(e); } toGame('ctl', { type: 'framesChanged' }); };")
# seen + stats + chat: replace everything between the two markers
a = s.index('// ---------- Viewers who were ever printed')
b = s.index('// ---------- Profile pictures ----------')
new = r'''// ---------- Viewers who were ever printed (for the "NEW" stamp) ----------
const seen = createSeen({ file: () => path.join(app.getPath('userData'), 'seen.json') });
ipcMain.handle('seen:first', (_e, uid) => seen.isNew(uid));       // only looks
ipcMain.on('seen:mark', (_e, uid) => seen.mark(uid));              // called when the print succeeded

// ---------- Statistics: one file per calendar day in the folder "stats" ----------
// Only what happens in a real TikTok LIVE is written to disk; test prints and test gifts are kept in memory.
function statsDir() {
  const dir = process.env.SP_USERDATA ? path.join(app.getPath('userData'), 'stats') : path.join(app.isPackaged ? path.resolve(path.dirname(process.execPath), '..', '..') : __dirname, 'stats');
  try { fs.mkdirSync(dir, { recursive: true }); fs.accessSync(dir, fs.constants.W_OK); return dir; }
  catch { const d = path.join(app.getPath('userData'), 'stats'); fs.mkdirSync(d, { recursive: true }); return d; }
}
const stats = createStats({ dir: statsDir, send });
setInterval(stats.sample, 5000);
setInterval(stats.flush, 60000);
ipcMain.on('stats:print', (_e, p) => stats.print(p));
ipcMain.on('stats:testGift', (_e, g) => stats.recordGift({ t: Date.now(), uid: g?.uid || 'test', user: g?.user || 'Test-Zuschauer', avatar: null, gift: g?.gift || 'Rose', giftId: '0', count: g?.count || 1, diamonds: g?.diamonds ?? 1, test: true }));
ipcMain.on('test:likes', (_e, l) => { stats.test.likes += l?.count || 10; send('like', { uid: l?.uid || 'test', user: l?.user || 'Test', count: l?.count || 10, test: true }); });
ipcMain.on('test:follow', (_e, f) => send('follow', { uid: f?.uid || 'test', user: f?.user || 'Test', test: true }));
ipcMain.handle('stats:days', () => stats.days());
ipcMain.handle('stats:day', (_e, key) => /^\d{4}-\d{2}-\d{2}$/.test(String(key)) ? stats.shownDay(key) : null);
ipcMain.handle('stats:openFolder', () => shell.openPath(statsDir()));

// ---------- Chat ----------
const chat = createChat({ Connection: require('tiktok-live-connector').TikTokLiveConnection, ...(({ WebcastEvent, ControlEvent }) => ({ WebcastEvent, ControlEvent }))(require('tiktok-live-connector')), stats, send, toGame });
ipcMain.handle('chat:start', async (_e, u) => {
  try { return await chat.start(u); }
  catch (e) {
    let msg = String(e?.message || e);
    if (/Room ID/i.test(msg)) msg = 'Kein Live-Raum für diesen Namen gefunden. Prüfe die Schreibweise und ob du live bist.';
    else if (/online/i.test(msg)) msg = 'Dieses Konto ist gerade nicht live.';
    return { ok: false, error: msg };
  }
});
ipcMain.handle('chat:stop', () => chat.stop());
ipcMain.handle('chat:live', () => chat.live);

'''
s = s[:a] + new + s[b:]
open('main.js', 'w', encoding='utf-8').write(s)

# ---------------- preload ----------------
s = open('preload.js', encoding='utf-8').read()
s = sub(s, "  firstPrint: uid => ipcRenderer.invoke('seen:first', uid),",
 "  firstPrint: uid => ipcRenderer.invoke('seen:first', uid),\n  seenMark: uid => ipcRenderer.send('seen:mark', uid),\n  chatLive: () => ipcRenderer.invoke('chat:live'),\n  onWarn: cb => ipcRenderer.on('warn', (_e, t) => cb(t)),")
open('preload.js', 'w', encoding='utf-8').write(s)

# ---------------- control.js ----------------
s = open('control.js', encoding='utf-8').read()
s = sub(s, "  connecting = false;\n  if (r.ok) { setChatUi(true); return; }",
 "  connecting = false;\n  if (r.cancelled) return;                 // stopped or replaced meanwhile: the main process is the truth\n  if (r.ok) { setChatUi(true); return; }")
s += "\napi.onWarn(t => alert(t));\n"
open('control.js', 'w', encoding='utf-8').write(s)

# ---------------- game.js ----------------
s = open('src/game.js', encoding='utf-8').read()
s = sub(s, "const smallGifts = new Map();",
 "const preparing = new Set();    // viewers whose picture is still being fetched\nlet current = null;             // the job that is being printed right now\nlet epoch = 0;                  // grows with every new stream: late results of the old stream are dropped\nconst isQueued = uid => [...gifts, ...fresh, ...again].some(j => j.uid === uid);\nconst isBusy = uid => preparing.has(uid) || (current && current.uid === uid) || isQueued(uid);\nconst smallGifts = new Map();")
s = sub(s, "    if (printed.has(String(m.uid)) || [...gifts, ...fresh, ...again].some(j => j.uid === String(m.uid))) return;",
 "    if (printed.has(String(m.uid)) || isBusy(String(m.uid))) return;")
s = sub(s, "  if (gifts.some(j => j.uid === uid) || fresh.some(j => j.uid === uid) || again.some(j => j.uid === uid)) { report(m.id, 'waiting'); return; }\n  const job = { uid, user: String(m.user || '?').trim() || '?', avatar: m.avatar, test: !!m.test, ids: [m.id], variant: m.variant, method: m.method };\n  const av = await avatarFor(job); job.img = av.img; job.url = av.url;\n",
 """  if (isBusy(uid)) { report(m.id, 'waiting'); return; }
  const job = { uid, user: String(m.user || '?').trim() || '?', avatar: m.avatar, test: !!m.test, sid: m.sid || null, ids: [m.id], variant: m.variant, method: m.method };
  const ep = epoch;
  preparing.add(uid);                                  // reserved until the job is in the queue
  let av; try { av = await avatarFor(job); } finally { preparing.delete(uid); }
  if (ep !== epoch) { report(m.id, 'dropped'); return; }          // the stream changed meanwhile
  if (isQueued(uid) || (current && current.uid === uid)) { report(m.id, 'waiting'); return; }   // a gift came first
  job.img = av.img; job.url = av.url;
""")
s = sub(s, "async function onGift(g) {\n  const uid = String(g.uid);\n  const i = fresh.findIndex(j => j.uid === uid); if (i >= 0) fresh.splice(i, 1);\n  const k = again.findIndex(j => j.uid === uid); if (k >= 0) again.splice(k, 1);\n",
 "async function onGift(g) {\n  const uid = String(g.uid);\n")
s = sub(s, "  const base = { uid, user: String(g.user || '?'), avatar: g.avatar, test: !!g.test, gift: tier !== 'small', tier, giftName: g.gift, ids: [], style: g.style };\n  const av = await avatarFor(base); base.img = av.img; base.url = av.url;\n",
 "  const base = { uid, user: String(g.user || '?'), avatar: g.avatar, test: !!g.test, sid: g.sid || null, gift: tier !== 'small', tier, giftName: g.gift, ids: [], style: g.style };\n  const av = await avatarFor(base); base.img = av.img; base.url = av.url;\n  // only now, when the gift print is really queued, it replaces the waiting chat print of the same viewer\n  for (const list of [fresh, again]) { const i = list.findIndex(j => j.uid === uid); if (i >= 0) list.splice(i, 1); }\n")
s = sub(s, "  const isNew = opts.newStamp && (job.retry ? job.isNew : job.test ? (!testSeen.has(job.uid) && (testSeen.add(job.uid), true)) : await api.firstPrint(job.uid).catch(() => false));",
 "  // first print ever of this viewer: always found out (the stamp setting only decides whether the stamp is printed)\n  const firstEver = job.retry ? !!job.firstEver : job.test ? (!testSeen.has(job.uid) && (testSeen.add(job.uid), true)) : await api.firstPrint(job.uid).catch(() => false);\n  const isNew = !!opts.newStamp && firstEver;")
s = sub(s, "      return { retry: true, isNew };", "      return { retry: true, isNew, firstEver };")
s = sub(s, "  api.statsPrint({ real: !job.test, gift: !!job.gift, firstOfUser: first });",
 "  api.statsPrint({ real: !job.test && !!job.sid, sid: job.sid || null, gift: !!job.gift, firstOfUser: first });   // booked in the stream it started in\n  if (!job.test) api.seenMark(job.uid);")
s = sub(s, "      if (!job) { motor = 0; await sleep(120); continue; }\n      drawNext();",
 "      if (!job) { motor = 0; await sleep(120); continue; }\n      current = job;\n      drawNext();")
s = sub(s, "        await printJob({ ...job, retry: true, isNew: r.isNew });\n      }\n      drawNext();",
 "        await printJob({ ...job, retry: true, isNew: r.isNew, firstEver: r.firstEver });\n      }\n      current = null;\n      drawNext();")
s = sub(s, "stepInfo = null; scene.setTool(false); scene.setShake(0); await sleep(300); }\n  }\n}",
 "stepInfo = null; current = null; scene.setTool(false); scene.setShake(0); await sleep(300); }\n  }\n}")
s = sub(s, "else if (m.type === 'newStream') { printed.clear(); smallGifts.clear(); again.length = 0; testSeen.clear(); drawNext(); }",
 "else if (m.type === 'newStream') { epoch++; printed.clear(); smallGifts.clear(); again.length = 0; fresh.length = 0; testSeen.clear(); drawNext(); }   // paid gift prints stay and are booked in their own stream")
open('src/game.js', 'w', encoding='utf-8').write(s)
print('patched')
