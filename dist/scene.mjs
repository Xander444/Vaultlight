import * as T from './vendor/three.module.min.mjs';
import { FOES, ITEMS, themeAt } from './catalog.mjs';
import { WIDTH, HEIGHT, clamp, dist, random, tile, visible, altarOffer } from './world.mjs';
import { SWORD_MOVES, itemPresentation } from './game.mjs';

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

function noiseTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),r=random(537);
  ctx.fillStyle='#b8b8b8'; ctx.fillRect(0,0,96,96);
  for(let i=0;i<2700;i++) {
    const c=105+Math.floor(r()*145);
    ctx.fillStyle='rgba('+c+','+c+','+c+','+(r()*.34)+')';
    ctx.fillRect(r()*96,r()*96,r()*14+1,r()*6+1);
  }
  for(let i=0;i<28;i++){
    const x=r()*96,y=r()*96;
    ctx.strokeStyle='rgba(57,56,56,.12)';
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
    tmp.rotation.set(0,a[7]??0,0);tmp.updateMatrix();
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
    const a=v.angle+v.direction*(2*u-1)*v.halfAngle;
    const tip=v.range*(.83+.17*wave);
    const thickness=(edge ? .065 : v.heavy ? .48 : .31)*(.1+.9*wave);
    for(const r of [tip-thickness,tip]){
      positions.push(Math.sin(a)*r,.39+wave*.21+(edge ? .033 : 0),Math.cos(a)*r);
    }
    if(i>0){const j=i*2;faces.push(j-2,j-1,j,j,j-1,j+1);}
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(faces);
  return new T.Mesh(geometry,lightPaint(edge ? '#fff4dc' : v.tint,edge ? .93 : .69));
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

export function buildWeaponModel(id) {
  const g=new T.Group(), steel='#a5c4cc', trim='#d8ac6e', timber='#875c39';
  const shaft=(x,z,length,diameter,color=timber)=>
    shape(g,cylinder,color,x,0,z,diameter,length,diameter,Math.PI/2);
  if (['sword','greatblade','knife','rapier'].includes(id)) {
    const wide=id==='greatblade', short=id==='knife';
    const length=wide?1.15:short?.45:id==='rapier'?1.04:.8, width=wide?.32:short?.15:id==='rapier'?.075:.19;
    shaft(0,.105,.32,wide?.13:.1,'#4e3529');
    shape(g,gem,trim,0,0,-.065,.14,.15,.15);
    shape(g,box,trim,0,.02,.25,width*2.12,.08,.125);
    shape(g,box,wide?'#7d899e':steel,0,.031,.26+length/2,width,.077,length);
    for(const side of [-1,1])
      shape(g,box,'#e0e9e3',side*(width*.43),.045,.26+length/2,.035,.047,length*.97);
    shape(g,cone,steel,0,.032,.26+length+.085,width,.18,.08,Math.PI/2);
    if(id==='rapier'){
      shape(g,sphere,trim,0,.02,.15,.26,.15,.23);
      shape(g,gem,'#e5e2cb',0,.04,-.08,.12,.12,.13);
    }
    if(wide) shape(g,box,'#e09a65',0,.075,.81,.036,.027,1.02);
    if(short) g.rotation.y=-.17;
  }
  if (id==='hammer') {
    shaft(0,.37,1,.13);
    shaft(0,.02,.27,.16,'#453623');
    shape(g,sphere,'#6a6573',0,0,.94,.47,.5,.48);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      shape(g,box,trim,Math.cos(a)*.19,Math.sin(a)*.19,.94,.17,.095,.47,0,0,a);
    }
  }
  if (id==='spear' || id==='halberd') {
    shaft(0,.39,1.89,.087);
    shaft(0,-.37,.44,.115,'#5e4a39');
    shape(g,box,trim,0,0,1.25,.19,.10,.17);
    shape(g,gem,steel,0,0,1.52,.26,.12,.59);
    if(id==='halberd'){
      shape(g,gem,'#c0d2d2',.23,0,1.31,.56,.09,.44,0,.4,0);
      shape(g,gem,trim,-.17,0,1.29,.32,.08,.26,0,-.55,0);
    }
  }
  if (id==='axe'){
    shaft(0,.44,1.16,.135);
    shape(g,cylinder,'#4c3430',0,0,.13,.16,.32,.16,Math.PI/2);
    shape(g,gem,steel,.28,0,.92,.70,.10,.59,0,.22);
    shape(g,box,'#e5d2aa',.17,.02,.92,.24,.07,.18);
  }
  if (id==='sickle'){
    shaft(0,.13,.49,.112);
    for(let i=0;i<9;i++){
      const a=i*Math.PI/12-.3;
      shape(g,gem,i<2?'#9ba7b5':steel,.36-.39*Math.cos(a),0,.46+.41*Math.sin(a),.15,.065,.2,0,-a);
    }
  }
  if (id==='sling'){
    shape(g,gem,'#aa8583',0,0,.34,.31,.12,.28);
    for(const side of [-1,1]){
      shape(g,box,'#ab744e',side*.10,0,.13,.039,.049,.51,0,side*.2);
      shape(g,gem,'#e1bd90',side*.048,0,-.1,.08,.08,.13);
    }
  }
  if (id==='bow' || id==='crossbow') {
    const limbs=[[-.66,-.12],[-.56,.13],[-.36,.36],[0,.48],[.36,.36],[.56,.13],[.66,-.12]];
    for(let i=1;i<limbs.length;i++){
      const [ax,az]=limbs[i-1],[bx,bz]=limbs[i];
      shape(g,box,i===3||i===4?trim:timber,(ax+bx)/2,0,(az+bz)/2,.074,.093,
        Math.hypot(bx-ax,bz-az)+.04,0,Math.atan2(bx-ax,bz-az));
    }
    shape(g,box,'#d8cdb7',0,0,-.12,1.32,.024,.024);
    if(id==='crossbow'){
      shape(g,box,timber,0,.015,.02,.15,.16,.99);
      shape(g,box,steel,0,.11,.13,.10,.08,.67);
      shape(g,box,trim,0,-.10,-.28,.12,.23,.15);
    } else g.rotation.z=.18;
  }
  if (id==='arrow' || id==='dart') {
    const length=id==='arrow'?.84:.51;
    for(const side of [-1,0,1]){
      const x=side*.09,z=.29+side*.11;
      shaft(x,z,length,.036,id==='arrow'?timber:'#6b8868');
      shape(g,gem,steel,x,0,z+length/2,.095,.056,.17);
      if(id==='arrow') shape(g,box,'#d69d61',x,0,z-length*.42,.082,.025,.14);
    }
  }
  if (id==='disc') {
    const rim=new T.Mesh(ring,new T.MeshStandardMaterial({color:'#c4d0d0',metalness:.64,roughness:.32,side:T.DoubleSide}));
    rim.position.z=.42;rim.rotation.x=-Math.PI/2;rim.scale.setScalar(.3);g.add(rim);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      shape(g,gem,i%2===0?steel:trim,Math.sin(a)*.275,0,.42+Math.cos(a)*.275,.075,.056,.17,0,a,0);
    }
  }
  return g;
}
function stairMarker(color, up) {
  const obj=new T.Group();
  const trim=plain('#969182');
  shape(obj,box,'#18191c',0,.065,0,1.38,.13,1.33);
  shape(obj,box,trim,-.65,.13,0,.115,.26,1.34);
  shape(obj,box,trim,.65,.13,0,.115,.26,1.34);
  for(let i=0;i<5;i++){
    shape(obj,box,trim,0,.12+i*.055,-.47+i*.23,1.13,.13,.16);
  }
  for(const x of [-.47,.47]){
    shape(obj,cylinder,trim,x,.35,-.54,.15,.55,.15);
    shape(obj,gem,plain(color,true),x,.68,-.54,.2,.28,.2);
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

function character(hero, tint, index=0) {
  const g=new T.Group();
  const body=new T.Group();g.add(body);
  const isMite=!hero && index===0, isWisp=!hero && [2,6].includes(index);
  const isLeech=!hero && index===3, isMoth=!hero && index===4, isShade=!hero && index===7;
  const fabric=plain(hero?'#3d635f':tint), plate=plain(hero?'#7f8f8a':tint);
  const dark=plain(hero?'#242a2a':'#282628');
  const accent=plain(hero?'#efba74':tint,true);
  const metal=plain(hero?'#c6d2c6':'#bbb6a5');
  const pieces={};
  if(isMite || isLeech) {
    shape(body,sphere,fabric,0,.39,0,.62,.54,.9);
    shape(body,box,dark,0,.43,.25,.38,.28,.35);
    for(const side of [-1,1]) {
      shape(body,gem,accent,side*.14,.47,.46,.08,.08,.08);
      for(let i=0;i<4;i++) shape(body,box,dark,side*(.36+(i%2)*.05),.19,-.29+i*.19,.49,.07,.09,0,side*(.3-i*.22),side*-.6);
    }
  } else if(isWisp) {
    shape(body,sphere,plain(tint,true),0,.83,0,.48,.71,.48);
    shape(body,gem,plain('#c9eddf',true),0,.91,.02,.38,.5,.38);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2;
      shape(body,gem,fabric,Math.sin(a)*.42,.74,Math.cos(a)*.42,.15,.37,.15,0,a,.28);
    }
    shape(body,cone,fabric,0,.56,0,.48,.78,.48,Math.PI);
  } else if(isMoth) {
    shape(body,sphere,fabric,0,.73,0,.32,.68,.53);
    for(const side of [-1,1]) {
      shape(body,gem,fabric,side*.45,.81,-.07,.91,.14,.66,0,side*.29,side*.2);
      shape(body,gem,accent,side*.11,.92,.19,.11,.09,.13);
    }
  } else {
    const cloak=isShade ? '#4a456a' : hero ? '#294741' : '#453637';
    pieces.cloak=shape(body,cone,cloak,0,.54,-.12,.72,.82,.62,0,.4,0);
    for(const side of [-1,1]) {
      pieces[side===-1?'leftLeg':'rightLeg']=shape(body,box,dark,side*.151,.28,0,.19,.49,.24);
      shape(body,box,dark,side*.15,.109,.08,.22,.16,.35);
      shape(body,sphere,plate,side*.29,.83,0,.36,.29,.38);
      shape(body,box,fabric,side*.33,.66,.022,.15,.34,.18,0,0,side*.2);
    }
    shape(body,box,fabric,0,.68,.04,.39,.49,.32);
    shape(body,box,dark,0,.58,.07,.47,.08,.4);
    shape(body,box,metal,0,.58,.275,.1,.075,.04);
    shape(body,sphere,hero?'#44675b':tint,0,1.11,0,.49,.47,.49);
    shape(body,sphere,dark,0,1.085,.163,.33,.22,.21);
    for(const side of [-1,1]) shape(body,box,accent,side*.065,1.102,.248,.051,.032,.045);
    if(!hero && index>=5) {
      shape(body,gem,plate,-.39,.66,.18,.46,.59,.17,0,-.44,0);
      shape(body,box,metal,0,1.315,.02,.36,.08,.36);
      for(const side of [-1,1]) shape(body,cone,metal,side*.162,1.405,0,.1,.26,.1,0,0,-side*.29);
    }
    const arm=new T.Group();arm.position.set(.39,.64,.12);body.add(arm);pieces.arm=arm;
    shape(arm,box,dark,0,0,0,.21,.2,.22);
    const gear=new T.Group();arm.add(gear);pieces.gear=gear;
    if(!hero && FOES[index]?.boss){
      const bosses={bellkeeper:'hammer',floodmother:'sickle',glassbishop:'rapier',cinderstag:'axe',palejudge:'halberd',warden:'greatblade'};
      const def=FOES[index];
      gear.add(buildWeaponModel(bosses[def.id]));
      for(const side of [-1,1]){
        const antler=def.id==='cinderstag';
        shape(body,cone,accent,side*(antler?.32:.23),antler?1.5:1.37,-.09,.11,antler?.54:.28,.13,0,0,-side*.47);
        if(def.id==='glassbishop'||def.id==='floodmother') shape(body,gem,accent,side*.35,.9,-.15,.21,.59,.23,0,0,side*.4);
      }
      if(def.id==='bellkeeper') shape(body,cylinder,metal,0,.98,-.24,.56,.43,.48);
      if(def.id==='palejudge') shape(body,gem,accent,0,1.56,.11,.22,.39,.22);
    } else if(!hero){
      shape(gear,box,metal,0,.21,.18,.089,.54,.12,.23,0,-.22);
      shape(gear,box,'#bca18f',0,.074,.16,.21,.07,.1);
    }
    if(hero){
      pieces.travelLantern=new T.Group();body.add(pieces.travelLantern);
      shape(pieces.travelLantern,box,dark,-.39,.47,-.04,.19,.29,.2);
      shape(pieces.travelLantern,gem,accent,-.39,.47,.015,.165,.24,.155);
      pieces.vaultlight=vaultlightModel();
      pieces.vaultlight.position.set(-.49,.28,.10);
      pieces.vaultlight.visible=false;body.add(pieces.vaultlight);
    }
  }
  return {g,body,pieces};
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
    this.scene.add(new T.HemisphereLight('#c5d1dc','#38312c',1.06));
    const key=new T.DirectionalLight('#b6c5d7',1.58);
    key.position.set(4,12,-6);this.scene.add(key);
    this.lantern=new T.PointLight('#ffc58d',24,9,1.65);this.scene.add(this.lantern);
    this.sconces=Array.from({length:3},()=>{
      const light=new T.PointLight('#ffb35a',13,8,1.65);this.scene.add(light);return light;
    });
    this.mouse=new T.Vector2();this.ray=new T.Raycaster();
    this.plane=new T.Plane(new T.Vector3(0,1,0),0);
    this.onFloor=new T.Vector3();
    this.texture=noiseTexture();
    this.stone=stoneMaterial(this.texture);
    this.shadow=new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4});
    this.shadowGeo=new T.PlaneGeometry(1,1);
    this.extraGeo=new T.CylinderGeometry(.12,.28,.36,8);
    this.shared=[box,sphere,gem,cone,cylinder,disc,ring,shotGeo,this.shadowGeo,this.extraGeo,this.stone,this.shadow];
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
    const ground=[], walls=[], caps=[], trim=[];
    const gates=new Set(f.escape?.sealed), passages=new Set(f.escape?.shortcut);
    const gateColor=new T.Color('#87584f'), passageColor=new T.Color('#56917f');
    const base=new T.Color(theme.floor), wall=new T.Color(theme.stone);
    function flavor(c,reduction=.0) { return c.clone().multiplyScalar(.82+r()*.31-reduction); }
    const isOpen=(x,z)=>Boolean(f.grid[z*WIDTH+x]);
    for(let z=1;z<HEIGHT-1;z++) for(let x=1;x<WIDTH-1;x++){
      if(isOpen(x,z)) {
        ground.push([x,-.105,z,.975,.19,.975,flavor(passages.has(tile(x,z))?passageColor:base)]);
        if(r()<.16) {
          trim.push([x+(r()-.5)*.5,-.004,z+(r()-.5)*.51,.13+r()*.22,.022,.105+r()*.15,flavor(base,.15),r()*6.3]);
        }
      } else if(isOpen(x+1,z)||isOpen(x-1,z)||isOpen(x,z+1)||isOpen(x,z-1)) {
        const height=.88+r()*.21;
        walls.push([x,height*.5-.08,z,.99,height,.99,flavor(gates.has(tile(x,z))?gateColor:wall)]);
        caps.push([x,height-.075,z,.995,.115,.995,flavor(wall,-.09)]);
        if(isOpen(x,z+1)) trim.push([x,height*.26,z+.49,1.01,.083,.06,flavor(wall,.12)]);
        if(isOpen(x,z-1)) trim.push([x,height*.26,z-.49,1.01,.083,.06,flavor(wall,.12)]);
        if(isOpen(x+1,z)) trim.push([x+.49,height*.26,z,.06,.083,1.01,flavor(wall,.12)]);
        if(isOpen(x-1,z)) trim.push([x-.49,height*.26,z,.06,.083,1.01,flavor(wall,.12)]);
      }
    }
    for(const room of f.rooms) {
      for(const off of [1,room.w-2]){
        const x=room.x+off,z=room.z-.47;
        walls.push([x,.65,z,.46,1.41,.46,flavor(wall,-.08)]);
        caps.push([x,1.38,z,.59,.19,.59,flavor(wall,-.1)]);
        trim.push([x,.17,z,.6,.27,.57,flavor(wall)]);
      }
      const x=room.x+Math.floor(room.w/2), z=room.z-.28;
      const g=new T.Group();g.position.set(x,.02,z);
      shape(g,cylinder,'#393034',0,.3,0,.18,.65,.18);
      shape(g,this.extraGeo,'#80674d',0,.65,0,1,.65,1,Math.PI);
      const flame=shape(g,gem,plain(theme.light,true),0,.88,0,.21,.44,.19,0,0,.18);
      shape(g,sphere,plain('#fff0bd',true),0,.79,0,.13,.17,.14);
      this.torches.push({x,z,flame});this.group.add(g);
    }
    meshInstances(this.group,ground,this.stone);meshInstances(this.group,walls,this.stone);
    meshInstances(this.group,caps,this.stone);meshInstances(this.group,trim,this.stone);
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
      shape(booth,box,'#683440',0,1.56,.24,1.18,.12,.66,.19);
      shape(booth,sphere,'#ab7760',0,1.06,-.16,.3,.35,.29);
      shape(booth,cone,'#af7a76',0,1.20,-.16,.43,.33,.4);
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
      const boards=plain('#7e5740'), edging=plain('#aa8960');
      shape(group,box,boards,0,.23,0,.77,.4,.57);
      for(const x of [-.26,.26]) shape(group,box,edging,x,.235,0,.092,.45,.603);
      const lid=new T.Group();lid.position.set(0,.44,-.29);group.add(lid);
      shape(lid,box,boards,0,.045,.29,.78,.16,.59);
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
    this.hero=character(true,'#4f8272');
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
    if(v.name==='blade') {this.bladeEffect(v);return;}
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
    const geometry=v.name==='swing' ? new T.RingGeometry(.72,1,24,1,-.89,1.78) : v.name==='hit' ? disc : ring;
    const duration=v.name==='swing' ? .23 : v.name==='hit' ? .25 : .46;
    const m=discMesh(geometry,v.tint,.85);
    m.position.set(v.x,.07,v.z);
    if(v.name==='swing') m.rotation.z=-v.angle-Math.PI/2;
    this.addEffect(m,duration,ratio=>{
      m.material.opacity=(1-ratio)*.71;
      m.scale.setScalar(v.name==='swing'?(v.range??1)*(.92+ratio*.12):v.name==='hit'?.17+ratio*.45:.32+ratio*1.55);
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
    this.addEffect(g,v.heavy ? .31 : .23,t=>{
      const span=this.lowMotion ? 32 : Math.min(32,Math.floor(14+t*78));
      body.geometry.setDrawRange(0,span*6);
      rim.geometry.setDrawRange(0,span*6);
      body.material.opacity=(v.heavy ? .78 : .65)*(1-t)**1.4;
      rim.material.opacity=.95*(1-t)**1.8;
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
  poseHero(game,t) {
    const p=game.p, hero=this.hero, {arm,gear,cloak,leftLeg,rightLeg,travelLantern,vaultlight}=hero.pieces;
    const charge=game.combat.charge, move=game.combat.move, dashing=game.dodge.remaining>0;
    const moving=this.lastPos && Math.hypot(p.x-this.lastPos.x,p.z-this.lastPos.z)>.012;
    const gait=moving ? Math.sin(t*18) : 0;
    const weapon=game.gear('weapon')?.id;
    if(gear.userData.weapon!==weapon){
      for(const child of [...gear.children]){gear.remove(child);destroy(child,this.shared);}
      if(weapon) gear.add(buildWeaponModel(weapon));
      gear.userData.weapon=weapon;
    }
    this.lastPos={x:p.x,z:p.z};
    hero.g.position.set(p.x,game.status(p,'float')?.19:0,p.z);
    hero.g.rotation.set(dashing?Math.cos(p.angle)*.22:0,0,dashing?-Math.sin(p.angle)*.22:0);
    hero.body.position.y=dashing?-.065:Math.abs(gait)*.042;
    hero.body.rotation.y=p.angle;
    leftLeg.rotation.x=dashing?.49:gait*.34;
    rightLeg.rotation.x=dashing?-.43:-gait*.34;
    cloak.rotation.x=dashing?-.52:-Math.abs(gait)*.07;
    vaultlight.visible=game.carryingVaultlight;
    travelLantern.visible=!vaultlight.visible;
    vaultlight.rotation.z=dashing?-.23:gait*.13;
    arm.rotation.set(game.hasSword()?-.28:-clamp((game.attackUntil-t)/.7,0,1)*1.45,.43,-.11);
    this.chargeRing.visible=Boolean(charge);
    if(charge){
      const progress=game.specialCharge();
      const scale=.57+progress*.49;
      this.chargeRing.position.set(p.x,.032,p.z);
      this.chargeRing.scale.setScalar(scale);
      this.chargeRing.material.opacity=.28+.51*progress;
      this.chargeRing.material.color.set(game.weaponSpecial().tint);
      arm.rotation.set(-.69-progress*.27,1.48+progress*.37,-.5);
      hero.body.rotation.y=p.angle-.26;
    } else if(move){
      const direction=SWORD_MOVES[move.name]?.direction ?? -1;
      const wind=clamp((t-move.startAt)/(move.hitAt-move.startAt),0,1);
      const after=clamp((t-move.hitAt)/.114,0,1);
      const recover=clamp((t-move.hitAt-.10)/(move.endAt-move.hitAt-.10),0,1);
      const turn=t<move.hitAt ? -.35-wind*1.22 : (-1.34+after*2.83)*(1-recover);
      arm.rotation.set(-.32-wind*.45+after*.68,direction*turn,-.32+direction*after*.54);
      hero.body.rotation.y=p.angle+direction*turn*.21;
      if(move.name==='cleave' || move.special?.shape==='ring') arm.rotation.x-=Math.sin(Math.PI*wind)*.84;
      if(move.special?.shape==='line' || move.special?.shape==='shot') arm.rotation.y*=.24;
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
    else if(item.type==='weapon') {
      const model=buildWeaponModel(item.id);
      model.position.y=.31;model.rotation.x=-.23;model.scale.setScalar(.57);hover.add(model);
    }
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
    this.poseHero(game,t);
    const guardian=game.guardian;
    if(this.guardianSeal) this.guardianSeal.visible=Boolean(guardian);
    if(this.merchantModel) this.merchantModel.visible=dist(f.merchant,p)<vision+1 && visible(f,p.x,p.z,f.merchant.x,f.merchant.z);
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
        this.group.remove(model.g);destroy(model.g,this.shared);this.foes.delete(e.id);model=null;
      }
      if(e.hp<=0) continue;
      const d=FOES[e.kind];
      if(!model) {
        model=character(false,d.color,e.kind);model.kind=e.kind;
        model.g.scale.setScalar(d.size??1);
        const shadow=new T.Mesh(this.shadowGeo,this.shadow);shadow.rotation.x=-Math.PI/2;shadow.position.y=.02;shadow.scale.set(1.13,1.13,1);model.g.add(shadow);
        this.foes.set(e.id,model);this.group.add(model.g);
      }
      const playerDist=dist(e,p);
      model.g.visible=game.foeVisible(e) && playerDist<vision+1 && visible(f,p.x,p.z,e.x,e.z);
      this.updateTelegraph(model,e.attack??e.afterVolley,playerDist<vision+1&&visible(f,p.x,p.z,e.x,e.z),t);
      if(!model.g.visible) continue;
      model.g.position.set(e.x,0,e.z);model.body.rotation.y=e.angle;
      model.body.position.y=(d.range || d.id==='moth'?.13:0)*Math.sin(t*6+e.id)+(e.hitUntil>t?.056:0);
      if(model.pieces.leftLeg){
        const gait=e.alert && !e.wind ? Math.sin(t*10+e.id)*.26:0;
        model.pieces.leftLeg.rotation.x=gait;model.pieces.rightLeg.rotation.x=-gait;
      }
      if(model.pieces.arm) model.pieces.arm.rotation.x=e.wind>t?-.85:0;
    }
    for(const c of f.chests){
      const m=this.props.get('c'+c.key);
      m.visible=dist(c,p)<vision+1 && visible(f,p.x,p.z,c.x,c.z);
      m.userData.lid.rotation.x=c.open?.92:0;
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
      model.userData.hover.position.y=.112+Math.sin(t*3.7+a.key*.9)*.075;
      model.userData.hover.rotation.y=(t*1.62+a.key)%(Math.PI*2);
    }
    const active=new Set();
    for(const s of game.shots){
      active.add(s.id);
      let m=this.bolts.get(s.id);
      const isDisc=s.kind==='disc'||s.kind==='returning';
      if(!m){
        const tint=lineColors[s.kind]??'#f4c786';
        m=new T.Group();
        const core=new T.Mesh(isDisc?ring:shotGeo,lightPaint(tint,.94));
        const stretched=['arrow','needle','pin','venom'].includes(s.kind);
        if(isDisc){core.rotation.x=-Math.PI/2;core.scale.set(.22,.17,.2);}
        else {
          core.scale.set(.59,.59,stretched?3.05:2.1);
          if(!this.lowMotion) shape(m,gem,lightPaint(tint,.48),0,0,-.25,.1,.13,stretched?.86:.63);
        }
        m.add(core);
        this.bolts.set(s.id,m);
        this.group.add(m);
      }
      m.position.set(s.x,.48,s.z);
      m.rotation.y=isDisc?t*16:s.angle;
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
