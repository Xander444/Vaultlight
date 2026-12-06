import * as T from './vendor/three.module.min.mjs';
import { FOES, ITEMS, themeAt } from './catalog.mjs';
import { WIDTH, HEIGHT, clamp, dist, random, tile, visible, altarOffer } from './world.mjs';
import { SWORD_MOVES, itemPresentation } from './game.mjs';
import { WARDEN_SUMMON_TINT } from './encounters.mjs';
import { advanceMotion, advanceWalk, HIP_HEIGHT, LEG_SEGMENT } from './motion.mjs';
import { buildWeaponModel, buildHeldWeapon, buildDroppedWeapon, buildPhysicalMissile, heldWeaponRoll, poseHeldWeapon, weaponResources } from './weapon-models.mjs';
export { buildWeaponModel } from './weapon-models.mjs';

const box = new T.BoxGeometry(1,1,1);
const sphere = new T.IcosahedronGeometry(.5,1);
const gem = new T.OctahedronGeometry(.5,0);
const cone = new T.ConeGeometry(.5,1,7);
const cylinder = new T.CylinderGeometry(.5,.5,1,8);
const disc = new T.CircleGeometry(1,28);
const ring = new T.RingGeometry(.88,1,40);
const warmth = new T.Color('#ffd19c');
const cast = new T.Color('#87d3ca');
const tmp = new T.Object3D();
const lineColors = { arrow:'#e4c58c', needle:'#9ebc87', pin:'#86d2ef', venom:'#b0e06e', disc:'#ead3ae',
  returning:'#dbacf9', stone:'#b9dbe1', floodmother:'#8ee6d2', glassbishop:'#c8a5ff', bolt:'#e6c4ff', shock:'#b5d2ff', fire:'#fc7c4a', ice:'#7ee9f2', wisp:'#84e1e0', oracle:'#f1a460', boss:'#e48446' };
const shotGeo = new T.SphereGeometry(.11,7,6);

function stoneTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),r=random(537);
  const wash=ctx.createLinearGradient(0,0,128,128);
  wash.addColorStop(0,'#a3a3a3');wash.addColorStop(.4,'#c1c1c1');wash.addColorStop(1,'#a1a1a1');
  ctx.fillStyle=wash;ctx.fillRect(0,0,128,128);
  for(let i=0;i<42;i++){
    const x=r()*128,y=r()*128,radius=6+r()*23;
    const stain=ctx.createRadialGradient(x,y,0,x,y,radius);
    stain.addColorStop(0,r()<.55?'#25252538':'#f4f4f435');stain.addColorStop(1,'#7770');
    ctx.fillStyle=stain;ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  for(let i=0;i<2700;i++) {
    const c=66+Math.floor(r()*175);
    ctx.fillStyle='rgba('+c+','+c+','+c+','+(r()*.31)+')';
    ctx.fillRect(r()*128,r()*128,r()*6+1,r()*3+1);
  }
  for(let i=0;i<28;i++){
    const x=r()*128,y=r()*128;
    ctx.strokeStyle='rgba(36,36,36,.21)';
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+r()*14,y-r()*6);ctx.lineTo(x+r()*17,y+r()*12);ctx.stroke();
  }
  const tex=new T.CanvasTexture(canvas); tex.colorSpace=T.SRGBColorSpace; tex.anisotropy=4;
  return tex;
}
function shadowTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const g=ctx.createRadialGradient(32,32,2,32,32,32);
  g.addColorStop(0,'rgba(0,0,0,.65)');g.addColorStop(.55,'rgba(0,0,0,.4)');g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(canvas);
}
const view = { value:new T.Vector3(0,0,0) };
const sight = { value:8 };
const fogColor = { value:new T.Color('#08090b') };
function stoneMaterial(texture,roughness=.88) {
  const mat=new T.MeshStandardMaterial({color:0xffffff,roughness,map:texture});
  mat.onBeforeCompile=s=>{
    s.uniforms.playerSpot=view; s.uniforms.lanternRange=sight; s.uniforms.vaultFog=fogColor;
    s.vertexShader='varying vec3 vaultPosition;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',
      'vec4 vp = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\n vp=instanceMatrix*vp;\n#endif\nvaultPosition = (modelMatrix*vp).xyz;\n#include <project_vertex>');
    s.fragmentShader='uniform vec3 playerSpot; uniform float lanternRange; uniform vec3 vaultFog; varying vec3 vaultPosition;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <tonemapping_fragment>',
      'float vaultShade = smoothstep(lanternRange * .58, lanternRange + 2.4, distance(vaultPosition.xz,playerSpot.xz));\n gl_FragColor.rgb = mix(gl_FragColor.rgb,vaultFog,vaultShade*.97);\n#include <tonemapping_fragment>');
  };
  return mat;
}
function plain(color, glow=false) {
  return glow ? new T.MeshBasicMaterial({color}) : new T.MeshStandardMaterial({color,roughness:.77,metalness:.12});
}
function shape(g, geo, color, x,y,z, w,h,d, rx=0,ry=0,rz=0) {
  const mat=color?.isMaterial ? color : plain(color);
  const m=new T.Mesh(geo,mat);
  m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);
  g.add(m);return m;
}
function meshInstances(parent, parts, mat) {
  if (!parts.length) return;
  const mesh=new T.InstancedMesh(box,mat,parts.length);
  for(const [i,a] of parts.entries()) {
    tmp.position.set(a[0],a[1],a[2]);tmp.scale.set(a[3],a[4],a[5]);
    tmp.rotation.set(0,a[7]??0,a[8]??0);tmp.updateMatrix();
    mesh.setMatrixAt(i,tmp.matrix);mesh.setColorAt(i,a[6]);
  }
  parent.add(mesh);
}
function destroy(root, preserve = []) {
  const shared=new Set(preserve);
  root.traverse(o=>{
    if(o.material && !shared.has(o.material)) o.material.dispose();
    if(o.geometry && !shared.has(o.geometry)) o.geometry.dispose();
  });
}
function discMesh(geo, color, opacity) {
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide}));
  mesh.rotation.x=-Math.PI/2;
  return mesh;
}
function lightPaint(color,opacity) {
  return new T.MeshBasicMaterial({
    color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,toneMapped:false
  });
}
function crescent(v, edge) {
  const geometry=new T.BufferGeometry(), positions=[], faces=[];
  const steps=32;
  for(let i=0;i<=steps;i++){
    const u=i/steps, wave=Math.sin(Math.PI*u);
    const a=v.direction*(2*u-1)*v.halfAngle;
    const tip=v.range*(v.name==='swing'?1:.83+.17*wave);
    const thickness=(edge ? .065 : v.heavy ? .48 : .31)*(.1+.9*wave);
    for(const r of [tip-thickness,tip]){
      positions.push(Math.sin(a)*r,.29+wave*.29+(edge?.026:0),Math.cos(a)*r);
    }
    if(i>0){const j=i*2;faces.push(j-2,j-1,j,j,j-1,j+1);}
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(faces);
  const mesh=new T.Mesh(geometry,lightPaint(edge?'#fff4dc':v.tint,edge?.93:.69));
  mesh.rotation.y=v.angle;
  return mesh;
}
function attackArea(attack, outline=false) {
  const points=[];
  if(attack.shape==='lane'){
    points.push([-attack.width,0],[attack.width,0],[attack.width,attack.range],[-attack.width,attack.range]);
  } else {
    const sector=attack.shape==='cone';
    if(sector) points.push([0,0]);
    const steps=sector?22:40, half=sector?attack.half:Math.PI;
    for(let i=0;i<steps+(sector?1:0);i++){
      const a=-half+2*half*i/steps;
      points.push([Math.sin(a)*attack.range,Math.cos(a)*attack.range]);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,z])=>[x,0,z]),3));
  if(outline) return new T.LineLoop(geometry,new T.LineBasicMaterial({
    color:attack.tint,transparent:true,opacity:.8,depthWrite:false,toneMapped:false
  }));
  const indices=[];
  for(let i=1;i<points.length-1;i++) indices.push(0,i,i+1);
  geometry.setIndex(indices);
  return new T.Mesh(geometry,lightPaint(attack.tint,.28));
}

function stairMarker(color, up) {
  const obj=new T.Group();
  const trim=plain('#77786d'),metal=plain('#b59662'),glow=plain(color,true);
  shape(obj,box,'#181f20',0,.065,0,1.38,.13,1.33);
  for(let i=0;i<5;i++){
    const y=.10+i*.043,z=-.47+i*.23;
    shape(obj,box,trim,0,y,z,1.14,.18,.217);
    shape(obj,box,metal,0,y+.093,z+.075,.88,.018,.031);
  }
  for(const x of [-.64,.64]){
    shape(obj,box,trim,x,.16,0,.12,.27,1.34);
    shape(obj,box,metal,x,.31,.035,.078,.055,1.14,-.16);
    for(const z of [-.55,.54]){
      shape(obj,box,trim,x,.32,z,.23,.55,.23);
      shape(obj,box,metal,x,.586,z,.26,.068,.26);
      shape(obj,gem,glow,x,.68,z,.13,.19,.13);
    }
  }
  const edge=discMesh(ring,color,.45);edge.position.y=.02;edge.scale.setScalar(1.13);obj.add(edge);
  if(up) obj.rotation.y=Math.PI;
  return obj;
}
function vaultlightModel() {
  const lantern=new T.Group();
  const brass=plain('#b59962'), frame=plain('#455952');
  shape(lantern,cylinder,brass,0,.053,0,.34,.10,.34);
  shape(lantern,cylinder,brass,0,.405,0,.34,.083,.34);
  shape(lantern,gem,plain('#79fee0',true),0,.23,0,.22,.32,.22);
  for(const x of [-.12,.12]) for(const z of [-.12,.12])
    shape(lantern,box,frame,x,.23,z,.034,.34,.034);
  for(const x of [-.069,.069]) shape(lantern,box,brass,x,.477,0,.032,.087,.034);
  shape(lantern,box,brass,0,.524,0,.153,.031,.034);
  return lantern;
}

