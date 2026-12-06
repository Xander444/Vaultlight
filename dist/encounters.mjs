const WARDEN = {
  cleave: {shape:'cone', range:3.05, half:1.05, wind:.59, power:1.12, tint:'#ff7159'},
  lance: {shape:'lane', range:7.4, width:.62, wind:.77, power:1.24, tint:'#ff875b'},
  rupture: {shape:'ring', range:2.65, wind:.88, power:1.17, tint:'#fc91bb', target:true},
  crown: {shape:'ring', range:2.75, wind:.86, power:.88, tint:'#f68bc0'}
};
export const WARDEN_SUMMON_TINT = '#c792ff';
export const WARDEN_WAVES = [
  { health:.65, enemies:['husk','wisp'] },
  { health:.30, enemies:['knight','leech','shade'] }
];
const OPENING = ['cleave','lance','crown'];
const FRENZY = ['lance','crown','cleave','crown'];
const EMPOWERED_OPENING = ['cleave','lance','rupture','crown'];
const EMPOWERED_FRENZY = ['lance','crown','rupture','cleave','crown'];

const GUARDIANS = {
  bellkeeper: {
    moves:{
      toll:{shape:'ring',range:3.12,wind:.92,power:1.15,tint:'#ffab72',volley:8},
      hammer:{shape:'cone',range:3.15,half:.92,wind:.70,power:1.05,tint:'#f07861'}
    }, rotation:['hammer','toll'], distant:'toll'
  },
  floodmother: {
    moves:{
      tide:{shape:'lane',range:8.2,width:.52,wind:.86,power:.92,tint:'#8ee6d2',spread:[0,-.12,.12]},
      undertow:{shape:'ring',range:2.35,wind:1.02,power:1.11,tint:'#7ee0d5',target:true},
      rake:{shape:'cone',range:3.1,half:1.22,wind:.64,power:1.04,tint:'#9cdcc2'}
    }, rotation:['rake','tide','undertow'], distant:'undertow'
  },
  glassbishop: {
    moves:{
      refraction:{shape:'lane',range:8.1,width:.48,wind:.84,power:1.02,tint:'#c8a5ff',spread:[0,-.18,.18]},
      mirror:{shape:'ring',range:2.6,wind:.94,power:.84,tint:'#e5b0ff',volley:12},
      shard:{shape:'lane',range:6.4,width:.78,wind:.68,power:1.18,tint:'#eaaff5'}
    }, rotation:['refraction','shard','mirror','refraction'], distant:'refraction'
  },
  cinderstag: {
    moves:{
      antler:{shape:'lane',range:5.85,width:.63,wind:.69,power:1.25,tint:'#ff9560',rush:4.35},
      pyre:{shape:'ring',range:2.55,wind:.93,power:1.06,tint:'#fb8155',target:true},
      rake:{shape:'cone',range:3.15,half:1.18,wind:.56,power:1.05,tint:'#ff795f'}
    }, rotation:['antler','rake','pyre'], distant:'pyre'
  },
  palejudge: {
    moves:{
      sentence:{shape:'lane',range:8.7,width:1.04,wind:.96,power:1.3,tint:'#ffcb8e'},
      scales:{shape:'ring',range:2.85,wind:.94,power:1.16,tint:'#f2c997',target:true},
      verdict:{shape:'ring',range:3.25,wind:.84,power:.85,tint:'#edbca3',volley:12}
    }, rotation:['sentence','scales','verdict','sentence'], distant:'scales'
  }
};

export function isWardenEnraged(foe, rules) {
  if (foe.empowered) return foe.hp<=foe.maxHp*(rules==='hard'?.7:.58);
  return rules!=='story' && foe.hp<=foe.maxHp*(rules==='hard'?.63:.51);
}

export function planFoeAttack(foe,def,angle,gap,time,rules,target) {
  const turn=foe.attackCount??0;
  foe.attackCount=turn+1;
  let pattern;
  const guardian=GUARDIANS[def.id];
  if(guardian){
    const frenzy=isWardenEnraged(foe,rules);
    let name=guardian.rotation[(turn+(frenzy?1:0))%guardian.rotation.length];
    const first=guardian.moves[name];
    if(!first.target && !first.volley && gap>first.range+.22) name=guardian.distant;
    const spec=guardian.moves[name];
    pattern={...spec,name,frenzy,wind:spec.wind*(frenzy?.91:1)};
  } else if(def.boss){
    const frenzy=isWardenEnraged(foe,rules);
    const cycle=foe.empowered?(frenzy?EMPOWERED_FRENZY:EMPOWERED_OPENING):(frenzy?FRENZY:OPENING);
    let name=rules==='story' && !foe.empowered?(gap>def.reach?'crown':'cleave'):cycle[turn%cycle.length];
    if(name==='cleave'&&gap>3.1)name=turn%2===0?'lance':'crown';
    const spec=WARDEN[name];
    pattern={...spec,name,frenzy,wind:spec.wind*(frenzy?.9:1),volley:name==='crown'?(frenzy?12:10):0};
  } else if(def.range){
    pattern={name:'cast',shape:'lane',range:def.range+2.3,width:.40,wind:def.wind,power:1,tint:'#ff965f'};
  } else if(def.id==='knight'&&rules==='hard'&&turn%2===1){
    pattern={name:'thrust',shape:'lane',range:3.25,width:.42,wind:.66,power:1.14,tint:'#ff795e'};
  } else {
    pattern={name:'strike',shape:'cone',range:def.reach+.37,half:def.id==='shade'?1.08:.96,
      wind:def.wind,power:1,tint:'#ff785d'};
  }
  const origin=pattern.target&&target?target:foe;
  return {...pattern,x:origin.x,z:origin.z,angle,started:time,release:time+pattern.wind};
}

export function inAttack(attack,point,radius=.18) {
  const dx=point.x-attack.x,dz=point.z-attack.z;
  const gap=Math.hypot(dx,dz);
  if(attack.shape==='ring') return gap<=attack.range+radius;
  const forward=Math.sin(attack.angle)*dx+Math.cos(attack.angle)*dz;
  if(attack.shape==='lane') {
    const across=Math.cos(attack.angle)*dx-Math.sin(attack.angle)*dz;
    return forward>=-radius&&forward<=attack.range+radius&&Math.abs(across)<=attack.width+radius;
  }
  return gap<=attack.range+radius && (gap<.47 || forward>=gap*Math.cos(attack.half));
}
