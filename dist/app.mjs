import { isWardenEnraged } from './encounters.mjs';
import { ART, ITEMS, ITEM_LIST, RELICS, WEAPON_SPECIALS, CATEGORIES, FOES, themeAt } from './catalog.mjs';
import { DIFFICULTY_VERSION, MODES, modeFor } from './difficulty.mjs';
import { packCapacity, bagItem, clamp, dist, tile } from './world.mjs';
import { Expedition, itemPresentation } from './game.mjs';
import { VaultScene, drawMap } from './scene.mjs';
import { Soundscape } from './audio.mjs';

const $ = (s, n=document) => n.querySelector(s);
const $$ = (s, n=document) => [...n.querySelectorAll(s)];
const modal = $('#modal'), body = $('#dialog-body'), canvas=$('#scene'), view=$('#viewport');
const app=$('#app');
let tradeTab='buy';
const storage = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem('vaultlight.v1.'+key)) ?? fallback; } catch { return fallback; } },
  put(key,value) { try { localStorage.setItem('vaultlight.v1.'+key,JSON.stringify(value)); return true; } catch { return false; } },
  remove(key) { try { localStorage.removeItem('vaultlight.v1.'+key); } catch{} }
};
const options={mode:'standard',mute:false,assist:true,...storage.get('options',{})};
if(!Object.hasOwn(MODES,options.mode)) options.mode='standard';
let saved=storage.get('run',null), records=storage.get('records',[]);
if(!Array.isArray(records)) records=[];
if(!saved?.player?.fx || !Array.isArray(saved?.bag) || !saved?.floors?.[saved.depth]?.grid || saved.player.hp<=0) saved=null;
let scene=null, page='game', dialog=null, activeItem=null, filter='all', helpFromPause=false, toastTimer=0;
let last=0, uiTimer=0, drawTimer=0, mapTimer=0, dirty=true, quickKey='', logKey='', endResult=null;
let mouse=null, dragging=false, lastStorageNotice=false;
let hadFullscreen=false, exitingFullscreen=false;
const keys=new Set(), pressed=new Set(), pointers=new Map();
const sound = new Soundscape();
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const icons = {
  lantern:'<path d="M9 3h6l-.7 3h-4.6L9 3ZM8 7h8l2 3-1 9H7l-1-9 2-3Zm3 3h2m-1 1v5M6 21h12"/>',
  volume:'<path d="M3 9v6h4l5 4V5L7 9H3Zm12 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
  mute:'<path d="M3 9v6h4l5 4V5L7 9H3Zm13 1 5 5m0-5-5 5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-2-.2-1 3 2 2-.3 3-1 2 2.5 2 2.7-1 2 1 1 2h3l1-3 2-1 2 .7 2-2-1.6-2.4.2-2.5 2-2.1-1.4-2.5-3 .6-2-1-1-2.7z"/>',
  pack:'<path d="M9 5V4a3 3 0 0 1 6 0v1m-7 0h8l3 5v10H5V10l3-5ZM5 12h14M9 16h6"/>',
  shield:'<path d="m12 3 7 3v6c0 4.5-3 7-7 9-4-2-7-4.5-7-9V6l7-3Zm-3 9 2 2 4-4"/>',
  heart:'<path d="M20 8c0 5-8 10-8 10s-8-5-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1Z"/>',
  food:'<path d="M12 5c-4-4-7 0-7 5 0 4 2 8 5 8l2-1 2 1c3 0 5-4 5-8 0-5-3-9-7-5Zm0 0c0-3 1-4 3-4"/>',
  coin:'<circle cx="12" cy="12" r="8"/><path d="M12 8v8m-2-6 2-2 2 2"/>',
  swords:'<path d="M4 3h4l10 10-4 4L4 7V3Zm9 15 5-5m-2 3 3 3M3 20l6-6m-5 2 4 4M14 8l5-5h2v4l-4 4"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4 4-2Z"/>',
  journal:'<path d="M6 4h13v16H6c-2 0-2-3 0-3h13M5 17V6l1-2m3 4h7m-7 3h5"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.5 2.5 0 1 1 3.9 2.1c-1.2.6-1.4 1.1-1.4 2m0 3h.01"/>',
  pause:'<path d="M8 5v14m8-14v14"/>',
  fullscreen:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  windowed:'<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/>',
  dodge:'<path d="M3 17 10 6m-4 12 7-11m-2 11 7-11m-1 11 4-7"/>',
  ember:'<path d="M13 3c1 4-2 5-2 8-1 0-2-1-2-3-2 2-4 4-4 7a7 7 0 0 0 14 0c0-4-4-6-6-12Z"/><path d="M12 17c0-2 1-3 2-4 1 2 2 3 1 5"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  search:'<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  failed:'<path d="M6 10a6 6 0 1 1 12 0c0 2.2-1 3.4-3 4v4H9v-4c-2-.6-3-1.8-3-4Zm3 0h1m4 0h1m-3 3h.01"/>'
};
const svg=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]??'')+'</svg>';
function paintIcons(root=document){
  for(const el of $$('[data-icon]',root)) if(!el.querySelector('svg')) el.insertAdjacentHTML('afterbegin',svg(el.dataset.icon));
}
const esc=(s)=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const time=(seconds)=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
const difficultyLabel=(id,version)=>modeFor(id,version).name+(version>=DIFFICULTY_VERSION?'':' (Legacy)');
const seedCode=(seed)=>(seed>>>0).toString(36).toUpperCase().padStart(7,'0');
const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const itemArt=(d)=>'art/'+(d.shade===null?d.art??ART[d.type]:d.type+'-'+d.shade)+'.webp';
const art=(d,clazz='catalog-art',lazy=false)=>'<img class="'+clazz+'" src="'+itemArt(d)+'" alt="" draggable="false" '+(lazy?'loading="lazy" ':'')+'decoding="async">';
const packContents=(item)=>Object.values(game.run.equipment).includes(item.uid);
function tags(d,item) {
  const suffix = item?.appraised && item.bonus ? (item.bonus>0?' +':' ')+item.bonus : '';
  const out=[CATEGORIES[d.type]];
  if(d.power) out.push(d.power+suffix+' damage',d.rate+'s cooldown');
  if(d.guard) out.push(d.guard+suffix+' guard');
  if(item?.appraised && item.cursed) out.push('Cursed');
  if(item?.sealed) out.push('Rustproof');
  if(item && d.type==='wand') out.push(item.charges+(item.charges===1?' charge':' charges'));
  if(item?.count>1) out.push('×'+item.count);
  return '<div class="detail-tags">'+out.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>';
}
function notify(str) {
  const el=$('#toast');el.textContent=str;el.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;},2900);
}
function persist() {
  if(game.phase!=='playing') return;
  const ok=storage.put('run',game.run);
  if(!ok&&!lastStorageNotice){lastStorageNotice=true;notify('This browser could not save the expedition.');}
}
function clearGameInputs() {
  keys.clear();pressed.clear();pointers.clear();dragging=false;mouse=null;
  game.clearCombatInput();
}
const fullscreenElement=()=>document.fullscreenElement || document.webkitFullscreenElement;
function enterFullscreen() {
  if(fullscreenElement() || !app.classList.contains('play-layout')) return;
  const request=app.requestFullscreen || app.webkitRequestFullscreen;
  if(!request) return;
  try { request.call(app)?.catch(()=>{}); } catch {}
}
function leaveFullscreen() {
  if(fullscreenElement()!==app) return;
  const exit=document.exitFullscreen || document.webkitExitFullscreen;
  if(!exit) return;
  exitingFullscreen=true;
  try { exit.call(document)?.catch(()=>{exitingFullscreen=false;}); }
  catch { exitingFullscreen=false; }
}
function fullscreenChanged() {
  const enabled=fullscreenElement()===app;
  const b=$('#fullscreen-toggle');
  const label=enabled?'Exit fullscreen':'Enter fullscreen';
  b.setAttribute('aria-pressed',String(enabled));b.setAttribute('aria-label',label);
  b.title=label;b.innerHTML=svg(enabled?'windowed':'fullscreen');
  if(hadFullscreen && !enabled && !exitingFullscreen && page==='game' && game.phase==='playing' && !modal.open)
    openModal('pause');
  hadFullscreen=enabled;
  exitingFullscreen=false;
  scene?.resize();
}
function syncPlayLayout() {
  const active=page==='game' && game.phase==='playing';
  const visible=page==='game' && (active || game.phase==='lost' || game.phase==='won');
  app.classList.toggle('play-layout',visible);
  app.classList.toggle('play-hud',active);
  if(!visible) leaveFullscreen();
}
function difficultyChoices(group) {
  return '<fieldset class="difficulty"><legend>Difficulty</legend><div class="difficulty-choices">'+
    Object.entries(MODES).map(([id,mode])=>
      '<label><input type="radio" name="'+group+'" value="'+id+'" '+(id===options.mode?'checked':'')+
      ' data-difficulty><span>'+mode.name+'</span></label>').join('')+
    '</div><p class="difficulty-note">'+MODES[options.mode].description+'</p></fieldset>';
}
function abilityInfo(d) {
  const spec=WEAPON_SPECIALS[d.id];
  return spec?'<div class="ability-info"><b>'+esc(spec.name)+' <kbd>F</kbd></b><p>'+esc(spec.description)+
    ' Hold to charge.</p></div>':'';
}
function showEnd(result) {
  endResult=result;
  const entry={ ...result,date:Date.now() };
  records=[entry,...records].sort((a,b)=>b.score-a.score || b.date-a.date).slice(0,30);
  const stored=storage.put('records',records);
  saved=null;storage.remove('run');
  if(!stored) notify('This browser could not save the record.');
  if(modal.open) closeModal();
  clearGameInputs();
  $('#end-kicker').textContent=result.win?'EXPEDITION COMPLETE':'EXPEDITION LOST';
  const endTitle=$('#end-title');
  endTitle.textContent=result.win?'Back to daylight':'The lantern goes out';
  endTitle.tabIndex=-1;
  $('#end-text').textContent=result.win?'You brought the Vaultlight home.':'Felled by '+result.cause+'.';
  $('#end-icon').innerHTML=svg(result.win?'lantern':'failed');
  $('#end-stats').innerHTML=[
    ['Score',result.score.toLocaleString()],['Depth',result.depth],['Slain',result.kills],['Time',time(result.time)]
  ].map(([label,val])=>'<div><b>'+val+'</b><small>'+label+'</small></div>').join('');
  $('#ending').hidden=false;
  $('#game-overlay').hidden=true;
  syncPlayLayout();
  endTitle.focus({preventScroll:true});
  dirty=true;
}
const game=new Expedition((event,value)=>{
  if(event==='sound') sound.play(value);
  if(event==='update') dirty=true;
  if(event==='save') persist();
  if(event==='floor') { scene?.setFloor(value,game);dirty=true; }
  if(event==='vfx'){
    if(value.name==='hurt'){
      const el=$('#damage');el.classList.remove('flare');void el.offsetWidth;el.classList.add('flare');
    } else if(!lowMotion || ['swing','release','blade','bladeHit','chargeReady','shockwave','rift','cinder','enemyImpact','spellImpact','wardenPhase','damageNumber'].includes(value.name)) scene?.burst(value);
  }
  if(event==='relic' && value.length) openModal('relic',value);
  if(event==='merchant'){tradeTab='buy';openModal('merchant');}
  if(event==='packUpgrade') notify(value);
  if(event==='end') showEnd(value);
});
function showLanding() {
  endResult=null;
  $('#landing').hidden=false;$('#ending').hidden=true;canvas.hidden=true;$('#game-overlay').hidden=true;
  $('#new-run').hidden=!saved;
  $('#relic-strip').hidden=true;
  $('#escape-legend').hidden=true;
  $('#landing-difficulty').innerHTML=saved?'':difficultyChoices('landing-mode');
  const detail=$('#continue-detail');
  detail.hidden=!saved;
  if(saved) detail.textContent=difficultyLabel(saved.difficulty,saved.difficultyVersion)+' · Floor '+saved.depth;
  $('#start').innerHTML=svg('lantern')+(saved?' Continue expedition':' Begin expedition');
  syncPlayLayout();
}
function begin(force = false) {
  sound.unlock();
  if(modal.open) closeModal();
  setPage('game');
  if(game.phase==='playing'&&!force) return;
  try{scene??=new VaultScene(canvas,lowMotion);}catch(e){
    console.error(e);openModal('graphics');return;
  }
  $('#landing').hidden=true;$('#ending').hidden=true;canvas.hidden=false;$('#game-overlay').hidden=false;
  $('#map-placeholder').hidden=true;
  if(saved && !force) game.resume(saved);
  else {
    const raw=String(options.seed??'').trim();
    const seed=raw ? Number.parseInt(raw,36)>>>0 : randomSeed();
    game.start(seed,options.mode);
    saved=null;
  }
  endResult=null;dirty=true;
  syncPlayLayout();enterFullscreen();scene.resize();
  $('#viewport').setAttribute('tabindex','-1');
  $('#viewport').focus({preventScroll:true});
}
function setPage(next) {
  if(next===page) return;
  if(modal.open) closeModal();
  page=next;
  $$('.nav-button').forEach(b=>{
    const active=b.dataset.page===next;
    b.classList.toggle('active',active);
    if(active) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
  $('#expedition').hidden=page!=='game';$('#codex').hidden=page!=='codex';$('#records').hidden=page!=='records';
  clearGameInputs();
  syncPlayLayout();
  if(page==='game') {if(game.phase==='playing') enterFullscreen();scene?.resize();dirty=true;}
  if(page==='codex') renderCodex();
  if(page==='records') renderRecords();
  persist();
}
function renderCodex() {
  const q=$('#search').value.trim().toLocaleLowerCase();
  $('#filters').innerHTML=[['all','All items'],...Object.entries(CATEGORIES)].map(([id,name])=>{
    const count=id==='all'?ITEM_LIST.length:ITEM_LIST.filter(i=>i.type===id).length;
    return '<button class="filter '+(filter===id?'selected':'')+'" aria-pressed="'+(filter===id)+'" data-filter="'+id+'">'+name+' · '+count+'</button>';
  }).join('');
  const list=ITEM_LIST.filter(d=>(filter==='all'||d.type===filter) && [d.name,d.description,CATEGORIES[d.type],WEAPON_SPECIALS[d.id]?.name??''].some(t=>t.toLocaleLowerCase().includes(q)));
  $('#catalog-grid').innerHTML=list.length?list.map(d=>{
    const look=itemPresentation(null,d,true);
    return '<button class="catalog-item" data-catalog="'+d.id+'">'+art(look,'catalog-art',true)+'<span class="catalog-text"><b>'+esc(d.name)+'</b><small>'+CATEGORIES[d.type]+'</small></span></button>';
  }).join(''):'<p class="empty-state">No items match your search.</p>';
}
function renderRecords() {
  $('#records-content').innerHTML=records.length?
    '<div class="table-wrap"><table><thead><tr>'+['Result','Score','Depth','Slain','Time','Mode','Seed'].map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+
    records.map(e=>'<tr><td class="'+(e.win?'win':'loss')+'">'+(e.win?'Escaped':'Lost')+'</td><td>'+Number(e.score).toLocaleString()+'</td><td>'+Number(e.depth)+'</td><td>'+Number(e.kills)+'</td><td>'+time(e.time)+'</td><td>'+esc(difficultyLabel(e.mode,e.difficultyVersion))+'</td><td><button class="text-button" data-seed="'+seedCode(e.seed)+'" title="Set this seed for a new run">'+seedCode(e.seed)+'</button></td></tr>').join('')+
    '</tbody></table></div>':'<p class="empty-state">No completed expeditions yet.</p>';
}
function updateOptions() {
  sound.muted=Boolean(options.mute);
  const el=$('#sound-toggle'), label=options.mute?'Unmute sound':'Mute sound';
  el.innerHTML=svg(options.mute?'mute':'volume');
  el.setAttribute('aria-pressed',String(Boolean(options.mute)));
  el.setAttribute('aria-label',label);el.title=label;
  for(const input of $$('[data-difficulty]')) input.checked=input.value===options.mode;
  for(const note of $$('.difficulty-note')) note.textContent=MODES[options.mode].description;
  storage.put('options',options);
}
function setMeter(id,value,max) {
  const el=$(id);
  $('span',el).style.width=clamp(value/max*100,0,100)+'%';
  el.setAttribute('aria-valuenow',String(Math.ceil(value)));
  el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax',String(max));
}
function renderQuick() {
  const active=game.phase==='playing',r=game.run;
  const items=active?r.quick.map(id=>bagItem(r,id)):[null,null,null,null];
  const k=active+'|'+items.map(i=>i ? [i.uid,i.count,i.charges,r.known[i.id],i.appraised].join('/') : '-').join('|');
  if(quickKey===k) return;
  quickKey=k;
  $('#quick').innerHTML=items.map((i,n)=>{
    const look=i&&itemPresentation(r,i);
    const count=i&&(look.type==='wand'?i.charges:i.count);
    return '<button class="slot '+(i?'':'empty')+'" data-quick="'+n+'" title="'+esc(look?look.name:'Empty slot '+(n+1))+'" aria-label="'+esc(look?'Use '+look.name:'Empty quick slot '+(n+1))+'" '+(i?'':'disabled')+'><kbd>'+(n+1)+'</kbd>'+
      (i?art(look,'slot-image')+'<span class="amount">'+count+'</span>':'<span class="empty-dot">·</span>')+'</button>';
  }).join('');
}
function renderHUD() {
  const r=game.run, p=game.p;
  renderQuick();
  const active=game.phase==='playing';
  $('#pack-button').disabled=!active;$('#map-button').disabled=!active;
  if(!r||!p) return;
  $('#level').textContent='LV '+r.level;
  $('#hp-label').textContent=Math.ceil(p.hp)+' / '+p.maxHp;
  $('#food-label').textContent=Math.ceil(p.food)+'%';
  $('#gold').textContent=r.gold;
  $('#kills').textContent=r.kills;
  setMeter('#hp',p.hp,p.maxHp);setMeter('#hunger',p.food,100);
  const dash=$('#dash-pips');
  const remaining=active?game.dodge.charges:2;
  const dashes=remaining+' of 2 dashes ready';
  if(dash.getAttribute('aria-label')!==dashes) dash.setAttribute('aria-label',dashes);
  for(const [i,pip] of $$('i',dash).entries()){
    const fill=i<remaining ? 1 : i===remaining ? game.dodgeCharge() : 0;
    pip.style.setProperty('--ready',fill*100+'%');
  }
  const l=r.log.map(e=>e.kind+e.text).join('|');
  if(logKey!==l) {
    logKey=l;
    $('#log').innerHTML=r.log.map(e=>'<p class="'+e.kind+'">'+esc(e.text)+'</p>').join('');
  }
  if(!active) return;
  const spec=game.weaponSpecial(), panel=$('#special-panel');
  panel.hidden=!spec;
  const touch=$('#touch-special');
  touch.hidden=!spec;
  if(spec){
    const def=ITEMS[game.gear('weapon').id];
    if(panel.dataset.weapon!==def.id){
      panel.dataset.weapon=def.id;
      $('#equipped-name').textContent=def.name;
      $('#equipped-art').src=itemArt({...def,shade:null});
      $('#special-name').textContent=spec.name;
      $('#special-meter').setAttribute('aria-label',spec.name);
      panel.style.setProperty('--ability-color',spec.tint);
    }
    const charging=Boolean(game.combat.charge), ready=game.specialReady();
    const noAmmo=spec.ammo&&!game.specialAmmo(spec);
    const charge=charging?game.specialCharge():noAmmo?0:ready;
    const casting=game.combat.move?.special&&!game.combat.move.hit;
    const state=charging?(charge===1?'Fully charged':'Charging') : noAmmo?'Needs broadheads':
      casting?'Casting':ready===1?'Ready':'Recovering';
    panel.dataset.state=state;
    $('#special-state').textContent=state;
    setMeter('#special-meter',Math.round(charge*100),100);
    const label=spec.name+'. '+state+'. Hold to charge.';
    if(touch.getAttribute('aria-label')!==label) touch.setAttribute('aria-label',label);
  }
  const effects =game.activeEffects(), e=$('#statuses'), eKey=effects.join('|');
  if(e.dataset.state!==eKey) {e.dataset.state=eKey;e.innerHTML=effects.map(x=>'<span>'+x+'</span>').join('');}
  e.hidden=!effects.length;
  view.classList.toggle('dreaming',game.status(p,'visions'));
  $('#location').textContent=themeAt(r.depth,game.limit).name;
  $('#floor-indicator').textContent='FLOOR '+String(r.depth).padStart(2,'0')+' / '+String(game.limit).padStart(2,'0')+' · '+game.mode.name.toUpperCase();
  $('#objective').hidden=!game.carryingVaultlight;
  const escape=game.floor.escape;
  $('#escape-legend').hidden=!escape;
  const pursuit=$('#pursuit-timer');
  pursuit.hidden=!(escape?.nextPatrol!=null && escape.patrols<game.mode.pursuit);
  if(!pursuit.hidden) pursuit.textContent='Pursuer in '+Math.max(0,Math.ceil(escape.nextPatrol-r.clock))+'s';
  const relics=$('#relic-strip');
  const relicKey=r.relics.join('|');
  relics.hidden=!r.relics.length;
  if(relics.dataset.state!==relicKey){
    relics.dataset.state=relicKey;
    relics.innerHTML='<button class="text-button" data-dialog="relics"><span class="relic-icons">'+
      r.relics.slice(-4).map(id=>'<i style="color:'+RELICS[id].tint+'" title="'+esc(RELICS[id].name)+'">'+svg(RELICS[id].glyph)+'</i>').join('')+
      '</span><span>Relics ('+r.relics.length+')</span></button>';
  }
  const near=game.near(), interact=$('#interact');
  interact.hidden=!near;
  if(near) $('span',interact).textContent=near.label;
  const boss=game.guardian;
  $('#boss').hidden=!(boss && boss.alert && dist(boss,p)<10);
  if(boss){
    $('#boss-name').textContent=FOES[boss.kind].name;
    const enraged=isWardenEnraged(boss,game.mode.rules), summoning=Boolean(boss.summon);
    const phase=$('#boss-phase');
    phase.hidden=!enraged && !summoning;
    phase.textContent=summoning?'Summoning':'Enraged';
    phase.classList.toggle('summoning',summoning);
    $('#boss').classList.toggle('enraged',enraged);
    $('#boss-meter').style.width=boss.hp/boss.maxHp*100+'%';
  }
}
function help() {
  const k=(labels)=>labels.map(l=>'<kbd>'+esc(l)+'</kbd>').join(' ');
  const controls=[
    ['Move',k(['W','A','S','D'])+' or arrow keys'],['Attack',k(['Space'])+' or click and hold'],
    ['Dash',k(['Shift'])+' or right click'],['Weapon ability','Hold and release '+k(['F'])],
    ['Interact',k(['E'])+' or tap prompt'],
    ['Search for traps',k(['Q'])],['Open pack',k(['I'])],['Open map',k(['M'])],['Use quick slots',k(['1','2','3','4'])],['Pause',k(['Esc'])]
  ];
  return '<p>New expeditions descend 30 procedural floors. A guardian seals the stairs every five floors. After defeating the Hollow Warden, interact with the Vaultlight to take it. Every living enemy on the current floor will come after you while you carry it.</p><div class="control-list">'+
    controls.map(([a,b])=>'<div><span>'+a+'</span><span>'+b+'</span></div>').join('')+
    '</div><p>Purple shrines offer a choice of one relic. Rare merchants buy unequipped gear and sell supplies. On the ascent, green map tiles mark new passages and red marks sealed routes.</p><p style="margin-top:8px">With a sword equipped, tap or hold Attack for a three-hit combo. Attack as you dash for a dash strike. Each weapon has a chargeable ability. Check the pack for details.</p><p style="margin-top:8px">Walk over loot to collect it. Satchels and rucksacks add pack slots as soon as you pick them up. Equip gear and assign quick slots from the pack. Red areas warn of attacks. Violet rifts mark where the Hollow Warden’s reinforcements will appear. Eat before your satiety runs out.</p><p class="muted" style="margin-top:8px">On touchscreens, the movement pad and action buttons appear inside the dungeon. Menus pause the action.</p>'+
    (helpFromPause?'<div class="dialog-buttons"><button class="secondary" data-dialog="pause">Back to pause menu</button></div>':'');
}
function openModal(name, data) {
  if(['pause','inventory','map','journal','relic','relics','merchant'].includes(name)&&game.phase!=='playing') return;
  if(name==='help') helpFromPause=dialog==='pause';
  dialog=name;
  clearGameInputs();
  persist();
  const labels={
    help:['FIELD GUIDE','How to play'],credits:['VAULTLIGHT','Credits'],settings:['PREFERENCES','Settings'],
    inventory:['EXPEDITION SUPPLIES','Your pack'],map:['FLOOR '+(game.run?.depth??''),'Floor map'],
    pause:['EXPEDITION PAUSED','Take a breath'],abandon:['START OVER','Leave this expedition?'],
    merchant:['FLOOR '+(game.run?.depth??''),'The Cairn Merchant'],
    'new-expedition':['NEW EXPEDITION','Choose your difficulty'],journal:['EXPEDITION','Journal'],
    relic:['FLOOR '+(game.run?.depth??''),'Choose a relic'],relics:['EXPEDITION','Bound relics'],
    graphics:['GRAPHICS','3D graphics unavailable'],item:['COMPENDIUM',ITEMS[data]?.name??'Item']
  };
  $('#dialog-kicker').textContent=labels[name][0];$('#dialog-title').textContent=labels[name][1];
  if(name==='help') body.innerHTML=help();
  if(name==='credits') body.innerHTML='<p>Vaultlight is an original 3D action roguelike inspired by early dungeon crawlers. The dungeon, enemies, writing, and sound effects were made for this game.</p><h3>Artwork and technology</h3><p>Item photographs and the title scene are AI-generated game art. 3D rendering uses Three.js, distributed under the MIT License.</p><div class="dialog-buttons"><a class="secondary" href="vendor/THREE-LICENSE.txt" target="_blank" rel="noopener">Three.js license</a></div>';
  if(name==='settings') body.innerHTML='<div class="options">'+
    '<label>Expedition difficulty<select id="mode">'+Object.entries(MODES).map(([v,x])=>'<option value="'+v+'" '+(options.mode===v?'selected':'')+'>'+x.name+'</option>').join('')+'</select></label>'+
    '<label>Dungeon seed<input id="seed-input" type="text" maxlength="7" placeholder="Random" autocomplete="off" spellcheck="false" value="'+esc(options.seed??'')+'"></label>'+
    '<label>Sound effects<input id="sound-input" type="checkbox" '+(!options.mute?'checked':'')+'></label>'+
    '<label>Auto-aim with keyboard and touch<input id="assist" type="checkbox" '+(options.assist?'checked':'')+'></label>'+
    '<p id="settings-note" class="muted">Difficulty and seed apply to the next expedition.</p>'+
    (game.run?'<p class="muted">Current seed <b>'+seedCode(game.run.seed)+'</b></p>':'')+'</div>';
  if(name==='pause') body.innerHTML='<p>'+difficultyLabel(game.run.difficulty,game.run.difficultyVersion)+' · Floor '+game.run.depth+' · Level '+game.run.level+' · '+seedCode(game.run.seed)+'</p><div class="dialog-buttons"><button class="primary" data-close>Resume</button><button class="secondary" data-dialog="help">How to play</button><button class="secondary" data-dialog="journal">Expedition log</button><button class="secondary" data-dialog="relics">Bound relics</button><button class="secondary" data-open-page="codex">Compendium</button><button class="secondary" data-dialog="settings">Settings</button><button class="secondary" data-quit>Save &amp; return to title</button></div>';
  if(name==='abandon'||name==='new-expedition') body.innerHTML=
    (name==='abandon'?'<p>Beginning again discards the current expedition and its pack.</p>':'')+
    difficultyChoices('modal-mode')+
    '<div class="dialog-buttons"><button class="primary" data-confirm-new>Begin expedition</button><button class="secondary" data-close>Cancel</button></div>';
  if(name==='journal') body.innerHTML=game.run.log.map(e=>'<p>'+esc(e.text)+'</p>').join('')+
    '<div class="dialog-buttons"><button class="secondary" data-dialog="pause">Back to pause menu</button></div>';
  if(name==='relic') body.innerHTML=
    '<p>Choose one relic to carry for the rest of this run.</p><div class="relic-draft">'+data.map(id=>{
      const relic=RELICS[id];
      return '<button type="button" class="relic-card" data-claim-relic="'+id+'" style="--relic:'+relic.tint+'">'+
        '<span class="relic-glyph">'+svg(relic.glyph)+'</span><b>'+esc(relic.name)+'</b><span>'+esc(relic.description)+'</span></button>';
    }).join('')+'</div>';
  if(name==='relics') body.innerHTML=game.run.relics.length?
    '<div class="relic-list">'+game.run.relics.map(id=>{
      const relic=RELICS[id];
      return '<section class="relic-info" style="--relic:'+relic.tint+'"><span class="relic-glyph">'+
        svg(relic.glyph)+'</span><div><b>'+esc(relic.name)+'</b><p>'+esc(relic.description)+'</p></div></section>';
    }).join('')+'</div>':'<p>Look for purple relic shrines near arrival stairs or after a guardian fight.</p>';
  if(name==='graphics') body.innerHTML='<p>Vaultlight needs WebGL 2. Try a current browser with hardware acceleration enabled, then begin the expedition again.</p><div class="dialog-buttons"><button class="secondary" data-close>Return to title</button></div>';
  if(name==='item'){
    const d=itemPresentation(null,{id:data},true);
    body.innerHTML='<div class="item-detail">'+art(d)+'<div><p>'+esc(d.description)+'</p>'+tags(d)+abilityInfo(d)+'</div></div>';
  }
  if(name==='inventory') renderPack();
  if(name==='merchant') renderMerchant();
  if(name==='map') {
    body.innerHTML='<canvas id="big-map" class="big-map" width="620" height="422" aria-label="Explored floor map"></canvas><div class="map-legend"><span><b class="map-player"></b> You</span><span><b class="map-down"></b> Down</span><span><b class="map-up"></b> Up</span></div>';
    if(game.floor.escape) body.insertAdjacentHTML('beforeend',
      '<div class="map-legend escape-legend"><span><b class="map-seal"></b> Sealed</span><span><b class="map-passage"></b> New passage</span></div>');
    if(game.floor.merchant && game.floor.seen[tile(game.floor.merchant.x,game.floor.merchant.z)])
      body.insertAdjacentHTML('beforeend','<div class="map-legend"><span><b class="map-merchant"></b> Merchant</span></div>');
    drawMap($('#big-map'),game,true);
  }
  if(!modal.open) modal.showModal();
  $('#dialog-title').tabIndex=-1;$('#dialog-title').focus({preventScroll:true});
}
function closeModal() {
  dialog=null;modal.close();dirty=true;
  if(page==='game'&&game.phase==='playing') view.focus({preventScroll:true});
}
function renderMerchant(message='',focus=null) {
  const r=game.run, shop=game.floor.merchant, selling=tradeTab==='sell';
  const items=selling?r.bag:shop.stock;
  const rows=items.map(item=>{
    const key=selling?item.uid:item.key;
    const d=itemPresentation(r,selling?item:{...item,appraised:true});
    const price=selling?game.merchantQuote(key):item.price;
    const reason=selling?price===0?'Equipped':shop.purse<price?'Purse too low':'':
      item.sold?'Sold out':r.gold<price?'Need more gold':'';
    const count=item.count??1;
    const bonus=d.type==='weapon'||d.type==='armor' ? item.appraised||!selling ? item.bonus??0:0 : 0;
    return '<div class="trade-row">'+art(d,'trade-art')+
      '<div><b>'+esc(d.name)+'</b><small>'+CATEGORIES[d.type]+(count>1?' ×'+count:'')+
      (bonus>0?' · +'+bonus:'')+(d.type==='wand'&&item.charges!=null?' · '+item.charges+' charges':'')+
      '</small></div><button class="secondary" data-trade-item="'+key+'" '+(reason?'disabled':'')+
      '>'+esc(reason||(selling?'Sell for ':'Buy for ')+price+' gold')+'</button></div>';
  }).join('');
  body.innerHTML='<div class="trade-summary"><img src="art/ledger.webp" alt="" draggable="false"><div><b>Your gold '+r.gold+'</b><small>Merchant purse '+shop.purse+'</small></div>'+
    '<div class="trade-tabs" aria-label="Trade options"><button class="filter '+(!selling?'active-trade':'')+'" data-trade-tab="buy" aria-pressed="'+!selling+'">Buy</button>'+
    '<button class="filter '+(selling?'active-trade':'')+'" data-trade-tab="sell" aria-pressed="'+selling+'">Sell</button></div></div>'+
    '<p class="trade-message" role="status">'+esc(message||(selling?'Sales include the entire stack. Unequip gear before selling it.':'Each listing can be bought once.'))+'</p>'+
    '<div class="trade-list">'+(rows||'<p>Your pack is empty.</p>')+'</div>';
  if(focus) (body.querySelector(focus)??body.querySelector('[aria-pressed="true"]'))?.focus({preventScroll:true});
}
function renderPack(focus=null,scroll=null) {
  const r=game.run;
  const item=bagItem(r,activeItem)??r.bag[0];
  activeItem=item?.uid??null;
  const equipment=Object.keys(r.equipment).map(slot=>{
    const it=game.gear(slot);
    return '<span>'+esc(it?itemPresentation(r,it).name:slot[0].toUpperCase()+slot.slice(1)+' slot empty')+'</span>';
  }).join('');
  const quest=game.carryingVaultlight?'<div class="quest-carry">'+art(itemPresentation(r,r.vaultlight),'pack-thumb')+
    '<div><b>Vaultlight secured</b><small>Quest slot · Enemies on this floor are hunting you.</small></div></div>':'';
  body.innerHTML='<div class="pack-info">'+equipment+'<span>'+r.bag.length+' / '+packCapacity(r)+' slots used</span></div>'+quest+
    (r.bag.length ? '<div class="pack-split"><div class="pack-items" aria-label="Items">'+r.bag.map(i=>{
      const d=itemPresentation(r,i);
      return '<button class="pack-row '+(i===item?'selected':'')+'" aria-pressed="'+(i===item)+'" data-select-item="'+i.uid+'">'+art(d,'pack-thumb')+'<b>'+esc(d.name)+'</b><small>'+
        (packContents(i)?'Equipped':i.count>1?'×'+i.count:d.type==='wand'?i.charges+' ch.':'')+'</small></button>';
    }).join('')+'</div><section class="pack-detail"></section></div>':'<p class="empty-state">Your pack is empty.</p>');
  if(!item) return;
  const d=itemPresentation(r,item), action=packContents(item)?'Remove':
    ({potion:'Drink',scroll:'Read',food:'Eat',wand:'Cast',weapon:'Equip',armor:'Equip',ring:'Equip'})[d.type];
  $('.pack-detail',body).innerHTML=art(d)+'<h3>'+esc(d.name)+'</h3><p>'+esc(d.description)+'</p>'+tags(d,item)+abilityInfo(d)+
    '<div class="dialog-buttons"><button class="primary" data-use="'+item.uid+'">'+action+'</button><button class="secondary" data-drop="'+item.uid+'">Drop</button></div>'+
    '<div class="binds" aria-label="Bind to quick slot">'+r.quick.map((id,n)=>'<button data-bind="'+n+'" title="'+(id===item.uid?'Clear':'Bind to')+' quick slot '+(n+1)+'" class="'+(id===item.uid?'chosen':'')+'">'+(n+1)+'</button>').join('')+'</div>';
  if(scroll!==null) $('.pack-items',body).scrollTop=scroll;
  if(focus) $(focus,body)?.focus({preventScroll:true});
}
function useQuick(n) {
  if(page!=='game'||modal.open||game.phase!=='playing') return;
  const id=game.run.quick[n];if(!id)return;
  sound.unlock();
  if(game.use(id,currentAim())) persist();
  dirty=true;
}
function currentAim() {
  if(mouse&&scene) return scene.aim(mouse.x,mouse.y);
  if(!options.assist&&game.p) return {x:game.p.x+Math.sin(game.p.angle),z:game.p.z+Math.cos(game.p.angle)};
  return null;
}

paintIcons();showLanding();updateOptions();renderQuick();
if(!(app.requestFullscreen || app.webkitRequestFullscreen)) $('#fullscreen-toggle').hidden=true;
document.addEventListener('fullscreenchange',fullscreenChanged);
document.addEventListener('webkitfullscreenchange',fullscreenChanged);
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(e.target.closest('.brand')) {e.preventDefault();setPage('game');return;}
  if(!b || b.disabled) return;
  sound.unlock();
  if(b.dataset.page||b.dataset.openPage) setPage(b.dataset.page??b.dataset.openPage);
  if(b.hasAttribute('data-start')) begin(game.phase==='lost'||game.phase==='won');
  if(b.id==='new-run') openModal('abandon');
  if(b.id==='settings-toggle') openModal('settings');
  if(b.id==='fullscreen-toggle') {
    if(fullscreenElement()===app) leaveFullscreen(); else enterFullscreen();
    view.focus({preventScroll:true});
  }
  if(b.id==='sound-toggle'){options.mute=!options.mute;updateOptions();if(!options.mute)sound.play('pick');}
  if(b.dataset.dialog) openModal(b.dataset.dialog);
  if(b.id==='close-modal'||b.hasAttribute('data-close')) closeModal();
  if(b.hasAttribute('data-confirm-new')) {saved=null;storage.remove('run');begin(true);}
  if(b.dataset.claimRelic && dialog==='relic' && game.claimRelic(b.dataset.claimRelic)) closeModal();
  if(dialog==='merchant' && b.dataset.tradeTab){
    tradeTab=b.dataset.tradeTab;
    renderMerchant('', '[data-trade-tab="'+tradeTab+'"]');
  }
  if(dialog==='merchant' && b.hasAttribute('data-trade-item')){
    const result=game.trade(tradeTab,Number(b.dataset.tradeItem));
    renderMerchant(result.ok?(tradeTab==='buy'?'Purchase complete.':'Sale complete.'):result.message,
      '[data-trade-item="'+b.dataset.tradeItem+'"]:not(:disabled)');
  }
  if(b.hasAttribute('data-quit')) {
    persist();saved=game.run;game.phase='menu';game.run=null;endResult=null;clearGameInputs();
    closeModal();showLanding();quickKey='';logKey='';dirty=true;
    $('#map-placeholder').hidden=false;$('#level').textContent='LV 1';
    $('#hp-label').textContent='62 / 62';$('#food-label').textContent='92%';$('#gold').textContent='0';$('#kills').textContent='0';
    $('#statuses').hidden=true;setMeter('#hp',62,62);setMeter('#hunger',92,100);
    $('#log').innerHTML='<p>Expedition saved.</p><p>The ossuary awaits.</p>';
    $('#start').focus({preventScroll:true});
  }
  if(b.dataset.quick!==undefined) useQuick(Number(b.dataset.quick));
  if(b.id==='interact') game.interact();
  if((b.id==='search-button'||b.hasAttribute('data-survey'))&&page==='game'&&!modal.open){
    game.survey();
    if(game.phase==='playing') view.focus({preventScroll:true});
  }
  if(b.dataset.filter){filter=b.dataset.filter;renderCodex();$('#filters [data-filter="'+filter+'"]')?.focus();}
  if(b.dataset.catalog) openModal('item',b.dataset.catalog);
  if(b.dataset.seed){options.seed=b.dataset.seed;updateOptions();notify('Seed '+options.seed+' set for the next expedition.');}
  if(b.dataset.selectItem && dialog==='inventory') {
    activeItem=Number(b.dataset.selectItem);
    renderPack('[data-select-item="'+activeItem+'"]',$('.pack-items')?.scrollTop??0);
  }
  if((b.dataset.use||b.dataset.drop||b.dataset.bind!==undefined)&&dialog==='inventory'){
    const scroll=$('.pack-items')?.scrollTop??0;
    if(b.dataset.use) {
      const item=bagItem(game.run,Number(b.dataset.use));
      const wasMagic=ITEMS[item?.id]?.type==='wand';
      if(game.use(Number(b.dataset.use),currentAim())&&wasMagic){closeModal();persist();return;}
    }
    if(b.dataset.drop) game.drop(Number(b.dataset.drop));
    if(b.dataset.bind!==undefined && activeItem!==null) {
      const n=Number(b.dataset.bind),q=game.run.quick;
      const previous=q[n];
      game.run.quick=q.map((id,index)=>index===n ? previous===activeItem ? null : activeItem : id===activeItem ? null : id);
      notify(previous===activeItem?'Quick slot cleared.':'Assigned to slot '+(n+1)+'.');
    }
    const focus=b.dataset.bind!==undefined?'[data-bind="'+b.dataset.bind+'"]':'[data-select-item="'+activeItem+'"]';
    renderPack(focus,scroll);dirty=true;persist();
  }
});
$('#search').addEventListener('input',renderCodex);
document.addEventListener('change',e=>{
  if(e.target.matches('[data-difficulty]') && e.target.checked){
    options.mode=e.target.value;
    updateOptions();
  }
});
body.addEventListener('input',e=>{
  const el=e.target;
  if(el.hasAttribute('data-difficulty')) return;
  if(el.id==='seed-input'){el.value=el.value.replace(/[^0-9a-z]/gi,'').toUpperCase();options.seed=el.value;}
  if(el.id==='mode') options.mode=el.value;
  if(el.id==='sound-input') options.mute=!el.checked;
  if(el.id==='assist') options.assist=el.checked;
  updateOptions();
});
modal.addEventListener('cancel',e=>{e.preventDefault();closeModal();});
modal.addEventListener('click',e=>{if(e.target===modal)closeModal();});
const keyCodes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','ShiftLeft','ShiftRight','KeyE','KeyF','KeyQ','KeyM','KeyI','Digit1','Digit2','Digit3','Digit4','Escape']);
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||page!=='game'||game.phase!=='playing'||!keyCodes.has(e.code)) return;
  if(modal.open){
    if((dialog==='inventory'&&e.code==='KeyI')||(dialog==='map'&&e.code==='KeyM')) {e.preventDefault();closeModal();}
    return;
  }
  if(e.code==='Space' && e.target.closest('button,a,[role=button]')) return;
  e.preventDefault();
  if(e.repeat) return;
  sound.unlock();
  keys.add(e.code);
  pressed.add(e.code);
  if(e.code==='Space') mouse=null;
  if(e.code==='Escape') openModal('pause');
  if(e.code==='KeyE') game.interact();
  if(e.code==='KeyQ') game.survey();
  if(e.code==='KeyI') openModal('inventory');
  if(e.code==='KeyM') openModal('map');
  if(e.code.startsWith('Digit')) useQuick(Number(e.code.at(-1))-1);
});
document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',clearGameInputs);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) {clearGameInputs();persist();}
});
window.addEventListener('pagehide',persist);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if(modal.open||game.phase!=='playing'||e.pointerType==='touch') return;
  view.focus({preventScroll:true});sound.unlock();
  mouse={x:e.clientX,y:e.clientY};
  if(e.button===0){dragging=true;pressed.add('Space');canvas.setPointerCapture(e.pointerId);}
  if(e.button===2) pressed.add('MouseDodge');
});
canvas.addEventListener('pointermove',e=>{if(dragging||keys.has('KeyF')&&mouse) mouse={x:e.clientX,y:e.clientY};});
window.addEventListener('pointerup',e=>{if(e.button===0)dragging=false;});
canvas.addEventListener('lostpointercapture',()=>{dragging=false;});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(game.phase==='playing')openModal('pause');notify('The renderer was interrupted.');});
for(const el of $$('[data-key]')){
  el.addEventListener('pointerdown',e=>{
    e.preventDefault();sound.unlock();mouse=null;
    pressed.add(el.dataset.key);
    pointers.set(e.pointerId,el.dataset.key);el.setPointerCapture(e.pointerId);
  });
  const release=e=>pointers.delete(e.pointerId);
  ['pointerup','pointercancel','lostpointercapture'].forEach(name=>el.addEventListener(name,release));
  el.addEventListener('pointercancel',()=>{
    if(el.dataset.key==='KeyF'){pressed.delete('KeyF');game.clearCombatInput();}
  });
}
function frame(stamp) {
  requestAnimationFrame(frame);
  const dt=Math.min(.045,(stamp-(last||stamp))/1000);last=stamp;
  if(page!=='game'||document.hidden) return;
  if(game.phase==='playing'&&!modal.open){
    const pad=[...pointers.values()], held=(...values)=>values.some(x=>keys.has(x)||pad.includes(x));
    game.tick(dt,{
      x:Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft')),
      z:Number(held('KeyS','ArrowDown'))-Number(held('KeyW','ArrowUp')),
      attack:held('Space')||dragging, attackPressed:pressed.has('Space'),
      dodge:pressed.has('ShiftLeft')||pressed.has('ShiftRight')||pressed.has('MouseDodge'),
      special:held('KeyF'), specialPressed:pressed.has('KeyF'),
      aim:currentAim()
    });
    pressed.clear();
  }
  if(scene&&game.run&&!canvas.hidden&&(game.phase==='playing'||endResult)){
    if(!modal.open&&(!endResult||drawTimer===0)) {scene.render(game,dt);drawTimer=endResult?1:0;}
    if(stamp>=mapTimer&&game.floor){mapTimer=stamp+135;drawMap($('#minimap'),game);}
  }
  if(dirty||stamp>=uiTimer) {dirty=false;uiTimer=stamp+110;renderHUD();}
}
requestAnimationFrame(frame);
