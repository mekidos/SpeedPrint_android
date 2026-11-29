const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let cfg = {};
const cfgReady = api.loadConfig().then(c => { cfg = c || {}; return cfg; });

// ================= foldable, movable sections =================
const left = $('left');
function saveOrder() { api.saveConfig({ panelOrder: [...left.querySelectorAll('.panel')].map(p => p.dataset.id) }); }
left.querySelectorAll('.panel').forEach(p => {
  p.querySelector('header').onclick = e => {
    const mv = e.target.closest('button[data-mv]');
    if (!mv) { p.classList.toggle('closed'); return; }
    const dir = parseInt(mv.dataset.mv, 10);
    if (dir < 0 && p.previousElementSibling && p.previousElementSibling.classList.contains('panel')) left.insertBefore(p, p.previousElementSibling);
    else if (dir > 0 && p.nextElementSibling) left.insertBefore(p.nextElementSibling, p);
    saveOrder();
  };
});
cfgReady.then(c => {
  if (Array.isArray(c.panelOrder)) for (const id of c.panelOrder) { const p = left.querySelector('.panel[data-id="' + id + '"]'); if (p) left.appendChild(p); }
});

// ================= chat log =================
let tid = 0, cRecv = 0;
const entries = new Map();
function addEntry(id, user, text, source, delayMs) {
  const el = document.createElement('div'); el.className = 'msg';
  const t = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  el.innerHTML = '<span class="time"></span><span class="who"></span><span class="txt"></span><span class="chip idle">an Spiel gesendet...</span>';
  el.children[0].textContent = t;
  el.children[1].textContent = user;
  el.children[2].textContent = text || '(leerer Text)';
  if (delayMs != null) { const d = document.createElement('span'); d.className = 'tag'; d.textContent = 'TikTok-Verzögerung ' + (delayMs / 1000).toFixed(1) + ' s'; el.children[2].appendChild(d); }
  if (source !== 'chat') { const g = document.createElement('span'); g.className = 'tag'; g.textContent = 'Test'; el.children[1].appendChild(g); }
  const log = $('chatLog');
  const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 8;
  log.appendChild(el);
  while (log.children.length > 300) log.removeChild(log.firstChild);
  if (stick) log.scrollTop = log.scrollHeight;
  if (id) entries.set(id, el.children[3]);
  if (entries.size > 600) entries.delete(entries.keys().next().value);
  return el;
}
function dropEntry(el, ms) { setTimeout(() => { el.classList.add('gone'); setTimeout(() => el.remove(), 520); }, ms); }
const RESULT = {
  queued: ['wartet auf den Druck', 'ok'], again: ['schon gedruckt – kommt dran, wenn niemand Neues wartet', 'warn'],
  waiting: ['steht schon in der Warteschlange', 'idle'], fix: ['FIX gezählt', 'ok'], fill: ['FILL gezählt', 'ok'], paused: ['Spiel ist eingefroren', 'warn']
};
function setResult(id, status) {
  const chip = entries.get(id); if (!chip) return;
  const [txt, cls] = RESULT[status] || [status, 'idle'];
  chip.textContent = txt; chip.className = 'chip ' + cls;
  if (status === 'waiting' || status === 'fix' || status === 'fill' || status === 'paused') { dropEntry(chip.parentElement, 5000); entries.delete(id); }
}
function clearLog() { $('chatLog').textContent = ''; entries.clear(); cRecv = 0; $('cntRecv').textContent = '0'; }
$('clearLog').onclick = clearLog;
function sendToGame(user, text, source, uid) {
  const id = 't' + (++tid);
  addEntry(id, user, text, source);
  api.ctl({ type: 'command', user, uid: uid || 'test-' + user, text, id, boost: source === 'manual' });
}
function sendTest() {
  const i = $('testMsg'), v = i.value.trim();
  if (v) sendToGame(v.slice(0, 24), 'Hallo!', 'manual', 'manual-' + (++tid));
  i.value = ''; i.focus();
}
$('sendBtn').onclick = sendTest;
$('testMsg').addEventListener('keydown', e => { if (e.key === 'Enter') sendTest(); });
api.onChat(m => { cRecv++; $('cntRecv').textContent = cRecv; addEntry(m.id, m.user, m.text, 'chat', m.delayMs); });
api.onGift(g => {
  const el = addEntry(null, g.user, '\u{1F381} ' + g.gift + ' × ' + g.count, g.test ? 'test' : 'chat');
  el.children[3].textContent = (g.diamonds * g.count) + ' Diamanten – Ganzseiten-Druck'; el.children[3].className = 'chip warn';
  if ($('statsView').classList.contains('on')) refreshStats();
});
document.querySelectorAll('.giftTest').forEach(b => { b.onclick = () => {
  const user = DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)];
  api.testGift({ uid: 'test-' + user, user, gift: b.dataset.gift, diamonds: parseInt(b.dataset.coins, 10), count: parseInt(b.dataset.count || '1', 10) });
}; });
$('likeBtn').onclick = () => api.ctl({ type: 'testLikes', count: 25 });
$('followBtn').onclick = () => api.ctl({ type: 'testFollow', user: 'Test-Follower' });
$('jamBtn').onclick = () => api.ctl({ type: 'testJam' });
$('inkBtn').onclick = () => api.ctl({ type: 'testInk' });
const fillSel = (id, list) => { for (const [v, t] of list) $(id).add(new Option(t, v)); };
fillSel('mishapSel', [['misprint', 'Fehldruck: Bild bricht ab, rotes Kreuz, neuer Versuch'], ['hole', 'Loch ins Papier gebrannt'], ['blot', 'Tintenklecks'], ['fire', 'Papier fängt kurz Feuer (Brandspuren)'], ['scribble', 'Druckkopf dreht durch und kritzelt'], ['jam', 'Papierstau (FIX)'], ['ghost', 'Geisterbild (doppelt versetzt)'], ['wrong', 'Falsche Farben'], ['smear', 'Verwischter Streifen'], ['sparks', 'Kurzschluss mit Funken und Ruß']]);
fillSel('visitorSel', [['cat', 'Katze (Pfotenabdrücke)'], ['ufo', 'Mini-UFO hinterlässt ein Alien'], ['butterfly', 'Schmetterling setzt sich aufs Bild']]);
fillSel('deluxeSel', [...$('optDeluxe').options].filter(o => o.value !== 'mix').map(o => [o.value, o.textContent]));
const needPrint = () => { if (!lastStatus || !((lastStatus.queue.fresh || 0) + (lastStatus.queue.again || 0))) { const u = DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)]; sendToGame(u, 'hi', 'test', 'test-' + u + '-' + (++tid)); } };
$('mishapBtn').onclick = () => { const k = $('mishapSel').value; api.ctl({ type: 'testMishap', kind: k }); if (k !== 'jam' && k !== 'fire') needPrint(); };
$('visitorBtn').onclick = () => { api.ctl({ type: 'testVisitor', kind: $('visitorSel').value }); needPrint(); };
$('deluxeBtn').onclick = () => api.ctl({ type: 'testDeluxe', kind: $('deluxeSel').value, user: DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)] });
$('specialBtn').onclick = () => api.ctl({ type: 'testSpecial', kind: $('specialSel').value });