function makeLeg(body,side,cloth,leather,metal) {
  const hip=new T.Group(), knee=new T.Group(), boot=new T.Group();
  hip.position.set(side*.142,HIP_HEIGHT,0);body.add(hip);
  knee.position.y=-LEG_SEGMENT;hip.add(knee);
  boot.position.y=-LEG_SEGMENT;knee.add(boot);
  shape(hip,sphere,cloth,0,-.115,0,.18,.31,.205);
  shape(knee,sphere,leather,0,-.13,0,.17,.3,.174);
  shape(knee,gem,metal,0,-.065,.071,.16,.27,.102,0,0,side*.07);
  shape(boot,sphere,leather,0,-.034,.063,.19,.12,.32);
  shape(boot,box,metal,0,-.062,.065,.174,.039,.29);
  return {hip,knee,boot};
}

function poseLeg(leg,pose) {
  leg.hip.rotation.x=pose.hip;
  leg.knee.rotation.x=pose.knee;
  leg.boot.rotation.x=pose.boot;
}

export function buildDelverModel() {
  const g=new T.Group(),body=new T.Group(),torso=new T.Group();
  g.add(body);body.add(torso);
  const cloth=plain('#255854'), lining=plain('#142c30'), leather=plain('#312822');
  const bronze=new T.MeshStandardMaterial({color:'#c18c54',roughness:.48,metalness:.38});
  const steel=new T.MeshStandardMaterial({color:'#6c9289',roughness:.55,metalness:.31});
  const strong='#bbf4d7';
  const pieces={torso,leftLeg:makeLeg(body,-1,lining,leather,bronze),rightLeg:makeLeg(body,1,lining,leather,bronze)};
  shape(torso,sphere,cloth,0,.762,.012,.47,.58,.37);
  for(let i=0;i<4;i++){
    const y=.64+i*.075;
    shape(torso,box,i%2===0?steel:leather,0,y,.164+i*.011,.36+i*.014,.059,.073,-.21);
    shape(torso,box,bronze,0,y+.026,.203+i*.011,.29+i*.014,.017,.027,-.21);
  }
  shape(torso,box,leather,0,.588,.048,.47,.085,.36,0,0,.05);
  shape(torso,gem,bronze,.059,.593,.245,.13,.095,.07);
  shape(torso,box,leather,.192,.495,.087,.16,.19,.165,.05,.2,.08);
  const hood=new T.Group();torso.add(hood);
  shape(hood,sphere,cloth,0,1.1,-.037,.446,.522,.464,-.16);
  shape(hood,cone,cloth,0,1.31,-.08,.32,.27,.31,-.38);
  shape(hood,sphere,lining,0,1.097,.139,.312,.289,.217);
  shape(hood,box,bronze,0,1.052,.229,.245,.043,.042);
  shape(hood,gem,plain(strong,true),0,1.133,.246,.075,.031,.023);

  const cape=new T.Group();cape.position.set(0,.945,-.16);torso.add(cape);pieces.cloak=cape;
  const capeGeometry=new T.BufferGeometry();
  capeGeometry.setAttribute('position',new T.Float32BufferAttribute([
    -.28,0,0, 0,.036,-.13, .28,0,0,
    -.31,-.30,-.092, 0,-.30,-.229, .31,-.30,-.092,
    -.47,-.76,-.32, -.08,-.70,-.47, .06,-.74,-.45, .41,-.68,-.31
  ],3));
  capeGeometry.setIndex([0,3,1,1,3,4,1,4,2,2,4,5,3,6,4,4,6,7,4,8,5,5,8,9]);
  capeGeometry.computeVertexNormals();
  const capeMaterial=plain('#30685e');capeMaterial.side=T.DoubleSide;
  cape.add(new T.Mesh(capeGeometry,capeMaterial));
  shape(cape,box,bronze,-.19,-.16,-.127,.017,.31,.018,.3,0,-.08);
  shape(cape,box,bronze,.19,-.16,-.127,.017,.31,.018,.3,0,.08);

  for(const side of [-1,1]){
    const arm=new T.Group();arm.position.set(side*.321,.83,.056);torso.add(arm);
    for(let i=0;i<3;i++) shape(arm,sphere,i===0?bronze:steel,side*i*.012,-i*.051,0,.24-i*.033,.16,.23,0,0,-side*.21);
    shape(arm,box,cloth,0,-.133,.027,.138,.273,.14,-.12);
    shape(arm,gem,bronze,0,-.202,.075,.151,.218,.13);
    shape(arm,sphere,leather,0,-.277,.107,.137,.119,.136);
    pieces[side===1?'arm':'freeArm']=arm;
  }
  pieces.gear=new T.Group();pieces.gear.position.set(0,-.27,.12);pieces.arm.add(pieces.gear);
  pieces.travelLantern=new T.Group();pieces.travelLantern.position.set(-.366,.335,.04);torso.add(pieces.travelLantern);
  shape(pieces.travelLantern,cylinder,bronze,0,.02,0,.169,.066,.169);
  shape(pieces.travelLantern,gem,plain('#ecb96e',true),0,.122,0,.115,.19,.115);
  shape(pieces.travelLantern,cylinder,bronze,0,.226,0,.153,.048,.153);
  pieces.vaultlight=vaultlightModel();pieces.vaultlight.position.set(-.47,.25,.085);
  pieces.vaultlight.visible=false;torso.add(pieces.vaultlight);
  return {g,body,pieces,walk:{phase:0,weight:0}};
}

const foeWeapons={husk:'knife',knight:'spear',shade:'knife',bellkeeper:'hammer',floodmother:'sickle',
  glassbishop:'rapier',cinderstag:'axe',palejudge:'halberd',warden:'greatblade'};

