import { inAttack, isWardenEnraged, planFoeAttack, WARDEN_SUMMON_TINT, WARDEN_WAVES } from './encounters.mjs';
import { modeFor } from './difficulty.mjs';
import { ITEMS, ITEM_LIST, RELICS, WEAPON_SPECIALS, MYSTERY, APPEARANCES, SINGULAR, FOES, GUARDIAN_ARMS, LEGACY_DEPTH, PALETTE } from './catalog.mjs';
import { WIDTH, HEIGHT, clamp, dist, tile, random, createRun, createFloor, strengthenGuardian, resaleValue, addRelicShrine, addPackCache, packCapacity, altarOffer, changeEscapeRoutes, addItem, bagItem, removeItem, spendItem, lootRoll, spawnFoe, clearAt, visible, distanceField, reveal } from './world.mjs';

const EMPTY_WEAPON = { name:'Bare hands', power:4, rate:.38, range:1.28 };
const EMPTY_ARMOR = { name:'Unarmored', guard:0, weight:0 };
const COMPASS = [[1,0],[-1,0],[0,1],[0,-1]];
const DASH_DURATION = .17;
const ATTACK_BUFFER = .17;
export const SWORD_MOVES = {
  cut:    { angle:1.04, reach:1.64, wind:.082, duration:.28, power:.83, direction: 1, tint:'#f1c282' },
  return: { angle:1.16, reach:1.78, wind:.086, duration:.32, power:.97, direction:-1, tint:'#f4d19e' },
  cleave: { angle:1.43, reach:2.14, wind:.14, duration:.49, power:1.36, direction:1, tint:'#faab64' },
  dash:   { angle:.89, reach:2.0, wind:.045, duration:.31, power:.93, direction:1, tint:'#9ae7d3' }
};
const COMBO = ['cut','return','cleave'];
export const isSword = (id) => id === 'sword' || id === 'greatblade';
const EFFECTS = {
  muddle:'Confused', visions:'Hallucinating', poison:'Poisoned', truesight:'True sight',
  haste:'Hastened', blind:'Blinded', float:'Levitating', sleep:'Asleep', lamp:'Bright light', feint:'Silver Feint', bulwark:'Bulwark', lastInch:'Last Inch ready'
};
const ID_GROUPS = { idPotion:['potion'], idScroll:['scroll'], idWeapon:['weapon'], idArmor:['armor'], idRelic:['ring','wand'] };
const TRAPS = ['Spike plate','Venom dart','Cinder vent','Alarm bell'];

export function itemPresentation(run, item, codex = false) {
  const d = ITEMS[item.id];
  const mystery = !codex && !item.appraised && MYSTERY.has(d.type) && !run?.known[d.id];
  const look = run?.appearance[d.id] ?? 0;
  const index = ITEM_LIST.filter(i=>i.type===d.type).findIndex(i=>i.id===d.id);
  const pigment = MYSTERY.has(d.type) && run && !codex ? look : index;
  const name = mystery ? APPEARANCES[d.type][look] + ' ' + SINGULAR[d.type] : d.name;
  return {
    ...d, name, mystery, shade: MYSTERY.has(d.type) ? pigment : null,
    tint: MYSTERY.has(d.type) ? PALETTE[pigment % PALETTE.length] : d.tint,
    description: mystery ? 'Its properties are unknown in this expedition. Use it or read a matching identification sigil.' : d.description
  };
}

