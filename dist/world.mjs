import { ITEMS, ITEM_LIST, MYSTERY, APPEARANCES, FOES, DEPTH, LEGACY_DEPTH, BOSS_FLOORS, SHRINE_FLOORS } from './catalog.mjs';
import { DIFFICULTY_VERSION, modeFor } from './difficulty.mjs';

export const WIDTH = 42;
export const HEIGHT = 34;
export const BAG_LIMIT = 24;
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const dist = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
export const tile = (x,z) => Math.round(z) * WIDTH + Math.round(x);

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const between = (r, a, b) => a + Math.floor(r() * (b-a+1));
const itemTypes = {
  potion: ITEM_LIST.filter(x => x.type === 'potion'),
  scroll: ITEM_LIST.filter(x => x.type === 'scroll'),
  weapon: ITEM_LIST.filter(x => x.type === 'weapon'),
  armor: ITEM_LIST.filter(x => x.type === 'armor'),
  ring: ITEM_LIST.filter(x => x.type === 'ring'),
  wand: ITEM_LIST.filter(x => x.type === 'wand')
};
const otherPotions = itemTypes.potion.filter(item=>item.id!=='heal' && item.id!=='greaterHeal');
const ALTAR_BREAD = { id:'bread', price:16 };
const OLD_ALTAR_STOCK = [ALTAR_BREAD,{id:'heal',price:22},{id:'greaterHeal',price:28}];
export const altarOffer = (altar) => (altar.stock??OLD_ALTAR_STOCK)[altar.used];
export const packCapacity = (run) => BAG_LIMIT+(run.packUpgrades??[]).reduce((slots,id)=>slots+ITEMS[id].slots,0);

export function createRun(seed, difficulty = 'standard') {
  const r = random(seed ^ 0x253798db);
  const appearance = {};
  for (const type of MYSTERY) {
    const order = APPEARANCES[type].map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = between(r, 0, i);
      [order[i], order[j]] = [order[j], order[i]];
    }
    itemTypes[type].forEach((item, i) => { appearance[item.id] = order[i]; });
  }
  const run = {
    seed, difficulty, difficultyVersion:DIFFICULTY_VERSION, maxDepth:DEPTH, depth: 1, deepest: 1, clock: 0, gold: 0, xp: 0, level: 1,
    kills: 0, vaultlight: null, floors: {}, known: {heal:true}, appearance, relics: [], titheKills: 0,
    bag: [], packUpgrades: [], quick: [null,null,null,null], equipment: {weapon: null, armor: null, ring: null}, nextUid: 1,
    player: { x:0,z:0,hp:62,maxHp:62,food:92,strength:0,weak:0,fx:{},angle:0 },
    log: [], stats: {found:0,spent:0}
  };
  const blade = addItem(run, 'sword', { safe: true });
  const coat = addItem(run, 'leather', { safe: true });
  run.equipment.weapon = blade.uid;
  run.equipment.armor = coat.uid;
  const rules=modeFor(difficulty,run.difficultyVersion).rules;
  run.quick[0] = addItem(run, 'heal', {safe:true}).uid;
  run.quick[1] = addItem(run, 'bread', {count:rules==='hard'?1:2, safe:true}).uid;
  return run;
}
export function addItem(run, id, options = {}) {
  const def = ITEMS[id];
  const count = options.count ?? def.stack ?? 1;
  const stackable = ['potion','scroll','food'].includes(def.type) || def.consumable;
  const older = stackable && run.bag.find(i => i.id === id);
  if (older) { older.count += count; return older; }
  if (run.bag.length >= packCapacity(run)) return null;
  const item = {
    uid: run.nextUid++, id, count, bonus: options.bonus ?? 0,
    charges: options.charges ?? (def.type === 'wand' ? 3 : 0),
    cursed: Boolean(options.cursed), appraised: options.safe === true || options.appraised === true,
    sealed: options.sealed === true
  };
  run.bag.push(item);
  return item;
}
export function bagItem(run, uid) { return run.bag.find(i => i.uid === uid); }
export function removeItem(run, item) {
  run.bag = run.bag.filter(i => i.uid !== item.uid);
  for (const slot of Object.keys(run.equipment)) if (run.equipment[slot] === item.uid) run.equipment[slot] = null;
  run.quick = run.quick.map(id => id === item.uid ? null : id);
}
export function spendItem(run, item) { if (--item.count <= 0) removeItem(run, item); }
export function lootRoll(r, depth, extraHealingChance = 0) {
  const roll = r();
  if (roll < .055) return { id:'coin', count:between(r,4,9+Math.floor(depth/5)) };
  if (roll < .175) return { id:r()<.65?'bread':'fruit' };
  if (roll < .2) return { id:depth>=5 && r()<.2?'greaterHeal':'heal' };
  const slot = roll < .41 ? 'potion' : roll < .6 ? 'scroll' : roll < .72 ? 'weapon' : roll < .83 ? 'armor' : roll < .92 ? 'ring' : 'wand';
  const pool = slot==='potion'?otherPotions:itemTypes[slot];
  const def = pick(r, pool.filter(i => (i.min ?? 1) <= depth));
  if (roll < .2+extraHealingChance) return { id:'heal' };
  const gear = ['weapon','armor','ring'].includes(slot) && !def.consumable;
  const cursed = gear && r() < (depth === 1 ? .025 : .095);
  return {
    id: def.id, count: def.stack,
    bonus: cursed ? -1 : gear && r() < .18 + depth * .025 ? between(r,1,depth > 3 ? 3 : 2) : 0,
    cursed, charges: slot === 'wand' ? between(r, 2, 5) : undefined
  };
}
export function spawnFoe(index, point, depth, id) {
  const def = FOES[index];
  const growth=1+Math.min(depth-1,7)*.056+Math.max(0,depth-8)*(def.boss?.012:.024);
  const hp=Math.round(def.hp*growth);
  return {
    id, kind: index, x:point.x, z:point.z,
    hp,maxHp:hp,
    angle:0, fx:{}, alert:false, cooldown: .7, wind:0, route: null, hitUntil:0
  };
}
export function strengthenGuardian(floor) {
  const guardian=floor.enemies.find(e=>FOES[e.kind].boss && e.hp>0);
  if (!guardian || guardian.healthBoosted) return;
  const healthRatio=guardian.hp/guardian.maxHp;
  if (floor.depth===DEPTH && FOES[guardian.kind].id==='warden' && !guardian.empowered) {
    guardian.maxHp+=80;
    guardian.empowered=true;
  }
  guardian.maxHp=Math.round(guardian.maxHp*1.25);
  guardian.hp=Math.ceil(healthRatio*guardian.maxHp);
  guardian.healthBoosted=true;
}

