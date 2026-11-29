// Everything drawn above the 3D picture: speed gauge, "PRINTS TODAY" display, the NEXT queue, the call to
// action, the paper jam warning and short banners. All can be moved in the settings window (layout.js).

const CSS = `
  #hud { --u: 1vw; }
  .vign { position:absolute; inset:0; background:radial-gradient(ellipse 85% 70% at 50% 46%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.42) 100%); }
  .tacho { position:absolute; right:3.5%; top:9.2%; width:24vw; filter:drop-shadow(0 0.6vw 1vw rgba(0,0,0,.55)); }
  .tacho svg { width:100%; display:block; }
  .tacho .lbl { position:absolute; left:0; right:0; bottom:4%; text-align:center; font:900 3.4vw/1 "Segoe UI", sans-serif; letter-spacing:.06em; color:#fff; text-shadow:0 0 1vw rgba(255,120,40,.6); }
  .tacho .lbl small { display:block; font:700 1.9vw/1.2 "Segoe UI", sans-serif; letter-spacing:.2em; color:#ffcf8a; }
  .tacho.hot .lbl { color:#ffe0a0; text-shadow:0 0 1.4vw #ff6a00, 0 0 3vw #ff3d00; }
  .today { position:absolute; left:3.5%; top:9.6%; padding:1.3vw 2.2vw 1.1vw; border-radius:1.4vw; background:linear-gradient(#0d1a12, #07110b); border:0.35vw solid #2b2f2c;
    box-shadow:inset 0 0 1.4vw rgba(0,0,0,.9), 0 0.6vw 1.4vw rgba(0,0,0,.5); font:700 2vw/1 Consolas, "Courier New", monospace; color:#7dffa8; text-shadow:0 0 0.8vw rgba(80,255,140,.75); letter-spacing:.12em; }
  .today b { display:block; font-size:5.4vw; margin-top:0.8vw; letter-spacing:.08em; }
  .today.bump b { animation: bump .5s ease-out; }
  @keyframes bump { 0% { transform:scale(1.25); color:#fff; } 100% { transform:scale(1); } }
  .next { position:absolute; left:3%; right:3%; top:0.7%; display:flex; align-items:center; gap:1.6vw; padding:1.2vw 2vw; border-radius:5vw; background:rgba(18,12,8,.62); backdrop-filter:blur(0.6vw); box-shadow:0 0.8vw 2vw rgba(0,0,0,.45); }
  .next > span { font:900 3vw/1 "Segoe UI", sans-serif; color:#ffd27a; letter-spacing:.1em; padding-right:0.6vw; }
  .next .q { display:flex; gap:1.6vw; flex:1; overflow:hidden; }
  .next .q div { width:9.4vw; flex:none; text-align:center; animation: qin .4s ease-out; }
  .next .q img { width:8.4vw; height:8.4vw; border-radius:50%; object-fit:cover; border:0.45vw solid #fff; display:block; margin:0 auto; background:#555; }
  .next .q div.gift img { border-color:#ffcf33; box-shadow:0 0 1.4vw #ffb300; }
  .next .q div.old img { border-color:#9a9a9a; opacity:.85; }
  .next .q i { display:block; font:600 1.75vw/1.2 "Segoe UI", sans-serif; color:#fff; font-style:normal; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:0.4vw; }
  .next .more { font:800 2.6vw/1 "Segoe UI", sans-serif; color:#ffd27a; }
  .next.empty .q::after { content:"waiting for your message…"; font:italic 600 2.4vw/8.4vw "Segoe UI", sans-serif; color:#ffffffaa; }
  @keyframes qin { from { transform:translateY(2vw) scale(.6); opacity:0; } }
  .cta { position:absolute; left:0; right:0; bottom:15.6%; text-align:center; font:900 4.1vw/1 "Segoe UI", sans-serif; color:#fff; letter-spacing:.04em; text-shadow:0 0.3vw 1.2vw rgba(0,0,0,.85), 0 0 2vw rgba(255,140,40,.35); }
  .cta em { color:#ffcf6a; font-style:normal; }
  .jam { position:absolute; left:6%; right:6%; top:34%; padding:2.6vw 3vw; border-radius:2vw; text-align:center; background:repeating-linear-gradient(45deg, #ffcc00 0 3vw, #1a1a1a 3vw 6vw); box-shadow:0 1vw 3vw rgba(0,0,0,.6); display:none; }
  .jam > div { background:#1a1a1a; border-radius:1.2vw; padding:2.2vw 2vw; }
  .jam b { display:block; font:900 7vw/1 "Segoe UI", sans-serif; color:#ffcc00; letter-spacing:.06em; animation: blink .8s steps(2) infinite; }
  .jam p { margin:1.6vw 0 0; font:800 3.6vw/1.2 "Segoe UI", sans-serif; color:#fff; }
  .jam p em { color:#ffcc00; font-style:normal; }
  .jam .bar { height:1.6vw; margin-top:1.8vw; border-radius:1vw; background:#444; overflow:hidden; }
  .jam .bar i { display:block; height:100%; width:0; background:linear-gradient(90deg, #ffcc00, #7dff7a); transition:width .3s; }
  .jam.on { display:block; animation: pop .35s ease-out; }
  @keyframes blink { 50% { opacity:.35; } }
  @keyframes pop { from { transform:scale(.6); opacity:0; } }
  .toast { position:absolute; left:8%; right:8%; top:24%; display:flex; justify-content:center; }
  .toast > div { display:flex; align-items:center; gap:2vw; padding:1.6vw 3vw 1.6vw 1.6vw; border-radius:6vw; background:linear-gradient(90deg, rgba(120,20,40,.92), rgba(70,10,30,.92)); box-shadow:0 1vw 3vw rgba(0,0,0,.5); color:#fff; animation: tin .45s cubic-bezier(.2,1.6,.4,1); }
  .toast > div.gold { background:linear-gradient(90deg, #8a5a00, #d6a12a, #8a5a00); }
  .toast > div.out { animation: tout .4s ease-in forwards; }
  .toast img { width:9vw; height:9vw; border-radius:50%; border:0.4vw solid #fff; object-fit:cover; }
  .toast small { display:block; font:800 2.1vw/1.1 "Segoe UI", sans-serif; letter-spacing:.14em; color:#ffd2dc; }
  .toast b { display:block; font:900 3.8vw/1.15 "Segoe UI", sans-serif; }
  @keyframes tin { from { transform:translateY(-3vw) scale(.7); opacity:0; } }
  @keyframes tout { to { transform:translateY(-2vw); opacity:0; } }
  .lay-on .jam { display:block; }
  .ink { position:absolute; left:33%; top:9.9%; display:flex; gap:0.9vw; align-items:flex-end; padding:1vw 1.3vw 0.8vw; border-radius:1.2vw; background:rgba(18,12,8,.6); box-shadow:0 0.5vw 1.2vw rgba(0,0,0,.45); }
  .ink div { width:2.3vw; height:7vw; border-radius:0.6vw; background:rgba(255,255,255,.14); position:relative; overflow:hidden; border:0.22vw solid rgba(255,255,255,.55); }
  .ink div i { position:absolute; left:0; right:0; bottom:0; height:100%; transition:height .4s; }
  .ink span { font:800 1.5vw/1 "Segoe UI", sans-serif; color:#fff; letter-spacing:.12em; writing-mode:vertical-rl; transform:rotate(180deg); opacity:.85; }
  .ink.low div { animation: blink .7s steps(2) infinite; border-color:#ff5a4a; }
`;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function gaugeSvg() {
  // half circle from x1 (left) to x3 (right)
  let ticks = '';
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI + Math.PI * i / 20, big = i % 5 === 0, r1 = big ? 70 : 76, r2 = 84;
    ticks += `<line x1="${100 + r1 * Math.cos(a)}" y1="${100 + r1 * Math.sin(a)}" x2="${100 + r2 * Math.cos(a)}" y2="${100 + r2 * Math.sin(a)}" stroke="${i > 15 ? '#ff5a3a' : '#e8e2d8'}" stroke-width="${big ? 3.2 : 1.6}"/>`;
  }
  const lab = [['x1', 0], ['x1.5', 5], ['x2', 10], ['x2.5', 15], ['x3', 20]].map(([t, i]) => { const a = Math.PI + Math.PI * i / 20; return `<text x="${100 + 56 * Math.cos(a)}" y="${100 + 56 * Math.sin(a) + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#cfc6b8" font-family="Segoe UI">${t.replace('x', '×')}</text>`; }).join('');
  return `<svg viewBox="0 0 200 128">
    <defs><radialGradient id="gface" cx="50%" cy="80%" r="75%"><stop offset="0" stop-color="#2c2620"/><stop offset="1" stop-color="#0f0c0a"/></radialGradient>
      <linearGradient id="gring" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9ecef"/><stop offset=".5" stop-color="#8d939b"/><stop offset="1" stop-color="#3a3e44"/></linearGradient>
      <linearGradient id="garc" x1="0" x2="1"><stop offset="0" stop-color="#3bd16f"/><stop offset=".55" stop-color="#ffc533"/><stop offset="1" stop-color="#ff3d2e"/></linearGradient></defs>
    <path d="M6 104 A94 94 0 0 1 194 104 L194 124 L6 124 Z" fill="url(#gring)"/>
    <path d="M12 104 A88 88 0 0 1 188 104 L188 120 L12 120 Z" fill="url(#gface)"/>
    <path class="arc" d="M24 100 A76 76 0 0 1 176 100" fill="none" stroke="url(#garc)" stroke-width="5" stroke-linecap="round" stroke-dasharray="239" stroke-dashoffset="239" opacity=".9"/>
    ${ticks}${lab}
    <g class="needle" style="transform-origin:100px 100px"><path d="M97 100 L100 26 L103 100 Z" fill="#ff4a2a"/><circle cx="100" cy="100" r="8" fill="#222" stroke="#bbb" stroke-width="2"/></g>
  </svg>`;
}