export class Expedition {
  constructor(callback = () => {}) { this.emit = callback; this.run = null; this.phase = 'menu'; }
  get p() { return this.run?.player; }
  get floor() { return this.run?.floors[this.run.depth]; }
  get limit() { return this.run.maxDepth; }
  get guardian() { return this.floor.enemies.find(e=>FOES[e.kind].boss && e.hp>0); }
  get carryingVaultlight() { return this.run.vaultlight?.id==='light'; }
  get mode() { return modeFor(this.run.difficulty,this.run.difficultyVersion); }
  start(seed, mode) {
    this.run = createRun(seed, mode);
    this.prepareFloor('start');
    this.log('The way down is open. Bring the Vaultlight home.', 'gold');
    this.emit('save');
  }
  resume(run) {
    this.run = run;
    run.difficultyVersion ??= 1;
    run.maxDepth ??= LEGACY_DEPTH;
    run.relics ??= [];
    run.titheKills ??= 0;
    run.packUpgrades ??= [];
    run.vaultlight ??= run.lantern?{id:'light'}:null;
    delete run.lantern;
    this.prepareFloor(null);
    this.log('You take up your lantern again.');
  }
  resetTransient() {
    this.phase = 'playing';
    this.shots = [];
    this.cinders = [];
    this.nextShot = 1;
    this.dodge = { charges:2, refill:0, remaining:0, x:0,z:0, echo:0, struck:false };
    this.hurtUntil = 0;
    this.attackUntil = 0;
    this.combat = {
      move:null, combo:0, comboUntil:0, bufferedAttack:null, bufferedDash:0, bufferedSpecial:0,
      charge:null, specialUntil:0, specialDelay:1, hitStop:0
    };
    this.fieldTimer = 0;
    this.mapTimer = 0;
    this.saveAt = this.run.clock + 6;
    this.tickAt = this.run.clock + 1;
    this.blinkAt = this.run.clock + 38;
    this.field = null;
  }
  prepareFloor(entrance) {
    const r = this.run;
    r.floors[r.depth] ??= createFloor(r.seed, r.depth, r.difficulty, this.limit, r.difficultyVersion);
    if (entrance) Object.assign(this.p, this.floor[entrance]);
    this.resetTransient();
    this.rng = random(r.seed ^ (r.depth * 0x1837ba) ^ Math.floor(r.clock * 500));
    const floor=this.floor;
    floor.legacy=this.limit===LEGACY_DEPTH;
    strengthenGuardian(floor);
    addPackCache(floor,r.seed,this.limit);
    addRelicShrine(floor);
    if (this.carryingVaultlight && r.depth < this.limit) {
      const changed=!floor.escape;
      changeEscapeRoutes(floor,r.seed,this.p);
      if (!floor.returned) {
        floor.returned=true;
        const rooms=[floor.rooms[3],floor.rooms[5],floor.rooms[1]]
          .filter(room=>Math.hypot(room.cx-this.p.x,room.cz-this.p.z)>6);
        this.spawnPursuers(rooms.slice(0,this.mode.rules==='hard'?3:2));
      }
      if (this.mode.patrol && floor.escape.nextPatrol===null) floor.escape.nextPatrol=r.clock+this.mode.patrol;
      if(changed && floor.escape.shortcut.length) this.log(floor.escape.sealed.length?
        'A gate seals the old route. New passages appear green when found.':
        'Stone gives way. New passages appear green when found.','warn');
    }
    if (this.carryingVaultlight) this.alertVaultlight();
    reveal(this.floor,this.p.x,this.p.z,this.viewRange());
    this.emit('floor', this.floor);
  }
  alertVaultlight() {
    for (const foe of this.floor.enemies) if (foe.hp>0) foe.alert=true;
    this.fieldTimer=0;
  }
  spawnPursuers(rooms) {
    const f=this.floor;
    for(const room of rooms){
      const foe=spawnFoe(f.depth>3?7:4,{x:room.cx,z:room.cz},f.depth,f.nextId++);
      foe.alert=true;
      foe.pursuer=true;
      foe.cooldown=this.run.clock+.6;
      f.enemies.push(foe);
    }
  }
  updatePursuit() {
    const f=this.floor, escape=f.escape;
    if(!escape || !this.mode.patrol || escape.patrols>=this.mode.pursuit || this.run.clock<escape.nextPatrol) return;
    const p=this.p, route=distanceField(f,p.x,p.z);
    const room=f.rooms.filter(r=>Math.hypot(r.cx-p.x,r.cz-p.z)>8 &&
      !visible(f,p.x,p.z,r.cx,r.cz) &&
      !f.enemies.some(e=>e.hp>0 && Math.hypot(e.x-r.cx,e.z-r.cz)<1.8))
      .sort((a,b)=>route[tile(a.cx,a.cz)]-route[tile(b.cx,b.cz)])[0];
    if(!room) {escape.nextPatrol=this.run.clock+5;return;}
    this.spawnPursuers([room]);
    escape.patrols++;
    escape.nextPatrol=this.run.clock+this.mode.patrol;
    this.log('A pursuer found your trail. Keep moving.','warn');
    this.sound('trap');
  }
  log(text, kind = 'plain') {
    this.run.log.unshift({text,kind});
    this.run.log.length = Math.min(this.run.log.length, 26);
    this.emit('update');
  }
  sound(name) { this.emit('sound', name); }
  visual(name,x,z,tint = '#ddb678',extra = {}) { this.emit('vfx',{name,x,z,tint,...extra}); }
  status(who, effect) { return (who.fx[effect] ?? 0) > this.run.clock; }
  buff(who, effect, seconds) {
    who.fx[effect] = Math.max(who.fx[effect] ?? 0, this.run.clock+seconds);
  }
  activeEffects() {
    const labels=Object.entries(EFFECTS).filter(([id])=>this.status(this.p,id)).map(([,label])=>label);
    if(this.p.food<=20) labels.unshift(this.p.food<=0?'Starving':'Hungry');
    return labels;
  }
  gear(slot) { return bagItem(this.run,this.run.equipment[slot]); }
  passive(name) { return ITEMS[this.gear('ring')?.id]?.passive === name; }
  viewRange() {
    return this.status(this.p,'blind') ? 2.45 : 7 + (this.status(this.p,'lamp') ? 2.7 : 0) + (this.carryingVaultlight ? 1.3 : 0);
  }
  seer() { return this.passive('vision') || this.status(this.p,'truesight'); }
  hasSword() { return isSword(this.gear('weapon')?.id); }
  hasRelic(id) { return this.run.relics.includes(id); }
  relicOffers() {
    const f=this.floor;
    if(!f.shrine || f.shrine.claimed || this.carryingVaultlight || f.shrine.boss && this.guardian) return [];
    const rng=random(this.run.seed^Math.imul(f.depth,0x62d99b));
    const pool=Object.keys(RELICS).filter(id=>!this.hasRelic(id));
    const offers=[];
    while(offers.length<3 && pool.length) offers.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
    return offers;
  }
  claimRelic(id) {
    if(this.phase!=='playing' || this.near()?.kind!=='shrine' || !this.relicOffers().includes(id)) return false;
    this.floor.shrine.claimed=true;
    this.run.relics.push(id);
    if(id==='heart'){
      this.p.maxHp+=18;
      this.p.hp+=18;
    }
    this.log('Relic bound: '+RELICS[id].name+'.','gold');
    this.visual('burst',this.p.x,this.p.z,RELICS[id].tint);
    this.sound('level');
    this.emit('save');
    return true;
  }
  weaponSpecial() { return WEAPON_SPECIALS[this.gear('weapon')?.id]; }
  specialAmmo(spec) { return spec.ammo ? this.run.bag.find(i=>i.id===spec.ammo) : null; }
  dashRefill() {return this.mode.dash*(this.hasRelic('stride')?.8:1);}
  dodgeCharge() {
    const { charges, refill } = this.dodge;
    return charges === 2 ? 1 : clamp(1-refill/this.dashRefill(),0,1);
  }
  specialCharge() {
    const charge = this.combat.charge;
    return charge ? clamp((this.run.clock-charge.started)/charge.duration,0,1) : 0;
  }
  specialReady() { return clamp(1-(this.combat.specialUntil-this.run.clock)/this.combat.specialDelay,0,1); }
  clearCombatInput() {
    if (!this.combat) return;
    this.combat.charge = null;
    this.combat.bufferedAttack = null;
    this.combat.bufferedDash = 0;
    this.combat.bufferedSpecial = 0;
  }
  survey() {
    if (this.phase!=='playing') return;
    let found = 0;
    const f = this.floor, p = this.p;
    for (const trap of f.traps) {
      if (!trap.revealed && dist(trap,p) < (this.passive('search') ? 8 : 5) && visible(f,p.x,p.z,trap.x,trap.z)) {
        trap.revealed = true; found++;
      }
    }
    this.log(found ? 'You spot ' + found + (found===1 ? ' hidden trap.' : ' hidden traps.') : 'You find no hidden traps nearby.');
    this.sound('magic');
  }
  tick(dt, input) {
    if (this.phase !== 'playing') return;
    const r=this.run,p=this.p,floor=this.floor;
    const combat=this.combat;
    if (input.attackPressed || input.attack) combat.bufferedAttack = { aim:input.aim, until:r.clock+ATTACK_BUFFER };
    if (input.dodge) combat.bufferedDash = r.clock+ATTACK_BUFFER;
    if (input.specialPressed) combat.bufferedSpecial = r.clock+ATTACK_BUFFER;
    if (combat.hitStop>0) {
      combat.hitStop=Math.max(0,combat.hitStop-dt);
      return;
    }
    r.clock += dt;
    if (this.dodge.charges<2) {
      this.dodge.refill-=dt;
      if (this.dodge.refill<=0) {
        this.dodge.charges++;
        this.dodge.refill=this.dodge.charges<2 ? this.dashRefill()+this.dodge.refill : 0;
      }
    }
    this.dodge.remaining = Math.max(0,this.dodge.remaining-dt);
    let {x=0,z=0} = input;
    const asleep = this.status(p,'sleep');
    if (asleep) {
      x=z=0;
      this.clearCombatInput();
      if (combat.move) this.attackUntil = r.clock;
      combat.move = null;
      this.dodge.remaining = 0;
    }
    if (x || z) {
      const len=Math.hypot(x,z);
      x/=len; z/=len;
      if (this.status(p,'muddle')) { x=-x; z=-z; }
      if (!combat.move && !combat.charge && !this.dodge.remaining) p.angle=Math.atan2(x,z);
    }
    if (!asleep && combat.bufferedDash>r.clock && !this.dodge.remaining && this.dodge.charges) {
      this.startDash(x,z);
    }
    if (!asleep) this.updateCombatInput(input);
    const weight = ITEMS[this.gear('armor')?.id]?.weight ?? 0;
    const move=combat.move;
    const stance=combat.charge ? .59 : move && r.clock<move.hitAt ? .45 : move ? .8 : 1;
    const speed = this.dodge.remaining>0 ? 13.1 : 3.75*(1-weight)*(this.status(p,'haste') ? 1.42 : 1)*(p.food<=0 ? .83 : 1)*stance*(this.hasRelic('fleet')?1.12:1);
    if (this.dodge.remaining>0) {
      x=this.dodge.x; z=this.dodge.z;
      if (r.clock>=this.dodge.echo) {
        this.visual('dashTrail',p.x,p.z,'#8acdb9',{angle:Math.atan2(x,z)});
        this.dodge.echo=r.clock+.038;
      }
    }
    this.move(p,x*speed*dt,z*speed*dt,.23,true);
    this.advanceCombatMove();
    if (!asleep && !this.dodge.remaining && !combat.move && !combat.charge && combat.bufferedAttack?.until>r.clock && !this.hasSword()) {
      if (this.attack(combat.bufferedAttack.aim)) combat.bufferedAttack=null;
    }
    this.updateTraps();
    if (this.phase!=='playing') return;
    this.pickups();
    if (this.phase!=='playing') return;
    this.fieldTimer -= dt;
    if (this.fieldTimer<=0) {
      this.field=distanceField(floor,p.x,p.z);
      this.fieldTimer=.18;
    }
    for (const e of floor.enemies) {
      if (e.hp>0) this.updateFoe(e,dt);
      if (this.phase!=='playing') return;
    }
    this.updateShots(dt);
    if (this.phase!=='playing') return;
    this.updateCinders();
    this.mapTimer-=dt;
    if (this.mapTimer<=0) {
      reveal(floor,p.x,p.z,this.viewRange());
      if (this.seer() || this.passive('search')) {
        for(const t of floor.traps) if (dist(t,p)<5 && visible(floor,p.x,p.z,t.x,t.z)) t.revealed=true;
      }
      this.mapTimer=.18;
    }
    if (r.clock>=this.tickAt) {
      this.tickAt=r.clock+1;
      this.metabolism();
      if (this.phase!=='playing') return;
      this.updatePursuit();
    }
    if (r.clock>=this.saveAt) { this.saveAt=r.clock+6; this.emit('save'); }
  }
  startDash(x,z) {
    const d=this.dodge,c=this.combat,p=this.p;
    if (d.charges===2) d.refill=this.dashRefill();
    d.charges--;
    d.remaining=DASH_DURATION;
    d.guardUntil=this.run.clock+this.mode.dashGuard;
    d.echo=0;
    d.struck=false;
    d.perfect=false;
    d.x=x || z ? x : Math.sin(p.angle);
    d.z=x || z ? z : Math.cos(p.angle);
    p.angle=Math.atan2(d.x,d.z);
    c.bufferedDash=0;
    if (c.move) this.attackUntil=this.run.clock;
    c.move=null;
    c.charge=null;
    c.combo=0;
    c.comboUntil=0;
    this.visual('dashLaunch',p.x,p.z,'#8ff5d6',{angle:p.angle});
    this.sound('dodge');
  }
  updateCombatInput(input) {
    const c=this.combat,time=this.run.clock,d=this.dodge;
    const weapon=this.gear('weapon'), spec=WEAPON_SPECIALS[weapon?.id];
    if (c.move && time>=c.move.endAt) c.move=null;
    if (spec && !d.remaining && !c.move && time>=c.specialUntil && (input.special || c.bufferedSpecial>time) &&
      !c.charge && (!spec.ammo || this.specialAmmo(spec))) {
      c.charge={ started:time, angle:this.chooseAim(input.aim,spec.range), duration:spec.charge*(this.hasRelic('quicken')?.78:1), ready:false };
      c.bufferedSpecial=0;
      this.sound('charge');
    }
    if (c.charge) {
      c.charge.angle=this.chooseAim(input.aim,spec.range);
      this.p.angle=c.charge.angle;
      const strength=this.specialCharge();
      if (strength>=1 && !c.charge.ready) {
        c.charge.ready=true;
        this.visual('chargeReady',this.p.x,this.p.z,spec.tint);
        this.sound('chargeReady');
      }
      if (!input.special) {
        this.attackUntil=time+spec.wind+.3;
        c.move={name:'special',special:spec,angle:c.charge.angle,weapon:weapon.uid,
          startAt:time,hitAt:time+spec.wind,endAt:this.attackUntil,strength,hit:false};
        c.charge=null;
        c.combo=0;
      }
      return;
    }
    if (!this.hasSword()) return;
    const pending=c.bufferedAttack;
    if (!pending || pending.until<=time || c.move || time<this.attackUntil) return;
    if (d.remaining) {
      if (d.struck) return;
      d.struck=true;
      this.beginSwordMove('dash',Math.atan2(d.x,d.z));
    } else {
      if (time>c.comboUntil) c.combo=0;
      const name=COMBO[c.combo];
      const def=ITEMS[this.gear('weapon').id];
      this.beginSwordMove(name,this.chooseAim(pending.aim,SWORD_MOVES[name].reach+def.range-ITEMS.sword.range));
      c.combo=(c.combo+1)%COMBO.length;
      c.comboUntil=c.move.endAt+.39;
    }
    c.bufferedAttack=null;
  }
  beginSwordMove(name,angle) {
    const time=this.run.clock,weapon=this.gear('weapon'),p=this.p;
    const def=ITEMS[weapon.id],spec=SWORD_MOVES[name];
    const timeScale=(this.status(p,'haste') ? .69 : 1)*(this.passive('dex') ? .78 : 1)*
      (weapon.id==='greatblade' && name!=='dash' ? 1.5 : 1);
    this.attackUntil=time+spec.duration*timeScale;
    this.combat.move={
      name,angle,weapon:weapon.uid,startAt:time,hitAt:time+spec.wind*timeScale,endAt:this.attackUntil,
      reach:spec.reach+def.range-ITEMS.sword.range,hit:false
    };
    p.angle=angle;
  }
  advanceCombatMove() {
    const m=this.combat.move;
    if (!m || m.hit || m.hitAt>this.run.clock) return;
    const weapon=this.gear('weapon');
    if (!weapon || weapon.uid!==m.weapon) { this.combat.move=null; return; }
    m.hit=true;
    if (m.special) { this.resolveSpecial(m,weapon);return; }
    const spec=SWORD_MOVES[m.name],p=this.p;
    if (m.name==='cut' || m.name==='return' || m.name==='cleave') {
      const lunge=m.name==='cleave' ? .34 : .22;
      this.move(p,Math.sin(m.angle)*lunge,Math.cos(m.angle)*lunge,.23,true);
    }
    const halfAngle=spec.angle;
    const power=this.weaponPower(ITEMS[weapon.id],weapon)*spec.power;
    const heavy=m.name==='cleave';
    this.visual('blade',p.x,p.z,spec.tint,{
      angle:m.angle,halfAngle,direction:spec.direction,range:m.reach,heavy,move:m.name
    });
    this.sound(m.name==='dash'?'dashCut':heavy?'cleave':'blade');
    let hit=false;
    for(const e of this.floor.enemies) {
      if (e.hp<=0) continue;
      const gap=dist(e,p), dot=(Math.sin(m.angle)*(e.x-p.x)+Math.cos(m.angle)*(e.z-p.z))/Math.max(.01,gap);
      if (gap>=m.reach || !visible(this.floor,p.x,p.z,e.x,e.z)) continue;
      if (gap>=.57) {
        const offCenter=Math.acos(clamp(dot,-1,1));
        const reach=m.reach*(.83+.17*Math.cos(Math.PI*offCenter/(2*halfAngle)));
        if (offCenter>halfAngle || gap>reach) continue;
      }
      this.damageFoe(e,power,{blade:true,heavy,angle:m.angle,tint:spec.tint});
      if (heavy && e.hp>0 && !FOES[e.kind].boss && !this.status(e,'brace')) {
        this.buff(e,'hold',.18);
        this.buff(e,'brace',1.15);
      }
      hit=true;
    }
    if (hit) {
      this.combat.hitStop=heavy ? .047 : .024;
      this.sound(heavy?'heavyHit':'bladeHit');
    }
  }
  resolveSpecial(m,weapon) {
    const spec=m.special,p=this.p,def=ITEMS[weapon.id];
    const ammo=this.specialAmmo(spec);
    if (spec.ammo && !ammo) return;
    const charged=m.strength>=.7;
    const power=this.weaponPower(def,weapon,0,true)*spec.power*(.64+.36*m.strength);
    const range=spec.range*(.79+.21*m.strength);
    const dx=Math.sin(m.angle), dz=Math.cos(m.angle);
    if (spec.lunge) {
      const distance=spec.lunge*(.66+.34*m.strength);
      for(let i=0;i<6;i++) this.move(p,dx*distance/6,dz*distance/6,.23,true);
    }
    if(spec.guard) this.buff(p,weapon.id==='rapier'?'feint':'bulwark',spec.guard);
    this.combat.specialDelay=spec.cooldown*(this.hasRelic('echo')?.81:1);
    this.combat.specialUntil=this.run.clock+this.combat.specialDelay;
    const effects={angle:m.angle,range,heavy:charged};
    if (spec.shape==='shot') {
      this.visual('chargeReady',p.x,p.z,spec.tint);
      this.sound('shot');
      for(const offset of spec.spread ?? [0]){
        this.shoot(p,m.angle+offset,power,range,'player',spec.shot,spec.pierce??1,
          {slow:spec.slow,poison:spec.poison,returning:spec.returning,appearance:weapon.id==='crossbow'?'arrow':undefined});
      }
      if (ammo) spendItem(this.run,ammo);
      if (def.consumable) spendItem(this.run,weapon);
      return;
    }
    if (spec.shape==='arc') {
      this.visual('blade',p.x,p.z,spec.tint,{...effects,halfAngle:spec.half,direction:-1,move:'special'});
      if (weapon.id==='sword' && this.hasRelic('cinder')) {
        this.cinders.push({x:p.x,z:p.z,dx,dz,threshold:Math.cos(spec.half),range,
          end:this.run.clock+3,next:this.run.clock+.28,power:Math.max(2,power*.22)});
        this.visual('cinder',p.x,p.z,RELICS.cinder.tint,{...effects,halfAngle:spec.half,direction:-1});
      }
    }
    if (spec.shape==='ring') this.visual('shockwave',p.x,p.z,spec.tint,effects);
    if (spec.shape==='line') this.visual('rift',p.x,p.z,spec.tint,{...effects,width:spec.width});
    this.sound(spec.shape==='arc'?'sweep':spec.shape==='ring'?'heavyHit':'cleave');
    const targets=[];
    for(const e of this.floor.enemies) {
      if(e.hp<=0 || !visible(this.floor,p.x,p.z,e.x,e.z)) continue;
      const x=e.x-p.x,z=e.z-p.z,gap=Math.hypot(x,z),along=x*dx+z*dz;
      if(spec.shape==='ring' && gap>=range) continue;
      if(spec.shape==='arc' && (gap>=range || gap>=.57 && along<gap*Math.cos(spec.half))) continue;
      if(spec.shape==='line' && (along<-.18 || along>range || Math.abs(x*dz-z*dx)>spec.width)) continue;
      targets.push(e);
    }
    if (spec.single) targets.sort((a,b)=>dist(a,p)-dist(b,p)).splice(1);
    for(const e of targets) {
      const facing=(e.x-p.x)*Math.sin(e.angle)+(e.z-p.z)*Math.cos(e.angle);
      const bonus=spec.backstab && facing>dist(e,p)*.48 ? spec.backstab : 1;
      this.damageFoe(e,power*bonus,{blade:true,heavy:charged,angle:m.angle,tint:spec.tint,knockback:spec.knockback});
      if(e.hp>0 && spec.slow) this.buff(e,'slow',spec.slow);
      if(e.hp>0 && spec.poison) this.poisonFoe(e,spec.poison);
      if(charged && spec.stagger && e.hp>0 && !FOES[e.kind].boss && !this.status(e,'brace')){
        this.buff(e,'hold',spec.stagger);
        this.buff(e,'brace',1.15);
      }
    }
    if(targets.length) this.combat.hitStop=charged ? .052 : .02;
  }
  updateCinders() {
    const now=this.run.clock, f=this.floor;
    this.cinders=this.cinders.filter(zone=>zone.end>now);
    for(const zone of this.cinders) {
      if (now<zone.next) continue;
      zone.next+=.55;
      for(const e of f.enemies) {
        const dx=e.x-zone.x, dz=e.z-zone.z, gap=Math.hypot(dx,dz);
        if(e.hp>0 && gap<zone.range && (gap<.56 || dx*zone.dx+dz*zone.dz>=gap*zone.threshold) &&
          visible(f,zone.x,zone.z,e.x,e.z)) this.damageFoe(e,zone.power,{dot:true});
      }
    }
  }
  move(who, dx,dz,radius, isPlayer=false) {
    const can=(x,z)=>{
      if (!clearAt(this.floor,x,z,radius)) return false;
      const p=this.p;
      if (isPlayer && !this.dodge.remaining) {
        return !this.floor.enemies.some(e=>e.hp>0 && Math.hypot(e.x-x,e.z-z)<.54 && Math.hypot(e.x-x,e.z-z)<dist(e,p)-.003);
      }
      if (!isPlayer) {
        const gap=Math.hypot(p.x-x,p.z-z);
        return gap>=.57 || gap>=dist(who,p)-.003;
      }
      return true;
    };
    if (can(who.x+dx,who.z)) who.x+=dx;
    if (can(who.x,who.z+dz)) who.z+=dz;
  }
  metabolism() {
    const r=this.run,p=this.p;
    const ring=this.gear('ring');
    const hungerPressure=this.mode.rules!=='story';
    const magic=ring && ITEMS[ring.id].passive && hungerPressure;
    const ringRate=this.passive('hunger') ? .48 : this.passive('regen') || magic ? 1.18 : 1;
    const rate=ringRate*this.mode.food*(this.hasRelic('ration')?.78:1)*(this.carryingVaultlight && hungerPressure?1.24:1);
    p.food=Math.max(0,p.food-.245*rate);
    if(p.food<=20 && !p.hungerWarn) {p.hungerWarn=true;this.log('Your strength is fading. Eat something.','warn');}
    if(p.food>20) p.hungerWarn=false;
    if (p.food<=0) { this.damagePlayer(2,'starvation',true); return; }
    if (this.status(p,'poison')) this.damagePlayer(2,'poison',true);
    if (p.hp>0 && p.food>16 && (this.passive('regen') || r.clock - (p.lastHit ?? -100)>8)) {
      p.hp=Math.min(p.maxHp,p.hp+(this.passive('regen') ? .94 : this.mode.rest));
    }
    if (this.passive('blink') && r.clock>this.blinkAt) {
      this.blinkAt=r.clock+30+this.rng()*30; this.blink();
      this.log('Fractured Orbit folds the passage around you.');
    }
  }
  addLoot(spec,x,z) { this.floor.loot.push({...spec,x,z,key:this.floor.nextId++}); }
  receive(spec) {
    const r=this.run;
    const def=ITEMS[spec.id];
    if (def.type==='pack') {
      if (r.packUpgrades.includes(spec.id)) return true;
      r.packUpgrades.push(spec.id);
      const message=def.name+' adds '+def.slots+' pack slots. Capacity is now '+packCapacity(r)+'.';
      this.log(message,'gold');
      this.emit('packUpgrade',message);
      this.visual('burst',this.p.x,this.p.z,def.tint); this.sound('pick');
      return true;
    }
    if (spec.id==='coin') {
      r.gold+=spec.count ?? 1; r.stats.found+=spec.count ?? 1; this.sound('coin'); return true;
    }
    const previous = r.bag.find(i=>i.id===spec.id);
    const item = addItem(r,spec.id,spec);
    if (!item) return false;
    const d=ITEMS[item.id];
    if (!previous && (d.type==='potion' || d.type==='food' || d.type==='wand' || d.type==='scroll') && r.quick.includes(null)) {
      r.quick[r.quick.indexOf(null)] = item.uid;
    }
    this.log('Picked up ' + itemPresentation(r,item).name + '.');
    this.sound('pick');
    return true;
  }
  pickups() {
    const p=this.p;
    for (const spec of this.floor.loot) {
      if (spec.id==='light' || spec.taken || (spec.delayUntil ?? 0)>this.run.clock || dist(spec,p)>.64) continue;
      if (this.receive(spec)) {
        spec.taken=true;
        if(ITEMS[spec.id].type==='pack') this.emit('save');
      }
      else if (this.run.clock>(this.packWarn??0)) { this.packWarn=this.run.clock+5; this.log('Your pack is full.', 'warn'); }
    }
  }
  liftDestination() {
    const r=this.run, f=this.floor;
    return this.carryingVaultlight && this.limit!==LEGACY_DEPTH && f.bossId ? Math.max(1,r.depth-5) : null;
  }
  merchantQuote(uid) {
    const item=bagItem(this.run,uid);
    if(!item || Object.values(this.run.equipment).includes(uid)) return 0;
    return resaleValue(item);
  }
  trade(action,key) {
    if(this.phase!=='playing' || this.near()?.kind!=='merchant') return {ok:false,message:'Move closer to the merchant.'};
    const r=this.run, shop=this.floor.merchant;
    if(action==='buy'){
      const offer=shop.stock.find(x=>x.key===key && !x.sold);
      if(!offer) return {ok:false,message:'That stock is sold out.'};
      if(r.gold<offer.price) return {ok:false,message:'You need '+offer.price+' gold.'};
      if(!this.receive(offer)) return {ok:false,message:'Your pack is full.'};
      r.known[offer.id]=true;
      r.gold-=offer.price;
      r.stats.spent+=offer.price;
      shop.purse+=offer.price;
      offer.sold=true;
    } else if(action==='sell'){
      const item=bagItem(r,key), price=this.merchantQuote(key);
      if(!price) return {ok:false,message:'Unequip the item before selling it.'};
      if(shop.purse<price) return {ok:false,message:'The merchant cannot afford this item.'};
      const name=itemPresentation(r,item).name;
      removeItem(r,item);
      r.gold+=price;
      shop.purse-=price;
      this.log('Sold '+name+' for '+price+' gold.','gold');
    } else return {ok:false,message:'Unknown trade.'};
    this.sound('coin');
    this.emit('save');
    this.emit('update');
    return {ok:true};
  }
  near() {
    if (!this.floor || !this.p) return null;
    const f=this.floor, r=this.run,p=this.p;
    const targets=f.chests.filter(c=>!c.open).map(c=>({kind:'chest',point:c,label:'Open chest'}));
    const vaultlight=f.loot.find(item=>item.id==='light' && !item.taken);
    if(vaultlight && !this.carryingVaultlight) targets.unshift({kind:'vaultlight',point:vaultlight,label:'Take the Vaultlight'});
    if(f.shrine && !f.shrine.claimed && !this.carryingVaultlight && (!f.shrine.boss || !this.guardian))
      targets.push({kind:'shrine',point:f.shrine,label:'Choose a relic'});
    if(f.merchant) targets.push({kind:'merchant',point:f.merchant,label:'Trade with the merchant'});
    const lift=this.liftDestination();
    if(lift) targets.push({kind:'lift',point:f.start,label:'Take the lift to floor '+lift,destination:lift});
    else targets.push({kind:'up',point:f.start,label:r.depth>1?'Climb stairs':'Leave with the Vaultlight'});
    if(r.depth<this.limit) targets.push({kind:this.guardian?'sealed':'down',point:f.end,
      label:this.guardian?'Stairs sealed by '+FOES[this.guardian.kind].name:'Descend to floor '+(r.depth+1)});
    const offer=altarOffer(f.altar);
    if (offer) targets.push({kind:'altar',point:f.altar,label:'Buy '+ITEMS[offer.id].name+' · '+offer.price+' gold',offer});
    return targets.filter(t=>!(t.kind==='up' && r.depth===1 && !this.carryingVaultlight) && dist(t.point,p)<1.26 && visible(f,p.x,p.z,t.point.x,t.point.z))
      .sort((a,b)=>dist(a.point,p)-dist(b.point,p))[0] ?? null;
  }
  interact() {
    if (this.phase!=='playing' || this.status(this.p,'sleep')) return;
    const t=this.near(),r=this.run;
    if (!t) return;
    if (t.kind==='vaultlight') {
      t.point.taken=true;
      r.vaultlight={id:t.point.id};
      this.alertVaultlight();
      this.log('Vaultlight secured. Bring it back to the surface.','gold');
      this.log('Every living enemy on this floor senses the Vaultlight.','warn');
      this.visual('burst',this.p.x,this.p.z,'#7be5d3'); this.sound('level');
      this.emit('save');
      return;
    }
    if (t.kind==='shrine') {this.emit('relic',this.relicOffers());return;}
    if (t.kind==='merchant') {this.emit('merchant');return;}
    if (t.kind==='sealed') {this.log('Defeat the guardian to open the stairs.','warn');return;}
    if (t.kind==='chest') {
      t.point.open=true;
      const offsets=[[.43,0],[-.42,0],[0,.43],[0,-.43]];
      for(const [i,item] of t.point.contents.entries()){
        const [a,b]=offsets[i%offsets.length];
        this.addLoot(item,t.point.x+a,t.point.z+b);
      }
      this.visual('burst',t.point.x,t.point.z,'#d7b679'); this.sound('chest');
      return;
    }
    if (t.kind==='altar') {
      const {id,price}=t.offer;
      if (r.gold<price) { this.log('The altar requires '+price+' gold.','warn'); return; }
      if (!this.receive({id,safe:true})) {
        this.log('Your pack is full.','warn'); return;
      }
      r.gold-=price; r.stats.spent+=price; t.point.used++;
      this.sound('coin'); this.emit('save'); return;
    }
    if (t.kind==='up' && r.depth===1) { this.finish(true); return; }
    const ascending=t.kind==='up'||t.kind==='lift';
    r.depth=t.destination??r.depth+(ascending?-1:1);
    r.deepest=Math.max(r.deepest,r.depth);
    this.prepareFloor(ascending?'end':'start');
    this.log(t.kind==='lift'?'The lift carries you to floor '+r.depth+'.':
      ascending?'You climb to floor '+r.depth+'.':'You descend to floor '+r.depth+'.','gold');
    this.sound('step'); this.emit('save');
  }
  updateTraps() {
    const p=this.p,f=this.floor;
    if (this.status(p,'float')) return;
    for(const t of f.traps) {
      if (t.spent || dist(p,t)>.43) continue;
      t.spent=t.revealed=true;
      if (this.hasRelic('salt') && !f.saltUsed) {
        f.saltUsed=true;
        this.log('Bitter Salt shattered the '+TRAPS[t.kind].toLowerCase()+'.','gold');
        this.sound('magic');
        this.visual('burst',t.x,t.z,RELICS.salt.tint);
        continue;
      }
      this.log(TRAPS[t.kind]+' triggered!', 'warn');
      this.visual('burst',t.x,t.z,'#e5664b'); this.sound('trap');
      if (t.kind===3) { for(const e of f.enemies) e.alert=true; continue; }
      this.damagePlayer((8+(t.kind===2?4:0)+Math.min(this.run.depth,12))*(this.hasRelic('grit')?2/3:1),TRAPS[t.kind].toLowerCase(),true);
      if (t.kind===1) this.buff(p,'poison',7);
      if (t.kind===2) this.buff(p,'blind',3);
      if (this.phase!=='playing') return;
    }
  }
  chooseAim(aim,range,auto=true) {
    const p=this.p;
    if (aim && Math.hypot(aim.x-p.x,aim.z-p.z)>.14) return Math.atan2(aim.x-p.x,aim.z-p.z);
    const close=auto && this.floor.enemies.filter(e=>e.hp>0 && dist(e,p)<range+.45 && visible(this.floor,p.x,p.z,e.x,e.z) && this.foeVisible(e))
      .sort((a,b)=>dist(a,p)-dist(b,p))[0];
    return close ? Math.atan2(close.x-p.x,close.z-p.z) : p.angle;
  }
  foeVisible(e) {
    return this.seer() || (!this.status(e,'invisible') && !(FOES[e.kind].trait==='veil' && !this.status(e,'null') && Math.sin(this.run.clock*2+e.id)> .48));
  }
  weaponPower(def,weapon,adjustment=0,special=false) {
    const p=this.p;
    const bonus=adjustment+(weapon?.bonus ?? 0)+p.strength-p.weak+
      (this.passive('strength')?3:0)+(this.passive('damage')?4:0);
    const primed=this.status(p,'lastInch');
    if(primed) p.fx.lastInch=0;
    const mastery=this.hasRelic(special?'focus':'edge')?(special?1.2:1.15):1;
    const vow=this.carryingVaultlight&&this.hasRelic('resolve')?1.18:1;
    return Math.max(2,(def.power+bonus)*this.mode.power*(primed?1.45:1)*mastery*vow);
  }
  attack(aim) {
    const r=this.run,p=this.p;
    if (r.clock<this.attackUntil || this.status(p,'sleep')) return;
    const weapon=this.gear('weapon'), d=ITEMS[weapon?.id] ?? EMPTY_WEAPON;
    const ammo=this.specialAmmo(d);
    const unloaded=d.ammo && !ammo;
    const shot=d.shot && !unloaded;
    const range=unloaded?1.48:d.range;
    const rate=d.rate*(this.status(p,'haste') ? .63 : 1)*(this.passive('dex') ? .72 : 1);
    const power=this.weaponPower(d,weapon,unloaded?5-d.power:0);
    p.angle=this.chooseAim(aim,range);
    this.attackUntil=r.clock+rate;
    const halfAngle=Math.acos(d.arc??.37);
    this.combat.strike={angle:p.angle,startAt:r.clock,shot,halfAngle};
    if (shot) this.visual('release',p.x,p.z,'#e9b67b',{angle:p.angle});
    else this.visual('swing',p.x,p.z,'#e9b67b',{angle:p.angle,range,halfAngle,direction:1});
    this.sound(shot?'shot':'swing');
    if (shot) {
      const kind=d.projectile??(d.id==='disc'?'disc':d.id==='dart'?'needle':'arrow');
      this.shoot(p,p.angle,power,range,'player',kind,d.pierce?2:1,{slow:d.slow?3:0});
      if (ammo) spendItem(r,ammo);
      if (d.consumable) spendItem(r,weapon);
      return true;
    }
    for (const e of this.floor.enemies) {
      const gap=dist(e,p), dot=(Math.sin(p.angle)*(e.x-p.x)+Math.cos(p.angle)*(e.z-p.z))/Math.max(.01,gap);
      if (e.hp>0 && gap<range && (gap<.72 || dot>(d.arc??.37)) && visible(this.floor,p.x,p.z,e.x,e.z)) this.damageFoe(e,power);
    }
    return true;
  }
  shoot(who,angle,power,range,owner,kind,pierce=1,traits={}) {
    this.shots.push({
      id:this.nextShot++,x:who.x+Math.sin(angle)*.35,z:who.z+Math.cos(angle)*.35,angle,
      speed:owner==='player'?13:6.4,range,power,owner,kind,pierce,hits:[],...traits
    });
  }
  updateShots(dt) {
    const f=this.floor;
    for (const s of this.shots) {
      if (s.dead) continue;
      if (s.home) {
        if (dist(s,this.p)<.56) {s.dead=true;continue;}
        s.angle=Math.atan2(this.p.x-s.x,this.p.z-s.z);
      }
      const delta=Math.min(s.range,s.speed*dt);
      const n=Math.max(1,Math.ceil(delta/.18));
      for (let step=0;step<n && !s.dead;step++) {
        const stepSize=delta/n;
        const previousX=s.x,previousZ=s.z;
        s.x+=Math.sin(s.angle)*stepSize; s.z+=Math.cos(s.angle)*stepSize;
        s.range-=stepSize;
        if (!clearAt(f,s.x,s.z,.02)) {
          if (s.returning && !s.home) {
            s.x=previousX;s.z=previousZ;s.range=0;
          } else s.dead=true;
          break;
        }
        if (s.owner==='enemy') {
          if (dist(s,this.p)<.53) {
            this.damagePlayer(s.power,'a vault bolt');
            s.dead=true;
          }
          continue;
        }
        for (const e of f.enemies) {
          if (e.hp<=0 || dist(s,e)>(FOES[e.kind].boss?.83:.53) || s.hits.includes(e.id)) continue;
          s.hits.push(e.id);
          this.damageFoe(e,s.power);
          if(s.kind==='ice'||s.kind==='shock') this.visual('spellImpact',s.x,s.z,s.kind==='ice'?'#8ff2ff':'#b0b1ff',{range:1.1});
          if (s.kind==='ice') this.buff(e,'slow',5);
          if (s.slow) this.buff(e,'slow',s.slow);
          if (s.poison && e.hp>0) this.poisonFoe(e,s.poison);
          if (s.kind==='fire') {
            for(const other of f.enemies) if(other!==e && other.hp>0 && dist(e,other)<2.4) this.damageFoe(other,s.power*.58);
            this.visual('spellImpact',s.x,s.z,'#f48d53',{range:2.4,heavy:true});
          }
          if (!s.returning && --s.pierce<=0) { s.dead=true; break; }
        }
      }
      if (s.range<=.01) {
        if (s.returning && !s.home) this.returnDisc(s);
        else s.dead=true;
      }
    }
    this.shots=this.shots.filter(s=>!s.dead);
  }
  returnDisc(s) {
    s.home=true;
    s.range=8;
    s.hits=[];
    if (s.kind!=='returning' || !this.hasRelic('secondCut')) return;
    const offset=.63, dx=Math.cos(s.angle)*offset, dz=-Math.sin(s.angle)*offset;
    const positions=[{x:s.x+dx,z:s.z+dz},{x:s.x-dx,z:s.z-dz}].filter(p=>clearAt(this.floor,p.x,p.z,.03));
    if(positions.length!==2) return;
    s.dead=true;
    for(const p of positions) this.shots.push({...s,...p,id:this.nextShot++,dead:false,power:s.power*.6,hits:[]});
    this.visual('burst',s.x,s.z,RELICS.secondCut.tint);
  }
  poisonFoe(e,seconds) {
    if(!this.status(e,'poison')) e.poisonAt=this.run.clock+.55;
    this.buff(e,'poison',seconds);
  }
  damageFoe(e, amount, impact=null) {
    if (e.hp<=0) return;
    const d=FOES[e.kind], p=this.p, r=this.run;
    const wasEnraged=d.boss&&isWardenEnraged(e,this.mode.rules);
    if(!e.hitUntil && !impact?.dot && this.hasRelic('quarry')) amount*=1.25;
    const damage=Math.min(e.hp,Math.max(1,Math.round(amount*(.9+this.rng()*.2))));
    e.hp-=damage;
    e.alert=true; e.hitUntil=r.clock+.18; e.fx.invisible=0;
    if (impact?.blade) this.visual('bladeHit',e.x,e.z,impact.tint,impact);
    else { this.visual('hit',e.x,e.z,d.color); this.sound('hit'); }
    if (!impact?.dot) this.visual('damageNumber',e.x,e.z,impact?.tint??'#ffe0a6',{amount:damage,heavy:impact?.heavy,elite:d.boss});
    if (e.hp>0) {
      if (d.boss&&!wasEnraged&&isWardenEnraged(e,this.mode.rules)) {
        this.visual('wardenPhase',e.x,e.z,'#ff83aa',{range:2.9});
        this.log(d.name+' is enraged.','warn');
        this.sound('wardenPhase');
      }
      if (impact?.dot) return;
      const gap=Math.max(.1,dist(e,p)), impulse=d.boss ? .1 : impact?.knockback ?? (impact?.heavy ? .51 : .24);
      const dx=(e.x-p.x)*impulse/gap/3, dz=(e.z-p.z)*impulse/gap/3;
      for(let i=0;i<3;i++) this.move(e,dx,dz,.24);
      return;
    }
    r.kills++; this.addXP(d.xp);
    if(!e.pursuer && this.hasRelic('marrow')) p.hp=Math.min(p.maxHp,p.hp+2);
    if (this.hasRelic('tithe') && ++r.titheKills%4===0) {
      p.food=Math.min(100,p.food+7);
      this.log('Grave Tithe restores seven satiety.','gold');
    }
    this.visual('vanquish',e.x,e.z,d.color,{heavy:d.boss});
    this.log(d.name+' fell.', d.boss?'gold':'plain');
    if (d.boss) {
      delete e.summon;
      if(r.depth===this.limit) this.addLoot({id:'light'},e.x,e.z);
      else {
        this.receive({id:'coin',count:4+Math.floor(r.depth/5)});
        const {x,z}=this.floor.end;
        this.addLoot({id:'bread',count:2,safe:true},x,z);
        const arms=GUARDIAN_ARMS[r.depth];
        if(arms) this.addLoot({id:arms,bonus:Math.ceil(r.depth/10),safe:true},x,z);
        if(arms==='crossbow') this.addLoot({id:'arrow',count:12,safe:true},x,z);
        this.log('The seal breaks. The stairs and relic are now open.','gold');
      }
      this.emit('save');
    }
    else if (!e.pursuer && !e.summoned && this.rng()<this.mode.drop) this.addLoot(lootRoll(this.rng,r.depth,this.mode.extraHealingChance),e.x,e.z);
  }
  addXP(xp) {
    const r=this.run,p=this.p;
    r.xp+=xp;
    while (r.xp>=this.nextLevel()) {
      r.xp-=this.nextLevel();
      r.level++; p.maxHp+=7; p.hp=Math.min(p.maxHp,p.hp+this.mode.levelHeal); p.strength+=1;
      this.log('You reached level '+r.level+'.','gold');
      this.sound('level'); this.visual('burst',p.x,p.z,'#e8c487');
    }
  }
  nextLevel() { return Math.round(28 + (this.run.level-1)*17 + (this.run.level-1)**1.3*2); }
  damagePlayer(raw,cause,hazard=false,trait=null) {
    const p=this.p,r=this.run;
    if (this.phase!=='playing') return false;
    if (!hazard && this.dodge.remaining && r.clock<(this.dodge.guardUntil??0)) {
      if (this.hasRelic('lastInch') && !this.dodge.perfect) {
        this.dodge.perfect=true;
        this.buff(p,'lastInch',4);
        this.visual('burst',p.x,p.z,RELICS.lastInch.tint);
        this.sound('chargeReady');
      }
      return false;
    }
    if (!hazard && (this.run.clock<this.hurtUntil || this.status(p,'feint'))) return false;
    const mode=this.mode;
    const armor=this.gear('armor');
    const guard=(ITEMS[armor?.id] ?? EMPTY_ARMOR).guard+(armor?.bonus ?? 0)+(this.passive('guard') ? 2 : 0)+(this.hasRelic('carapace')?2:0);
    const afterArmor=raw*mode.harm-(hazard?0:guard);
    const mitigation=!hazard&&this.status(p,'bulwark')?.3:1;
    const damage=Math.max(1,Math.round(afterArmor*mitigation))*(hazard?1:mode.foeDamage);
    p.hp=Math.max(0,p.hp-damage);
    p.lastHit=r.clock;
    if (!hazard) this.hurtUntil=r.clock+.37;
    this.sound('hurt'); this.visual('hurt',p.x,p.z,'#ff644c');
    this.visual('damageNumber',p.x,p.z,'#ff7966',{amount:damage,player:true,heavy:damage>15});
    if (trait==='poison') this.buff(p,'poison',5);
    if (trait==='weak' && !this.passive('sustain')) p.weak=Math.min(6,p.weak+1);
    if (trait==='rust' && armor && !armor.sealed && !this.passive('rust') && this.rng()<.27 && armor.bonus>-3) {
      armor.bonus--; this.log('Your armor corrodes.','warn');
    }
    if (!p.hp) this.finish(false,cause);
    return true;
  }
  wardenSummonSpots(warden, count) {
    const f=this.floor;
    const distances=distanceField(f,warden.x,warden.z);
    const occupied=[...f.enemies.filter(e=>e.hp>0),this.p,f.end,f.start];
    const candidates=[];
    for(let i=0;i<distances.length;i++) {
      if(distances[i]<2 || distances[i]>8) continue;
      const point={x:i%WIDTH,z:Math.floor(i/WIDTH)};
      if(occupied.some(e=>dist(e,point)<(e===this.p?1.75:1))) continue;
      candidates.push({point,priority:Math.abs(distances[i]-4)});
    }
    candidates.sort((a,b)=>a.priority-b.priority);
    const spots=[];
    for(const {point} of candidates) {
      if(spots.some(other=>dist(other,point)<1.5)) continue;
      spots.push(point);
      if(spots.length===count) break;
    }
    return spots;
  }
  updateWardenSummon(warden) {
    const time=this.run.clock,f=this.floor;
    if(warden.summon) {
      if(time<warden.summon.release) return true;
      for(const {x,z,kind} of warden.summon.spots) {
        const foe=spawnFoe(kind,{x,z},f.depth,f.nextId++);
        foe.alert=true;
        foe.summoned=true;
        foe.cooldown=time+.65;
        f.enemies.push(foe);
        if(dist(foe,this.p)<this.viewRange()+1 && visible(f,this.p.x,this.p.z,x,z))
          this.visual('spellImpact',x,z,WARDEN_SUMMON_TINT,{range:.9});
      }
      delete warden.summon;
      warden.summonWave=(warden.summonWave??0)+1;
      warden.summonReadyAt=time+2.3;
      warden.cooldown=time+.45;
      this.log(warden.summonWave===1?'Reinforcements emerge from the rifts.':'The Warden’s last guard arrives.','warn');
      this.emit('save');
      return true;
    }
    const wave=WARDEN_WAVES[warden.summonWave??0];
    if(!wave || warden.hp>warden.maxHp*wave.health || !warden.alert || warden.wind || warden.afterVolley ||
      time<(warden.summonReadyAt??0) || this.status(warden,'hold')) return false;
    const spots=this.wardenSummonSpots(warden,wave.enemies.length);
    if(spots.length<wave.enemies.length) {
      warden.summonReadyAt=time+.35;
      return false;
    }
    warden.summon={
      started:time,release:time+1.15,
      spots:spots.map((point,i)=>({...point,kind:FOES.findIndex(e=>e.id===wave.enemies[i])}))
    };
    this.log('The Hollow Warden opens summoning rifts.','warn');
    this.sound('wardenPhase');
    this.emit('save');
    return true;
  }
  updateFoe(e,dt) {
    const p=this.p,f=this.floor,d=FOES[e.kind],time=this.run.clock;
    if (this.status(e,'poison') && time>=(e.poisonAt??0)) {
      e.poisonAt=time+.63;
      this.damageFoe(e,2+Math.floor(this.run.level*.33),{dot:true});
      if (e.hp<=0) return;
    }
    if (e.afterVolley && time>=e.afterVolley.release) {
      this.fireCrown(e.afterVolley,d,Math.PI/12,12);
      e.afterVolley=null;
    }
    if (d.id==='warden' && this.updateWardenSummon(e)) return;
    if (this.status(e,'hold')) { e.wind=0; e.attack=null; return; }
    const gap=dist(e,p);
    const line=gap<14 && visible(f,e.x,e.z,p.x,p.z);
    const trait=this.status(e,'null') ? null : d.trait;
    const mode=this.mode;
    const awareness=this.passive('stealth')?3.4:this.passive('alarm')?12:6.7;
    const hunted=this.carryingVaultlight;
    if (hunted || line && gap<awareness*mode.awareness) e.alert=true;
    if (!e.alert) return;
    let angle=Math.atan2(p.x-e.x,p.z-e.z);
    if (e.wind) {
      if (time<e.wind && e.attack) return;
      const attack=e.attack;
      e.wind=0;
      e.attack=null;
      const frenzy=d.boss&&isWardenEnraged(e,mode.rules);
      e.cooldown=time+(frenzy?(e.empowered?.78:.9):d.boss?1.12:1.22)*mode.recovery;
      if(attack) this.resolveFoeAttack(e,d,attack,trait);
      return;
    }
    const retreat=this.status(e,'fear'), muddle=this.status(e,'muddle');
    const reach=d.range ?? d.reach;
    if (line && gap<(d.boss?8.2:reach) && !retreat && !muddle && e.cooldown<time) {
      e.angle=angle;
      e.attack=planFoeAttack(e,d,angle,gap,time,mode.rules,p);
      e.wind=e.attack.release;
      if(d.boss || d.id==='knight') this.sound('enemyWindup');
      return;
    }
    if (line && gap<reach*.82 && !retreat && !muddle) return;
    const radius=d.boss?.38:.23;
    const needsRoute=!line || hunted && !visible(f,e.x,e.z,p.x,p.z,radius);
    if (needsRoute && this.field) {
      let x=Math.round(e.x),z=Math.round(e.z),best=this.field[tile(x,z)],target=null;
      if (best<0 || !hunted && best>70) return;
      for(const [a,b] of COMPASS) {
        const score=this.field[tile(x+a,z+b)];
        if(score>=0 && score<best) { best=score;target={x:x+a,z:z+b}; }
      }
      if (!target) return;
      angle=Math.atan2(target.x-e.x,target.z-e.z);
    }
    if (retreat) angle+=Math.PI;
    if (muddle) angle+=Math.sin(time*7+e.id)*2.83;
    e.angle=angle;
    const slow=this.status(e,'slow')?.44:1, fast=this.status(e,'fast')?1.6:1;
    const pace=d.speed*mode.foeSpeed*slow*fast*dt;
    this.move(e,Math.sin(angle)*pace,Math.cos(angle)*pace,radius);
  }
  resolveFoeAttack(e,def,attack,trait) {
    const p=this.p,f=this.floor;
    this.visual('enemyImpact',attack.x,attack.z,attack.tint,{shape:attack.shape,angle:attack.angle,range:attack.range,width:attack.width,half:attack.half,heavy:def.boss});
    if(attack.name==='cast'||attack.spread){
      for(const offset of attack.spread??[0]) this.shoot(attack,attack.angle+offset,def.damage*attack.power,attack.range,'enemy',def.id);
      return;
    }
    if(attack.volley){
      this.fireCrown(attack,def,0,attack.volley);
      if(attack.frenzy && def.id==='warden') e.afterVolley={...attack,started:this.run.clock,release:this.run.clock+.33};
    }
    if(def.boss) this.sound('enemyImpact');
    if(attack.rush){
      const dx=Math.sin(attack.angle)*attack.rush/20,dz=Math.cos(attack.angle)*attack.rush/20;
      for(let step=0;step<20;step++) this.move(e,dx,dz,.38);
    }
    if(inAttack(attack,p)&&visible(f,attack.x,attack.z,p.x,p.z))
      this.damagePlayer(def.damage*attack.power,def.name,false,trait);
  }
  fireCrown(attack,def,offset,count) {
    for(let i=0;i<count;i++){
      const angle=offset+i*Math.PI*2/count;
      this.shoot(attack,angle,def.damage*.64,8,'enemy','boss');
    }
    if(offset) this.visual('spellImpact',attack.x,attack.z,attack.tint,{range:2.3,heavy:true});
  }
  finish(win,cause='') {
    if (this.phase!=='playing' || win && !this.carryingVaultlight) return;
    this.phase=win?'won':'lost';
    this.sound(win?'level':'death');
    const r=this.run;
    const score=r.deepest*120+r.kills*22+r.gold+(win?1800:0);
    this.emit('end',{win,cause,score,depth:r.deepest,kills:r.kills,time:Math.round(r.clock),gold:r.gold,seed:r.seed,mode:r.difficulty,difficultyVersion:r.difficultyVersion});
  }
  blink() {
    const rooms=this.floor.rooms.filter(room=>Math.hypot(room.cx-this.p.x,room.cz-this.p.z)>5);
    const safe=rooms.filter(room=>!this.floor.enemies.some(e=>e.hp>0 && Math.hypot(room.cx-e.x,room.cz-e.z)<1.5));
    const room=(safe.length?safe:rooms)[Math.floor(this.rng()*(safe.length||rooms.length))];
    if (!room) return;
    this.visual('burst',this.p.x,this.p.z,'#a48cf1'); this.p.x=room.cx; this.p.z=room.cz;
    this.visual('burst',this.p.x,this.p.z,'#a48cf1');
  }
  use(uid, aim) {
    const r=this.run,p=this.p,item=bagItem(r,uid);
    if (!item || this.phase!=='playing' || this.status(p,'sleep')) return false;
    const d=ITEMS[item.id];
    if (['weapon','armor','ring'].includes(d.type)) {
      const old=this.gear(d.type);
      if (old?.cursed) { this.log('A curse binds your '+ITEMS[old.id].name+'.','warn'); return false; }
      r.equipment[d.type]=old===item ? null : uid;
      if (d.type==='weapon') {
        this.clearCombatInput();
        this.combat.move=null;
        this.combat.combo=0;
      }
      if (old!==item) { r.known[item.id]=true; item.appraised=true; }
      this.log((old===item?'Removed ':'Equipped ')+d.name+'.',item.cursed?'warn':'plain');
      this.sound('pick'); return true;
    }
    if (d.type==='wand' && item.charges<=0) { this.log('The rod has no charges.','warn'); return false; }
    r.known[item.id]=true; item.appraised=true;
    if (d.type==='food') {
      p.food=Math.min(100,p.food+d.nutrition);
      if (d.id==='fruit') p.hp=Math.min(p.maxHp,p.hp+5);
      this.sound('pick');
    } else {
      this.sound('magic');
      this.visual('burst',p.x,p.z,d.tint);
      this.applyMagic(d,aim);
    }
    if (d.type==='wand') item.charges--;
    else spendItem(r,item);
    this.log('Used '+d.name+'.');
    this.emit('update');
    return true;
  }
  drop(uid) {
    const item=bagItem(this.run,uid);
    if (!item) return;
    if (item.cursed && Object.values(this.run.equipment).includes(uid)) { this.log('The cursed item will not come off.','warn'); return; }
    if (this.run.equipment.weapon===uid) {
      this.clearCombatInput();
      this.combat.move=null;
      this.combat.combo=0;
    }
    removeItem(this.run,item);
    this.addLoot({...item,delayUntil:this.run.clock+2},this.p.x,this.p.z);
    this.log('Dropped '+itemPresentation(this.run,item).name+'.');
  }
  applyMagic(d,aim) {
    const r=this.run,p=this.p,f=this.floor;
    const near=(range=6) => f.enemies.filter(e=>e.hp>0 && dist(e,p)<range && visible(f,p.x,p.z,e.x,e.z));
    const direction=()=>this.chooseAim(aim,9);
    const target=()=>{
      const angle=direction(), dx=Math.sin(angle), dz=Math.cos(angle);
      return near(9).filter(e=>((e.x-p.x)*dx+(e.z-p.z)*dz)/Math.max(.01,dist(e,p))>.75)
        .sort((a,b)=>dist(a,p)-dist(b,p))[0];
    };
    const touch=(fn)=>{ const e=target(); if(e) fn(e); else this.log('The magic finds no target.'); };
    const heal=(n)=>{p.hp=Math.min(p.maxHp,p.hp+n);};
    const gear=(slot,fn)=>{const item=this.gear(slot); if(item) fn(item); else this.log('Nothing is equipped in that slot.');};
    if (ID_GROUPS[d.id]) {
      for (const item of r.bag.filter(i=>ID_GROUPS[d.id].includes(ITEMS[i.id].type))) { r.known[item.id]=true; item.appraised=true; }
      return;
    }
    switch(d.id) {
      case 'muddle': this.buff(p,'muddle',6); break;
      case 'visions': this.buff(p,'visions',12); break;
      case 'poison': this.buff(p,'poison',10); if(!this.passive('sustain')) p.weak=Math.min(6,p.weak+2); break;
      case 'might': p.strength+=2; break;
      case 'truesight': this.buff(p,'truesight',45); f.traps.forEach(t=>{t.revealed=true;}); break;
      case 'heal': heal(this.hasRelic('remedy')?32.5:25); p.fx.blind=0; break;
      case 'senseFoes': f.mapFlags.foes=true; break;
      case 'senseLoot': f.mapFlags.loot=true; break;
      case 'rank': this.addXP(this.nextLevel()-r.xp); break;
      case 'greaterHeal': heal(this.hasRelic('remedy')?62.4:48); p.fx.blind=p.fx.poison=p.fx.muddle=0; break;
      case 'haste': this.buff(p,'haste',18); break;
      case 'restore': p.weak=0; p.fx.poison=0; break;
      case 'blind': this.buff(p,'blind',10); break;
      case 'float': this.buff(p,'float',18); break;
      case 'bewilder': near().forEach(e=>this.buff(e,'muddle',8)); break;
      case 'map': f.seen=f.grid.slice(); break;
      case 'hold': near().forEach(e=>this.buff(e,'hold',5)); break;
      case 'slumber': this.buff(p,'sleep',4); break;
      case 'forgeArmor': gear('armor',i=>{i.bonus++;i.cursed=false;i.appraised=true;}); break;
      case 'fear': near().forEach(e=>this.buff(e,'fear',7)); break;
      case 'senseFood': f.mapFlags.food=true; break;
      case 'blink': this.blink(); break;
      case 'forgeWeapon': gear('weapon',i=>{i.bonus++;i.cursed=false;i.appraised=true;}); break;
      case 'summon': {
        const spot=COMPASS.map(([x,z])=>({x:Math.round(p.x)+x*2,z:Math.round(p.z)+z*2}))
          .find(v=>clearAt(f,v.x,v.z) && !f.enemies.some(e=>e.hp>0&&dist(e,v)<.64));
        if (spot) { const e=spawnFoe(Math.min(7,r.depth-1),spot,r.depth,f.nextId++);e.alert=true;f.enemies.push(e); }
        else this.log('The passage is too narrow for a summoning.');
        break;
      }
      case 'cleanse': r.bag.forEach(i=>{i.cursed=false;}); break;
      case 'alarm': f.enemies.forEach(e=>{e.alert=true;}); break;
      case 'sealArmor': gear('armor',i=>{i.sealed=true;i.appraised=true;}); break;
      case 'lamp': this.buff(p,'lamp',32); reveal(f,p.x,p.z,11); break;
      case 'vanish': touch(e=>this.buff(e,'invisible',15)); break;
      case 'shock': this.shoot(p,direction(),23,10,'player','shock',3); break;
      case 'fire': this.shoot(p,direction(),30,9,'player','fire'); break;
      case 'ice': this.shoot(p,direction(),20,9,'player','ice'); break;
      case 'change': touch(e=>{
        if (FOES[e.kind].boss) { this.log('The guardian resists transformation.'); return; }
        const kind=(e.kind+1+Math.floor(this.rng()*7))%8;
        Object.assign(e,spawnFoe(kind,e,r.depth,e.id),{alert:true});
      }); break;
      case 'bolt': this.shoot(p,direction(),20,11,'player','bolt'); break;
      case 'speedFoe': touch(e=>this.buff(e,'fast',10)); break;
      case 'slowFoe': touch(e=>this.buff(e,'slow',10)); break;
      case 'drain': {
        const targets=near(5);
        if(targets.length) {
          targets.forEach(e=>this.damageFoe(e,Math.max(14,e.hp*.41)));
          if (p.hp>1) p.hp=Math.max(1,p.hp-8);
        }
        break;
      }
      case 'dud': this.log('The rod emits only a dull click.'); break;
      case 'send': touch(e=>{
        if (FOES[e.kind].boss) { this.log('The guardian resists displacement.'); return; }
        const far=f.rooms.find(room=>Math.hypot(p.x-room.cx,p.z-room.cz)>17);
        if(far) { e.x=far.cx;e.z=far.cz;e.alert=false;e.wind=0; }
      }); break;
      case 'pull': touch(e=>{
        const gap=Math.max(.01,dist(e,p)), x=p.x+(e.x-p.x)/gap*1.4,z=p.z+(e.z-p.z)/gap*1.4;
        if(clearAt(f,x,z,.29)) {e.x=x;e.z=z;e.wind=0;}
      }); break;
      case 'nullify': touch(e=>{this.buff(e,'null',24);e.fx.invisible=0;this.damageFoe(e,9);}); break;
    }
  }
}
