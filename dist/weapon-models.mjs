import * as T from './vendor/three.module.min.mjs';

const box=new T.BoxGeometry(1,1,1);
const shaft=new T.CylinderGeometry(.5,.5,1,10);
const gem=new T.OctahedronGeometry(.5);
const loop=new T.TorusGeometry(1,.085,7,26);
const metal=(color,metalness=.68,roughness=.37)=>new T.MeshStandardMaterial({color,metalness,roughness});
const steel=metal('#9eb5bf'), edge=metal('#dce4df',.6,.29), iron=metal('#5a697b',.78,.5);
const brass=metal('#be8c55',.61,.43), bronze=metal('#86644e',.59,.49);
const wood=metal('#80573b',.03,.76), leather=metal('#392d2b',.04,.84), ivory=metal('#cdbd99',.1,.54);
const green=metal('#576f54',.1,.56), violet=metal('#685e8b',.34,.43);

export const weaponResources=[box,shaft,gem,loop,steel,edge,iron,brass,bronze,wood,leather,ivory,green,violet];

function piece(g,geometry,material,x,y,z,w,h,d) {
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  g.add(mesh);
  return mesh;
}
function rod(g,x,z,length,width,material=wood,y=0) {
  return piece(g,shaft,material,x,y,z,width,length,width).rotateX(Math.PI/2);
}
function link(g,a,b,width,material,y=0) {
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const bar=rod(g,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(dx,dz),width,material,y);
  bar.rotation.set(Math.PI/2,0,-Math.atan2(dx,dz),'YXZ');
  return bar;
}
function grip(g,diameter=.12,start=-.15,end=.18) {
  rod(g,0,(start+end)/2,end-start,diameter,leather);
  for(let z=start+.035;z<end;z+=.049) rod(g,0,z,.022,diameter*1.07,bronze).rotation.y=.12;
  rod(g,0,start,.043,diameter*1.32,brass);
}
function plate(g,points,depth,face=steel,bevel=.012) {
  const path=new T.Shape();
  path.moveTo(...points[0]);
  for(const point of points.slice(1)) path.lineTo(...point);
  path.closePath();
  const geometry=new T.ExtrudeGeometry(path,{depth,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:bevel,bevelThickness:bevel});
  geometry.rotateX(Math.PI/2);
  geometry.translate(0,depth/2,0);
  const mesh=new T.Mesh(geometry,[face,edge]);
  g.add(mesh);
  return mesh;
}
function blade(g,id) {
  const heavy=id==='greatblade', knife=id==='knife', rapier=id==='rapier';
  const guard=knife?.154:.22, tip=heavy?1.54:knife?.70:rapier?1.28:1.16;
  const width=heavy?.153:knife?.075:rapier?.034:.092;
  grip(g,heavy?.146:knife?.093:.112,-(heavy?.32:.155),guard);
  plate(g,[[-width,guard],[-width*.94,tip-.19],[knife?-.028:0,tip],[width*.83,tip-.142],[width,guard]],heavy?.083:.052,
    heavy?iron:steel,rapier?.006:.013);
  const guardWidth=rapier?.14:knife?.119:width*2.15;
  plate(g,[[-guardWidth,guard+.076],[-guardWidth*.83,guard-.042],[guardWidth*.83,guard-.042],[guardWidth,guard+.076],
    [guardWidth*.71,guard+.012],[-guardWidth*.71,guard+.012]],.073,brass);
  if(rapier){
    piece(g,loop,brass,0,.009,guard-.047,.122,.121,.078);
    piece(g,gem,ivory,0,0,-.196,.116,.101,.096);
    rod(g,0,.62,.60,.018,ivory,.041);
  } else {
    piece(g,gem,heavy?violet:bronze,0,0,heavy?-.35:-.179,heavy?.153:.126,.104,.124);
    piece(g,box,heavy?brass:iron,0,heavy?.056:.037,(guard+tip-.15)/2,width*.28,.016,tip-guard-.18);
  }
}
function polearm(g,id) {
  rod(g,0,.37,1.76,.088,wood);
  grip(g,.107,-.22,.18);
  rod(g,0,-.525,.14,.113,iron);
  rod(g,0,1.19,.18,.135,brass);
  plate(g,[[0,1.72],[-.111,1.41],[-.054,1.246],[.054,1.246],[.111,1.41]],.058);
  plate(g,[[0,1.687],[-.04,1.401],[0,1.27],[.04,1.401]],.085,iron,.006);
  if(id==='halberd'){
    plate(g,[[.044,1.24],[.166,1.290],[.34,1.435],[.46,1.455],[.47,1.20],[.368,.999],[.276,1.11],[.05,1.142]],.059);
    plate(g,[[-.04,1.20],[-.252,1.44],[-.325,1.369],[-.23,1.179],[-.051,1.088]],.049,brass);
  }
}
function mace(g) {
  rod(g,0,.37,1.03,.104,wood);
  grip(g,.131);
  rod(g,0,.74,.19,.154,brass);
  piece(g,gem,iron,0,0,.955,.35,.35,.40);
  for(let i=0;i<6;i++){
    const collar=new T.Group();collar.rotation.z=i*Math.PI/3;g.add(collar);
    plate(collar,[[.087,.754],[.209,.815],[.244,.985],[.143,1.109],[.078,1.041]],.059,iron);
  }
  rod(g,0,1.104,.083,.174,brass);
}
function axe(g) {
  rod(g,0,.4,1.18,.117,wood);
  grip(g,.146);
  rod(g,0,.872,.167,.172,brass);
  plate(g,[[.052,.838],[.244,.911],[.407,1.058],[.498,1.069],[.548,.923],[.549,.703],
    [.421,.515],[.321,.647],[.224,.73],[.052,.731]],.083,iron,.02);
  plate(g,[[.499,1.066],[.548,.923],[.549,.703],[.421,.521],[.412,.61],[.493,.767],[.493,.916],[.465,1.015]],.049,steel,.01);
  piece(g,box,brass,-.116,0,.838,.153,.124,.149).rotation.y=.13;
}
function sickle(g) {
  grip(g,.116,-.154,.257);
  rod(g,0,.277,.14,.151,brass);
  plate(g,[[-.046,.343],[-.156,.54],[-.128,.775],[.01,.942],[.251,1.008],[.463,.905],[.547,.748],[.465,.569],
    [.447,.749],[.358,.842],[.215,.868],[.087,.792],[.02,.66],[.083,.458],[.056,.34]],.057,steel);
}
function bow(g,id) {
  const crossbow=id==='crossbow', width=crossbow?.58:.73, shift=crossbow?.42:0;
  for(const side of [-1,1]){
    const limb=[[0,shift],[side*width*.26,shift+.035],[side*width*.59,shift-.068],
      [side*width*.86,shift-.252],[side*width,shift-.30],[side*width*.99,shift-.182]];
    for(let n=1;n<limb.length;n++) link(g,limb[n-1],limb[n],.096-n*.012,n===5?brass:wood);
    link(g,limb.at(-1),[0,shift-.267],.018,ivory);
  }
  if(crossbow){
    piece(g,box,wood,0,-.011,.092,.152,.164,1.02);
    piece(g,box,iron,0,.088,.249,.129,.067,.713);
    piece(g,box,steel,0,.124,.242,.041,.018,.621);
    piece(g,box,brass,0,-.114,-.025,.126,.222,.148).rotation.x=-.16;
    piece(g,loop,iron,0,-.029,.603,.123,.099,.080);
    rod(g,0,-.421,.088,.155,bronze);
  } else {
    for(let x=-.127;x<=.13;x+=.042)
      piece(g,shaft,leather,x,0,.016,.125,.047,.125).rotation.z=Math.PI/2;
    piece(g,box,brass,0,.036,.049,.172,.073,.108);
  }
}
function arrow(g,id,x=0,z=0) {
  const needle=id==='dart', length=needle?.52:.83;
  rod(g,x,z,length,needle?.034:.043,needle?green:wood);
  piece(g,gem,needle?edge:steel,x,0,z+length/2,.10,.071,needle?.16:.22);
  if(needle) piece(g,gem,green,x,.036,z+length/2-.06,.078,.06,.112);
  for(let i=0;i<(needle?2:3);i++){
    const hub=new T.Group();hub.position.set(x,0,z-length*.32);hub.rotation.z=i*2*Math.PI/(needle?2:3);g.add(hub);
    piece(hub,box,needle?green:ivory,0,.042,0,.016,.067,needle?.092:.145).rotation.x=-.29;
  }
}
function disc(g) {
  const radius=.285;
  piece(g,loop,iron,0,0,0,radius,radius,radius).rotateX(-Math.PI/2);
  piece(g,loop,brass,0,0,0,.126,.126,.148).rotateX(-Math.PI/2);
  for(let i=0;i<6;i++){
    const spoke=new T.Group();spoke.rotation.y=i*Math.PI/3;g.add(spoke);
    plate(spoke,[[0,.137],[.117,.244],[.148,.313],[.043,.342],[-.113,.301],[-.071,.232]],.036,steel,.008);
  }
}
function sling(g) {
  grip(g,.094,-.102,.13);
  for(const side of [-1,1]){
    link(g,[side*.037,.096],[side*.113,.32],.040,bronze);
    link(g,[side*.113,.32],[side*.081,.514],.029,ivory);
  }
  plate(g,[[-.100,.443],[-.122,.548],[-.063,.649],[.063,.649],[.122,.548],[.100,.443]],.057,leather);
  piece(g,gem,iron,0,.045,.55,.117,.106,.108);
}