export function createFloor(seed, depth, difficulty = 'standard', maxDepth = DEPTH, difficultyVersion = DIFFICULTY_VERSION) {
  const legacy=maxDepth===LEGACY_DEPTH;
  const bossId=legacy?(depth===maxDepth?'warden':null):BOSS_FLOORS[depth];
  const {rules,extraEnemies=0,extraHealingChance}=modeFor(difficulty,difficultyVersion);
  const r = random(seed ^ Math.imul(depth, 0x6a0b425));
  const grid = Array(WIDTH * HEIGHT).fill(0);
  const rooms = [];
  const carved = (x,z) => x > 0 && x < WIDTH-1 && z > 0 && z < HEIGHT-1;
  const carve = (x,z) => { if (carved(x,z)) grid[z*WIDTH+x] = 1; };
  for (let iz=0; iz<3; iz++) {
    for (let ix=0; ix<3; ix++) {
      const w=between(r,6,10), h=between(r,5,8);
      const x=2 + ix*13 + between(r,0,10-w), z=2 + iz*10 + between(r,0,8-h);
      rooms.push({ x,z,w,h,cx:x+Math.floor(w/2),cz:z+Math.floor(h/2) });
      for (let a=x; a<x+w; a++) for (let b=z; b<z+h; b++) carve(a,b);
    }
  }
  function corridor(a,b) {
    const horizontal = r() < .5;
    let x = a.cx, z = a.cz;
    const stepX = () => { while (x!==b.cx) { x+=Math.sign(b.cx-x); carve(x,z); carve(x,z+1); } };
    const stepZ = () => { while (z!==b.cz) { z+=Math.sign(b.cz-z); carve(x,z); carve(x+1,z); } };
    if (horizontal) { stepX(); stepZ(); } else { stepZ(); stepX(); }
    carve(b.cx,b.cz);
  }
  for (let i=0;i<rooms.length;i++) {
    if (i%3<2) corridor(rooms[i],rooms[i+1]);
    if (i<6 && (i%3 === (i<3 ? 1 : 2) || r()<.42)) corridor(rooms[i],rooms[i+3]);
  }
  const start = { x:rooms[0].cx,z:rooms[0].cz };
  const end = { x:rooms[8].cx,z:rooms[8].cz };
  const altarRoom = rooms[between(r,3,6)];
  const altar = { x:altarRoom.cx,z:altarRoom.cz,used:0,stock:[ALTAR_BREAD] };
  const provisions = random(seed ^ Math.imul(depth,0x77a319));
  if (provisions()<.18) altar.stock.push(depth>=5 && provisions()<.2 ? {id:'greaterHeal',price:42} : {id:'heal',price:30});
  const floor = { depth,grid,rooms,start,end,altar,seen:Array(grid.length).fill(0),
    enemies:[],loot:[],chests:[],traps:[], nextId:1, mapFlags:{}, returned:false };
  floor.bossId=bossId??null;
  const occupied = new Set([tile(start.x,start.z), tile(end.x,end.z), tile(altar.x,altar.z)]);
  function point(room, center = false) {
    for (let i=0;i<35;i++) {
      const x = center ? room.cx : between(r,room.x,room.x+room.w-1);
      const z = center ? room.cz : between(r,room.z,room.z+room.h-1);
      const key = tile(x,z);
      if (!occupied.has(key)) { occupied.add(key); return {x,z}; }
      if (center) break;
    }
    for (let z=room.z;z<room.z+room.h;z++) for(let x=room.x;x<room.x+room.w;x++) {
      const key = tile(x,z);
      if (!occupied.has(key)) { occupied.add(key); return {x,z}; }
    }
    return { x:room.cx,z:room.cz };
  }
  function loot(p, spec) { floor.loot.push({ ...p, ...spec, key:floor.nextId++ }); }
  function enemy(p, kind) { floor.enemies.push(spawnFoe(kind,p,depth,floor.nextId++)); }
  const entrySupply=point(rooms[0]);
  if (depth%2) loot(entrySupply, {id:'bread', safe:true});
  const limit = Math.min(7, Math.floor(depth*1.1));
  const lower = Math.max(0, limit-4);
  for (let i=1;i<rooms.length;i++) {
    const room = rooms[i];
    const threat = 1 + (r() < .2+depth*.07 ? 1 : 0) + (depth>4 && r()<.35 ? 1 : 0);
    if(!bossId || i!==8 || legacy) for(let j=0;j<threat;j++) enemy(point(room), between(r,lower,limit));
    if (r()<.85) loot(point(room),lootRoll(r,depth,extraHealingChance));
    if (i===1 || i===5 || r()<.25) {
      const contents = [lootRoll(r,depth,extraHealingChance),lootRoll(r,depth,extraHealingChance)];
      if (depth===1 && i===1) {
        const starter=pick(random(seed^0x1ac54),['hammer','knife','spear','bow']);
        contents[0]={id:starter,safe:true};
        if (starter==='bow') contents[1]={id:'arrow',safe:true};
      }
      floor.chests.push({ ...point(room), key:floor.nextId++, contents, open:false });
    }
    if ((!bossId || i!==8 || legacy) && (depth>1 || i>3)) {
      if (r()<.57) floor.traps.push({ ...point(room), kind:between(r,0,3), key:floor.nextId++, spent:false, revealed:false });
    }
  }
  if (bossId){
    enemy(point(rooms[8]),FOES.findIndex(foe=>foe.id===bossId));
    if(!legacy && depth===maxDepth){
      const warden=floor.enemies.at(-1);
      warden.maxHp+=175;
      warden.hp=warden.maxHp;
    }
    strengthenGuardian(floor);
  }
  if (!legacy && merchantFloors(seed).includes(depth)){
    const stock=createMerchantStock(seed,depth);
    floor.merchant={...point(rooms[0]),stock,purse:16+depth};
  }
  if (rules==='hard' && depth%4===2) floor.loot.shift();

  if (extraEnemies) {
    const roomsWithSpace=rooms.slice(1,bossId?-1:rooms.length);
    for (let i=0;i<extraEnemies;i++) {
      const [room]=roomsWithSpace.splice(between(r,0,roomsWithSpace.length-1),1);
      enemy(point(room),between(r,lower,limit));
    }
  }
  return floor;
}