// ================= chat connection (automatic) =================
let chatOn = false, autoChat = false, retryTimer = null, connecting = false;
cfgReady.then(c => { $('user').value = c.user || ''; if ($('user').value.trim()) startAutoChat(); });
function setChatUi(on) { chatOn = on; $('chatBtn').textContent = on ? 'Chat trennen' : 'Chat verbinden'; }
async function tryConnect() {
  if (connecting || chatOn || !autoChat) return;
  const name = $('user').value.trim();
  if (!name) { $('chatStatus').textContent = 'Trage deinen TikTok-Nutzernamen ein, dann verbindet sich der Chat automatisch'; return; }
  connecting = true;
  $('chatStatus').textContent = 'Verbinde...';
  const r = await api.startChat(name);
  connecting = false;
  if (r.cancelled) return;                 // stopped or replaced meanwhile: the main process is the truth
  if (r.ok) { setChatUi(true); return; }
  $('chatStatus').textContent = r.error + ' Neuer Versuch in 15 Sekunden.';
  clearTimeout(retryTimer);
  if (autoChat) retryTimer = setTimeout(tryConnect, 15000);
}
function startAutoChat() { autoChat = true; clearTimeout(retryTimer); tryConnect(); }
$('chatBtn').onclick = async () => {
  api.saveConfig({ user: $('user').value });
  if (chatOn || autoChat) {
    autoChat = false; clearTimeout(retryTimer);
    await api.stopChat(); setChatUi(false);
    $('chatStatus').textContent = 'Chat getrennt (automatisches Verbinden ist aus)';
    return;
  }
  startAutoChat();
};
$('user').addEventListener('change', () => { api.saveConfig({ user: $('user').value }); if (!chatOn) startAutoChat(); });
api.onChatStatus(t => {
  $('chatStatus').textContent = t;
  if (autoChat && chatOn && /getrennt|fehler/i.test(t)) { setChatUi(false); clearTimeout(retryTimer); retryTimer = setTimeout(tryConnect, 5000); }
});
api.onViewers(v => {
  $('cntViewers').textContent = v ? v.count : '-';
  $('visitors').textContent = v && v.visitors ? ' (' + v.visitors + ' Besuche gesamt)' : '';
});