export const heldWeaponRoll=(id)=>id==='bow'?Math.PI/2:0;
const handRotation=new T.Quaternion(), aimRotation=new T.Quaternion();
const aimEuler=new T.Euler(0,0,0,'YXZ');

export function poseHeldWeapon(socket,yaw,pitch,roll=0) {
  socket.parent.getWorldQuaternion(handRotation).invert();
  aimRotation.setFromEuler(aimEuler.set(pitch,yaw,roll,'YXZ'));
  socket.quaternion.copy(handRotation).multiply(aimRotation);
}

// The grip is at the origin and the working end points toward local +Z.
export function buildWeaponModel(id) {
  const model=new T.Group();
  model.name=id??'';
  switch(id){
    case 'sword':case 'greatblade':case 'knife':case 'rapier':blade(model,id);break;
    case 'spear':case 'halberd':polearm(model,id);break;
    case 'hammer':mace(model);break;
    case 'axe':axe(model);break;
    case 'sickle':sickle(model);break;
    case 'bow':case 'crossbow':bow(model,id);break;
    case 'arrow':case 'dart':
      for(const n of [-1,0,1]) arrow(model,id,n*.085,.13+n*.067);
      break;
    case 'disc': {
      const hand=new T.Group();hand.position.z=.27;model.add(hand);disc(hand);
      break;
    }
    case 'sling':sling(model);break;
  }
  return model;
}