export function addPackCache(floor,seed,maxDepth) {
  if (floor.packCache) return;
  const rng=random(seed^0x34827fa3);
  const early=maxDepth===LEGACY_DEPTH?[2,3,4]:[3,4,6,7,8,9];
  const late=maxDepth===LEGACY_DEPTH?[5,6,7]:[12,13,14,16,17,18,19];
  const satchel=pick(rng,early), rucksack=pick(rng,late);
  const id=floor.depth===satchel?'satchel':floor.depth===rucksack?'fieldPack':null;
  if (!id) return;
  const chest=floor.chests.at(-1);
  if (chest.open) floor.loot.push({id,x:chest.x,z:chest.z,key:floor.nextId++});
  else chest.contents.push({id});
  floor.packCache=id;
}

export function merchantFloors(seed) {
  const rng=random(seed^0x67a3dc71);
  return [[3,9],[11,19],[21,29]].map(([lo,hi])=>{
    const pool=[];
    for(let depth=lo;depth<=hi;depth++) if(!BOSS_FLOORS[depth]) pool.push(depth);
    return pick(rng,pool);
  });
}

function createMerchantStock(seed,depth) {
  const rng=random(seed ^ Math.imul(depth,0x2fedbb));
  const weapon=pick(rng,itemTypes.weapon.filter(w=>!w.consumable && (w.min??1)<=depth));
  const armor=pick(rng,itemTypes.armor.filter(a=>(a.min??1)<=depth));
  const magic=pick(rng,['cleanse','map','guardRing','mightRing','bolt','idRelic','forgeWeapon']);
  const stock=[
    {id:'bread',count:2,price:19},
    {id:'arrow',count:12,price:18},
    {id:weapon.id,count:1,bonus:1+Math.floor(depth/12),price:44+depth*2},
    {id:armor.id,count:1,bonus:Math.floor(depth/13),price:30+depth*2},
    {id:magic,count:1,price:35+depth}
  ];
  if (rng()<.32) stock.push(depth>=5 && rng()<.2 ?
    {id:'greaterHeal',count:1,price:42} : {id:'heal',count:1,price:30});
  return stock.map((item,index)=>({...item,key:index,safe:true,sold:false}));
}