export function buildFoeModel(index) {
  const g=new T.Group();
  const body=new T.Group();g.add(body);
  const def=FOES[index], tint=def.color;
  const isMite=def.id==='mite', isWisp=def.id==='wisp', isOracle=def.id==='oracle';
  const isLeech=def.id==='leech', isMoth=def.id==='moth', isShade=def.id==='shade';
  const fabric=plain(tint), plate=plain(tint);
  const dark=plain('#282628'), accent=plain(tint,true), metal=plain('#bbb6a5');
  const pieces={};
  if(isMite || isLeech) {
    if(isLeech){
      pieces.segments=Array.from({length:5},(_,i)=>
        shape(body,sphere,i%2?dark:fabric,0,.24+i*.026,-.54+i*.19,.30+i*.071,.23+i*.050,.34));
      shape(body,gem,'#c9db97',0,.59,.27,.28,.36,.33,-.3);
      pieces.jaw=new T.Group();pieces.jaw.position.set(0,.38,.35);body.add(pieces.jaw);
      shape(pieces.jaw,sphere,dark,0,-.02,.079,.31,.21,.24);
      for(const side of [-1,1]) shape(pieces.jaw,gem,metal,side*.09,.032,.169,.049,.09,.075,0,0,side*.22);
    } else {
      shape(body,sphere,fabric,0,.39,-.095,.68,.54,.82);
      shape(body,gem,dark,0,.53,-.145,.535,.22,.64);
      shape(body,box,dark,0,.43,.25,.38,.28,.35);
      pieces.legs=[];
      for(const side of [-1,1]) for(let i=0;i<4;i++){
        const joint=new T.Group(), knee=new T.Group(), toe=new T.Group();
        const rest=side*(.42-i*.255);
        joint.position.set(side*.238,.258,-.285+i*.182);body.add(joint);joint.rotation.y=rest;
        shape(joint,box,fabric,side*.118,-.028,0,.313,.078,.098,0,0,-side*.19);
        knee.position.set(side*.235,-.054,0);joint.add(knee);
        shape(knee,sphere,dark,0,0,0,.092,.098,.102);
        shape(knee,box,dark,side*.062,-.09,0,.068,.215,.072,0,0,side*.49);
        toe.position.set(side*.112,-.179,0);knee.add(toe);
        shape(toe,gem,metal,side*.016,-.012,0,.079,.055,.067);
        pieces.legs.push({joint,knee,side,rest,offset:(i+Number(side>0))*Math.PI});
      }
    }
    for(const side of [-1,1]) shape(body,gem,accent,side*.14,.47,.46,.08,.08,.08);
  } else if(isWisp || isOracle) {
    pieces.core=shape(body,sphere,plain(tint,true),0,.83,0,.48,.71,.48);
    pieces.crystal=shape(body,gem,plain('#c9eddf',true),0,.91,.02,.38,.5,.38);
    pieces.orbit=new T.Group();pieces.orbit.position.y=.75;body.add(pieces.orbit);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2;
      shape(pieces.orbit,gem,fabric,Math.sin(a)*.42,.045*Math.sin(a),Math.cos(a)*.42,.15,.37,.15,0,a,.28);
    }
    shape(body,cone,fabric,0,.56,0,.48,.78,.48,Math.PI);
    if(isOracle){
      shape(body,cylinder,metal,0,1.21,0,.45,.088,.45);
      for(const side of [-1,1]){
        shape(body,cone,fabric,side*.27,1.26,0,.17,.41,.19,0,0,side*-.24);
        shape(body,gem,accent,side*.39,.65,-.03,.11,.44,.15,0,0,side*.29);
      }
    }
  } else if(isMoth) {
    shape(body,sphere,fabric,0,.73,0,.32,.68,.53);
    pieces.wings=[];
    for(const side of [-1,1]) {
      const wing=new T.Group();wing.position.set(side*.12,.81,-.06);body.add(wing);pieces.wings.push(wing);
      shape(wing,gem,fabric,side*.37,0,.07,.82,.13,.66,0,side*.22,0);
      shape(wing,gem,plate,side*.25,-.005,-.23,.58,.11,.37,0,-side*.36,0);
      shape(wing,gem,accent,side*.42,.078,.065,.11,.022,.20,0,side*.20,0);
      shape(body,gem,accent,side*.11,.92,.19,.11,.09,.13);
    }
  } else {
    const cloak=isShade?'#4a456a':'#453637';
    pieces.cloak=shape(body,cone,cloak,0,.54,-.12,.72,.82,.62,0,.4,0);
    for(const side of [-1,1]) {
      pieces[side===-1?'leftLeg':'rightLeg']=makeLeg(body,side,fabric,dark,plate);
      const arm=new T.Group();arm.position.set(side*.30,.84,.034);body.add(arm);
      shape(arm,sphere,plate,0,0,0,.32,.255,.315);
      shape(arm,box,fabric,0,-.142,.026,.16,.262,.177,-.14);
      shape(arm,sphere,dark,0,-.257,.095,.151,.112,.146);
      pieces[side===1?'arm':'freeArm']=arm;
    }
    shape(body,box,fabric,0,.68,.04,.39,.49,.32);
    shape(body,box,dark,0,.58,.07,.47,.08,.4);
    shape(body,box,metal,0,.58,.275,.1,.075,.04);
    shape(body,sphere,tint,0,1.11,0,.49,.47,.49);
    shape(body,sphere,dark,0,1.085,.163,.33,.22,.21);
    for(const side of [-1,1]) shape(body,box,accent,side*.065,1.102,.248,.051,.032,.045);
    if(index>=5) {
      shape(body,gem,plate,-.39,.66,.18,.46,.59,.17,0,-.44,0);
      shape(body,box,metal,0,1.315,.02,.36,.08,.36);
      for(const side of [-1,1]) shape(body,cone,metal,side*.162,1.405,0,.1,.26,.1,0,0,-side*.29);
    }
    const gear=new T.Group();gear.position.set(0,-.257,.095);pieces.arm.add(gear);pieces.gear=gear;
    const weapon=buildWeaponModel(foeWeapons[def.id]);weapon.scale.setScalar(def.boss?.86:.66);gear.add(weapon);
    if(def.boss){
      for(const side of [-1,1]){
        const antler=def.id==='cinderstag';
        shape(body,cone,accent,side*(antler?.32:.23),antler?1.5:1.37,-.09,.11,antler?.54:.28,.13,0,0,-side*.47);
        if(def.id==='glassbishop'||def.id==='floodmother') shape(body,gem,accent,side*.35,.9,-.15,.21,.59,.23,0,0,side*.4);
      }
      if(def.id==='bellkeeper') shape(body,cylinder,metal,0,.98,-.24,.56,.43,.48);
      if(def.id==='palejudge') shape(body,gem,accent,0,1.56,.11,.22,.39,.22);
    }
  }
  return {g,body,pieces,walk:{phase:index*.38%1,weight:0}};
}

export function poseFoe(model,foe,time,dt,lowMotion) {
  const {body,pieces,walk}=model, def=FOES[foe.kind];
  const travel=model.lastPos?dist(model.lastPos,foe):0;
  const distance=travel>.9?0:travel;
  model.lastPos={x:foe.x,z:foe.z};
  const turn=Math.atan2(Math.sin(foe.angle-(model.heading??foe.angle)),Math.cos(foe.angle-(model.heading??foe.angle)));
  model.heading=foe.angle;
  model.bank=((model.bank??0)+clamp(turn,-.17,.17)) * Math.exp(-dt*9);
  const motionScale=lowMotion?.58:1;
  const idle=time+foe.id*.173;
  const hit=clamp((foe.hitUntil-time)/.18,0,1);
  const attack=foe.attack;
  if(attack) model.lastAttack=attack;
  const release=model.lastAttack?.release;
  const recover=!attack && time>=release?Math.max(0,1-(time-release)/.24):0;
  const wind=attack?clamp((time-attack.started)/(attack.release-attack.started),0,1):0;
  const yaw=attack?.angle??(recover?model.lastAttack.angle:foe.angle);
  model.g.position.set(foe.x,0,foe.z);
  body.position.y=hit*.048;
  body.rotation.set(0,yaw,0,'YXZ');

  if(pieces.leftLeg) {
    const gait=advanceWalk(walk,distance,dt,lowMotion);
    body.position.y+=gait.bob;
    body.rotation.x=gait.lean*.073+(recover*.13-wind*.11)*motionScale;
    poseLeg(pieces.leftLeg,gait.left);
    poseLeg(pieces.rightLeg,gait.right);
    pieces.freeArm.rotation.set(-gait.swing*.37-wind*.27-recover*.21,0,-.12);
    pieces.arm.rotation.set(gait.swing*.26-wind*.87-recover*.34,.11,.19);
    pieces.cloak.rotation.x=gait.lean*.12+recover*.15;
    pieces.cloak.rotation.z=gait.swing*.12;
    const sweep=attack?.shape==='cone' || recover && model.lastAttack.shape==='cone';
    const aim=yaw+(sweep?(recover?.69*recover:-wind*.74):0);
    poseHeldWeapon(pieces.gear,aim,.22-wind*.81+recover*.14,def.boss?.14:.04);
    if(foe.summon) {
      pieces.freeArm.rotation.set(-1.62,0,-.52);
      body.rotation.x=-.12*motionScale;
    }
    return;
  }

  const gait=advanceMotion(walk,distance,dt,lowMotion,pieces.legs?.48:pieces.segments?.68:.91);
  body.rotation.x=gait.lean*.095;
  if(pieces.legs){
    for(const {joint,knee,side,rest,offset} of pieces.legs){
      const stride=Math.sin(gait.wave+offset)*gait.weight;
      const lift=Math.max(0,Math.cos(gait.wave+offset))*gait.weight;
      joint.rotation.y=rest+side*stride*.48;
      joint.rotation.z=side*(lift*.42+wind*.12);
      knee.rotation.z=-side*(lift*.38);
    }
    body.position.y+=Math.abs(gait.swing)*.036;
    body.rotation.x+=(-wind*.16+recover*.21)*motionScale;
  } else if(pieces.segments){
    for(const [i,segment] of pieces.segments.entries()){
      const ripple=gait.wave-i*.92;
      segment.position.x=Math.sin(ripple)*gait.weight*(.145-i*.016);
      segment.position.y=.24+i*.026+Math.sin(ripple+.8)*gait.weight*.066;
      segment.rotation.z=Math.sin(ripple)*gait.weight*.18;
    }
    pieces.jaw.rotation.x=.02+wind*.45+recover*.25+Math.sin(idle*2.2)*.045;
    body.rotation.x+=(-wind*.14+recover*.21)*motionScale;
  } else {
    body.position.y+=(Math.sin(idle*5.5)*.119+gait.lean*.105)*motionScale;
    body.rotation.z=clamp(model.bank,-.34,.34)*motionScale;
    body.rotation.x+=gait.lean*.11+(recover*.22-wind*.14)*motionScale;
    if(pieces.wings){
      const flap=Math.sin(idle*(lowMotion?8:17)+gait.wave*.3);
      pieces.wings.forEach((wing,n)=>{
        const side=n===0?-1:1;
        wing.rotation.z=side*(.12+flap*.68)*motionScale;
        wing.rotation.y=side*(.13-flap*.24)*motionScale;
      });
    } else {
      pieces.orbit.rotation.set(Math.sin(idle*2)*.21,idle*(def.id==='oracle'?-2.1:2.7),.12+wind*.46);
      pieces.crystal.rotation.y=-idle*1.7;
      pieces.crystal.rotation.z=Math.sin(idle*2.9)*.21*motionScale;
      const pulse=1+Math.sin(idle*4.5)*.063+wind*.16;
      pieces.core.scale.set(.48*pulse,.71*pulse,.48*pulse);
    }
  }
}

