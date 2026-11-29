const { app, BrowserWindow, ipcMain, dialog, screen, net, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const store = require('./lib/store');
const { createStats } = require('./lib/stats');
const { createSeen } = require('./lib/seen');
const { createChat } = require('./lib/chat');

// tests run with their own data folder
if (process.env.SP_USERDATA) app.setPath('userData', process.env.SP_USERDATA);

// Laptops with two graphics chips: use the fast one (NVIDIA), not the built-in Intel chip.
app.commandLine.appendSwitch('force_high_performance_gpu');

let win = null;      // game window (this is what TikTok LIVE Studio captures)
let ctlWin = null;   // settings window

const cfgFile = () => path.join(app.getPath('userData'), 'config.json');

function send(ch, data) {
  for (const w of [win, ctlWin]) if (w && !w.isDestroyed()) w.webContents.send(ch, data);
}
function toGame(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }

// damaged files are reported, kept and restored from their backup (see lib/store.js)
const pendingWarn = [];
function flushWarn() { if (ctlWin && !ctlWin.isDestroyed() && !ctlWin.webContents.isLoading()) while (pendingWarn.length) ctlWin.webContents.send('warn', pendingWarn.shift()); }
const warnUser = m => { console.error(m); pendingWarn.push(m); flushWarn(); };
store.setWarn(warnUser);
const isObj = d => d && typeof d === 'object' && !Array.isArray(d);
function readCfg() { return store.readJson(cfgFile(), { validate: isObj }).data || {}; }
function writeCfg(patch) { store.writeJson(cfgFile(), { ...readCfg(), ...patch }, 2); }

// First start: take over username and music from World Rise (or the ChatFlap test program), if present.
function importOldConfig() {
  if (fs.existsSync(cfgFile())) return;
  for (const dir of ['WorldRise', 'worldrise', 'chatflap']) {
    try {
      const old = JSON.parse(fs.readFileSync(path.join(app.getPath('appData'), dir, 'config.json'), 'utf8').replace(/^﻿/, ''));
      writeCfg({ user: old.user || '', musicFiles: Array.isArray(old.musicFiles) ? old.musicFiles : (old.musicFile ? [old.musicFile] : []), musicVol: old.musicVol, sfxVol: old.sfxVol });
      return;
    } catch { /* try the next one */ }
  }
}

// Each window remembers where it was closed (also on a second monitor). If that monitor is off or gone,
// the window opens at its normal place on the main monitor.
function savedBounds(key) {
  const b = readCfg()[key];
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return null;
  const ok = screen.getAllDisplays().some(d => { const a = d.workArea; return b.x + 120 < a.x + a.width && b.x + b.width - 120 > a.x && b.y >= a.y - 10 && b.y + 60 < a.y + a.height; });
  return ok ? b : null;
}
function rememberBounds(w, key) {
  let timer = null;
  const store = () => { if (!w.isDestroyed() && !w.isMinimized() && !w.isMaximized() && !w.isFullScreen()) writeCfg({ [key]: w.getBounds() }); };
  const soon = () => { clearTimeout(timer); timer = setTimeout(store, 500); };
  w.on('move', soon); w.on('resize', soon);
  w.on('close', () => { clearTimeout(timer); if (!w.isDestroyed()) writeCfg({ [key]: w.isMaximized() || w.isMinimized() ? { ...w.getNormalBounds(), maximized: w.isMaximized() } : w.getBounds() }); });
}
function createWindows() {
  importOldConfig();
  const prefs = { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' };
  // Game window as tall as the screen allows: LIVE Studio captures the window's real pixels.
  const wa = screen.getPrimaryDisplay().workArea;
  const contentH = Math.max(640, wa.height - 50), contentW = Math.round(contentH * 9 / 16);
  win = new BrowserWindow({
    title: 'SpeedPrint Live Game', useContentSize: true, width: contentW, height: contentH, x: wa.x + 10, y: wa.y + 5,
    backgroundColor: '#100c09', webPreferences: prefs
  });
  const [fw, fh] = win.getSize(), [cw, ch] = win.getContentSize();
  win.setAspectRatio(9 / 16, { width: fw - cw, height: fh - ch });
  const gb = savedBounds('winGame'); if (gb) win.setBounds({ x: gb.x, y: gb.y, width: gb.width, height: gb.height });
  rememberBounds(win, 'winGame');
  win.on('page-title-updated', e => e.preventDefault()); // keep the title stable for LIVE Studio
  win.setMenuBarVisibility(false);
  win.loadFile('game.html');
  win.webContents.once('did-finish-load', () => {
    const c = readCfg();
    toGame('ctl', { type: 'vol', music: c.musicVol ?? 0.5, sfx: c.sfxVol ?? 0.8, video: c.videoVol ?? 0.6 });
    sendVideo();
  });
  win.on('close', () => { if (ctlWin && !ctlWin.isDestroyed()) ctlWin.close(); });      // so the settings window stores its place as well
  win.on('closed', () => { win = null; app.quit(); });

  ctlWin = new BrowserWindow({
    title: 'SpeedPrint Live Settings', useContentSize: true, width: 1060, height: 795, x: wa.x + contentW + 40, y: wa.y + 5,
    backgroundColor: '#14141c', webPreferences: prefs
  });
  ctlWin.setMinimumSize(900, 620);     // free shape, so maximising fills the whole screen
  const cb = savedBounds('winSettings'); if (cb) { ctlWin.setBounds({ x: cb.x, y: cb.y, width: cb.width, height: cb.height }); if (cb.maximized) ctlWin.maximize(); }
  rememberBounds(ctlWin, 'winSettings');
  ctlWin.setMenuBarVisibility(false);
  ctlWin.on('page-title-updated', e => e.preventDefault());
  ctlWin.loadFile('control.html');
  ctlWin.webContents.on('did-finish-load', flushWarn);
  ctlWin.on('closed', () => { ctlWin = null; });
}

// Only one SpeedPrint Live at a time: a second start just brings the existing windows to the front.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    for (const w of [ctlWin, win]) if (w && !w.isDestroyed()) { if (w.isMinimized()) w.restore(); w.show(); }
  });
  app.whenReady().then(createWindows);
}
app.on('window-all-closed', () => { chat.stop(true); stats.flush(); seen.flush(); app.quit(); });
app.on('before-quit', () => { stats.flush(); seen.flush(); });