export function buildHeldWeapon(id) {
  const model=buildWeaponModel(id);
  if(id==='bow'||id==='crossbow'){
    const load=new T.Group();
    load.position.set(id==='bow'?.083:0,id==='bow'?.015:.137,id==='bow'?.16:.27);
    arrow(load,'arrow');
    model.add(load);
    model.userData.ammunition=load;
  }
  return model;
}

export function buildDroppedWeapon(id) {
  const item=buildWeaponModel(id);
  const bounds=new T.Box3().setFromObject(item);
  const center=bounds.getCenter(new T.Vector3());
  const size=bounds.getSize(new T.Vector3());
  const scale=Math.min(.68,.98/Math.max(size.x,size.y,size.z));
  item.scale.setScalar(scale);
  item.position.copy(center).multiplyScalar(-scale);
  const mount=new T.Group();mount.add(item);
  mount.rotation.x=-.22;
  mount.position.y=.28+size.z*scale*.1;
  return mount;
}

export function buildPhysicalMissile(kind) {
  const model=new T.Group();
  if(kind==='disc'||kind==='returning') disc(model);
  else if(kind==='stone') piece(model,gem,iron,0,0,0,.202,.167,.234);
  else if(['arrow','broadhead','pin','needle','venom'].includes(kind))
    arrow(model,kind==='needle'||kind==='venom'?'dart':'arrow');
  return model.children.length?model:null;
}
