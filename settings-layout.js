(() => {
  const left = document.getElementById('left'), right = document.getElementById('right');
  const tabsBar = document.createElement('nav'), grid = document.createElement('main');
  tabsBar.id = 'settingsTabs'; tabsBar.setAttribute('aria-label', 'Einstellungs-Tabs'); grid.id = 'settingsGrid';
  document.body.insertBefore(tabsBar, left); document.body.insertBefore(grid, left);
  const blocks = new Map();
  for (const section of [...left.querySelectorAll(':scope > .panel')]) {
    const id = section.dataset.id, title = section.querySelector('header h2').textContent;
    const body = section.querySelector(':scope > .body');
    const block = document.createElement('section'); block.className = 'settingsBlock'; block.dataset.block = id;
    blocks.set(id, {block, body, title, closed:section.classList.contains('closed')});
  }
  for (const [id, title, node] of [['status','Live-Status', right.querySelector(':scope > .card')], ['activity','Chat-Protokoll und Statistik', document.getElementById('viewCard')]]) {
    const block = document.createElement('section'), body = document.createElement('div');
    block.className = 'settingsBlock'; block.dataset.block = id; body.appendChild(node);
    blocks.set(id, {block, body, title, closed:false});
  }
  const store=document.createElement('div'); store.hidden=true; document.body.appendChild(store);
  for (const item of blocks.values()) { item.block.appendChild(item.body); store.appendChild(item.block); }
  let state, active, dragging = null;
  const defaults = () => ({ tabs:[{id:'start',name:'Start',blocks:['chat','printer','status','activity']},{id:'test',name:'Test und Bots',blocks:['test']},{id:'media',name:'Ton und Video',blocks:['video','audio']},{id:'layout',name:'Ansicht',blocks:['layout']},{id:'custom',name:'1',blocks:[]}], options:{}, active:'start' });
  function save() { state.active = active; api.saveConfig({settingsWorkspace: state}); }
  function button(text,title,fn) { const b=document.createElement('button'); b.type='button'; b.textContent=text; b.title=title; b.setAttribute('aria-label',title); b.onclick=e=>{e.stopPropagation(); fn(e);}; return b; }
  function editName(initial, callback) {
    const overlay=document.createElement('div'); overlay.className='nameOverlay';
    const form=document.createElement('form'); form.className='nameForm';
    const label=document.createElement('label'); label.textContent='Namen eingeben';
    const input=document.createElement('input'); input.type='text'; input.value=initial; input.maxLength=80; label.appendChild(input);
    const cancel=button('Abbrechen','Abbrechen',()=>overlay.remove());
    const accept=document.createElement('button'); accept.textContent='Speichern'; accept.type='submit';
    form.append(label,cancel,accept); overlay.appendChild(form); document.body.appendChild(overlay); input.focus();input.select();
    form.onsubmit=e=>{e.preventDefault(); const value=input.value.trim();if(value)callback(value);overlay.remove();};
    overlay.onclick=e=>{if(e.target===overlay)overlay.remove();};
    input.onkeydown=e=>{if(e.key==='Escape')overlay.remove();};
  }
  function tabs() {
    tabsBar.replaceChildren();
    state.tabs.forEach(t=>{
      const b=button(t.name,'Tab öffnen; Doppelklick zum Umbenennen',()=>{active=t.id; render(); save();});
      b.classList.toggle('active',t.id===active); b.ondblclick=()=>editName(t.name,n=>{t.name=n; tabs(); save();});
      b.draggable=true; b.ondragstart=e=>{dragging={tab:t.id};e.dataTransfer.setData('text/plain',t.id);};
      b.ondragover=e=>e.preventDefault(); b.ondrop=e=>{e.preventDefault();if(!dragging)return;
        if(dragging.block){ for(const tab of state.tabs) tab.blocks=tab.blocks.filter(x=>x!==dragging.block); t.blocks.push(dragging.block); active=t.id; }
        else if(dragging.tab && dragging.tab!==t.id){const i=state.tabs.findIndex(x=>x.id===dragging.tab), j=state.tabs.indexOf(t);state.tabs.splice(j,0,state.tabs.splice(i,1)[0]);}
        dragging=null; render();save();}; tabsBar.appendChild(b);
    });
    const add=button('+ Neuer Tab','Neuen Tab erstellen',()=>editName('Neuer Tab',n=>{const id='tab-'+Date.now();state.tabs.push({id,name:n,blocks:[]});active=id;render();save();})); add.className='addTab'; tabsBar.appendChild(add);
  }
  function move(id,delta){const t=state.tabs.find(x=>x.id===active), i=t.blocks.indexOf(id), j=i+delta;if(j<0||j>=t.blocks.length)return;[t.blocks[i],t.blocks[j]]=[t.blocks[j],t.blocks[i]];render();save();}
  function makeBlock(id) {
    const item=blocks.get(id), opt=state.options[id] || (state.options[id]={}), block=item.block;
    block.replaceChildren(); block.classList.toggle('closed',opt.closed ?? item.closed); block.classList.toggle('wide',!!opt.wide);
    const h=document.createElement('header'); h.className='settingsHeader'; h.draggable=true;
    h.ondragstart=e=>{dragging={block:id};e.dataTransfer.setData('text/plain',id);};
    const grip=document.createElement('span'); grip.textContent='⋮⋮';grip.title='Block ziehen';h.appendChild(grip);
    const title=document.createElement('h2');title.textContent=opt.title || item.title; h.appendChild(title);
    h.appendChild(button('✎','Block umbenennen',()=>editName(opt.title||item.title,n=>{opt.title=n;render();save();})));
    const zoom=document.createElement('input');zoom.type='range';zoom.min=10;zoom.max=22;zoom.value=opt.size||13;zoom.title='Schriftgröße im Block';zoom.oninput=()=>{opt.size=+zoom.value;item.body.style.setProperty('--block-size',opt.size+'px');};zoom.onchange=save;h.appendChild(zoom);
    h.appendChild(button('↑','Block nach oben',()=>move(id,-1)));h.appendChild(button('↓','Block nach unten',()=>move(id,1)));
    h.appendChild(button('↔','Ganze Breite umschalten',()=>{opt.wide=!opt.wide;render();save();}));
    h.appendChild(button(block.classList.contains('closed')?'▸':'▾','Block ein- oder ausklappen',()=>{opt.closed=!block.classList.contains('closed');render();save();}));
    h.ondblclick=e=>{if(e.target===h||e.target===title){opt.closed=!block.classList.contains('closed');render();save();}};
    item.body.classList.add('settingsBody'); item.body.style.setProperty('--block-size',(opt.size||13)+'px');item.body.style.setProperty('--block-height',opt.height ? opt.height+'px':'none');
    block.append(h,item.body);
    const resize=document.createElement('div');resize.className='sizeGrip';resize.textContent='◢';resize.title='Ziehen, um die Blockhöhe anzupassen';resize.onpointerdown=e=>{e.preventDefault();const y=e.clientY, old=item.body.getBoundingClientRect().height;resize.setPointerCapture(e.pointerId);resize.onpointermove=ev=>{opt.height=Math.max(100,Math.round(old+ev.clientY-y));item.body.style.setProperty('--block-height',opt.height+'px');};resize.onpointerup=()=>{resize.onpointermove=null;save();};};resize.ondblclick=()=>{delete opt.height;item.body.style.setProperty('--block-height','none');save();};block.appendChild(resize);
    block.ondragover=e=>{if(dragging?.block && dragging.block!==id){e.preventDefault();block.classList.add('dragOver');}};block.ondragleave=()=>block.classList.remove('dragOver');
    block.ondrop=e=>{e.preventDefault();block.classList.remove('dragOver');if(!dragging?.block||dragging.block===id)return;const t=state.tabs.find(x=>x.id===active);for(const tab of state.tabs)tab.blocks=tab.blocks.filter(x=>x!==dragging.block);const i=t.blocks.indexOf(id);t.blocks.splice(i+(e.clientY>block.getBoundingClientRect().top+block.offsetHeight/2?1:0),0,dragging.block);dragging=null;render();save();};
    return block;
  }
  function render(){for(const item of blocks.values())store.appendChild(item.block); tabs(); const tab=state.tabs.find(t=>t.id===active)||state.tabs[0];active=tab.id;grid.replaceChildren(...tab.blocks.map(makeBlock)); if(!tab.blocks.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='Ziehe einen Block auf diesen Tab.';grid.appendChild(empty);}}
  cfgReady.then(c=>{
    const saved=c.settingsWorkspace; state=defaults();
    if(saved && Array.isArray(saved.tabs) && saved.tabs.length){const seen=new Set();state.tabs=saved.tabs.filter(t=>t && typeof t.id==='string' && typeof t.name==='string' && Array.isArray(t.blocks)).map(t=>({id:t.id,name:t.name,blocks:t.blocks.filter(id=>blocks.has(id)&&!seen.has(id)&&seen.add(id))})); if(!state.tabs.length)state=defaults(); for(const id of blocks.keys())if(!seen.has(id))state.tabs[0].blocks.push(id); state.options=saved.options && typeof saved.options==='object'?saved.options:{}; state.active=saved.active;}
    else if(Array.isArray(c.panelOrder)){for(const t of state.tabs)t.blocks.sort((a,b)=>{const x=c.panelOrder.indexOf(a),y=c.panelOrder.indexOf(b);return (x<0?999:x)-(y<0?999:y);});}
    active=state.tabs.some(t=>t.id===state.active)?state.active:state.tabs[0].id;render();
  });
})();