// Messages between the two windows: game -> settings, settings -> game.
ipcMain.on('ctl', (e, msg) => {
  if (win && e.sender === win.webContents) { if (ctlWin && !ctlWin.isDestroyed()) ctlWin.webContents.send('ctl', msg); }
  else toGame('ctl', msg);
});

ipcMain.handle('config:load', () => readCfg());
ipcMain.handle('config:save', (_e, cfg) => writeCfg(cfg));

// ---------- Video at the bottom of the picture (endless loop) ----------
function sendVideo() {
  const c = readCfg(), f = c.videoFile;
  const ok = f && fs.existsSync(f);
  toGame('ctl', { type: 'video', url: ok ? pathToFileURL(f).href : null, sound: !!c.videoSound });
}
const videoInfo = () => { const c = readCfg(); return { name: c.videoFile ? path.basename(c.videoFile) : '', sound: !!c.videoSound, vol: c.videoVol ?? 0.6 }; };
// own profile pictures for test prints: copied into userData/avatars
const ownDir = () => { const d = path.join(app.getPath('userData'), 'avatars'); fs.mkdirSync(d, { recursive: true }); return d; };
const ownList = () => { try { return fs.readdirSync(ownDir()).filter(f => /\.(png|jpe?g|webp|gif|bmp)$/i.test(f)).sort(); } catch { return []; } };
ipcMain.handle('own:list', () => ownList());
ipcMain.handle('own:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Bilder', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }], properties: ['openFile', 'multiSelections'] });
  const failed = [];
  if (!r.canceled) for (const f of r.filePaths) { try { let n = path.basename(f), k = 1; while (fs.existsSync(path.join(ownDir(), n))) n = (k++) + '_' + path.basename(f); fs.copyFileSync(f, path.join(ownDir(), n)); } catch (e) { console.error(e); failed.push(path.basename(f)); } }
  if (failed.length) warnUser('Diese Dateien konnten nicht kopiert werden (gesperrt, kein Zugriff oder Speicher voll?): ' + failed.join(', '));
  const l = ownList(); toGame('ctl', { type: 'ownChanged' }); return l;
});
ipcMain.handle('own:clear', () => { for (const f of ownList()) { try { fs.unlinkSync(path.join(ownDir(), f)); } catch {} } toGame('ctl', { type: 'ownChanged' }); return []; });
ipcMain.handle('own:open', () => shell.openPath(ownDir()));
ipcMain.handle('own:get', (_e, name) => {
  const n = path.basename(String(name)); if (!ownList().includes(n)) return null;
  const ext = path.extname(n).slice(1).toLowerCase(), type = 'image/' + (ext === 'jpg' ? 'jpeg' : ext);
  try { return { data: fs.readFileSync(path.join(ownDir(), n)), type }; } catch { return null; }
});
// own frames (pictures used as print template): userData/frames + frames.json (cut-out, size, in use)
const frDir = () => { const d = path.join(app.getPath('userData'), 'frames'); fs.mkdirSync(d, { recursive: true }); return d; };
const frMeta = () => store.readJson(path.join(frDir(), 'frames.json'), { validate: isObj }).data || {};
const frList = () => { const m = frMeta(); let l = []; try { l = fs.readdirSync(frDir()).filter(f => /\.(png|jpe?g|webp|gif|bmp)$/i.test(f)).sort(); } catch {} return l.map(n => ({ name: n, ...(m[n] || {}) })); };
const frSave = m => { try { store.writeJson(path.join(frDir(), 'frames.json'), m); } catch (e) { console.error(e); } toGame('ctl', { type: 'framesChanged' }); };
ipcMain.handle('frames:list', () => frList());
ipcMain.handle('frames:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Bilder', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }], properties: ['openFile', 'multiSelections'] });
  const failed = [];
  if (!r.canceled) for (const f of r.filePaths) { try { let n = path.basename(f), k = 1; while (fs.existsSync(path.join(frDir(), n))) n = (k++) + '_' + path.basename(f); fs.copyFileSync(f, path.join(frDir(), n)); } catch (e) { console.error(e); failed.push(path.basename(f)); } }
  if (failed.length) warnUser('Diese Dateien konnten nicht kopiert werden (gesperrt, kein Zugriff oder Speicher voll?): ' + failed.join(', '));
  toGame('ctl', { type: 'framesChanged' }); return frList();
});
ipcMain.handle('frames:remove', (_e, name) => {
  const n = path.basename(String(name)); if (!frList().some(f => f.name === n)) return frList();
  try { fs.unlinkSync(path.join(frDir(), n)); } catch {}
  const m = frMeta(); delete m[n]; frSave(m); return frList();
});
ipcMain.handle('frames:meta', (_e, name, meta) => {
  const n = path.basename(String(name)); if (!frList().some(f => f.name === n)) return frList();
  const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d;
  const c = meta && meta.cut;
  const m = frMeta(); m[n] = { cut: c ? { x: num(c.x, 0, 1, 0.5), y: num(c.y, 0, 1, 0.5), r: num(c.r, 0.03, 0.7, 0.25) } : null, size: num(meta && meta.size, 0.2, 1, 1), use: !(meta && meta.use === false) };
  frSave(m); return frList();
});
ipcMain.handle('frames:open', () => shell.openPath(frDir()));
ipcMain.handle('frames:get', (_e, name) => {
  const n = path.basename(String(name)); if (!frList().some(f => f.name === n)) return null;
  const ext = path.extname(n).slice(1).toLowerCase(), type = 'image/' + (ext === 'jpg' ? 'jpeg' : ext);
  try { return { data: fs.readFileSync(path.join(frDir(), n)), type }; } catch { return null; }
});
ipcMain.handle('video:pick', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Video', extensions: ['mp4', 'webm', 'mov', 'm4v', 'ogv'] }], properties: ['openFile'] });
  if (!r.canceled && r.filePaths[0]) { writeCfg({ videoFile: r.filePaths[0] }); sendVideo(); }
  return videoInfo();
});
ipcMain.handle('video:clear', () => { writeCfg({ videoFile: null }); sendVideo(); return videoInfo(); });
ipcMain.handle('video:sound', (_e, on) => { writeCfg({ videoSound: !!on }); sendVideo(); return videoInfo(); });
ipcMain.handle('video:info', () => videoInfo());