// ================= printer options =================
const num = (id, d) => { const v = parseFloat($(id).value); return Number.isFinite(v) ? v : d; };
function readOpts() {
  return { head: $('optHead').value, deluxe: $('optDeluxe').value, inkSwap: $('optInkSwap').value, inkPrints: Math.max(3, num('optInkPrints', 15)), fillNeed: Math.max(1, Math.round(num('optFillNeed', 4))),
    fire: (v => Number.isFinite(v) ? v : 0)(parseInt($('optFire').value, 10)), fireSound: $('optFireSound').checked, mishapChance: Math.max(0, num('optMishap', 6)), misprintEvery: Math.max(0, Math.round(num('optMisprint', 20))), visitorChance: Math.max(0, num('optVisitor', 5)),
    variant: $('optVariant').value, coolSec: Math.max(3, num('optCool', 20)), stampText: $('optStamp').value.trim() || 'VIP', newStamp: $('optNew').checked, cta: $('optCta').checked,
    faultsOn: $('optFaults').checked, inkInfinite: $('optInkInf').checked, arrange: $('optArrange').value, ownAvatars: $('optOwnAv').checked, framesOn: $('optFrames').checked, frameName: $('optFrameName').checked,
    jamChance: Math.max(0, num('optJam', 4)), jamNeed: Math.max(1, Math.round(num('optJamNeed', 5))), specialChance: Math.max(0, num('optSpecial', 4)) };
}
function sendOpts() { api.ctl({ type: 'opts', opts: readOpts() }); }
function saveOpts() { api.saveConfig({ printer: readOpts() }); sendOpts(); }
cfgReady.then(c => {
  const p = c.printer || {};
  for (const [id, k] of [['optHead', 'head'], ['optDeluxe', 'deluxe'], ['optInkSwap', 'inkSwap'], ['optInkPrints', 'inkPrints'], ['optFillNeed', 'fillNeed'], ['optFire', 'fire'], ['optMishap', 'mishapChance'], ['optMisprint', 'misprintEvery'], ['optVisitor', 'visitorChance']]) if (p[k] != null) { $(id).value = p[k]; if ($(id).tagName === 'SELECT' && !$(id).value) $(id).selectedIndex = 0; }
  if (p.arrange) $('optArrange').value = p.arrange;
  if (p.framesOn != null) $('optFrames').checked = !!p.framesOn;
  if (p.frameName != null) $('optFrameName').checked = !!p.frameName;
  if (p.ownAvatars != null) $('optOwnAv').checked = !!p.ownAvatars;
  if (p.faultsOn != null) $('optFaults').checked = !!p.faultsOn;
  if (p.inkInfinite != null) $('optInkInf').checked = !!p.inkInfinite;
  if (p.fireSound != null) $('optFireSound').checked = !!p.fireSound;
  if (p.variant) $('optVariant').value = p.variant;
  if (p.coolSec) $('optCool').value = p.coolSec;
  if (p.stampText) $('optStamp').value = p.stampText;
  if (p.newStamp != null) $('optNew').checked = !!p.newStamp;
  if (p.cta != null) $('optCta').checked = !!p.cta;
  if (p.jamChance != null) $('optJam').value = p.jamChance;
  if (p.jamNeed) $('optJamNeed').value = p.jamNeed;
  if (p.specialChance != null) $('optSpecial').value = p.specialChance;
  sendOpts();
});
for (const id of ['optHead', 'optDeluxe', 'optInkSwap', 'optInkPrints', 'optFillNeed', 'optFire', 'optFireSound', 'optFaults', 'optInkInf', 'optArrange', 'optOwnAv', 'optFrames', 'optFrameName', 'optMishap', 'optMisprint', 'optVisitor', 'optVariant', 'optCool', 'optStamp', 'optNew', 'optCta', 'optJam', 'optJamNeed', 'optSpecial']) $(id).onchange = saveOpts;
let frozen = false;
$('pauseBtn').onclick = () => { frozen = !frozen; api.ctl({ type: 'pause', on: frozen }); $('pauseBtn').textContent = frozen ? 'Weiter (Spiel fortsetzen)' : 'Pause (Spiel einfrieren)'; };
$('clearQueue').onclick = () => { if (confirm('Alle wartenden Drucke aus der Warteschlange nehmen?')) api.ctl({ type: 'clearQueue' }); };
$('newStream').onclick = () => { if (confirm('Liste „schon gedruckt“ leeren? Danach kommt jeder Zuschauer wieder mit seiner ersten Nachricht dran.')) api.ctl({ type: 'newStream' }); };
$('resetToday').onclick = () => { if (confirm('Den Zähler PRINTS TODAY auf 0 setzen?')) api.ctl({ type: 'resetToday' }); };

// ================= video =================
function drawVideo(v) {
  $('videoName').textContent = v.name ? 'Video: ' + v.name : 'Kein Video gewählt – eingebautes Kaminfeuer';
  $('videoSound').checked = !!v.sound;
}
api.videoInfo().then(drawVideo);
$('videoPick').onclick = async () => drawVideo(await api.videoPick());
$('videoClear').onclick = async () => drawVideo(await api.videoClear());
$('videoSound').onchange = async () => drawVideo(await api.videoSound($('videoSound').checked));

