const WARDEN = {
  cleave: {shape:'cone', range:3.05, half:1.05, wind:.59, power:1.12, tint:'#ff7159'},
  lance: {shape:'lane', range:7.4, width:.62, wind:.77, power:1.24, tint:'#ff875b'},
  crown: {shape:'ring', range:2.75, wind:.86, power:.88, tint:'#f68bc0'}
};
const BOSS_OPENING = ['cleave','lance','crown'];
const BOSS_FRENZY = ['lance','crown','cleave','crown'];

export function isWardenEnraged(foe, difficulty) {
  return difficulty!=='story' && foe.hp<=foe.maxHp*(difficulty==='hard' ? .63 : .51);
}

export function planFoeAttack(foe,def,angle,gap,time,difficulty) {
  const turn=foe.attackCount??0;
  foe.attackCount=turn+1;
  let pattern;
  if(def.boss){
    const frenzy=isWardenEnraged(foe,difficulty);
    const cycle=frenzy?BOSS_FRENZY:BOSS_OPENING;
    let name=difficulty==='story'?(gap>def.reach?'crown':'cleave'):cycle[turn%cycle.length];
    if(name==='cleave'&&gap>3.1)name=turn%2===0?'lance':'crown';
    const spec=WARDEN[name];
    pattern={...spec,name,frenzy,wind:spec.wind*(frenzy?.9:1)};
  } else if(def.range){
    pattern={name:'cast',shape:'lane',range:def.range+2.3,width:.40,wind:def.wind,power:1,tint:'#ff965f'};
  } else if(def.id==='knight'&&difficulty==='hard'&&turn%2===1){
    pattern={name:'thrust',shape:'lane',range:3.25,width:.42,wind:.66,power:1.14,tint:'#ff795e'};
  } else {
    pattern={name:'strike',shape:'cone',range:def.reach+.37,half:def.id==='shade'?1.08:.96,
      wind:def.wind,power:1,tint:'#ff785d'};
  }
  return {...pattern,x:foe.x,z:foe.z,angle,started:time,release:time+pattern.wind};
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