export function resaleValue(item) {
  const def=ITEMS[item.id];
  const rate={weapon:8,armor:7,food:2,potion:3,scroll:3,ring:5,wand:5};
  if(!def || !rate[def.type]) return 0;
  if(def.consumable) return Math.max(1,Math.floor(item.count*.35));
  const pricedCount=Math.min(item.count,12);
  return Math.max(1,rate[def.type]*pricedCount+(item.appraised?(item.bonus??0)*2:0)
    +(def.type==='wand'?Math.min(item.charges??0,3):0));
}

const coordinates = (index) => ({ x:index%WIDTH, z:Math.floor(index/WIDTH) });
const neighbors = (index) => [index+1,index-1,index+WIDTH,index-WIDTH];

export function addRelicShrine(floor) {
  if(floor.shrine) return;
  const boss=Boolean(floor.bossId && !floor.legacy && floor.depth<DEPTH);
  const schedule=floor.legacy?[2,4,6]:SHRINE_FLOORS;
  if(!boss && !schedule.includes(floor.depth)) return;
  const {x,z}=boss?floor.end:floor.start;
  const room=boss?floor.rooms[8]:floor.rooms[0];
  const taken=new Set([floor.start,floor.end,floor.altar,floor.merchant,...floor.loot,...floor.enemies,...floor.chests,...floor.traps].filter(Boolean)
    .map(v=>tile(v.x,v.z)));
  const candidates=[[2,0],[0,2],[-2,0],[0,-2],[1,1],[-1,-1]].map(([dx,dz])=>({x:x+dx,z:z+dz}));
  for(let sz=room.z;sz<room.z+room.h;sz++)for(let sx=room.x;sx<room.x+room.w;sx++) candidates.push({x:sx,z:sz});
  const spot=candidates.find(p=>p.x>=room.x && p.x<room.x+room.w && p.z>=room.z && p.z<room.z+room.h &&
    !taken.has(tile(p.x,p.z)) && clearAt(floor,p.x,p.z));
  if(spot) floor.shrine={...spot,claimed:false,boss};
}

function findShortcut(floor, distances, rng) {
  const {grid}=floor;
  let shortcut=[], best=0;
  for(let z=2;z<HEIGHT-2;z++)for(let x=2;x<WIDTH-2;x++){
    const at=tile(x,z);
    if(!grid[at]) continue;
    let field;
    for(const step of [1,WIDTH]){
      const gap=[];
      for(let n=1;n<=8;n++){
        if(step===1 && x+n>=WIDTH-1 || step===WIDTH && z+n>=HEIGHT-1) break;
        const index=at+n*step;
        if(!grid[index]) {gap.push(index);continue;}
        if(gap.length>=2){
          field ??= distanceField(floor,x,z);
          const saving=field[index]-n;
          const progress=Math.abs(distances[index]-distances[at])-n;
          const score=saving+Math.max(0,progress)*.55+rng()*2;
          if(saving>=8 && score>best) {shortcut=gap;best=score;}
        }
        break;
      }
    }
  }
  return shortcut;
}