export class VaultScene {
  constructor(canvas, lowMotion=false) {
    this.canvas=canvas;
    this.lowMotion=lowMotion;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.19;
    this.scene=new T.Scene();this.scene.background=new T.Color('#08090b');
    this.camera=new T.OrthographicCamera(-9,9,6,-6,.1,75);
    this.focus=new T.Vector3();
    this.scene.add(new T.HemisphereLight('#bedad6','#3a2823',1.16));
    const key=new T.DirectionalLight('#bbd0d7',1.41);
    key.position.set(4,12,-6);this.scene.add(key);
    this.lantern=new T.PointLight('#ffc58d',24,9,1.65);this.scene.add(this.lantern);
    this.sconces=Array.from({length:3},()=>{
      const light=new T.PointLight('#ffb35a',13,8,1.65);this.scene.add(light);return light;
    });
    this.mouse=new T.Vector2();this.ray=new T.Raycaster();
    this.plane=new T.Plane(new T.Vector3(0,1,0),0);
    this.onFloor=new T.Vector3();
    this.texture=stoneTexture();
    this.stone=stoneMaterial(this.texture);
    this.shadow=new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4});
    this.shadowGeo=new T.PlaneGeometry(1,1);
    this.extraGeo=new T.CylinderGeometry(.12,.28,.36,8);
    this.shared=[box,sphere,gem,cone,cylinder,disc,ring,shotGeo,this.shadowGeo,this.extraGeo,this.stone,this.shadow,...weaponResources];
    this.box=new ResizeObserver(()=>this.resize());this.box.observe(canvas);
    this.lastFloor=null;this.fx=[];this.foes=new Map();this.loot=new Map();this.bolts=new Map();this.props=new Map();this.torches=[];
    this.shake=0;this.visualClock=0;
    this.numbers=[];this.floatPoint=new T.Vector3();
    this.textLayer=canvas.parentElement.querySelector('#combat-text');
    this.resize();
  }
  resize() {
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h) return;
    const ratio=w/h;
    const vertical=ratio<1.15?5.5:5.2;
    this.camera.left=-vertical*ratio;this.camera.right=vertical*ratio;
    this.camera.top=vertical;this.camera.bottom=-vertical;this.camera.updateProjectionMatrix();
    this.renderer.setSize(w,h,false);
  }
  aim(clientX,clientY) {
    const r=this.canvas.getBoundingClientRect();
    if(!r.width || !r.height) return null;
    this.mouse.set((clientX-r.left)/r.width*2-1,-((clientY-r.top)/r.height*2-1));
    this.ray.setFromCamera(this.mouse,this.camera);
    if(!this.ray.ray.intersectPlane(this.plane,this.onFloor)) return null;
    return {x:this.onFloor.x,z:this.onFloor.z};
  }
  setFloor(f, game) {
    if(this.group) {this.scene.remove(this.group);destroy(this.group,this.shared);}
    for(const number of this.numbers) number.el.remove();
    this.numbers=[];
    this.lastFloor=f;this.group=new T.Group();this.scene.add(this.group);
    this.fx=[];this.foes.clear();this.loot.clear();this.bolts.clear();this.props.clear();this.torches=[];
    const r=random(game.run.seed+f.depth*527), theme=themeAt(f.depth,game.limit);
    fogColor.value.set('#08090b').lerp(new T.Color(theme.haze),.14);
    this.sconces.forEach(l=>l.color.set(theme.light));
    const ground=[], walls=[], caps=[], trim=[], ornament=[];
    const gates=new Set(f.escape?.sealed), passages=new Set(f.escape?.shortcut);
    const gateColor=new T.Color('#87584f'), passageColor=new T.Color('#56917f');
    const base=new T.Color(theme.floor), wall=new T.Color(theme.stone);
    const brass=new T.Color(theme.inlay);
    function flavor(c,reduction=.0) { return c.clone().multiplyScalar(.82+r()*.31-reduction); }
    const isOpen=(x,z)=>Boolean(f.grid[z*WIDTH+x]);
    for(let z=1;z<HEIGHT-1;z++) for(let x=1;x<WIDTH-1;x++){
      if(isOpen(x,z)) {
        const floorColor=passages.has(tile(x,z))?passageColor:base;
        ground.push([x,-.143,z,1,.24,1,flavor(floorColor,.23)]);
        if(r()<.31){
          const split=.12+(r()-.5)*.18;
          ground.push([x-.25+split/2,-.066,z,.47+split,.132,.961,flavor(floorColor)]);
          ground.push([x+.25+split/2,-.067,z,.47-split,.132,.963,flavor(floorColor,.07)]);
        } else ground.push([x,-.066,z,.966-r()*.015,.132,.971,flavor(floorColor)]);
        if(r()<.12) trim.push([x+(r()-.5)*.65,.012,z+(r()-.5)*.7,.09+r()*.14,.031,.076+r()*.13,flavor(wall,.18),r()*6.3]);
      } else if(isOpen(x+1,z)||isOpen(x-1,z)||isOpen(x,z+1)||isOpen(x,z-1)) {
        const height=.91+r()*.23, stone=gates.has(tile(x,z))?gateColor:wall;
        walls.push([x,.23,z,.995,.59,.995,flavor(stone,.075)]);
        walls.push([x,height*.52+.255,z,.967,height-.44,.971,flavor(stone)]);
        caps.push([x,height-.055,z,1.012,.094,.995,flavor(stone,-.12)]);
        if(isOpen(x,z+1)) trim.push([x,height*.26,z+.49,1.01,.083,.06,flavor(wall,.12)]);
        if(isOpen(x,z-1)) trim.push([x,height*.26,z-.49,1.01,.083,.06,flavor(wall,.12)]);
        if(isOpen(x+1,z)) trim.push([x+.49,height*.26,z,.06,.083,1.01,flavor(wall,.12)]);
        if(isOpen(x-1,z)) trim.push([x-.49,height*.26,z,.06,.083,1.01,flavor(wall,.12)]);
      }
    }
    for(const room of f.rooms) {
      for(const off of [1,room.w-2]){
        const x=room.x+off,z=room.z-.47;
        walls.push([x,.655,z,.38,1.25,.43,flavor(wall,-.08)]);
        for(const y of [.15,.375,.97,1.29])caps.push([x,y,z,.5,y===.15?.15:.082,.53,flavor(wall,y===.97?-.16:0)]);
      }
      const x=room.cx,z=room.z-.28;
      if(!isOpen(x-1,room.z-1)&&!isOpen(x,room.z-1)&&!isOpen(x+1,room.z-1)){
        for(const side of [-1,1]) trim.push([x+side*.63,.41,z-.16,.16,.62,.24,flavor(wall,-.08)]);
        for(let i=0;i<=9;i++){
          const a=i*Math.PI/9;
          trim.push([x+Math.cos(a)*.63,.64+Math.sin(a)*.51,z-.16,.236,.137,.27,flavor(wall,i===4?-.2:-.07),0,a-Math.PI/2]);
        }
      }
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const offset=side*(.42+i*.43);
        ornament.push([x+offset,.01,room.cz,.16,.019,.16,flavor(brass,i%2?.18:0),Math.PI/4]);
        ornament.push([x,.01,room.cz+offset,.16,.019,.16,flavor(brass,i%2?.18:0),Math.PI/4]);
      }
      const g=new T.Group();g.position.set(x,.02,z);
      shape(g,cylinder,'#343637',0,.09,0,.39,.18,.39);
      shape(g,cylinder,'#565246',0,.37,0,.15,.54,.15);
      shape(g,this.extraGeo,'#aa8654',0,.65,0,1.26,.68,1.26,Math.PI);
      for(const side of [-1,1])shape(g,box,'#615841',side*.14,.72,0,.046,.21,.046,0,0,-side*.25);
      const flame=shape(g,gem,plain(theme.light,true),0,.88,0,.21,.44,.19,0,0,.18);
      shape(g,sphere,plain('#fff0bd',true),0,.79,0,.13,.17,.14);
      this.torches.push({x,z,flame});this.group.add(g);
    }
    meshInstances(this.group,ground,this.stone);meshInstances(this.group,walls,this.stone);
    meshInstances(this.group,caps,this.stone);meshInstances(this.group,trim,this.stone);
    meshInstances(this.group,ornament,this.stone);
    const up=stairMarker(game.liftDestination()?'#78e6be':'#89bcb2',true);up.position.set(f.start.x,0,f.start.z);this.group.add(up);
    this.guardianSeal=null;
    if(f.depth<game.limit) {
      const down=stairMarker('#d4ab68',false);
      down.position.set(f.end.x,0,f.end.z);
      this.group.add(down);
      if(f.bossId){
        const seal=discMesh(ring,'#ed7767',.77);
        seal.position.set(f.end.x,.13,f.end.z);
        seal.scale.setScalar(.98);
        this.group.add(seal);
        this.guardianSeal=seal;
      }
    }
    else {
      const sigil=discMesh(ring,'#ad8ad2',.61);sigil.scale.setScalar(1.35);sigil.position.set(f.end.x,.02,f.end.z);this.group.add(sigil);
    }
    const altar=new T.Group();altar.position.set(f.altar.x,0,f.altar.z);
    shape(altar,box,'#797264',0,.29,0,.88,.58,.67);
    shape(altar,box,'#a59b82',0,.58,0,1.12,.19,.85);
    shape(altar,box,'#4e4842',0,.08,0,1,.16,.82);
    shape(altar,gem,plain('#80d6a8',true),0,.87,0,.33,.49,.33);
    this.group.add(altar);
    this.merchantModel=null;
    if(f.merchant){
      const booth=new T.Group();
      booth.position.set(f.merchant.x,0,f.merchant.z);
      shape(booth,box,'#71503b',0,.39,.18,.94,.66,.43);
      shape(booth,box,'#c09a68',0,.73,.18,1.09,.10,.56);
      for(const side of [-1,1]){
        shape(booth,box,'#956d50',side*.49,.88,.41,.07,1.43,.07);
        shape(booth,gem,plain('#e2c088',true),side*.47,.91,.10,.14,.16,.15);
      }
      const awning=new T.Group();awning.position.set(0,1.56,.24);booth.add(awning);
      shape(awning,box,'#683440',0,0,0,1.18,.12,.66,.19);
      for(const x of [-.46,-.22,0,.22,.46])
        shape(awning,box,'#957553',x,-.075,.35,.054,.112,.031,.19);
      const merchant=new T.Group();merchant.position.set(0,.01,-.18);booth.add(merchant);
      shape(merchant,sphere,'#624e4c',0,.73,0,.55,.78,.422);
      shape(merchant,box,'#ae8358',0,.832,.21,.36,.10,.076,0,0,.36);
      const hood=new T.Group();hood.position.y=1.12;merchant.add(hood);
      shape(hood,sphere,'#936d61',0,-.06,0,.34,.35,.3);
      shape(hood,cone,'#77565f',0,.091,-.055,.45,.329,.407,-.16);
      shape(hood,sphere,'#563936',0,-.074,.107,.235,.164,.116);
      for(const x of [-.051,.051]) shape(hood,gem,'#e3bd8c',x,-.066,.158,.046,.031,.023);
      const hand=new T.Group();hand.position.set(.245,.83,.058);merchant.add(hand);
      shape(hand,box,'#594341',0,-.091,.082,.13,.244,.145,-.64);
      shape(hand,sphere,'#ac815e',0,-.151,.169,.15,.100,.125);
      booth.userData={awning,merchant,hood,hand};
      const mark=discMesh(ring,'#ecc16b',.72);
      mark.position.y=.025;mark.scale.setScalar(.72);booth.add(mark);
      this.group.add(booth);
      this.merchantModel=booth;
    }
    this.relicPillar=null;
    if(f.shrine){
      const shrine=new T.Group();
      shrine.position.set(f.shrine.x,0,f.shrine.z);
      shape(shrine,cylinder,'#766778',0,.27,0,.67,.54,.67);
      shape(shrine,cylinder,'#a18a91',0,.57,0,.78,.14,.78);
      const jewel=shape(shrine,gem,plain('#d8a6ed',true),0,.93,0,.32,.48,.32);
      const halo=discMesh(ring,'#b381d5',.56);
      halo.position.y=.028;
      halo.scale.setScalar(.59);
      shrine.add(halo);
      this.group.add(shrine);
      this.relicPillar={shrine,jewel,halo};
    }
    for(const c of f.chests){
      const group=new T.Group();group.position.set(c.x,0,c.z);
      const boards=plain('#694c3b'), edging=plain('#9a825b'), inlay=plain('#47685d');
      shape(group,box,boards,0,.23,0,.77,.4,.57);
      shape(group,box,edging,0,.083,0,.82,.07,.603);
      shape(group,box,inlay,0,.23,.290,.44,.23,.025);
      shape(group,gem,edging,0,.23,.312,.21,.13,.039);
      for(const x of [-.26,.26]) shape(group,box,edging,x,.235,0,.092,.45,.603);
      const lid=new T.Group();lid.position.set(0,.44,-.29);group.add(lid);
      shape(lid,box,boards,0,.045,.29,.78,.16,.59);
      shape(lid,box,inlay,0,.12,.29,.47,.043,.43);
      for(const x of [-.26,.26]) shape(lid,box,edging,x,.05,.29,.094,.177,.605);
      shape(lid,box,edging,0,-.028,.618,.16,.18,.049);
      group.userData.lid=lid;
      this.group.add(group);this.props.set('c'+c.key,group);
    }
    for(const t of f.traps){
      const obj=new T.Group();obj.position.set(t.x,.011,t.z);
      const draw=discMesh(ring,'#c36553',.62);draw.scale.setScalar(.41);obj.add(draw);
      for(const x of [-.2,0,.2]) shape(obj,cone,'#be8572',x,.1,0,.13,.18,.13);
      this.group.add(obj);this.props.set('t'+t.key,obj);
    }
    this.hero=buildDelverModel();
    this.hero.lastPos={x:game.p.x,z:game.p.z};
    this.group.add(this.hero.g);
    this.chargeRing=discMesh(ring,'#ffba64',.7);
    this.chargeRing.material.blending=T.AdditiveBlending;
    this.chargeRing.visible=false;
    this.group.add(this.chargeRing);
    this.shake=0;
    const contact=new T.Mesh(this.shadowGeo,this.shadow);contact.rotation.x=-Math.PI/2;contact.position.y=.018;contact.scale.set(1.46,1.39,1);
    this.hero.g.add(contact);
    this.focus.set(game.p.x,0,game.p.z);
    this.resize();
  }
  burst(v) {
    if(!this.group) return;
    if(v.name==='damageNumber') {this.floatDamage(v);return;}
    if(v.name==='vanquish'||v.name==='spellImpact'||v.name==='wardenPhase'||v.name==='dashLaunch'){
      this.energyBurst(v);return;
    }
    if(v.name==='enemyImpact'){
      if(v.shape==='lane'){
        v={...v,name:'rift'};
      } else {
        const area=attackArea(v);
        area.position.set(v.x,.075,v.z);
        area.rotation.y=v.angle;
        this.addEffect(area,.26,t=>{area.material.opacity=.65*(1-t)**1.5;});
        return;
      }
    }
    if(v.name==='blade'||v.name==='swing') {this.bladeEffect(v);return;}
    if(v.name==='cinder') {
      const embers=crescent(v,false);
      embers.position.set(v.x,0,v.z);
      embers.scale.y=.18;
      this.addEffect(embers,3,t=>{embers.material.opacity=(.45+Math.sin(t*18)*.14)*(1-t*.85);});
      return;
    }
    if(v.name==='bladeHit') {this.bladeImpact(v);return;}
    if(v.name==='dashTrail') {if(!this.lowMotion)this.dashTrail(v);return;}
    if(v.name==='chargeReady') {this.chargeFlash(v);return;}
    if(v.name==='release') {
      const g=new T.Group();g.position.set(v.x,.45,v.z);g.rotation.y=v.angle;
      const flash=shape(g,gem,lightPaint('#ffe4b2',.83),0,0,.57,.19,.11,.72);
      this.addEffect(g,.16,t=>{
        flash.material.opacity=.83*(1-t)**2;
        flash.position.z=.57+t*.5;
      });
      return;
    }
    if(v.name==='shockwave') {
      const m=discMesh(ring,v.tint,.83);
      m.position.set(v.x,.1,v.z);
      this.addEffect(m,.35,t=>{m.scale.setScalar(v.range*(.32+t*.78));m.material.opacity=.9*(1-t);});
      return;
    }
    if(v.name==='rift') {
      const g=new T.Group(), mat=lightPaint(v.tint,.81);
      g.position.set(v.x,.12,v.z);g.rotation.y=v.angle;
      shape(g,gem,mat,0,.04,v.range/2,v.width,.15,v.range);
      for(const side of [-1,1])
        shape(g,gem,mat,v.width*side*.46,0,v.range*.46,.11,.14,v.range*.77,0,-side*.17,0);
      this.addEffect(g,.26,t=>{mat.opacity=.86*(1-t)**1.1;g.scale.x=1+t*.26;});
      return;
    }
    const geometry=v.name==='hit'?disc:ring;
    const duration=v.name==='hit'?.25:.46;
    const m=discMesh(geometry,v.tint,.85);
    m.position.set(v.x,.07,v.z);
    this.addEffect(m,duration,ratio=>{
      m.material.opacity=(1-ratio)*.71;
      m.scale.setScalar(v.name==='hit'?.17+ratio*.45:.32+ratio*1.55);
    });
  }
  addEffect(root,life,update) {
    update(0);
    this.group.add(root);
    this.fx.push({root,age:0,life,update});
  }
  floatDamage(v) {
    if(!this.textLayer) return;
    const el=document.createElement('span');
    el.className='damage-number'+(v.player?' player':'')+(v.heavy?' heavy':'');
    el.style.setProperty('--damage-color',v.tint);
    el.textContent=String(v.amount);
    this.textLayer.append(el);
    this.numbers.push({el,x:v.x,z:v.z,y:v.elite?1.6:1.1,age:0,offset:(this.numbers.length%3-1)*14});
    if(this.numbers.length>32) this.numbers.shift().el.remove();
  }
  updateDamageNumbers(dt) {
    const width=this.canvas.clientWidth,height=this.canvas.clientHeight;
    for(let i=this.numbers.length-1;i>=0;i--){
      const n=this.numbers[i];
      n.age+=dt;
      if(n.age>.7){n.el.remove();this.numbers.splice(i,1);continue;}
      const rise=this.lowMotion?0:n.age*1.42;
      const p=this.floatPoint.set(n.x,n.y+rise,n.z).project(this.camera);
      n.el.style.opacity=String(Math.min(1,(.7-n.age)*4.1));
      n.el.style.transform='translate('+((p.x+1)*width*.5+n.offset)+'px,'+((1-p.y)*height*.5)+'px) translate(-50%,-100%)';
    }
  }
  updateTelegraph(model,attack,shown,time) {
    if(model.warning && (!attack||attack!==model.warning.attack)){
      this.group.remove(model.warning.group);
      destroy(model.warning.group,this.shared);
      model.warning=null;
    }
    if(!attack||!shown){
      if(model.warning) model.warning.group.visible=false;
      return;
    }
    if(!model.warning){
      const group=new T.Group();
      group.position.set(attack.x,.045,attack.z);
      const lanes=(attack.spread??[0]).map(offset=>{
        const fill=attackArea(attack),line=attackArea(attack,true);
        line.position.y=.008;
        fill.rotation.y=line.rotation.y=attack.angle+offset;
        group.add(fill,line);
        return {fill,line};
      });
      this.group.add(group);
      model.warning={group,lanes,attack};
    }
    const {group,lanes}=model.warning;
    const progress=clamp((time-attack.started)/(attack.release-attack.started),0,1);
    group.visible=true;
    for(const {fill,line} of lanes){
      fill.material.opacity=.14+progress*.32;
      line.material.opacity=.52+progress*.42;
      const reach=this.lowMotion?1:.18+.82*progress;
      fill.scale.set(attack.shape==='lane'?1:reach,1,reach);
    }
  }
  updateSummonRifts(model,summon,floor,player,vision,time) {
    if(model.rifts && model.rifts.summon!==summon) {
      this.group.remove(model.rifts.group);
      destroy(model.rifts.group,this.shared);
      model.rifts=null;
    }
    if(!summon) return;
    if(!model.rifts) {
      const group=new T.Group();
      const marks=summon.spots.map(spot=>{
        const rift=new T.Group();
        rift.position.set(spot.x,.045,spot.z);
        const outer=discMesh(ring,WARDEN_SUMMON_TINT,.84);
        outer.scale.setScalar(.67);
        const inner=discMesh(ring,'#efe0ff',.69);
        inner.scale.setScalar(.4);
        const shard=shape(rift,gem,lightPaint(WARDEN_SUMMON_TINT,.65),0,.23,0,.26,.64,.26);
        rift.add(outer,inner);
        group.add(rift);
        return {rift,outer,shard,spot};
      });
      this.group.add(group);
      model.rifts={group,marks,summon};
    }
    const progress=clamp((time-summon.started)/(summon.release-summon.started),0,1);
    for(const {rift,outer,shard,spot} of model.rifts.marks) {
      rift.visible=dist(spot,player)<vision+1 && visible(floor,player.x,player.z,spot.x,spot.z);
      outer.material.opacity=.55+.4*progress;
      if(!this.lowMotion) {
        shard.position.y=.16+.38*progress;
        shard.rotation.y=progress*Math.PI;
      }
    }
  }
  energyBurst(v) {
    const group=new T.Group();
    group.position.set(v.x,.12,v.z);
    const outline=discMesh(ring,v.tint,.8);
    group.add(outline);
    const paint=lightPaint(v.tint,.72);
    const fragments=[];
    const count=this.lowMotion?0:v.heavy?13:v.name==='dashLaunch'?5:8;
    for(let i=0;i<count;i++){
      const angle=(v.angle??0)+i*2.39996, speed=.7+(i%4)*.29;
      const shard=shape(group,gem,paint,0,0,0,.09,.15,.37,0,angle,0);
      fragments.push({angle,speed,shard});
    }
    const size=v.range??(v.heavy?2.15:v.name==='dashLaunch'?.9:1.15);
    if(v.name==='wardenPhase'&&!this.lowMotion) this.shake=Math.max(this.shake,.2);
    this.addEffect(group,v.name==='wardenPhase'?.62:.38,t=>{
      outline.material.opacity=.8*(1-t)**1.5;
      outline.scale.setScalar(.24+size*t);
      paint.opacity=.76*(1-t);
      for(const {angle,speed,shard} of fragments){
        const radius=(.15+t*size)*speed;
        shard.position.set(Math.sin(angle)*radius,Math.sin(t*Math.PI)*(.25+speed*.17),Math.cos(angle)*radius);
        shard.rotation.x=t*3;
        shard.scale.z=.34*(1-t)+.065;
      }
    });
  }
  bladeEffect(v) {
    const g=new T.Group();g.position.set(v.x,0,v.z);
    const body=crescent(v,false), rim=crescent(v,true);
    g.add(body,rim);
    const echo=this.lowMotion?null:crescent(v,false);
    if(echo){echo.scale.set(.83,.69,.83);echo.position.y=-.035;g.add(echo);}
    this.addEffect(g,v.heavy?.31:.23,t=>{
      const span=this.lowMotion?32:Math.min(32,Math.floor(14+t*78));
      body.geometry.setDrawRange(0,span*6);
      rim.geometry.setDrawRange(0,span*6);
      body.material.opacity=(v.heavy ? .78 : .65)*(1-t)**1.4;
      rim.material.opacity=.95*(1-t)**1.8;
      if(echo){
        echo.geometry.setDrawRange(0,Math.min(span,Math.max(0,Math.floor((t-.07)*73)))*6);
        echo.material.opacity=.44*(1-t)**1.75;
      }
      const expansion=this.lowMotion ? 1 : .97+t*.072;
      g.scale.set(expansion,1,expansion);
    });
  }
  bladeImpact(v) {
    const g=new T.Group();g.position.set(v.x,.66,v.z);
    const light=lightPaint('#fff1c8',.92), colored=lightPaint(v.tint,.77);
    const core=shape(g,gem,light,0,0,0,.45,.49,.45);
    const count=this.lowMotion ? 0 : v.heavy ? 14 : 8;
    const sparks=[];
    for(let i=0;i<count;i++){
      const angle=v.angle+i*2.39996, radius=.23+(i%4)*.115;
      const spark=shape(g,gem,i%2?light:colored,0,0,0,.065,.092,.5,0,angle,0);
      sparks.push({spark,angle,radius});
    }
    if(!this.lowMotion) this.shake=Math.max(this.shake,v.heavy ? .12 : .055);
    this.addEffect(g,v.heavy ? .28 : .19,t=>{
      core.scale.setScalar(.58*(1-t)**1.7);
      light.opacity=.92*(1-t);
      colored.opacity=.87*(1-t);
      for(const {spark,angle,radius} of sparks){
        const reach=radius+t*(radius+.60);
        spark.position.set(Math.sin(angle)*reach,.15+t*.54,Math.cos(angle)*reach);
        spark.scale.z=(v.heavy ? .78 : .59)*(1-t);
      }
    });
  }
  dashTrail(v) {
    const g=new T.Group();g.position.set(v.x,.22,v.z);g.rotation.y=v.angle;
    const mat=lightPaint(v.tint,.39);
    for(const side of [-1,1]){
      shape(g,gem,mat,side*.26,side*.09,-.44,.115,.12,1.66,0,side*.08,0);
      shape(g,gem,mat,side*.46,-.095,-.56,.052,.045,1.09,0,side*.18,0);
    }
    this.addEffect(g,.18,t=>{mat.opacity=.51*(1-t)**1.4;g.scale.z=.81+t*.55;});
  }
  chargeFlash(v) {
    const m=discMesh(ring,v.tint,.85);m.position.set(v.x,.038,v.z);
    this.addEffect(m,.27,t=>{
      m.material.opacity=.79*(1-t);
      m.scale.setScalar(.51+t*.89);
    });
  }
  poseHero(game,t,dt) {
    const p=game.p,hero=this.hero,{arm,freeArm,gear,cloak,torso,leftLeg,rightLeg,travelLantern,vaultlight}=hero.pieces;
    const {charge,move,strike}=game.combat, dashing=game.dodge.remaining>0;
    const travelled=dist(hero.lastPos,p);
    const walk=advanceWalk(hero.walk,dashing||travelled>.9?0:travelled,dt,this.lowMotion);
    const weapon=game.gear('weapon')?.id;
    if(gear.userData.weapon!==weapon){
      for(const child of [...gear.children]){gear.remove(child);destroy(child,this.shared);}
      if(weapon) gear.add(buildHeldWeapon(weapon));
      gear.userData.weapon=weapon;
    }
    hero.lastPos={x:p.x,z:p.z};
    hero.g.position.set(p.x,game.status(p,'float')?.19:0,p.z);
    hero.g.rotation.set(dashing?Math.cos(p.angle)*.22:0,0,dashing?-Math.sin(p.angle)*.22:0);
    hero.body.position.y=dashing?-.065:walk.bob;
    hero.body.rotation.y=p.angle;
    poseLeg(leftLeg,dashing?{hip:.49,knee:.63,boot:-.4}:walk.left);
    poseLeg(rightLeg,dashing?{hip:-.49,knee:.43,boot:.19}:walk.right);
    torso.rotation.set(dashing?.24:walk.lean*.066,-walk.swing*.07,walk.swing*.045);
    cloak.rotation.set(dashing?.52:walk.lean*.16,walk.swing*.16,-walk.swing*.12);
    vaultlight.visible=game.carryingVaultlight;
    travelLantern.visible=!vaultlight.visible;
    const swing=dashing?-.23:walk.swing*.22;
    vaultlight.rotation.x=swing;
    travelLantern.rotation.x=swing;
    freeArm.rotation.set(.09-walk.swing*.42,.07,-.1);
    arm.rotation.set(-.18+walk.swing*.25,.41,.13);
    let yaw=p.angle,pitch=.13+walk.swing*.09;
    const roll=heldWeaponRoll(weapon)+.10;
    this.chargeRing.visible=Boolean(charge);
    if(charge){
      const progress=game.specialCharge();
      const special=game.weaponSpecial();
      const aimed=special.shape==='shot'||special.shape==='line';
      const scale=.57+progress*.49;
      this.chargeRing.position.set(p.x,.032,p.z);
      this.chargeRing.scale.setScalar(scale);
      this.chargeRing.material.opacity=.28+.51*progress;
      this.chargeRing.material.color.set(special.tint);
      arm.rotation.set(-.69-progress*.27,aimed?.24:1.48+progress*.37,aimed?.19:-.5);
      hero.body.rotation.y=charge.angle-(aimed?.03:.26);
      yaw=charge.angle+(aimed?0:.48+progress*.62);
      pitch=aimed?-.025:-.27-progress*.27;
      if(special.shape==='shot') freeArm.rotation.x=-.66-progress*.38;
    } else if(move){
      const direction=SWORD_MOVES[move.name]?.direction ?? -1;
      const aimed=move.special?.shape==='line'||move.special?.shape==='shot';
      const wind=clamp((t-move.startAt)/(move.hitAt-move.startAt),0,1);
      const after=clamp((t-move.hitAt)/.114,0,1);
      const recover=clamp((t-move.hitAt-.10)/(move.endAt-move.hitAt-.10),0,1);
      const half=move.special?.half??SWORD_MOVES[move.name]?.angle??1.25;
      const turn=aimed?0:direction*half*(t<move.hitAt?-.29-.71*wind:(2*after-1)*(1-recover));
      arm.rotation.set(aimed?-.61-.46*wind+.43*recover:-.32-wind*.45+after*.68,turn*.87,.13+direction*after*.35);
      hero.body.rotation.y=move.angle+turn*.13;
      torso.rotation.y=0;
      if(move.name==='cleave' || move.special?.shape==='ring') arm.rotation.x-=Math.sin(Math.PI*wind)*.84;
      yaw=move.angle+turn;
      pitch=aimed?-.02:-.11-.36*wind+.41*after;
    } else if(strike && t-strike.startAt<.25 && t<game.attackUntil){
      const progress=clamp((t-strike.startAt)/.15,0,1);
      const recover=clamp((t-strike.startAt-.15)/.1,0,1);
      const aimed=strike.shot||weapon==='spear'||weapon==='rapier'||weapon==='knife';
      const sweep=aimed?0:((2*progress-1)*strike.halfAngle)*(1-recover);
      hero.body.rotation.y=strike.angle;
      torso.rotation.y=0;
      arm.rotation.set(strike.shot?-.90+progress*.27:aimed?-.7-progress*.19:-.3-progress*.45,sweep,.11);
      yaw=strike.angle+sweep;
      pitch=aimed?.01:.12;
      if(strike.shot) freeArm.rotation.x=-.83+recover*.6;
    }
    if(weapon) {
      const ammunition=gear.children[0].userData.ammunition;
      if(ammunition) {
        const justFired=strike?.shot && t-strike.startAt<.105 || move?.special?.shape==='shot' && move.hit && t-move.hitAt<.105;
        ammunition.visible=!justFired && Boolean(game.specialAmmo(ITEMS[weapon]));
        ammunition.position.z=weapon==='bow'?.16-(charge?game.specialCharge()*.18:0):.27;
      }
      poseHeldWeapon(gear,yaw,pitch,roll);
    }
  }
  dropMesh(spec, game) {
    const item=itemPresentation(game.run,spec);
    const g=new T.Group(), color=item.id==='light'?'#72f1d4':item.type==='treasure'?'#e2b86d':item.type==='food'?'#deb085':item.tint;
    const glow=plain(color,true);
    const edge=discMesh(ring,color,.46);edge.scale.setScalar(.39);edge.position.y=.026;g.add(edge);
    const hover=new T.Group();g.add(hover);
    if(item.id==='light') hover.add(vaultlightModel());
    else if(item.type==='potion') {
      shape(hover,sphere,glow,0,.17,0,.29,.35,.29);
      shape(hover,cylinder,'#bd9478',0,.38,0,.12,.15,.12);
    } else if(item.type==='scroll') {
      shape(hover,cylinder,'#d1ad79',0,.24,0,.2,.44,.2,0,0,.7);
      shape(hover,cylinder,glow,0,.24,0,.22,.09,.22,0,0,.7);
    } else if(item.type==='armor') shape(hover,box,'#aeabb1',0,.27,0,.37,.44,.21,0,0,.21);
    else if(item.type==='weapon') hover.add(buildDroppedWeapon(item.id));
    else if(item.type==='wand') {
      shape(hover,box,glow,0,.25,0,.075,.52,.1,0,.15,-.75);
      shape(hover,box,'#987758',-.11,.135,0,.225,.057,.079);
    } else if(item.type==='pack') {
      const large=item.id==='fieldPack', height=large?.43:.29;
      const cloth=large?'#657452':'#805033';
      shape(hover,box,cloth,0,height/2,0,.36,height,.22);
      shape(hover,box,large?'#83906d':'#a36d43',0,height-.05,.12,.34,.14,.04);
      shape(hover,box,'#4e3625',0,height*.47,.145,.064,height*.82,.032);
      shape(hover,box,'#d5a968',0,height*.51,.169,.09,.057,.028);
      if(large) shape(hover,cylinder,'#8f7955',0,height+.044,0,.13,.42,.13,0,0,Math.PI/2);
    } else if(item.type==='food') shape(hover,sphere,'#d1a464',0,.21,0,.37,.32,.36);
    else if(item.id==='coin'){
      for(const [x,y,z] of [[0,.1,0],[.09,.065,.12],[-.09,.07,-.07]]) shape(hover,cylinder,'#e3b568',x,y,z,.2,.072,.2);
    } else shape(hover,gem,glow,0,.33,0,.32,.54,.32);
    g.userData.hover=hover;
    this.group.add(g);
    return g;
  }
  render(game, dt) {
    const f=game.floor,p=game.p;
    if(!f) return;
    if(f!==this.lastFloor) this.setFloor(f,game);
    if(!this.hero) return;
    const t=game.run.clock, vision=game.viewRange();
    this.visualClock+=dt;
    this.shake=Math.max(0,this.shake-dt);
    view.value.set(p.x,0,p.z);sight.value=vision;
    this.focus.lerp(this.onFloor.set(p.x,.1,p.z),1-Math.exp(-dt*12));
    const jx=this.shake*Math.sin(this.visualClock*104),jz=this.shake*Math.cos(this.visualClock*83)*.57;
    this.camera.position.set(this.focus.x+jx,this.focus.y+12,this.focus.z+9.2+jz);
    this.camera.lookAt(this.focus.x+jx,this.focus.y,this.focus.z+jz);this.camera.updateMatrixWorld();
    this.lantern.color.copy(game.carryingVaultlight?cast:warmth);
    this.lantern.intensity=(game.status(p,'blind')?8:21)+(Math.sin(t*17)+Math.sin(t*23))*.61;
    this.lantern.distance=vision+2.1;this.lantern.position.set(p.x-.25,2.65,p.z-.25);
    const nearest=[...this.torches].sort((a,b)=>dist(a,p)-dist(b,p)).slice(0,3);
    nearest.forEach((o,i)=>{
      const l=this.sconces[i];l.position.set(o.x,1.8,o.z);
      l.intensity=dist(o,p)<10 ? 11+Math.sin(t*13+i*5)*1.3 : 0;
    });
    for(const o of this.torches) o.flame.scale.y=.41+Math.sin(t*9+o.x)*.073;
    this.poseHero(game,t,dt);
    const guardian=game.guardian;
    if(this.guardianSeal) this.guardianSeal.visible=Boolean(guardian);
    if(this.merchantModel) {
      const shop=this.merchantModel, gap=dist(f.merchant,p);
      shop.visible=gap<vision+1 && visible(f,p.x,p.z,f.merchant.x,f.merchant.z);
      if(shop.visible){
        const {awning,merchant,hood,hand}=shop.userData;
        const sway=this.lowMotion?.48:1;
        const angle=Math.atan2(p.x-f.merchant.x,p.z-f.merchant.z);
        merchant.rotation.y=T.MathUtils.damp(merchant.rotation.y,gap<3.2?clamp(angle,-.49,.49):0,6,dt);
        merchant.position.y=.01+Math.sin(t*2.5)*.024*sway;
        hood.rotation.x=(Math.sin(t*2.7)*.12+(gap<1.45?.10:0))*sway;
        hand.rotation.x=-.23+(Math.sin(t*3.37)*.13-(gap<1.45?.34:0))*sway;
        awning.rotation.x=Math.sin(t*2.2)*.032*sway;
      }
    }
    if(this.relicPillar){
      const {shrine,jewel,halo}=this.relicPillar;
      shrine.visible=dist(f.shrine,p)<vision+1 && visible(f,p.x,p.z,f.shrine.x,f.shrine.z);
      halo.visible=jewel.visible=!f.shrine.claimed && !game.carryingVaultlight && (!f.shrine.boss || !guardian);
      jewel.rotation.y=t*1.4;
      jewel.position.y=.94+Math.sin(t*2.7)*.07;
    }
    for(const e of f.enemies) {
      let model=this.foes.get(e.id);
      if(model && (model.kind!==e.kind || e.hp<=0)) {
        this.updateTelegraph(model,null,false,t);
        this.updateSummonRifts(model,null);
        this.group.remove(model.g);destroy(model.g,this.shared);this.foes.delete(e.id);model=null;
      }
      if(e.hp<=0) continue;
      const d=FOES[e.kind];
      if(!model) {
        model=buildFoeModel(e.kind);model.kind=e.kind;
        model.lastPos={x:e.x,z:e.z};
        model.g.scale.setScalar(d.size??1);
        const shadow=new T.Mesh(this.shadowGeo,this.shadow);shadow.rotation.x=-Math.PI/2;shadow.position.y=.02;shadow.scale.set(1.13,1.13,1);model.g.add(shadow);
        this.foes.set(e.id,model);this.group.add(model.g);
      }
      const playerDist=dist(e,p);
      model.g.visible=game.foeVisible(e) && playerDist<vision+1 && visible(f,p.x,p.z,e.x,e.z);
      this.updateTelegraph(model,e.attack??e.afterVolley,playerDist<vision+1&&visible(f,p.x,p.z,e.x,e.z),t);
      if(e.summon || model.rifts) this.updateSummonRifts(model,e.summon,f,p,vision,t);
      if(model.g.visible) poseFoe(model,e,t,dt,this.lowMotion);
      else model.lastPos={x:e.x,z:e.z};
    }
    for(const c of f.chests){
      const m=this.props.get('c'+c.key);
      m.visible=dist(c,p)<vision+1 && visible(f,p.x,p.z,c.x,c.z);
      m.userData.lid.rotation.x=T.MathUtils.damp(m.userData.lid.rotation.x,c.open?-.98:0,this.lowMotion?40:11,dt);
    }
    for(const trap of f.traps) this.props.get('t'+trap.key).visible=trap.revealed && !trap.spent && dist(trap,p)<vision && visible(f,p.x,p.z,trap.x,trap.z);
    for(const a of f.loot){
      let model=this.loot.get(a.key);
      if(a.taken) {
        if(model){this.loot.delete(a.key);this.group.remove(model);destroy(model,this.shared);}
        continue;
      }
      const seen=dist(a,p)<vision && visible(f,p.x,p.z,a.x,a.z);
      if(!model && seen) {model=this.dropMesh(a,game);this.loot.set(a.key,model);}
      if(!model) continue;
      model.visible=seen;
      model.position.set(a.x,0,a.z);
      const hover=model.userData.hover, speed=this.lowMotion?.65:1.48;
      hover.position.y=.098+Math.sin(t*3.7+a.key*.9)*(this.lowMotion?.028:.061);
      hover.rotation.y=(t*speed+a.key)%(Math.PI*2);
    }
    const active=new Set();
    for(const s of game.shots){
      active.add(s.id);
      let m=this.bolts.get(s.id);
      if(!m){
        const tint=lineColors[s.kind]??'#f4c786';
        m=new T.Group();
        const physical=buildPhysicalMissile(s.appearance??s.kind);
        const core=physical??new T.Mesh(shotGeo,lightPaint(tint,.94));
        if(physical) physical.scale.setScalar(.78);
        else core.scale.set(.64,.74,2.1);
        if(!this.lowMotion) shape(m,gem,lightPaint(tint,.48),0,0,-.35,.086,.10,physical?.69:.63);
        m.userData.core=core;
        m.userData.magic=!physical;
        m.add(core);
        this.bolts.set(s.id,m);
        this.group.add(m);
      }
      m.position.set(s.x,.48,s.z);
      m.rotation.y=s.angle;
      if(s.kind==='disc'||s.kind==='returning') m.userData.core.rotation.y=t*(this.lowMotion?9:22);
      if(s.kind==='stone') m.userData.core.rotation.x=t*(this.lowMotion?5:15);
      if(m.userData.magic){
        const pulse=Math.sin(t*14+s.id)*(this.lowMotion?.045:.11);
        m.userData.core.scale.set(.64+pulse,.74+pulse,2.1+pulse*.5);
      }
    }
    for(const [id,m] of this.bolts) if(!active.has(id)) {
      this.bolts.delete(id);this.group.remove(m);destroy(m,this.shared);
    }
    for(let i=this.fx.length-1;i>=0;i--){
      const f=this.fx[i];f.age+=dt;const ratio=f.age/f.life;
      if(ratio>=1){this.fx.splice(i,1);this.group.remove(f.root);destroy(f.root,this.shared);continue;}
      f.update(ratio);
    }
    this.updateDamageNumbers(dt);
    this.renderer.render(this.scene,this.camera);
  }
}