export function createHud(root) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  root.innerHTML = `<div class="vign"></div>
    <div class="today"><span>PRINTS TODAY</span><b>0</b></div>
    <div class="tacho">${gaugeSvg()}<div class="lbl">SPEED <span>×1.0</span><small>LIKE TO SPEED UP</small></div></div>
    <div class="next empty"><span>NEXT</span><div class="q"></div><b class="more"></b></div>
    <div class="cta">TYPE IN CHAT → <em>GET PRINTED!</em></div>
    <div class="ink"><span>INK</span><div><i style="background:#00a5e0"></i></div><div><i style="background:#e0167a"></i></div><div><i style="background:#f5d000"></i></div><div><i style="background:#3a3a3a"></i></div></div>
    <div class="jam"><div><b>PAPER JAM</b><p>Type <em>FIX</em> to help!</p><div class="bar"><i></i></div></div></div>
    <div class="toast"></div>`;
  const q = s => root.querySelector(s);
  const needle = q('.needle'), arc = q('.arc'), spLbl = q('.tacho .lbl span'), tacho = q('.tacho');
  let shownSpeed = 1;
  return {
    setSpeed(v) {     // 1..3
      shownSpeed += (v - shownSpeed) * 0.15;
      const f = (shownSpeed - 1) / 2, wob = f > 0.85 ? (Math.random() - 0.5) * 2.5 : 0;
      needle.style.transform = `rotate(${-90 + 180 * f + wob}deg)`;
      arc.style.strokeDashoffset = String(239 * (1 - f));
      spLbl.textContent = '×' + shownSpeed.toFixed(1);
      tacho.classList.toggle('hot', f > 0.75);
    },
    setToday(n) { const b = q('.today b'); if (b.textContent !== String(n)) { b.textContent = n; q('.today').classList.remove('bump'); void q('.today').offsetWidth; q('.today').classList.add('bump'); } },
    /** list: [{ name, img (url), gift, old }] */
    setNext(list) {
      const box = q('.next .q'), shown = list.slice(0, 5);
      const key = shown.map(e => e.key).join('|');
      if (box.dataset.key === key) return;
      box.dataset.key = key; box.textContent = '';
      for (const e of shown) {
        const d = document.createElement('div'); d.className = (e.gift ? 'gift' : '') + (e.old ? ' old' : '');
        d.innerHTML = '<img><i></i>'; d.firstChild.src = e.img || ''; d.lastChild.textContent = (e.gift ? '\u{1F381} ' : '') + e.name;
        box.appendChild(d);
      }
      q('.next .more').textContent = list.length > 5 ? '+' + (list.length - 5) : '';
      q('.next').classList.toggle('empty', !list.length);
    },
    /** a = { title, say, have, need } or null: the big warning (paper jam, ink empty) */
    alert(a) {
      q('.jam').classList.toggle('on', !!a);
      if (!a) return;
      q('.jam b').textContent = a.title;
      q('.jam .bar i').style.width = Math.round(100 * Math.min(1, a.have / a.need)) + '%';
      q('.jam p').innerHTML = `Type <em>${a.say}</em> to help!` + (a.have ? ` &nbsp;${a.have}/${a.need}` : '');
    },
    setInk(levels) {
      const bars = root.querySelectorAll('.ink div i');
      levels.forEach((v, i) => { if (bars[i]) bars[i].style.height = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; });
      q('.ink').classList.toggle('low', Math.min(...levels) < 0.15);
    },
    toast({ small, text, img, gold, ms = 3200 }) {
      const box = q('.toast'); box.textContent = '';
      const d = document.createElement('div'); if (gold) d.className = 'gold';
      d.innerHTML = (img ? '<img>' : '') + `<div><small>${esc(small || '')}</small><b>${esc(text || '')}</b></div>`;
      if (img) d.firstChild.src = img;
      box.appendChild(d);
      setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 420); }, ms);
    },
    /** while moving things: show samples of the items that are normally hidden */
    samples(on) {
      q('.jam').classList.toggle('lay-sample', on);
      const box = q('.toast');
      if (on && !box.firstChild) { box.innerHTML = '<div class="lay-sample"><div><small>THANK YOU</small><b>Example banner</b></div></div>'; }
      if (!on) box.querySelectorAll('.lay-sample').forEach(e => e.remove());
    }
  };
}
