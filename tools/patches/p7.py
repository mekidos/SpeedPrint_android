def patch(p, pairs):
    s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1, (p,a[:70], s.count(a))
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
patch('src/hud.js',[
 ("  .lay-on .jam { display:block; }",
  """  .lay-on .jam { display:block; }
  .ink { position:absolute; left:3.5%; top:20.5%; display:flex; gap:0.9vw; align-items:flex-end; padding:1vw 1.3vw 0.8vw; border-radius:1.2vw; background:rgba(18,12,8,.6); box-shadow:0 0.5vw 1.2vw rgba(0,0,0,.45); }
  .ink div { width:2.3vw; height:7vw; border-radius:0.6vw; background:rgba(255,255,255,.14); position:relative; overflow:hidden; border:0.22vw solid rgba(255,255,255,.55); }
  .ink div i { position:absolute; left:0; right:0; bottom:0; height:100%; transition:height .4s; }
  .ink span { font:800 1.5vw/1 "Segoe UI", sans-serif; color:#fff; letter-spacing:.12em; writing-mode:vertical-rl; transform:rotate(180deg); opacity:.85; }
  .ink.low div { animation: blink .7s steps(2) infinite; border-color:#ff5a4a; }"""),
 ("""    <div class="jam"><div><b>PAPER JAM</b><p>Type <em>FIX</em> to help!</p><div class="bar"><i></i></div></div></div>""",
  """    <div class="ink"><span>INK</span><div><i style="background:#00a5e0"></i></div><div><i style="background:#e0167a"></i></div><div><i style="background:#f5d000"></i></div><div><i style="background:#3a3a3a"></i></div></div>
    <div class="jam"><div><b>PAPER JAM</b><p>Type <em>FIX</em> to help!</p><div class="bar"><i></i></div></div></div>"""),
 ("""    jam(on, have = 0, need = 5) {
      q('.jam').classList.toggle('on', !!on);
      q('.jam .bar i').style.width = Math.round(100 * Math.min(1, have / need)) + '%';
      q('.jam p').innerHTML = on && have ? `Type <em>FIX</em> to help! &nbsp;${have}/${need}` : 'Type <em>FIX</em> to help!';
    },""",
  """    /** a = { title, say, have, need } or null: the big warning (paper jam, ink empty) */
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
    },"""),
])
patch('src/layout.js',[
 ("  ['today', '.today', 'PRINTS TODAY', 'play'],","  ['today', '.today', 'PRINTS TODAY', 'play'],\n  ['ink', '.ink', 'Tinten-Anzeige', 'play'],"),
 ("  ['jam', '.jam', 'Papierstau-Hinweis', 'play'],","  ['jam', '.jam', 'Warnung (Papierstau, Tinte leer)', 'play'],"),
])
print('ok')