// ================= music list =================
let music = { files: [], current: 0, mode: 'list' }, musicStarted = false;
function drawPlaylist() {
  const sel = $('trackSel'); sel.textContent = '';
  $('trackCount').textContent = music.files.length;
  sel.disabled = $('trackDel').disabled = !music.files.length;
  if (!music.files.length) { sel.add(new Option('Noch keine Musik ausgewählt', '')); return; }
  music.files.forEach((name, i) => sel.add(new Option((i + 1) + '. ' + name, i)));
  sel.value = String(Math.min(music.current, music.files.length - 1));
}
$('trackSel').onchange = () => playTrack(parseInt($('trackSel').value, 10));
$('trackDel').onclick = async () => {
  const i = parseInt($('trackSel').value, 10), wasCurrent = i === music.current;
  if (isNaN(i)) return;
  music = { ...music, ...(await api.musicRemove(i)) };
  if (music.current >= music.files.length) music.current = 0;
  drawPlaylist();
  if (wasCurrent && music.files.length) playTrack(music.current);
};
async function playTrack(i) {
  if (!music.files.length) return;
  const loop = music.mode === 'one' || music.files.length === 1;
  const r = await api.musicPlay(i, loop);
  if (r !== false) { music.current = r; drawPlaylist(); }
}
api.musicList().then(m => { music = m; $('musicMode').value = m.mode; drawPlaylist(); });
api.musicState().then(st => { $('musicVol').value = st.musicVol; $('sfxVol').value = st.sfxVol; $('videoVol').value = st.videoVol; });
$('musicBtn').onclick = async () => {
  const had = music.files.length;
  music = { ...music, ...(await api.musicAdd()), mode: $('musicMode').value };
  drawPlaylist();
  if (!had && music.files.length) playTrack(0);
};
$('musicMode').onchange = () => { music.mode = $('musicMode').value; api.saveConfig({ musicMode: music.mode }); playTrack(music.current); };
$('musicToggle').onclick = () => api.ctl({ type: 'musicToggle' });
function sendVol() { api.setVolumes({ music: parseFloat($('musicVol').value), sfx: parseFloat($('sfxVol').value), video: parseFloat($('videoVol').value) }); }
$('musicVol').oninput = sendVol; $('sfxVol').oninput = sendVol; $('videoVol').oninput = sendVol;

// ================= messages from the game window =================
let lastStatusAt = 0, lastStatus = null;
function gameReady() {   // once per start: hand over the options and start the music
  if (musicStarted) return;
  musicStarted = true;
  cfgReady.then(() => { sendOpts(); api.ctl({ type: 'layout', layout: layCur }); api.musicList().then(l => { music = l; $('musicMode').value = l.mode; drawPlaylist(); playTrack(l.current); }); });
}
const INK_COL = ['#00a5e0', '#e0167a', '#f5d000', '#bbbbbb'];
api.onCtl(m => {
  if (m.type === 'musicState') $('musicToggle').textContent = m.on ? 'Musik pausieren' : 'Musik fortsetzen';
  else if (m.type === 'musicEnded') { if (music.mode === 'list' && music.files.length) playTrack((music.current + 1) % music.files.length); }
  else if (m.type === 'cmdResult') setResult(m.id, m.status);
  else if (m.type === 'printed') { for (const id of m.ids || []) { const chip = entries.get(id); if (chip) { chip.textContent = 'gedruckt ✔'; chip.className = 'chip ok'; dropEntry(chip.parentElement, 4000); entries.delete(id); } } }
  else if (m.type === 'layoutChanged') { layCur = { ...(m.layout || {}), view: layCur.view }; api.saveConfig({ layout: layCur }); $('layInfo').textContent = 'Änderung gespeichert (noch in keinem Preset).'; }
  else if (m.type === 'ready') gameReady();
  else if (m.type === 'status') {
    lastStatusAt = Date.now(); lastStatus = m;
    if (m.ready) gameReady();
    $('meterBar').style.width = Math.round(m.level * 100) + '%';
    $('audioStatus').innerHTML = m.audio !== 'running' ? '<b style="color:var(--bad)">Ton-System: ' + esc(m.audio) + '</b>'
      : m.level > 0.003 ? '<b class="live">&#9679;</b> Ton wird ausgegeben' : 'Still (Musik pausiert, keine Musik gewählt oder Lautstärke auf 0)';
    if (!!m.paused !== frozen) { frozen = !!m.paused; $('pauseBtn').textContent = frozen ? 'Weiter (Spiel fortsetzen)' : 'Pause (Spiel einfrieren)'; }
    const q = m.queue || {}, waiting = (q.gifts || 0) + (q.fresh || 0) + (q.again || 0);
    $('cntQueue').textContent = waiting; $('cntPrinted').textContent = m.printed || 0;
    $('printStatus').textContent = m.paused ? 'Eingefroren. Nachrichten aus dem Chat zählen solange nicht.'
      : m.jam ? (m.jam.kind === 'ink' ? 'TINTE LEER: ' : 'PAPIERSTAU: ') + m.jam.have + ' von ' + m.jam.need + ' ' + m.jam.say
      : 'Tempo ×' + m.speed.toFixed(1) + ' · ' + waiting + ' warten (' + (q.gifts || 0) + ' Geschenk, ' + (q.fresh || 0) + ' neu, ' + (q.again || 0) + ' schon gedruckt) · Seite ' + Math.min(4, m.used) + '/4 · heute ' + m.today + ' Drucke · ' + (m.ms || 0).toFixed(1) + ' ms pro Bild';
    $('inkRow').innerHTML = (m.ink || []).map((v, i) => '<div title="Tinte"><i style="width:' + Math.round(v * 100) + '%;background:' + INK_COL[i] + '"></i></div>').join('');
  }
});
setInterval(() => { if (Date.now() - lastStatusAt > 2000) $('audioStatus').textContent = 'Keine Daten vom Spielfenster'; }, 1000);