export function drawMap(canvas, game, big=false) {
  if(!game.floor) return;
  const c=canvas.getContext('2d'),f=game.floor,p=game.p;
  const w=canvas.width,h=canvas.height;
  const s=Math.min((w-18)/WIDTH,(h-16)/HEIGHT), ox=(w-WIDTH*s)/2,oy=(h-HEIGHT*s)/2;
  const draw=(x,z,w,h,color)=>{c.fillStyle=color;c.fillRect(ox+x*s,oy+z*s,w*s,h*s);};
  c.clearRect(0,0,w,h);
  c.fillStyle='#111313';c.fillRect(0,0,w,h);
  for(let z=0;z<HEIGHT;z++) for(let x=0;x<WIDTH;x++){
    const index=tile(x,z);
    if(!f.grid[index] || !f.seen[index]) continue;
    const nearby=Math.hypot(x-p.x,z-p.z)<game.viewRange();
    draw(x,z,1.03,1.03,nearby?'#5e5849':'#393732');
  }
  const known=(v)=>f.seen[tile(v.x,v.z)];
  const waystone=game.hasRelic('waystone');
  const drawChanges=(cells,color)=>{
    for(const index of cells ?? []){
      if(f.seen[index] || waystone) draw(index%WIDTH,Math.floor(index/WIDTH),1,1,color);
    }
  };
  drawChanges(f.escape?.shortcut,'#4eae91');
  drawChanges(f.escape?.sealed,'#c55e53');
  if(waystone || known(f.start)) draw(f.start.x-.08,f.start.z-.08,1.2,1.2,'#7db29d');
  if((waystone || known(f.end)) && f.depth<game.limit) draw(f.end.x-.08,f.end.z-.08,1.2,1.2,game.guardian?'#c55e53':'#deb16b');
  if(f.merchant && known(f.merchant)) draw(f.merchant.x,f.merchant.z,1,1,'#f0cd70');
  if((waystone || known(f.altar)) && altarOffer(f.altar)) draw(f.altar.x,f.altar.z,1,1,'#91baa4');
  if(f.shrine && !f.shrine.claimed && !game.carryingVaultlight && (!f.shrine.boss || !game.guardian) && known(f.shrine)) draw(f.shrine.x,f.shrine.z,1,1,'#c89cef');
  for(const x of f.chests) if(!x.open&&(known(x)||f.mapFlags.loot)) draw(x.x+.12,x.z+.12,.76,.76,'#ccb383');
  for(const x of f.traps) if(x.revealed&&!x.spent&&(known(x)||game.seer())) draw(x.x+.16,x.z+.16,.68,.68,'#bf6b5f');
  for(const x of f.loot) if(!x.taken&&(f.mapFlags.loot|| f.mapFlags.food&&ITEMS[x.id].type==='food' || x.id==='light'&&known(x))) draw(x.x+.22,x.z+.22,.56,.56,'#9fc6b0');
  if(f.mapFlags.foes) for(const e of f.enemies) if(e.hp>0) draw(e.x+.25,e.z+.25,.55,.55,'#dc7c62');
  c.fillStyle='#fff1d2'; c.beginPath();c.arc(ox+(p.x+.5)*s,oy+(p.z+.5)*s,big?s*.64:s*.7,0,Math.PI*2); c.fill();
}