export function changeEscapeRoutes(floor, seed, player) {
  if(floor.escape) return floor.escape;
  const {grid,start,end,rooms}=floor;
  const rng=random(seed^Math.imul(floor.depth,0x74afe5));
  const distances=distanceField(floor,start.x,start.z);
  const shortest=[];
  for(let at=tile(end.x,end.z);distances[at]>0;){
    const next=neighbors(at).find(i=>distances[i]===distances[at]-1);
    shortest.push([at,Math.abs(next-at)]);
    at=next;
  }
  const shortcut=findShortcut(floor,distances,rng);
  for(const i of shortcut) grid[i]=1;

  const protectedCells=new Set();
  const occupiers=[player,start,end,floor.altar,floor.shrine,floor.merchant,...floor.loot,...floor.chests,...floor.traps,...floor.enemies];
  for(const p of occupiers){
    if(!p || p.taken || p.hp<=0) continue;
    for(const [dx,dz] of [[-.25,-.25],[-.25,.25],[.25,-.25],[.25,.25]])
      protectedCells.add(tile(p.x+dx,p.z+dz));
  }
  const isAllowed=(i)=>{
    if(!grid[i] || shortcut.includes(i) || protectedCells.has(i)) return false;
    const {x,z}=coordinates(i);
    return !rooms.some(r=>x>=r.x && x<r.x+r.w && z>=r.z && z<r.z+r.h);
  };
  let sealed=[];
  const first=Math.floor(shortest.length*.22), limit=Math.ceil(shortest.length*.8);
  for(const [center,direction] of shortest.slice(first,limit)){
    if(!isAllowed(center)) continue;
    const across=direction===1?WIDTH:1;
    const sides=[center-across,center+across].filter(isAllowed);
    if(sides.length>1) continue;
    const gate=[center,...sides];
    for(const i of gate) grid[i]=0;
    const test=distanceField(floor,start.x,start.z);
    if(test[tile(end.x,end.z)]>=0 && grid.every((open,i)=>!open || test[i]>=0)){
      sealed=gate;break;
    }
    for(const i of gate) grid[i]=1;
  }
  return floor.escape={shortcut,sealed,patrols:0,nextPatrol:null};
}

export function clearAt(floor,x,z,radius=.22) {
  const x0 = Math.round(x-radius), x1 = Math.round(x+radius);
  const z0 = Math.round(z-radius), z1 = Math.round(z+radius);
  return x0 >= 0 && z0 >= 0 && x1 < WIDTH && z1 < HEIGHT &&
    floor.grid[z0*WIDTH+x0] && floor.grid[z0*WIDTH+x1] && floor.grid[z1*WIDTH+x0] && floor.grid[z1*WIDTH+x1];
}
export function visible(floor,x,z,tx,tz,radius=.015) {
  const d = Math.hypot(tx-x,tz-z);
  const steps = Math.ceil(d*3);
  for (let i=1;i<steps;i++) {
    const f = i/steps;
    if (!clearAt(floor,x+(tx-x)*f,z+(tz-z)*f,radius)) return false;
  }
  return true;
}
export function distanceField(floor,x,z) {
  const result = new Int16Array(floor.grid.length).fill(-1);
  const queue = [tile(x,z)];
  result[queue[0]] = 0;
  for(let i=0;i<queue.length;i++) {
    const current = queue[i];
    for (const next of [current+1,current-1,current+WIDTH,current-WIDTH]) {
      if (floor.grid[next] && result[next]===-1) {
        result[next]=result[current]+1;
        queue.push(next);
      }
    }
  }
  return result;
}
export function reveal(floor,x,z,range) {
  for(let iz=Math.max(1,Math.floor(z-range));iz<=Math.min(HEIGHT-2,Math.ceil(z+range));iz++){
    for(let ix=Math.max(1,Math.floor(x-range));ix<=Math.min(WIDTH-2,Math.ceil(x+range));ix++){
      const t=tile(ix,iz);
      if(floor.grid[t] && !floor.seen[t] && Math.hypot(ix-x,iz-z)<=range && visible(floor,x,z,ix,iz)) floor.seen[t]=1;
    }
  }
}