// ================= demo =================
const DEMO_USERS = ['Mia', 'Leon', 'Sofia', 'Noah', 'Emma', 'Lukas', 'Aylin', 'Mateo', 'Yuki', 'Omar', 'Chloe', 'Ivan', 'Zara', 'Diego', 'Hana', 'Tom',
  'Lena_x', 'PrinceAli', 'sunny.day', 'Jonas2009', 'Marie Claire', 'kpop_luvr', 'TheRealMax', 'Nina ✨', 'gamer_tim', 'Anastasia', 'Ben', 'Lucía', 'Felix', 'Amira'];
const DEMO_TEXT = ['hi', 'Hallo!', 'print me pls', 'wow', '\u{1F525}\u{1F525}', 'hello from Spain', 'me next!', 'so cool', 'lol', 'nice printer', '❤️'];
let demoTimer = null, demoBag = [];
function demoTick() {
  if (lastStatus && lastStatus.jam) {
    const u = DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)];
    sendToGame(u, lastStatus.jam.say || 'FIX', 'test');
  } else {
    if (!demoBag.length) { demoBag = DEMO_USERS.slice(); for (let i = demoBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [demoBag[i], demoBag[j]] = [demoBag[j], demoBag[i]]; } }
    const u = Math.random() < 0.8 ? demoBag.pop() : DEMO_USERS[Math.floor(Math.random() * DEMO_USERS.length)];
    sendToGame(u, DEMO_TEXT[Math.floor(Math.random() * DEMO_TEXT.length)], 'test');
    if (Math.random() < 0.25) api.ctl({ type: 'testLikes', count: 5 + Math.floor(Math.random() * 15) });
  }
  const jamFast = lastStatus && lastStatus.jam ? 0.25 : 1;
  demoTimer = setTimeout(demoTick, parseFloat($('demoSpeed').value) * 1000 * (0.6 + Math.random() * 0.8) * jamFast);
}
$('demoBtn').onclick = () => {
  if (demoTimer) { clearTimeout(demoTimer); demoTimer = null; $('demoBtn').textContent = 'Demo starten'; }
  else { $('demoBtn').textContent = 'Demo stoppen'; demoTick(); }
};
$('demoSpeed').oninput = () => { $('demoLbl').textContent = parseFloat($('demoSpeed').value).toFixed(1); };