// ---------- Music (list of titles) ----------
function musicFiles() {
  const c = readCfg();
  if (!Array.isArray(c.musicFiles)) { const list = c.musicFile ? [c.musicFile] : []; writeCfg({ musicFiles: list }); return list; }
  return c.musicFiles;
}
const musicInfo = () => { const c = readCfg(); return { files: musicFiles().map(f => path.basename(f)), current: c.musicIndex ?? 0, mode: c.musicMode || 'list' }; };
ipcMain.handle('music:add', async () => {
  const r = await dialog.showOpenDialog(ctlWin, { filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a'] }], properties: ['openFile', 'multiSelections'] });
  if (!r.canceled && r.filePaths.length) writeCfg({ musicFiles: [...musicFiles(), ...r.filePaths.filter(f => !musicFiles().includes(f))] });
  return musicInfo();
});
ipcMain.handle('music:list', () => musicInfo());
ipcMain.handle('music:remove', (_e, i) => { const l = musicFiles().slice(); l.splice(i, 1); writeCfg({ musicFiles: l }); return musicInfo(); });
ipcMain.handle('music:play', (_e, i, loop) => {
  const l = musicFiles(); if (!l.length) return false;
  i = ((i % l.length) + l.length) % l.length;
  try { toGame('ctl', { type: 'music', name: path.basename(l[i]), data: fs.readFileSync(l[i]), loop: !!loop }); writeCfg({ musicIndex: i }); return i; }
  catch { return false; }
});
ipcMain.handle('music:state', () => { const c = readCfg(); return { musicVol: c.musicVol ?? 0.5, sfxVol: c.sfxVol ?? 0.8, videoVol: c.videoVol ?? 0.6 }; });
ipcMain.on('vol', (_e, v) => { writeCfg({ musicVol: v.music, sfxVol: v.sfx, videoVol: v.video }); toGame('ctl', { type: 'vol', music: v.music, sfx: v.sfx, video: v.video }); });

// ---------- Viewers who were ever printed (for the "NEW" stamp) ----------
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

// ---------- Profile pictures ----------
// The game window cannot load TikTok images into WebGL/canvas directly (no CORS), so the main
// process downloads them and hands over the bytes. Only TikTok's image hosts are allowed.
const avatarCache = new Map();
const AVATAR_HOSTS = /(^|\.)(tiktokcdn\.com|tiktokcdn-eu\.com|tiktokcdn-us\.com|tiktokv\.com|ttwstatic\.com|byteimg\.com)$/i;
ipcMain.handle('avatar:get', async (_e, url) => {
  try {
    const u = new URL(String(url));
    if (u.protocol !== 'https:' || !AVATAR_HOSTS.test(u.hostname)) return null;
    if (avatarCache.has(url)) return avatarCache.get(url);
    const res = await net.fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || 'image/webp';
    const buf = Buffer.from(await res.arrayBuffer());
    if (!/^image\//.test(type) || buf.length > 400 * 1024) return null;
    const out = { type, data: buf };
    avatarCache.set(url, out);
    if (avatarCache.size > 500) avatarCache.delete(avatarCache.keys().next().value);
    return out;
  } catch { return null; }
});