// ================= statistics =================
const pad = n => String(n).padStart(2, '0');
const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
let calMonth = new Date(); calMonth.setDate(1);
let selDay = keyOf(new Date()), days = {}, showSessions = false;
const fmt = n => Math.round(n).toLocaleString('de-DE');
const money = diamonds => (diamonds * (parseFloat($('rate').value) || 0)).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + $('currency').value;
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600); return (h ? h + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); };
function showView(stats) {
  $('tabChat').classList.toggle('on', !stats); $('tabStats').classList.toggle('on', stats);
  $('chatView').classList.toggle('on', !stats); $('statsView').classList.toggle('on', stats);
  $('clearLog').style.display = stats ? 'none' : '';
  if (stats) refreshStats();
}
$('tabChat').onclick = () => showView(false);
$('tabStats').onclick = () => showView(true);
$('calPrev').onclick = () => { calMonth.setMonth(calMonth.getMonth() - 1); drawCalendar(); };
$('calNext').onclick = () => { calMonth.setMonth(calMonth.getMonth() + 1); drawCalendar(); };
$('openFolder').onclick = () => api.statsOpenFolder();
$('toggleSessions').onclick = () => {
  showSessions = !showSessions;
  $('sessionTable').style.display = showSessions ? '' : 'none';
  $('toggleSessions').textContent = showSessions ? 'Streams ausblenden' : 'Einzelne Streams anzeigen';
};
for (const id of ['rate', 'currency']) $(id).onchange = () => { api.saveConfig({ diamondRate: parseFloat($('rate').value) || 0, currency: $('currency').value }); drawDay(); };
cfgReady.then(c => { if (c.diamondRate != null) $('rate').value = c.diamondRate; if (c.currency) $('currency').value = c.currency; });
async function refreshStats() { days = await api.statsDays(); drawCalendar(); drawDay(); }
function drawCalendar() {
  $('calTitle').textContent = calMonth.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const grid = $('calGrid'); grid.textContent = '';
  for (const w of ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']) { const e = document.createElement('div'); e.className = 'wd'; e.textContent = w; grid.appendChild(e); }
  const first = (calMonth.getDay() + 6) % 7, n = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate(), today = keyOf(new Date());
  for (let i = 0; i < first; i++) grid.appendChild(document.createElement('div'));
  for (let d = 1; d <= n; d++) {
    const key = calMonth.getFullYear() + '-' + pad(calMonth.getMonth() + 1) + '-' + pad(d), info = days[key];
    const e = document.createElement('div');
    e.className = 'd' + (info ? ' has' : '') + (key === selDay ? ' sel' : '') + (key === today ? ' today' : '');
    e.innerHTML = d + '<small>' + (info && info.diamonds ? fmt(info.diamonds) : '') + '</small>';
    if (info) e.onclick = () => { selDay = key; drawCalendar(); drawDay(); };
    grid.appendChild(e);
  }
}
async function drawDay() {
  const dayData = await api.statsDay(selDay);
  const [y, mo, d] = selDay.split('-').map(Number);
  $('dayTitle').textContent = new Date(y, mo - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const sessions = (dayData && dayData.sessions) || [];
  const byGift = new Map(), byUser = new Map();
  let diamonds = 0, gifts = 0, testGifts = 0, peak = 0, prints = 0;
  for (const s of sessions) {
    peak = Math.max(peak, s.viewersPeak || 0); if (!s.unsaved) prints += s.prints || 0;
    for (const g of s.gifts) {
      if (g.test) { testGifts += g.count; continue; }
      const v = g.diamonds * g.count; diamonds += v; gifts += g.count;
      const a = byGift.get(g.gift) || { count: 0, diamonds: 0 }; a.count += g.count; a.diamonds += v; byGift.set(g.gift, a);
      const b = byUser.get(g.uid) || { name: g.user, count: 0, diamonds: 0 }; b.count += g.count; b.diamonds += v; b.name = g.user; byUser.set(g.uid, b);
    }
  }
  const card = (n, t) => '<div class="stat"><div class="n">' + n + '</div><div class="t">' + t + '</div></div>';
  $('daySum').innerHTML = card(fmt(gifts), 'Geschenke') + card(fmt(diamonds), 'Diamanten') + card(money(diamonds), 'Geschätzter Wert')
    + card(fmt(sessions.filter(s => !s.unsaved).length), 'Streams' + (sessions.some(s => s.unsaved) ? ' (+ Test)' : '')) + card(fmt(peak), 'Höchste Zuschauerzahl') + card(fmt(prints), 'Drucke im LIVE');
  const table = (head, rows, empty) => rows.length ? '<table><tr>' + head.map(h => '<th' + (h[1] ? ' class="r"' : '') + '>' + h[0] + '</th>').join('') + '</tr>'
    + rows.map(r => '<tr>' + r.map((c, i) => '<td' + (head[i][1] ? ' class="r"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</table>' : '<div class="empty">' + empty + '</div>';
  $('giftTable').innerHTML = table([['Geschenk'], ['Anzahl', 1], ['Diamanten', 1], ['Wert', 1]],
    [...byGift].sort((a, b) => b[1].diamonds - a[1].diamonds).map(([name, a]) => [esc(name), fmt(a.count), fmt(a.diamonds), money(a.diamonds)]),
    'An diesem Tag gab es keine echten Geschenke.' + (testGifts ? ' (' + testGifts + ' Test-Geschenke werden nicht mitgerechnet und nicht gespeichert.)' : ''));
  $('giverTable').innerHTML = table([['Zuschauer'], ['Geschenke', 1], ['Diamanten', 1], ['Wert', 1]],
    [...byUser.values()].sort((a, b) => b.diamonds - a.diamonds).map(a => [esc(a.name), fmt(a.count), fmt(a.diamonds), money(a.diamonds)]),
    'Niemand hat an diesem Tag geschenkt.');
  const time = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  $('sessionTable').innerHTML = table([['Start'], ['Art'], ['Dauer', 1], ['Zuschauer Spitze', 1], ['Zuschauer Schnitt', 1], ['Drucke', 1], ['Ganzseiten', 1], ['Nachrichten', 1], ['Likes', 1], ['Follows', 1], ['Diamanten', 1]],
    sessions.map(s => [time(s.start), s.unsaved ? '<span class="chip warn">Test, nicht gespeichert</span>' : '<span class="chip ok">LIVE</span>', mmss(s.lengthSec || 0), fmt(s.viewersPeak || 0), fmt(s.viewersAvg || 0), fmt(s.prints || 0), fmt(s.giftPrints || 0), fmt(s.messages || 0), fmt(s.likes || 0), fmt(s.follows || 0),
      fmt(s.gifts.reduce((a, g) => a + (g.test ? 0 : g.diamonds * g.count), 0))]),
    'Für diesen Tag sind keine Streams gespeichert.');
}

// ================= placement of the overlays (presets) =================
let layEditing = false, layCur = {}, layPresets = [];
function layOn(on) { layEditing = on; $('layBtn').textContent = on ? 'Fertig' : 'Verschieben starten'; api.ctl({ type: 'layoutEdit', on }); }
$('layBtn').onclick = () => layOn(!layEditing);
function useLayout(l, info) { layCur = JSON.parse(JSON.stringify(l || {})); if (typeof drawView === 'function') setTimeout(drawView); api.saveConfig({ layout: layCur }); api.ctl({ type: 'layout', layout: layCur }); $('layInfo').textContent = info; }
$('layReset').onclick = () => { if (confirm('Alle Einblendungen an ihre ursprüngliche Stelle und Größe zurücksetzen?')) useLayout({}, 'Alles zurückgesetzt.'); };
function drawPresets() {
  const box = $('layPresets'); box.textContent = '';
  for (let i = 0; i < 5; i++) {
    const p = layPresets[i];
    const row = document.createElement('div'); row.className = 'row'; row.style.marginTop = '6px';
    row.innerHTML = '<input type="text"><button class="sec" style="margin:0">Speichern</button><button class="sec" style="margin:0">Laden</button>';
    const [name, save, load] = row.children;
    name.value = p ? p.name : ''; name.placeholder = 'Preset ' + (i + 1) + (p ? '' : ' (leer)'); name.style.flex = '1';
    load.disabled = !p;
    save.onclick = () => {
      if (p && !confirm('Preset „' + p.name + '“ mit der jetzigen Anordnung überschreiben?')) return;
      layPresets[i] = { name: name.value.trim() || 'Preset ' + (i + 1), layout: JSON.parse(JSON.stringify(layCur)), saved: new Date().toISOString() };
      api.saveConfig({ layoutPresets: layPresets }); drawPresets(); $('layInfo').textContent = 'Gespeichert als „' + layPresets[i].name + '“.';
    };
    load.onclick = () => useLayout(p.layout, '„' + p.name + '“ geladen.');
    name.onchange = () => { if (layPresets[i]) { layPresets[i].name = name.value.trim() || layPresets[i].name; api.saveConfig({ layoutPresets: layPresets }); } };
    box.appendChild(row);
  }
}
// whole picture: moved and zoomed with the camera, saved with the layout (and in the presets)
function drawView() {
  const v = layCur.view || { x: 0, y: 0, zoom: 1 };
  $('viewX').value = v.x || 0; $('viewY').value = v.y || 0; $('viewZ').value = Math.round((v.zoom || 1) * 100);
  $('viewXLbl').textContent = v.x || 0; $('viewYLbl').textContent = v.y || 0; $('viewZLbl').textContent = Math.round((v.zoom || 1) * 100);
}
function viewInput(save) {
  layCur.view = { x: +$('viewX').value, y: +$('viewY').value, zoom: +$('viewZ').value / 100 };
  drawView(); api.ctl({ type: 'layout', layout: layCur }); if (save) api.saveConfig({ layout: layCur });
}
for (const id of ['viewX', 'viewY', 'viewZ']) { $(id).oninput = () => viewInput(false); $(id).onchange = () => viewInput(true); }
$('viewReset').onclick = () => { layCur.view = { x: 0, y: 0, zoom: 1 }; drawView(); viewInput(true); };
// own profile pictures
const ownShow = l => { $('ownInfo').textContent = l.length ? l.length + ' Bild' + (l.length > 1 ? 'er' : '') + ' im Programm: ' + l.slice(0, 6).join(', ') + (l.length > 6 ? ' …' : '') : 'Noch keine eigenen Bilder. Jeder Test-Zuschauer bekommt fest eines davon (nach Name).'; };
api.ownList().then(ownShow);
$('ownAdd').onclick = () => api.ownAdd().then(ownShow);
$('ownOpen').onclick = () => api.ownOpen();
$('ownClear').onclick = () => { if (confirm('Alle eigenen Profilbilder aus dem Programm entfernen? (Die Originale auf der Festplatte bleiben.)')) api.ownClear().then(ownShow); };
cfgReady.then(c => { layCur = c.layout || {}; drawView(); layPresets = Array.isArray(c.layoutPresets) ? c.layoutPresets : []; drawPresets(); });


// ---------------- own frames: list and editor ----------------
let frCur = null, frM = null, frImg = null, frDrag = false;
function frShow(l) {
  const box = $('frList'); box.innerHTML = '';
  if (!l.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Noch keine Rahmen.'; box.appendChild(p); return; }
  for (const f of l) {
    const row = document.createElement('div'); row.className = 'row'; row.style.alignItems = 'center';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = f.use !== false; cb.title = 'Im Spiel verwenden';
    cb.onchange = () => api.framesMeta(f.name, { cut: f.cut || null, size: f.size || 1, use: cb.checked }).then(frShow);
    const nm = document.createElement('span'); nm.style.flex = '1'; nm.style.overflow = 'hidden'; nm.style.textOverflow = 'ellipsis';
    nm.textContent = f.name + (f.cut ? '  (mit Ausschnitt)' : '  (ganzes Bild)');
    const ed = document.createElement('button'); ed.className = 'sec'; ed.textContent = 'Bearbeiten'; ed.onclick = () => frOpen(f);
    const rm = document.createElement('button'); rm.className = 'sec'; rm.textContent = 'Entfernen';
    rm.onclick = () => { if (confirm('Rahmen „' + f.name + '“ aus dem Programm entfernen? (Das Original bleibt.)')) api.framesRemove(f.name).then(frShow); };
    row.append(cb, nm, ed, rm); box.appendChild(row);
  }
}
api.framesList().then(frShow);
$('frAdd').onclick = () => api.framesAdd().then(frShow);
$('frOpen').onclick = () => api.framesOpen();
function frDraw() {
  if (!frImg) return;
  const cv = $('frCv'), k = cv.getContext('2d');
  k.fillStyle = '#fff'; k.fillRect(0, 0, cv.width, cv.height);
  k.fillStyle = '#e6e6e6'; for (let y = 0; y < cv.height; y += 24) for (let x = (y / 24 % 2) * 24; x < cv.width; x += 48) k.fillRect(x, y, 24, 24);
  k.drawImage(frImg, 0, 0, cv.width, cv.height);
  if ($('frCut').checked && frM.cut) {
    const x = frM.cut.x * cv.width, y = frM.cut.y * cv.height, r = frM.cut.r * cv.width;
    k.save(); k.beginPath(); k.arc(x, y, r, 0, Math.PI * 2); k.fillStyle = 'rgba(40,170,110,0.35)'; k.fill();
    k.lineWidth = 3; k.strokeStyle = '#e0143c'; k.stroke();
    k.font = '600 ' + Math.max(12, r * 0.28) + 'px sans-serif'; k.fillStyle = '#064'; k.textAlign = 'center'; k.fillText('Profilbild', x, y + 4); k.restore();
  }
  $('frRLbl').textContent = Math.round((frM.cut ? frM.cut.r : 0.25) * 1000) / 10; $('frSLbl').textContent = $('frS').value;
}
async function frOpen(f) {
  const r = await api.framesGet(f.name); if (!r) return;
  frCur = f; frM = { cut: f.cut ? { ...f.cut } : { x: 0.5, y: 0.5, r: 0.25 } };
  const url = URL.createObjectURL(new Blob([r.data], { type: r.type })), img = new Image();
  img.onload = () => {
    frImg = img; const cv = $('frCv'), sc = Math.min(1, 900 / img.naturalWidth); cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
    $('frEdTitle').textContent = f.name; $('frCut').checked = !!f.cut; $('frR').value = Math.round(frM.cut.r * 1000) / 10; $('frS').value = Math.round((f.size || 1) * 100);
    $('frEd').style.display = 'block'; frDraw();
  };
  img.src = url;
}
const frPos = e => { const cv = $('frCv'), b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; };
$('frCv').onpointerdown = e => { if (!$('frCut').checked) return; frDrag = true; $('frCv').setPointerCapture(e.pointerId); const p = frPos(e); frM.cut.x = p[0]; frM.cut.y = p[1]; frDraw(); };
$('frCv').onpointermove = e => { if (!frDrag) return; const p = frPos(e); frM.cut.x = p[0]; frM.cut.y = p[1]; frDraw(); };
$('frCv').onpointerup = () => { frDrag = false; };
$('frCv').onwheel = e => { if (!$('frCut').checked) return; e.preventDefault(); frM.cut.r = Math.max(0.05, Math.min(0.6, frM.cut.r * (e.deltaY < 0 ? 1.04 : 0.96))); $('frR').value = Math.round(frM.cut.r * 1000) / 10; frDraw(); };
$('frR').oninput = () => { frM.cut.r = +$('frR').value / 100; frDraw(); };
$('frS').oninput = frDraw; $('frCut').onchange = frDraw;
$('frCancel').onclick = () => { $('frEd').style.display = 'none'; };
$('frSave').onclick = () => api.framesMeta(frCur.name, { cut: $('frCut').checked ? frM.cut : null, size: +$('frS').value / 100, use: frCur.use !== false }).then(l => { frShow(l); $('frEd').style.display = 'none'; });

api.onWarn(t => alert(t));
