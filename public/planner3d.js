import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
// The room rules (room shapes and walls, where a piece may sit, the fit checks, and reading a room from a rooms file)
// live in plan-core.js beside this page, so server code can give the same verdicts.
import {DEG,clamp,isHex,cm,cleanLink,formatLength,TREE_SHAPE,TREE_PALETTES,treeConfig,CATALOG_SPECS,isPerson,personSize,POSES,BED_SIZES,bedSpec,isBed,tvSpec,wallTvElev,isWall,itemLabel,
  sentenceLabel as lbl,sectMain,sectChaise,sectSide,sectAngled,sectOutline,sectRecline,sectReclineZones,sectionalReclineConfig,bifoldLeaves,doorReach,makeItem,kitchenLayout,WALL_NAME,CORNERS,shapeKind,outline,wallsOf,
  wallByKey,along,nearestWall,insideRoom,fpInside,roomRugSpec,refitRoomRugs,fp,localRect,parts,clampToRoom,checkRoom,measureGaps,assessItem,
  groupMembers,groupLocked,moveTogether,turnTogether,VERDICT,fitSpotText,findFloorSpot,findWallSpot,parseRoomConfig,placementConfig,sideOf,passOf,settleRoom} from './plan-core.js';
import {normalizeRoom, defaultRoom, CATALOGUE as FIT_CATALOGUE} from './geometry.js';
(function(){
const T=THREE;
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
const uid=()=>'i'+Math.random().toString(36).slice(2,10);

/* ---------- palettes ---------- */
const WALL_PAINTS=[['Chalk','#efede7'],['Mist','#dfe5e8'],['Linen','#e7dfd0'],['Fog','#d3d8dc'],['Sage','#bcc5aa'],['Dusty blue','#a6b8c8'],['Blush','#e3c8bf'],['Clay','#c99c84'],['Ochre','#d5ac5f'],['Forest','#56685a'],['Navy','#3f4c66'],['Charcoal','#4b4d50']];
const FINISHES=[['White','#f0eeea'],['Linen','#d9cfbf'],['Oak','#b88a5a'],['Walnut','#6b4a33'],['Black','#2b2b2c'],['Grey','#8d9091'],['Olive','#7d7f52'],['Rust','#a5573a'],['Mustard','#c99a2e'],['Teal','#2f6b6b'],['Navy','#34405a'],['Blush','#d8a9a0']];
const FLOORS={'oak':{label:'Oak',base:'#c49a6c',seam:'#8a6542',style:'plank',rough:.55},'pale-oak':{label:'Pale oak',base:'#dcc6a3',seam:'#ad9470',style:'plank',rough:.55},
  'stained-oak':{label:'Stained oak',base:'#7d4b2a',seam:'#3b2214',style:'plank',rows:16,grain:.11,rough:.42},'grey-oak':{label:'Grey oak',base:'#a59c8f',seam:'#6f675c',style:'plank',rough:.55},
  'walnut':{label:'Walnut',base:'#6e4b33',seam:'#3f2a1c',style:'plank',rough:.5},'stone-tile':{label:'Stone tile',base:'#d6d3cc',seam:'#aea99f',style:'tile',rough:.45},
  'carpet':{label:'Carpet',base:'#a7a39a',seam:'#8f8b82',style:'noise',rough:.97},'concrete':{label:'Concrete',base:'#b5b3ae',seam:'#9c9a95',style:'noise',rough:.8}};
const LEGACY_FLOORS={whiteoak:'pale-oak',tile:'stone-tile'};
// How a floor is laid. Wood and tile have patterns (the first is the default); carpet and concrete have none.
const FLOOR_PATTERNS={plank:[['straight','Straight'],['across','Across'],['wide','Wide planks'],['herringbone','Herringbone'],['chevron','Chevron']],
  tile:[['grid','Grid'],['offset','Offset'],['diagonal','Diagonal'],['checker','Checkerboard']]};
const floorPatterns=floor=>FLOOR_PATTERNS[(FLOORS[floor]||FLOORS.oak).style]||[];
const floorPattern=(floor,p)=>{const list=floorPatterns(floor);return list.some(([k])=>k===p)?p:(list[0]||[null])[0]};
// A room-size rug leaves this much floor showing around it, unless it's wall to wall.
const RUG_BORDERS=[[0,'Wall to wall'],[.3,'30 cm'],[.45,'45 cm'],[.6,'60 cm']];
const CURTAINS=[['Charcoal','#3f4245'],['Dark grey','#55585b'],['Stone','#8f8a82'],['Linen','#d9d2c4'],['White','#f1efe9'],['Navy','#34405a'],['Sage','#8f9a80']];
const TRIMS=[['White','#f4f4f1'],['Cream','#ece4d2'],['Soft grey','#c9cccd'],['Black','#2b2b2c']];
const DECORS=[['none','Plain'],['chair-rail','Chair rail'],['picture-frame','Picture frames'],['board-batten','Board & batten'],['beadboard','Beadboard'],['full-panel','Full panelling']];
const DECOR_KEYS=DECORS.map(d=>d[0]);
const DECOR_ICONS=(()=>{const box='<rect x=".6" y=".6" width="40.8" height="25.8" rx="1.5"/><path d="M1 24h40"/>',rail='<path d="M1 13h40" stroke-width="1.6"/>',low=(y0,y1)=>`<rect x="5" y="${y0}" width="13" height="${y1-y0}"/><rect x="24" y="${y0}" width="13" height="${y1-y0}"/>`;
  return {'none':box,'chair-rail':box+rail,'picture-frame':box+rail+low(15.5,21.5),'board-batten':box+'<path d="M1 9h40" stroke-width="1.6"/><path d="M7 9v15M14 9v15M21 9v15M28 9v15M35 9v15"/>',
    'beadboard':box+rail+'<path d="M4 13v11M7 13v11M10 13v11M13 13v11M16 13v11M19 13v11M22 13v11M25 13v11M28 13v11M31 13v11M34 13v11M37 13v11" stroke-width=".7"/>','full-panel':box+rail+low(15.5,21.5)+low(3.5,10.5)}})();

/* ---------- geometry helpers ---------- */
// Colours are authored in sRGB (what the swatches show). three's colour management converts them to linear light
// when a Color is created, and the renderer converts back to sRGB on output, so no manual conversion is needed.
const lin=c=>(c&&c.isColor?c.clone():new T.Color(c));
const ENV_I=.3; // how much the soft room-environment light (indirect light and reflections) contributes (scene.environmentIntensity)
const WOOD={roughness:.5},FABRIC={roughness:.95,sheen:1,sheenRoughness:.6},PAINTED={roughness:.6},METAL={metalness:.6,roughness:.3}; // maps added once the textures exist
const mat=(c,o)=>{o=Object.assign({roughness:.78,metalness:0},o||{});if(o.emissive)o.emissive=lin(o.emissive);o.color=lin(c);
  if(o.sheen&&!o.sheenColor)o.sheenColor=lin(c).lerp(new T.Color(1,1,1),.35);   // fabric catches light at grazing angles
  return new (o.sheen||o.clearcoat?T.MeshPhysicalMaterial:T.MeshStandardMaterial)(o)};
const shade=(hex,l)=>{const c=new T.Color(hex),h={};c.getHSL(h,T.SRGBColorSpace);c.setHSL(h.h,h.s,clamp(h.l+l,0,1),T.SRGBColorSpace);return c}; // lighten/darken as the eye sees it
function B(g,w,h,d,m,x,y,z,sh){const me=new T.Mesh(new T.BoxGeometry(Math.max(w,.001),Math.max(h,.001),Math.max(d,.001)),m);me.position.set(x||0,(y||0)+h/2,z||0);me.castShadow=sh!==false;me.receiveShadow=true;g.add(me);return me}
function RB(g,w,h,d,m,x,y,z,r,sh){w=Math.max(w,.002);h=Math.max(h,.002);d=Math.max(d,.002);r=Math.min(r||.02,w/2-.001,h/2-.001,d/2-.001);
  if(r<.003)return B(g,w,h,d,m,x,y,z,sh);
  const me=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,r),m);me.position.set(x||0,(y||0)+h/2,z||0);me.castShadow=sh!==false;me.receiveShadow=true;g.add(me);return me}
const noBounds=m=>{m.userData.noBounds=true;m.userData.photoHide=true;return m}; // left out of the selection box and photos
const noPick=m=>{m.raycast=()=>{};return noBounds(m)};             // and can't be clicked
function C(g,rt,rb,h,m,x,y,z,seg,open){const me=new T.Mesh(new T.CylinderGeometry(rt,rb,h,seg||20,1,!!open),m);me.position.set(x||0,(y||0)+h/2,z||0);me.castShadow=true;me.receiveShadow=true;g.add(me);return me}
const corners=(w,d,i)=>[[-w/2+i,-d/2+i],[w/2-i,-d/2+i],[-w/2+i,d/2-i],[w/2-i,d/2-i]];
const BOOKS=['#8c3b2f','#2f4d6b','#c9a45c','#3f5b45','#d8d2c4','#5a4a6b','#b86b4b','#1f2a33'].map(c=>{const m=mat(c,{roughness:.85});m.userData.shared=true;return m});
// Shared canvas textures (never disposed with an item): a rug's border and pile, and soft fades used beyond openings.
function sharedTex(w,h,draw,srgb){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new T.CanvasTexture(cv);if(srgb)t.colorSpace=T.SRGBColorSpace;t.shared=true;return t}
const RUG_TEX=sharedTex(512,512,(x,w,h)=>{const rnd=mulberry(7);x.fillStyle='#ffffff';x.fillRect(0,0,w,h);
  for(let i=0;i<14000;i++){x.fillStyle=rnd()<.5?'rgba(0,0,0,.05)':'rgba(255,255,255,.05)';x.fillRect(rnd()*w,rnd()*h,1.5,1.5)}
  x.strokeStyle='rgba(0,0,0,.16)';x.lineWidth=26;x.strokeRect(13,13,w-26,h-26);x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=3;x.strokeRect(34,34,w-68,h-68)},true);
// Fine fabric weave and wood grain, near-white so they only modulate the chosen colour.
const WEAVE_TEX=sharedTex(256,256,(x,w,h)=>{const rnd=mulberry(11);x.fillStyle='#f4f4f4';x.fillRect(0,0,w,h);
  for(let i=0;i<w;i+=4){x.fillStyle='rgba(0,0,0,.07)';x.fillRect(i,0,1.5,h);x.fillStyle='rgba(0,0,0,.05)';x.fillRect(0,i,w,1.5)}
  for(let i=0;i<5000;i++){x.fillStyle=rnd()<.5?'rgba(0,0,0,.05)':'rgba(255,255,255,.08)';x.fillRect(rnd()*w,rnd()*h,1,1)}},true);
WEAVE_TEX.wrapS=WEAVE_TEX.wrapT=T.RepeatWrapping;WEAVE_TEX.repeat.set(5,5);
const GRAIN_TEX=sharedTex(512,512,(x,w,h)=>{const rnd=mulberry(5);x.fillStyle='#f6f6f6';x.fillRect(0,0,w,h);
  for(let i=0;i<90;i++){const y=rnd()*h,a=.03+rnd()*.07,amp=2+rnd()*6,ph=rnd()*6;x.strokeStyle=`rgba(60,40,20,${a})`;x.lineWidth=.6+rnd()*1.6;x.beginPath();
    for(let px=0;px<=w;px+=8){const yy=y+Math.sin(px/w*Math.PI*2*(1+rnd()*.02)+ph)*amp;px?x.lineTo(px,yy):x.moveTo(px,yy)}x.stroke()}},true);
WOOD.map=GRAIN_TEX;FABRIC.map=WEAVE_TEX;
const SOFT_TEX=sharedTex(128,128,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,w*.18,w/2,h/2,w*.5);g.addColorStop(0,'#fff');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,w,h)});
const FADE_TEX=sharedTex(4,128,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#000');g.addColorStop(1,'#fff');x.fillStyle=g;x.fillRect(0,0,w,h)});
const GLOW_TEX=sharedTex(128,128,(x,w,h)=>{const g=x.createRadialGradient(w/2,h*.85,4,w/2,h*.75,w*.62);g.addColorStop(0,'#fff');g.addColorStop(.55,'#777');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,w,h)});

/* ---------- furniture builders (origin = floor centre, front faces +z) ---------- */
function bSofa(g,it,seats){const {w,d,h}=it;const m=mat(it.color,FABRIC),soft=mat(shade(it.color,.04),FABRIC),leg=mat('#3b3029',WOOD);
  const lh=.08,a=Math.min(.2,w*.14),baseH=Math.min(.28,h*.34),top=lh+baseH;
  corners(w,d,.07).forEach(([x,z])=>C(g,.02,.013,lh,leg,x,0,z,10));
  RB(g,w-.02,baseH,d-.03,m,0,lh,.005,.03);
  RB(g,w-2*a+.04,h-lh,.18,m,0,lh,-d/2+.095,.04);
  const ah=Math.max(baseH+.1,h*.68-lh);[-1,1].forEach(s=>RB(g,a,ah,d,m,s*(w/2-a/2),lh,0,.05));
  const iw=w-2*a,n=seats||Math.max(1,Math.round(iw/.62)),cw=iw/n;
  for(let i=0;i<n;i++){const x=-w/2+a+cw*(i+.5);RB(g,cw-.012,.13,d-.34,soft,x,top,.15,.05);
    const bc=RB(g,cw-.03,Math.max(.12,h-top-.14),.15,soft,x,top+.1,-d/2+.27,.06);bc.rotation.x=-.14}}
function bChair(g,it){const m=mat(it.color,WOOD),leg=mat(shade(it.color,-.15),WOOD);corners(it.w,it.d,.04).forEach(([x,z])=>C(g,.017,.012,.41,leg,x,0,z,10));
  RB(g,it.w,.045,it.d,m,0,.41,0,.012);const bk=RB(g,it.w-.02,it.h-.46,.035,m,0,.455,-it.d/2+.025,.012);bk.rotation.x=-.08}
function bTable(g,it,round){const top=mat(it.color,WOOD),leg=mat(shade(it.color,-.12),WOOD),t=.035;
  if(round){const tp=C(g,.5,.5,t,top,0,it.h-t,0,40);tp.scale.set(it.w,1,it.d);C(g,.025,.025,it.h-t,leg,0,0,0,12);const bs=C(g,.5,.5,.02,leg,0,0,0,28);bs.scale.set(it.w*.55,1,it.d*.55);return}
  RB(g,it.w,t,it.d,top,0,it.h-t,0,.01);corners(it.w,it.d,.09).forEach(([x,z])=>C(g,.024,.017,it.h-t,leg,x,0,z,10));
  if(it.h<.5)RB(g,it.w-.2,.02,it.d-.2,top,0,.1,0,.006)}
function bDesk(g,it){bTable(g,it);const pw=Math.min(.42,it.w*.35),dark=mat(shade(it.color,-.2));B(g,pw,it.h-.035,it.d-.04,mat(shade(it.color,-.04)),it.w/2-pw/2-.02,0,0);
  [1,2].forEach(r=>B(g,pw-.03,.006,.004,dark,it.w/2-pw/2-.02,(it.h-.035)*r/3,it.d/2-.018,false))}
function bBed(g,it){const {w,d,h}=it;const wood=mat('#8a6a4c',WOOD),white=mat('#f4f2ee',FABRIC),c=mat(it.color,FABRIC),pil=mat('#e9e6df',FABRIC);
  corners(w,d,.06).forEach(([x,z])=>B(g,.06,.06,.06,wood,x,0,z));
  RB(g,w-.004,.25,d-.09,wood,0,.06,.045,.015);RB(g,w-.06,.22,d-.12,white,0,.31,.04,.06);RB(g,w,h,.08,c,0,0,-d/2+.04,.03);
  const np=w>1.2?2:1,pw=(w-.2)/np;for(let i=0;i<np;i++){const pl=RB(g,pw-.08,.13,.4,pil,-w/2+.1+pw*(i+.5),.51,-d/2+.32,.06);pl.rotation.x=-.25}
  RB(g,w-.02,.06,d*.62,c,0,.5,d/2-d*.31-.03,.03)}
function bDrawers(g,it,rows,cols){const m=mat(it.color,PAINTED),dark=mat(shade(it.color,-.22)),knob=mat('#a9a196',{metalness:.5,roughness:.35});const lh=.07,bh=it.h-lh,fz=it.d/2+.002;
  corners(it.w,it.d,.04).forEach(([x,z])=>B(g,.04,lh,.04,dark,x,0,z));B(g,it.w,bh,it.d,m,0,lh,0);
  for(let r=1;r<rows;r++)B(g,it.w-.03,.006,.004,dark,0,lh+bh*r/rows-.003,fz,false);
  for(let c=1;c<cols;c++)B(g,.006,bh-.03,.004,dark,-it.w/2+it.w*c/cols,lh+.015,fz,false);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)B(g,.07,.012,.02,knob,-it.w/2+it.w*(c+.5)/cols,lh+bh*(rows===1?.72:(r+.5)/rows),fz+.01)}
function bWardrobe(g,it){const m=mat(it.color,PAINTED),dark=mat(shade(it.color,-.22)),knob=mat('#a9a196',{metalness:.5,roughness:.35});const fz=it.d/2+.002;
  B(g,it.w,.06,it.d-.04,dark,0,0,0);B(g,it.w,it.h-.06,it.d,m,0,.06,0);const n=Math.max(2,Math.round(it.w/.5));
  for(let i=1;i<n;i++)B(g,.006,it.h-.12,.004,dark,-it.w/2+it.w*i/n,.09,fz,false);
  for(let i=0;i<n;i++)B(g,.016,.22,.02,knob,-it.w/2+it.w*(i+(i%2?.12:.88))/n,it.h*.48,fz+.01)}
// Kitchen fronts face +z. Dimensions include handles and worktop overhang; adjoining tops meet without overlapping.
function bKitchen(g,it,top=true){const {w,d,h}=it,island=it.type==='island',front=d/2-(island?.23:.04),back=-d/2+.015,bd=front-back,m=mat(it.color,island?WOOD:PAINTED),dark=mat(shade(it.color,-.23)),steel=mat('#8e9699',{metalness:.7,roughness:.3});
  B(g,w-.04,.1,bd-.06,dark,0,0,(front+back)/2-.02);B(g,w-.02,h-(it.type==='sink'?.22:.14),bd,m,0,.1,(front+back)/2);const n=Math.max(1,Math.round(w/.6)),cw=(w-.03)/n;
  for(let i=0;i<n;i++){const x=-w/2+.015+cw*(i+.5);B(g,cw-.008,h-.155,.018,m,x,.105,front+.009);B(g,Math.min(.14,cw*.5),.012,.018,steel,x,h-.15,front+.025)}
  if(top)B(g,w,.04,d,mat('#dedbd3',{roughness:.35}),0,h-.04,0)}
function bSink(g,it){bKitchen(g,it,false);const {w,d,h}=it,bw=w*.68,bd=d*.55,cz=.025,top=mat('#dedbd3',{roughness:.35}),steel=mat('#aab3b6',{metalness:.8,roughness:.23}),inside=mat('#65777e',{metalness:.6,roughness:.25});
  [-1,1].forEach(s=>B(g,(w-bw)/2,.04,d,top,s*(w+bw)/4,h-.04,0));B(g,bw,.04,d/2+cz-bd/2,top,0,h-.04,(-d/2+cz-bd/2)/2);B(g,bw,.04,d/2-cz-bd/2,top,0,h-.04,(d/2+cz+bd/2)/2);
  B(g,bw,.018,bd,inside,0,h-.09,cz);[-1,1].forEach(s=>{B(g,.016,.085,bd,steel,s*(bw/2-.008),h-.08,cz);B(g,bw,.085,.016,steel,0,h-.08,cz+s*(bd/2-.008))});C(g,.025,.025,.004,steel,0,h-.07,cz);
  const tz=-d*.36;C(g,.016,.016,.18,steel,0,h,tz);B(g,.032,.025,.13,steel,0,h+.155,tz+.05);C(g,.022,.022,.035,steel,.075,h,tz)}
function bRange(g,it){const {w,d,h}=it,steel=mat(it.color,{metalness:.65,roughness:.3}),black=mat('#171d21',{roughness:.25}),glass=mat('#26363e',{metalness:.35,roughness:.15});
  B(g,w-.02,.08,d-.04,black,0,0,-.01);B(g,w,h-.1,d-.035,steel,0,.08,-.0175);B(g,w,.025,d,black,0,h-.025,0);
  [-1,1].forEach(x=>[-1,1].forEach(z=>{const r=Math.min(w,d)*(x===z?.145:.115);C(g,r,r,.006,steel,x*w*.24,h,z*d*.24,32);C(g,r*.75,r*.75,.007,black,x*w*.24,h+.002,z*d*.24,32)}));
  B(g,w-.05,h*.64,.015,black,0,.12,d/2-.025);B(g,w-.13,h*.4,.016,glass,0,.21,d/2-.016);B(g,w-.13,.025,.027,steel,0,h*.73,d/2-.014);
  [-.3,-.1,.1,.3].forEach(x=>{const k=C(g,.019,.019,.02,black,x*w,h-.085,d/2-.015,16);k.rotation.x=Math.PI/2})}
function bFridge(g,it){const {w,d,h}=it,m=mat(it.color,{metalness:.55,roughness:.32}),dark=mat('#394044'),handle=mat('#d1d5d6',{metalness:.8,roughness:.23}),fz=d/2-.04;
  B(g,w-.025,.06,d-.05,dark,0,0,-.015);B(g,w,h-.06,d-.06,m,0,.06,-.03);B(g,w-.012,h*.36-.065,.02,m,0,.06,fz-.01);B(g,w-.012,h*.64-.01,.02,m,0,h*.36+.005,fz-.01);B(g,w-.012,.008,.012,dark,0,h*.36-.004,fz+.003);
  [[h*.16,h*.16],[h*.53,h*.22]].forEach(([y,hh])=>B(g,.025,hh,.035,handle,-w*.35,y,fz+.022))}
function bDishwasher(g,it){const {w,d,h}=it,m=mat(it.color,{metalness:.55,roughness:.32}),dark=mat('#252d32'),fz=d/2-.025;
  B(g,w,.06,d-.04,dark,0,0,-.01);B(g,w,h-.06,d-.04,m,0,.06,-.02);B(g,w-.03,.055,.015,dark,0,h-.085,fz);B(g,w*.58,.022,.03,m,0,h-.14,fz+.008);B(g,.05,.012,.018,mat('#8aafbe'),w*.32,h-.063,fz+.01)}
function bWallCab(g,it){const {w,d,h}=it,m=mat(it.color,PAINTED),dark=mat(shade(it.color,-.22)),steel=mat('#8e9699',{metalness:.7,roughness:.3}),n=Math.max(1,Math.round(w/.6));
  B(g,w,h,d-.025,m,0,0,(d-.025)/2);for(let i=0;i<n;i++){const x=-w/2+w*(i+.5)/n;B(g,w/n-.008,h-.01,.018,m,x,.005,d-.016);B(g,Math.min(.12,w/n*.5),.012,.018,steel,x,.075,d-.009)}
  B(g,w-.015,.008,.006,dark,0,.005,d-.005)}
function bStool(g,it){const {w,d,h}=it,m=mat(it.color,WOOD),leg=mat('#343a3b',{metalness:.5,roughness:.4});corners(w,d,.055).forEach(([x,z])=>B(g,.025,h-.045,.025,leg,x,0,z));
  [-1,1].forEach(s=>{B(g,w-.09,.018,.018,leg,0,h*.34,s*(d/2-.055));B(g,.018,.018,d-.09,leg,s*(w/2-.055),h*.34,0)});const seat=C(g,.5,.5,.045,m,0,h-.045,0,32);seat.scale.set(w,1,d)}
function bShelf(g,it){const m=mat(it.color,WOOD),t=.025,{w,d,h}=it;B(g,t,h,d,m,-w/2+t/2,0,0);B(g,t,h,d,m,w/2-t/2,0,0);B(g,w-2*t,h,.01,mat(shade(it.color,-.08),WOOD),0,0,-d/2+.005);
  const n=Math.max(2,Math.round(h/.36)),step=(h-t)/n,rnd=mulberry(hashStr(it.id));
  for(let i=0;i<=n;i++)B(g,w-2*t,t,d-.01,m,0,i*step,.005);
  for(let i=0;i<n;i++){let x=-w/2+t+.01;while(x<w/2-t-.05){const bw=.02+rnd()*.035,bh=Math.min(step-t-.03,.17+rnd()*.12);if(rnd()<.13){x+=.07;continue}
    B(g,bw,bh,d*.72,BOOKS[Math.floor(rnd()*BOOKS.length)],x+bw/2,i*step+t,0,false);x+=bw+.003}}}
// L-shaped sofa: a main run along the back plus a chaise at one end (left or right as you sit on it).
// md = depth of the main section, cw = width of the chaise; both optional, with typical proportions otherwise (sectMain,
// sectChaise and sectSide are in plan-core.js).
function bSectionalRecline(g,it){const marks=noBounds(new T.Group());marks.userData.sectionalRecline=true;marks.visible=false;g.add(marks);
  sectReclineZones(it).forEach(({foot:f})=>{const zone=noPick(new T.Mesh(new T.PlaneGeometry(f.w,f.d),new T.MeshBasicMaterial({color:lin('#2f5bd0'),transparent:true,opacity:.07,side:T.DoubleSide,depthWrite:false})));zone.rotation.x=-Math.PI/2;zone.position.set(f.x,.013,f.z);marks.add(zone);
    const ln=noPick(new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(f.w,f.d)),new T.LineDashedMaterial({color:lin('#2f5bd0'),dashSize:.06,gapSize:.05,transparent:true,opacity:.65})));ln.computeLineDistances();ln.rotation.x=-Math.PI/2;ln.position.set(f.x,.015,f.z);marks.add(ln)})}
function bSectional(g,it){if(it.style==='angled'){bAngledSectional(g,it);return}const {w,d,h}=it;const m=mat(it.color,FABRIC),soft=mat(shade(it.color,.04),FABRIC),leg=mat('#3b3029',WOOD);
  const lh=.08,a=.2,baseH=Math.min(.28,h*.34),top=lh+baseH,md=sectMain(it),cw=sectChaise(it),sg=sectSide(it),zb=-d/2;
  if(it.style==='corner'){const bk=.18,ll=d-md,ah=h<.75?h-lh:Math.max(baseH+.1,h*.68-lh);
    [[-w/2+.07,zb+.07],[w/2-.07,zb+.07],[-sg*(w/2-.07),zb+md-.07],[sg*(w/2-.07),d/2-.07],[sg*(w/2-cw+.07),d/2-.07],[sg*(w/2-cw+.07),zb+md+.07]].forEach(([x,z])=>C(g,.02,.013,lh,leg,x,0,z,10));
    RB(g,w-.02,baseH,md-.02,m,0,lh,zb+md/2,.03);RB(g,cw-.02,baseH,ll+.02,m,sg*(w/2-cw/2),lh,zb+md+ll/2-.01,.03);
    RB(g,w-a-.02,h-lh,bk,m,sg*a/2,lh,zb+bk/2,.04);RB(g,bk,h-lh,d-a-.02,m,sg*(w/2-bk/2),lh,zb+(d-a)/2,.04);
    RB(g,a,ah,md,m,-sg*(w/2-a/2),lh,zb+md/2,.05);RB(g,cw,ah,a,m,sg*(w/2-cw/2),lh,d/2-a/2,.05);
    const x0=-sg*(w/2-a),x1=sg*(w/2-bk),lo=Math.min(x0,x1),hi=Math.max(x0,x1),n=Math.max(1,Math.round((hi-lo)/.72)),sw=(hi-lo)/n,sd=md-bk-.04;
    for(let i=0;i<n;i++){const x=lo+sw*(i+.5);RB(g,sw-.012,.13,sd,soft,x,top,zb+bk+.02+sd/2,.05);const c=RB(g,sw-.03,Math.max(.12,h-top-.12),.15,soft,x,top+.1,zb+bk+.08,.06);c.rotation.x=-.14}
    const z0=zb+md,z1=d/2-a,k=Math.max(1,Math.round((z1-z0)/.72)),sl=(z1-z0)/k,cx=sg*(w/2-bk-(cw-bk)/2),cwid=cw-bk-.04;
    for(let i=0;i<k;i++){const z=z0+sl*(i+.5);RB(g,cwid,.13,sl-.012,soft,cx,top,z,.05);const c=RB(g,.15,Math.max(.12,h-top-.12),sl-.03,soft,sg*(w/2-bk-.08),top+.1,z,.06);c.rotation.z=-sg*.14}
    return}
  [[-w/2+.07,zb+.07],[w/2-.07,zb+.07],[-sg*(w/2-.07),zb+md-.07],[sg*(w/2-.07),d/2-.07],[sg*(w/2-cw+.07),d/2-.07]].forEach(([x,z])=>C(g,.02,.013,lh,leg,x,0,z,10));
  RB(g,w-.02,baseH,md-.03,m,0,lh,zb+md/2+.005,.03);
  RB(g,cw-.02,baseH,d-md+.02,m,sg*(w/2-cw/2),lh,zb+md+(d-md)/2-.01,.03);
  RB(g,w-2*a+.04,h-lh,.18,m,0,lh,zb+.095,.04);
  const ah=h<.75?h-lh:Math.max(baseH+.1,h*.68-lh);RB(g,a,ah,md,m,-sg*(w/2-a/2),lh,zb+md/2,.05);RB(g,a,ah,md,m,sg*(w/2-a/2),lh,zb+md/2,.05);
  const ra=-sg*(w/2-a),rb=sg*(w/2-cw),lo=Math.min(ra,rb),hi=Math.max(ra,rb),n=2,sw=(hi-lo)/n,xs=[];
  for(let i=0;i<n;i++){const x=lo+sw*(i+.5);xs.push([x,sw]);RB(g,sw-.012,.13,md-.34,soft,x,top,zb+.32+(md-.34)/2,.05)}
  const chx=sg*(w/2-(cw+a)/2),chw=cw-a;xs.push([chx,chw]);RB(g,chw-.012,.13,d-.36,soft,chx,top,(zb+.32+d/2-.04)/2,.05);
  RB(g,a-.012,.13,d-md-.04,soft,sg*(w/2-a/2),top,(zb+md+d/2-.04)/2,.05); // the chaise is open in front of its arm
  xs.forEach(([x,ww])=>{const bc=RB(g,ww-.03,Math.max(.12,h-top-.14),.15,soft,x,top+.1,zb+.27,.06);bc.rotation.x=-.14})}
// Angled corner: work in distances from the cut-off back corner, then mirror the whole assembly for the other side.
// The corner seat is a trapezoid; its seams meet tapered end cushions, with no arms at those joins.
function bAngledSectional(g,it){const {w,d,h}=it,md=sectMain(it),cw=sectChaise(it),sg=sectSide(it),{cut:k,front:t}=sectAngled(it);
  if(k<.02){bSectional(g,{...it,style:'corner'});return}const q=new T.Group();q.position.set(sg*w/2,0,-d/2);q.scale.x=-sg;g.add(q);
  const m=mat(it.color,FABRIC),soft=mat(shade(it.color,.04),FABRIC),leg=mat('#3b3029',WOOD),lh=.08,bh=Math.min(.28,h*.34),top=lh+bh,bk=.18,a=.2,ah=h<.75?h-lh:Math.max(bh+.1,h*.68-lh),ch=Math.max(.12,h-top-.12),rt=Math.SQRT2;
  const pad=(pts,ht,ma,y,r=.012)=>{const me=outlineSlab(pts,ht-2*r,ma,y+r,r);me.castShadow=true;q.add(me);return me};
  pad([[k,0],[w,0],[w,md],[cw+t,md],[cw,md+t],[cw,d],[0,d],[0,k]],bh,m,lh,0);
  [[k+.08,.08],[.08,k+.08],[w-.07,.07],[w-.07,md-.07],[.07,d-.07],[cw-.07,d-.07],[cw-.07,md+t-.07]].forEach(([u,v])=>C(q,.02,.013,lh,leg,u,0,v,10));
  RB(q,w-k,h-lh,bk,m,(w+k)/2,lh,bk/2,.04);RB(q,bk,h-lh,d-k,m,bk/2,lh,(d+k)/2,.04);
  const back=RB(q,k*rt,h-lh,bk,m,k/2+bk/(2*rt),lh,k/2+bk/(2*rt),.04);back.rotation.y=Math.PI/4;
  RB(q,a,ah,md,m,w-a/2,lh,md/2,.05);RB(q,cw,ah,a,m,cw/2,lh,d-a/2,.05);
  const gap=.014,vb=bk+.035,ub=k+vb*(rt-1),uf=cw+t-.025,vf=md-.025,vs=md+t-.025,us=cw-.025;
  pad([[ub+gap,vb],[vb,ub+gap],[us,vs-gap],[uf-gap,vf]],.13,soft,top);
  const mainEnd=w-a-.008,n=Math.max(1,Math.round((mainEnd-ub)/.72));
  for(let i=0;i<n;i++){const f=i/n,f1=(i+1)/n,u0=ub+(mainEnd-ub)*f,u1=ub+(mainEnd-ub)*f1,x0=uf+(mainEnd-uf)*f,x1=uf+(mainEnd-uf)*f1;
    pad([[u0+gap,vb],[u1-gap,vb],[x1-gap,vf],[x0+gap,vf]],.13,soft,top);const c=RB(q,u1-u0-.025,ch,.15,soft,(u0+u1)/2,top+.1,bk+.08,.06);c.rotation.x=-.14}
  const sideEnd=d-a-.008,n2=Math.max(1,Math.round((sideEnd-ub)/.72));
  for(let i=0;i<n2;i++){const f=i/n2,f1=(i+1)/n2,v0=ub+(sideEnd-ub)*f,v1=ub+(sideEnd-ub)*f1,z0=vs+(sideEnd-vs)*f,z1=vs+(sideEnd-vs)*f1;
    pad([[vb,v0+gap],[us,z0+gap],[us,z1-gap],[vb,v1-gap]],.13,soft,top);const c=RB(q,.15,ch,v1-v0-.025,soft,bk+.08,top+.1,(v0+v1)/2,.06);c.rotation.z=.14}
  const cg=new T.Group();cg.position.set(k/2+(bk+.08)/rt,0,k/2+(bk+.08)/rt);cg.rotation.y=Math.PI/4;q.add(cg);const bc=RB(cg,Math.max(.08,(k-.15)*rt),ch,.15,soft,0,top+.1,0,.06);bc.rotation.x=-.14}
// Recliner: chunky arms, pillow-top back, footrest panel; the dashed area in front is where the footrest swings out.
function bRecliner(g,it,seats){const {w,d,h}=it;const m=mat(it.color,{roughness:.45}),dark=mat(shade(it.color,-.1),{roughness:.5}),leg=mat('#2a2a2a',METAL);
  const a=Math.min(.24,w*.16),lh=.05,baseH=.3,top=lh+baseH,n=seats||Math.max(1,Math.round((w-2*a)/.62)),iw=w-2*a,cw=iw/n,bh=h-top;
  corners(w,d,.06).forEach(([x,z])=>B(g,.05,lh,.05,leg,x,0,z));
  RB(g,w-.02,baseH,d-.03,m,0,lh,.005,.04);RB(g,w-.02,h-lh,.22,m,0,lh,-d/2+.11,.05);
  const ah=Math.max(baseH+.14,h*.62-lh);[-1,1].forEach(sd=>RB(g,a,ah,d-.04,m,sd*(w/2-a/2),lh,.02,.07));
  for(let i=0;i<n;i++){const x=-w/2+a+cw*(i+.5);
    RB(g,cw-.02,.14,d-.38,m,x,top,.13,.06);RB(g,cw-.04,.2,.025,dark,x,lh+.04,d/2-.005,.008);
    const lb=RB(g,cw-.05,bh*.58,.17,m,x,top+.1,-d/2+.3,.07);lb.rotation.x=-.12;
    const hr=RB(g,cw-.06,bh*.3,.15,m,x,top+.1+bh*.58,-d/2+.26,.07);hr.rotation.x=-.12}
  const zone=noBounds(new T.Mesh(new T.PlaneGeometry(w,.5),new T.MeshBasicMaterial({color:lin('#2f5bd0'),transparent:true,opacity:.07,side:T.DoubleSide,depthWrite:false})));zone.rotation.x=-Math.PI/2;zone.position.set(0,.013,d/2+.25);g.add(zone);
  const e=new T.EdgesGeometry(new T.PlaneGeometry(w,.5)),ln=new T.LineSegments(e,new T.LineDashedMaterial({color:lin('#2f5bd0'),dashSize:.06,gapSize:.05,transparent:true,opacity:.5}));ln.computeLineDistances();ln.rotation.x=-Math.PI/2;ln.position.set(0,.015,d/2+.25);g.add(ln)}
function bTV(g,it){const black=mat('#111317',{roughness:.35}),screen=mat('#1c2834',{roughness:.15,metalness:.25});
  if(it.mount==='wall'){B(g,Math.min(.4,it.w*.3),Math.min(.3,it.h*.4),.03,black,0,it.h*.3,.015);B(g,it.w,it.h,.035,black,0,0,.048);B(g,it.w-.03,it.h-.03,.004,screen,0,.015,.067,false);return}
  const sh=it.h-.07;B(g,Math.max(.28,it.w*.25),.015,Math.min(it.d,.35),black,0,0,0);B(g,.05,.06,.03,black,0,.015,-.02);B(g,it.w,sh,.04,black,0,.07,0);B(g,it.w-.03,sh-.03,.004,screen,0,.085,.021,false)}
function bRug(g,it){const r=B(g,it.w,.006,it.d,mat(it.color,{roughness:1,map:RUG_TEX,aoMap:AO.rug}),0,0,0,false);r.userData.floorAO=true}
// Flames for the fireplace insert: glowing crystals along the bottom, violet-pink flames rising into the dark.
const FLAME_TEX=sharedTex(512,128,(x,w,h)=>{const rnd=mulberry(21);x.fillStyle='#050308';x.fillRect(0,0,w,h);
  for(let i=0;i<70;i++){const fx=8+rnd()*(w-16),fw=6+rnd()*14,fh=30+rnd()*70,g=x.createLinearGradient(0,h-14,0,h-14-fh);
    g.addColorStop(0,'rgba(255,230,255,.95)');g.addColorStop(.25,'rgba(255,120,220,.85)');g.addColorStop(.6,'rgba(150,70,255,.55)');g.addColorStop(1,'rgba(60,40,200,0)');
    x.fillStyle=g;x.beginPath();x.moveTo(fx-fw,h-14);x.quadraticCurveTo(fx-fw*.3,h-14-fh*.6,fx+(rnd()-.5)*8,h-14-fh);x.quadraticCurveTo(fx+fw*.3,h-14-fh*.6,fx+fw,h-14);x.fill()}
  for(let i=0;i<220;i++){x.fillStyle=`rgba(255,${200+rnd()*55|0},255,${.5+rnd()*.5})`;x.beginPath();x.arc(rnd()*w,h-4-rnd()*12,1+rnd()*2.5,0,7);x.fill()}},true);
// Gloss black TV stand: recessed plinth, cabinet with side doors and a centre electric fireplace, a raised top on chrome posts, LED strips.
function bFireplaceStand(g,it){const {w,d,h}=it;const gloss=mat(it.color,{roughness:.18,clearcoat:.9,clearcoatRoughness:.08}),chrome=mat('#d9d9dc',{metalness:1,roughness:.15}),
  led=mat('#000000',{emissive:'#9b5cff',emissiveIntensity:2}),seam=mat('#000000',{roughness:.4});
  const pl=.06,gap=.09,tt=.03,ch=Math.max(.2,h-pl-gap-tt),ty=pl+ch,fz=d/2+.002;
  B(g,w-.08,pl,d-.06,gloss,0,0,-.01);B(g,w,ch,d,gloss,0,pl,0);RB(g,w*.97,tt,d*.92,gloss,-w*.015,ty+gap,0,.008);
  [-1,1].forEach(a=>[-1,1].forEach(b=>C(g,.015,.015,gap,chrome,a*w*.33,ty,b*d*.25,12)));
  B(g,w*.94,.006,.01,led,0,ty+gap-.006,d/2-.05,false);B(g,w*.98,.006,.01,led,0,ty,d/2-.012,false);
  [-1,1].forEach(a=>B(g,.004,ch-.04,.004,seam,a*w*.26,pl+.02,fz,false));
  const fw=w*.46,fh=ch*.45,fy=pl+ch*.18;B(g,fw+.03,fh+.03,.004,seam,0,fy-.015,fz,false);
  const fire=new T.Mesh(new T.PlaneGeometry(fw,fh),mat('#000000',{emissive:'#ffffff',emissiveMap:FLAME_TEX,emissiveIntensity:1.3,roughness:.1}));fire.position.set(0,fy+fh/2,fz+.003);g.add(fire);
  g.userData.glow={color:lin('#c27bff'),intensity:.5,y:fy+fh/2,z:d/2+.3}}
function bSoundbar(g,it){const m=mat(it.color,{roughness:.9,map:WEAVE_TEX}),cap=mat(shade(it.color,-.08),{roughness:.4});
  RB(g,it.w-.02,it.h,it.d,m,0,0,0,Math.min(it.h,it.d)/2-.002);[-1,1].forEach(a=>RB(g,.012,it.h,it.d,cap,a*(it.w/2-.006),0,0,.004))}
function bSpeaker(g,it){const m=mat(it.color,{roughness:.9,map:WEAVE_TEX}),top=mat(shade(it.color,-.06),{roughness:.35});
  C(g,it.w/2,it.w/2,it.h-.012,m,0,0,0,32);C(g,it.w/2-.004,it.w/2-.004,.012,top,0,it.h-.012,0,32)}
// Cabinet speakers face +z. Drivers sit inside the front plane; the small feet count towards the overall height.
function bCabinetSpeaker(g,it){const {w,d,h}=it,tower=it.type==='tower',sub=it.type==='subwoofer',foot=tower?.025:0,
    body=mat(it.color,{roughness:.45}),grille=mat('#202326',{roughness:.95,map:WEAVE_TEX}),rim=mat('#101315',{roughness:.65}),cone=mat('#454b50',{roughness:.85}),dome=mat('#171b1e',{roughness:.45});
  if(tower)corners(w,d,.03).forEach(([x,z])=>B(g,.035,foot,.035,rim,x,0,z));
  RB(g,w,h-foot,d-.008,body,0,foot,-.004,Math.min(.008,w*.03));B(g,w*.91,(h-foot)*.94,.006,grille,0,foot+(h-foot)*.03,d/2-.011,false);
  const driver=(y,r)=>{[[r,.006,rim,d/2-.006],[r*.82,.004,cone,d/2-.002],[r*.32,.003,dome,d/2-.0005]].forEach(([rr,depth,m,z])=>{const q=C(g,rr,rr,depth,m,0,y,z,32);q.rotation.x=Math.PI/2;q.position.y=y})};
  if(sub)driver(h*.5,w*.35);else{driver(h*.78,w*.13);(tower?[.27,.49]:[.37]).forEach(y=>driver(h*y,w*.34))}}
function bSofaTable(g,it){const m=mat(it.color,WOOD),t=.03;RB(g,it.w,t,it.d,m,0,it.h-t,0,.006);corners(it.w,it.d,.03).forEach(([x,z])=>B(g,.03,it.h-t,.03,m,x,0,z));RB(g,it.w-.08,.02,it.d-.06,m,0,.18,0,.004)}
function bOttoman(g,it){const m=mat(it.color,FABRIC),leg=mat('#2a2522',WOOD);corners(it.w,it.d,.06).forEach(([x,z])=>B(g,.05,.05,.05,leg,x,0,z));
  RB(g,it.w,Math.max(.05,it.h-.17),it.d,m,0,.05,0,.04);RB(g,it.w-.01,.13,it.d-.01,mat(shade(it.color,.03),FABRIC),0,it.h-.13,0,.05)}
// End table with a crossed (X) base between a plinth and the top.
function bEndTable(g,it){const m=mat(it.color,WOOD),t=.04,{w,d,h}=it;RB(g,w,t,d,m,0,h-t,0,.006);RB(g,w*.9,t,d*.9,m,0,0,0,.006);
  const ph=h-2*t,ang=Math.atan2(ph,w*.62),len=Math.hypot(ph,w*.62);
  [-1,1].forEach(sd=>{const b=new T.Mesh(new T.BoxGeometry(len,.06,d*.55),m);b.position.set(0,t+ph/2,0);b.rotation.z=sd*ang;b.castShadow=b.receiveShadow=true;g.add(b)})}
// Table lamp: a ribbed metal body, a linen drum shade and a warm light. Its elevation is the height of what it stands on.
function bTableLamp(g,it){const metal=mat('#c9c7c2',{metalness:.9,roughness:.25}),r=it.w*.3,top=.02+r*2.5;
  C(g,it.w*.12,it.w*.16,.02,metal,0,0,0,24);const body=new T.Mesh(new T.SphereGeometry(r,24,16),metal);body.scale.set(1,1.25,1);body.position.y=.02+r*1.25;body.castShadow=true;g.add(body);
  C(g,.008,.008,Math.max(.01,it.h*.58-top),metal,0,top,0,8);
  const sh=C(g,it.w*.36,it.w*.5,it.h*.42,mat(it.color,{emissive:new T.Color('#ffd9a0'),emissiveIntensity:.35,side:T.DoubleSide}),0,it.h*.58,0,32,true);sh.castShadow=false;
  g.userData.glow={color:lin('#ffd29a'),intensity:.8,y:it.h*.75}}
function bLamp(g,it){const metal=mat('#2a2a2a',METAL);C(g,it.w*.38,it.w*.42,.03,metal,0,0,0,24);C(g,.012,.012,it.h-.3,metal,0,.03,0,8);
  const s=C(g,it.w*.3,it.w*.48,.32,mat(it.color,{emissive:new T.Color('#ffcf8a'),emissiveIntensity:.45,side:T.DoubleSide}),0,it.h-.32,0,28,true);s.castShadow=false;
  g.userData.glow={color:lin('#ffd29a'),intensity:1.4,y:it.h-.22}}
/* People: a simple figure in proportion to its height, built from capsules on a skeleton of pivots (hips, knees,
   shoulders, elbows) so it can stand, sit or walk. Proportions follow average adult ones; a woman has narrower
   shoulders, wider hips and longer hair. The figure faces the front of its spot (+z). */
function bPerson(g,it){const H=it.h,fem=it.type==='woman',skin=mat(it.skin||'#d39a72',{roughness:.7}),top=mat(it.color,FABRIC),
    legs=mat(fem?'#3a3446':'#2e3846',FABRIC),shoe=mat('#24221f',{roughness:.6}),hair=mat('#2a211c',{roughness:.85});
  const cap=(m,r,len,parent,y)=>{const me=new T.Mesh(new T.CapsuleGeometry(r,Math.max(.001,len),4,12),m);me.position.y=y;me.castShadow=true;me.receiveShadow=true;parent.add(me);return me};
  const pivot=(parent,x,y,z)=>{const p=new T.Group();p.position.set(x,y,z||0);parent.add(p);return p};
  const hipY=.53*H,shY=.815*H,sw=(fem?.102:.118)*H,hw=(fem?.062:.055)*H,thigh=.245*H,shin=.24*H,upper=.17*H,fore=.15*H;
  const fig=pivot(g,0,0,0),torso=pivot(fig,0,hipY,0);
  // pelvis and trunk
  const pel=cap(legs,(fem?.075:.068)*H,.05*H,fig,hipY+.01*H);pel.rotation.z=Math.PI/2;pel.scale.set(1,1,.8);
  const tr=cap(top,.07*H,(shY-hipY)-.12*H,torso,(shY-hipY)/2);tr.scale.set((sw+.012*H)/(.07*H),1,.62);
  if(fem)cap(top,.074*H,.03*H,torso,.08*H).scale.set(1.05,1,.62);
  cap(skin,.024*H,.03*H,torso,shY-hipY+.035*H);
  const head=pivot(torso,0,shY-hipY+.105*H,0),hd=new T.Mesh(new T.SphereGeometry(.058*H,20,16),skin);hd.scale.set(.86,1,.95);hd.castShadow=true;head.add(hd);
  const hr=new T.Mesh(new T.SphereGeometry(.062*H,20,16,0,Math.PI*2,0,Math.PI*.55),hair);hr.scale.set(.9,1,1);hr.position.set(0,.006*H,-.004*H);hr.castShadow=true;head.add(hr);
  if(fem){const back=cap(hair,.05*H,.07*H,head,-.045*H);back.position.z=-.03*H;back.scale.set(1.05,1,.6)}
  // arms: shoulder pivot, upper arm, elbow pivot, forearm and hand
  const arm=side=>{const sh=pivot(torso,side*sw,shY-hipY-.015*H,0);cap(top,.029*H,upper-.058*H,sh,-upper/2);const el=pivot(sh,0,-upper,0);
    cap(skin,.024*H,fore-.048*H,el,-fore/2);const hand=new T.Mesh(new T.SphereGeometry(.026*H,12,10),skin);hand.position.y=-fore-.02*H;hand.scale.set(.8,1.15,.6);hand.castShadow=true;el.add(hand);return {sh,el}};
  const L=arm(1),R=arm(-1);
  // legs: hip pivot, thigh, knee pivot, shin and shoe
  const leg=side=>{const hp=pivot(fig,side*hw,hipY,0);cap(legs,.043*H,thigh-.086*H,hp,-thigh/2);const kn=pivot(hp,0,-thigh,0);
    cap(legs,.034*H,shin-.068*H,kn,-shin/2);const ft=new T.Mesh(new T.BoxGeometry(.055*H,.035*H,.15*H),shoe);ft.position.set(0,-shin-.01*H,.035*H);ft.castShadow=true;kn.add(ft);return {hp,kn}};
  const LL=leg(1),RL=leg(-1);
  g.userData.rig={fig,torso,head,shL:L.sh,elL:L.el,shR:R.sh,elR:R.el,hipL:LL.hp,kneeL:LL.kn,hipR:RL.hp,kneeR:RL.kn,H,hipY};
  posePerson(g.userData.rig,it.pose||'stand',0,it.walk)}
// Sets the figure's joints for a pose at time t (seconds). Walking goes forward `walk` metres and back again.
function posePerson(r,pose,t,walk){const s=Math.sin,H=r.H;
  r.fig.position.set(0,0,0);r.fig.rotation.set(0,0,0);r.torso.rotation.set(0,0,0);r.head.rotation.set(0,0,0);
  [r.shL,r.shR,r.elL,r.elR,r.hipL,r.hipR,r.kneeL,r.kneeR].forEach(j=>j.rotation.set(0,0,0));
  if(pose==='walk'){const len=Math.max(.3,walk||1.5),v=1.05,ph=2*Math.PI*t/1.05,p=(t*v)%(2*len),back=p>len,a=s(ph);
    r.fig.position.z=back?2*len-p:p;r.fig.rotation.y=back?Math.PI:0;r.fig.position.y=.012*H*Math.abs(Math.cos(ph));
    r.hipL.rotation.x=-.42*a;r.hipR.rotation.x=.42*a;r.kneeL.rotation.x=.08+.6*Math.max(0,Math.cos(ph));r.kneeR.rotation.x=.08+.6*Math.max(0,-Math.cos(ph));
    r.shL.rotation.x=.34*a;r.shR.rotation.x=-.34*a;r.elL.rotation.x=r.elR.rotation.x=-.3;r.shL.rotation.z=.05;r.shR.rotation.z=-.05;
    r.torso.rotation.y=.06*a;r.torso.rotation.x=.03}
  else if(pose==='sit'){r.fig.position.y=SEAT_H-r.hipY;r.hipL.rotation.x=r.hipR.rotation.x=-Math.PI/2+.06;r.kneeL.rotation.x=r.kneeR.rotation.x=Math.PI/2-.06;
    r.hipL.rotation.y=.05;r.hipR.rotation.y=-.05;r.torso.rotation.x=-.08+.008*s(t*1.4);r.shL.rotation.x=r.shR.rotation.x=-.32;r.elL.rotation.x=r.elR.rotation.x=-1.05;
    r.shL.rotation.z=-.1;r.shR.rotation.z=.1;r.head.rotation.x=.05}
  else{r.torso.rotation.x=.008*s(t*1.6);r.shL.rotation.z=.07+.01*s(t*1.6);r.shR.rotation.z=-.07-.01*s(t*1.6);r.shL.rotation.x=r.shR.rotation.x=.04;
    r.elL.rotation.x=r.elR.rotation.x=-.12;r.fig.rotation.z=.006*s(t*.5);r.head.rotation.y=.12*s(t*.23)}}
// Moves every person in the room for this frame. Returns true when something moved, so the frame is drawn.
function animatePeople(now){let any=false;for(const it of room().items){if(it.opaque||!isPerson(it))continue;const o=meshes.get(it.id),rig=o&&o.g.userData.rig;if(!rig)continue;posePerson(rig,it.pose||'stand',now/1000,it.walk);any=true}return any}
function bPlant(g,it){const pot=mat(it.color),l1=mat('#4d7743',{roughness:.95}),l2=mat('#3d6236',{roughness:.95});const ph=Math.min(.42,it.h*.32),fh=it.h-ph;
  C(g,it.w*.36,it.w*.28,ph,pot,0,0,0,24);
  [[0,.5,0,1,l1],[.18,.68,.08,.7,l2],[-.16,.74,-.06,.62,l1]].forEach(([x,y,z,s,m])=>{const sp=new T.Mesh(new T.SphereGeometry(.5,18,14),m);sp.scale.set(it.w*s,fh*.62*s,it.d*s);sp.position.set(x*it.w,ph+fh*y,z*it.d);sp.castShadow=true;g.add(sp)})}
// Seasonal pieces use their full measured bounds; the tree's five scalloped tiers leave a clear evergreen silhouette.
function bXmasTree(g,it){const q=new T.Group();q.scale.set(it.w,it.h,it.d);g.add(q);const bark=mat('#654332',WOOD),skirt=mat('#e7dac2',FABRIC),green=[mat(it.color,{roughness:.95}),mat(shade(it.color,.08),{roughness:.95})],gold=mat('#d5aa45',{metalness:.55,roughness:.32});
  C(q,.22,.25,.014,skirt,0,0,0,48);B(q,TREE_SHAPE.stand,.018,.06,mat('#353c35'),0,.014,0);B(q,.06,.018,TREE_SHAPE.stand,mat('#353c35'),0,.014,0);C(q,.027,.037,.17,bark,0,.025,0,12);
  for(const [k,{r,y,h,tip}] of TREE_SHAPE.tiers.entries()){const geo=new T.CylinderGeometry(r*tip,r,h,40,1),pos=geo.attributes.position;
    for(let j=0;j<pos.count;j++){if(pos.getY(j)<0){const a=Math.atan2(pos.getZ(j),pos.getX(j)),f=.94+.06*Math.cos(a*10);pos.setX(j,pos.getX(j)*f);pos.setZ(j,pos.getZ(j)*f);pos.setY(j,pos.getY(j)-TREE_SHAPE.scallop/2*(1+Math.cos(a*10)))}}geo.computeVertexNormals();
    const b=new T.Mesh(geo,green[k%2]);b.position.y=y+h/2;b.rotation.y=k*.32;b.castShadow=b.receiveShadow=true;q.add(b);
    if(it.lights!==false){const light=mat('#ffe2a0',{emissive:'#ffd18a',emissiveIntensity:3,roughness:.3});for(let j=0;j<18-k*3;j++){const a=j/(18-k*3)*Math.PI*2+k*.8,rr=r*.91,bulb=new T.Mesh(new T.SphereGeometry(.009,8,6),light);bulb.scale.y=.5;bulb.position.set(Math.cos(a)*rr,y+.02+Math.sin(a*2)*.012,Math.sin(a)*rr);q.add(bulb)}}}
  if(it.decor==='baubles'||it.decor==='garland'){const palette=TREE_PALETTES.find(([k])=>k===it.baubleColors)||TREE_PALETTES[0],ornaments=palette[2].map(c=>mat(c,{metalness:.62,roughness:.22})),sr=Math.min(it.h*.014,it.w*.025,it.d*.025),geo=new T.SphereGeometry(sr,16,12),cap=mat('#d6b35f',{metalness:.65,roughness:.3});
    // Fixed golden-angle spacing: sixty baubles, round even on a narrow tree, just outside each scalloped tier.
    for(const [k,tier] of TREE_SHAPE.tiers.entries())for(let j=0;j<16-k*2;j++){const a=j*2.399963+k*1.7,y=tier.y+.026+((j*.618034+k*.17)%1)*.10,{r,h,tip}=tier,f=.94+.06*Math.cos((a+k*.32)*10),bottom=tier.y-TREE_SHAPE.scallop/2*(1+Math.cos((a+k*.32)*10)),t=(y-bottom)/(tier.y+h-bottom),edge=r*f*(1-t)+r*tip*t,rr=Math.min(.5-sr/Math.min(it.w,it.d),edge+sr*.7/Math.min(it.w,it.d)+.004),ball=new T.Mesh(geo,ornaments[(j+k)%ornaments.length]);
      ball.name='tree-bauble';ball.position.set(Math.cos(a)*rr*it.w,y*it.h,Math.sin(a)*rr*it.d);ball.castShadow=ball.receiveShadow=true;g.add(ball);const c=C(g,sr*.22,sr*.22,sr*.28,cap,ball.position.x,ball.position.y+sr*.93,ball.position.z,8);c.name='tree-bauble-cap'}
    if(it.decor==='garland'){const silver=palette[0]==='silver-blue'||palette[0]==='white-silver',strand=mat(silver?'#c9d4df':'#dfb54f',{metalness:.7,roughness:.26}),radius=Math.min(it.h*.0024,it.w*.006,it.d*.006),path=new T.Curve();
      // Follow the tier envelope, easing out under each overhang rather than cutting through the boughs.
      path.getPoint=(t,p=new T.Vector3())=>{const tiers=TREE_SHAPE.tiers,top=tiers[4].y+tiers[4].h-.06,y=top-t*(top-tiers[0].y-.05),a=t*Math.PI*7+.4;let r=0;for(const {y:b,h,r:base,tip} of tiers){const rise=clamp((y-b+.08)/.056,0,1),fall=clamp(1-(y-b)/h*(1-tip),0,1);r=Math.max(r,base*rise*fall)}r+=radius/Math.min(it.w,it.d)+.004;return p.set(Math.cos(a)*r*it.w,y*it.h,Math.sin(a)*r*it.d)};
      const mesh=new T.Mesh(new T.TubeGeometry(path,420,radius,6,false),strand);mesh.name='tree-garland';mesh.castShadow=mesh.receiveShadow=true;g.add(mesh)}}
  const star=new T.Shape();for(let k=0;k<10;k++){const a=Math.PI/2+k*Math.PI/5,r=k%2?.019:.043,x=Math.cos(a)*r,y=Math.sin(a)*r;k?star.lineTo(x,y):star.moveTo(x,y)}star.closePath();const top=new T.Mesh(new T.ExtrudeGeometry(star,{depth:.012,bevelEnabled:false}),gold);top.scale.x=it.h/it.w;top.position.set(0,.957,-.006);top.castShadow=true;q.add(top)}
function bWreath(g,it){const q=new T.Group();q.scale.set(it.w,it.h,it.d);g.add(q);const green=mat(it.color,{roughness:.95}),leaf=mat(shade(it.color,.12),{roughness:.95}),red=mat('#a8322d',FABRIC),gold=mat('#d5aa45',{metalness:.4,roughness:.4});
  const ring=new T.Mesh(new T.TorusGeometry(.355,.12,8,40),green);ring.position.set(0,.5,.5);ring.castShadow=ring.receiveShadow=true;q.add(ring);
  for(let k=0;k<36;k++){const a=k/36*Math.PI*2,r=.35,b=new T.Mesh(new T.SphereGeometry(.095,8,6),k%2?leaf:green);b.scale.set(.7,1.25,1.8);b.rotation.z=-a;b.position.set(Math.cos(a)*r,.5+Math.sin(a)*r,.56);b.castShadow=true;q.add(b);
    if(k%4===0){const berry=new T.Mesh(new T.SphereGeometry(.026,8,6),red);berry.position.set(Math.cos(a)*r,.5+Math.sin(a)*r,.84);q.add(berry)}}
  [-1,1].forEach(sd=>{const sh=new T.Shape();sh.moveTo(0,.17);sh.quadraticCurveTo(sd*.28,.36,sd*.24,.15);sh.quadraticCurveTo(sd*.23,.02,0,.17);const bow=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.06,bevelEnabled:false}),red);bow.position.z=.88;bow.castShadow=true;q.add(bow);const tail=B(q,.08,.17,.04,red,sd*.065,.015,.91);tail.rotation.z=sd*-.2});B(q,.07,.075,.07,gold,0,.125,.94)}
function bGifts(g,it){const q=new T.Group();q.scale.set(it.w,it.h,it.d);g.add(q);const paper=[mat(it.color,{roughness:.7}),mat(shade(it.color,.18),{roughness:.7}),mat(shade(it.color,-.12),{roughness:.65})],ribbon=mat('#ecd39a',{roughness:.4,metalness:.18});
  [[.5,.5,.48,-.25,0,.26],[.43,.72,.46,.285,0,-.27],[.42,.38,.44,-.27,0,-.28],[.32,.28,.34,.28,.72,-.27]].forEach(([w,h,d,x,y,z],k)=>{B(q,w,h,d,paper[k%3],x,y,z);B(q,w+.015,.045,d+.015,paper[k%3],x,y+h-.045,z);B(q,w*.13,h+.006,d+.02,ribbon,x,y,z);B(q,w+.02,h+.008,d*.12,ribbon,x,y,z);
    [-1,1].forEach(sd=>{const loop=new T.Mesh(new T.TorusGeometry(w*.14,w*.025,6,16),ribbon);loop.scale.set(1,.5,1);loop.rotation.x=Math.PI/2;loop.rotation.y=sd*.4;loop.position.set(x+sd*w*.12,y+h+.035,z);loop.castShadow=true;q.add(loop)})})}
function bArt(g,it){B(g,it.w,it.h,.035,mat('#2a2622'),0,0,.018);B(g,it.w-.07,it.h-.07,.004,mat(shade(it.color,.25)),0,.035,.037,false);
  B(g,(it.w-.07)*.55,(it.h-.07)*.45,.004,mat(it.color),-it.w*.06,it.h*.15,.04,false);B(g,(it.w-.07)*.3,(it.h-.07)*.3,.004,mat(shade(it.color,-.25)),it.w*.16,it.h*.5,.043,false)}
// Doors share real framed glazing with windows, and curtains with the same floor-length cloth and shadow stand-in.
function glazing(){return mat('#d8e6ee',{roughness:.05,transparent:true,opacity:.2,depthWrite:false})}
function doorLeaf(g,it,w,x,z){const leaf=mat(it.color),f=Math.min(.07,w*.16),h=it.h;
  if(it.glass!=='panel'&&it.glass!=='full'){B(g,w,h,.045,leaf,x,0,z);return}
  const y=it.glass==='panel'?h*.48:f,gh=h-y-f;
  B(g,w,y,.045,leaf,x,0,z);B(g,w,f,.045,leaf,x,h-f,z);B(g,f,gh,.045,leaf,x-w/2+f/2,y,z);B(g,f,gh,.045,leaf,x+w/2-f/2,y,z);
  B(g,w-2*f,gh,.012,glazing(),x,y,z,false)}
function doorArc(g,w,x,hx,sw){const arc=new T.Group();arc.position.x=x;arc.scale.set(hx,1,sw);g.add(arc);
  const ring=noBounds(new T.Mesh(new T.RingGeometry(0,w,32,1,0,Math.PI/2),new T.MeshBasicMaterial({color:lin('#2f5bd0'),transparent:true,opacity:.1,side:T.DoubleSide,depthWrite:false})));
  ring.rotation.x=Math.PI/2;ring.position.y=.013;arc.add(ring);
  const pts=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI/2;pts.push(new T.Vector3(Math.cos(a)*w,.015,Math.sin(a)*w))}pts.push(new T.Vector3(0,.015,0));
  arc.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:lin('#2f5bd0'),transparent:true,opacity:.55})))}
function bDoor(g,it){bCurtains(g,it);if(it.style==='bifold')return bBifold(g,it);const frame=mat('#f3f1ec'),metal=mat('#9a958c',METAL),f=.06,dp=.15;
  B(g,f,it.h+f,dp,frame,-it.w/2-f/2,0,0);B(g,f,it.h+f,dp,frame,it.w/2+f/2,0,0);B(g,it.w+2*f,f,dp,frame,0,it.h,0);
  if(it.style==='sliding'){const w=it.w/2+.015;doorLeaf(g,it,w,-it.w/4,-.025);doorLeaf(g,it,w,it.w/4,.035);
    B(g,it.w,.025,.14,metal,0,.002,0);B(g,it.w,.025,.14,metal,0,it.h-.025,0);B(g,.025,.22,.06,metal,.07,it.h*.43,.075);return}
  if(it.style==='double'){const w=it.w/2;[-1,1].forEach(sg=>{doorLeaf(g,it,w-.006,sg*w/2,0);B(g,.02,.02,.07,metal,sg*.08,1,.03);doorArc(g,w,sg*w,-sg,it.swing==='out'?-1:1)});return}
  const hx=it.hinge==='right'?-1:1;doorLeaf(g,it,it.w,0,0);B(g,.02,.02,.07,metal,hx*(it.w/2-.08),1,.03);doorArc(g,it.w,-hx*it.w/2,hx,it.swing==='out'?-1:1)}
function bBifold(g,it){const frame=mat('#f3f1ec'),leaf=mat(it.color),metal=mat('#e9e6df',{roughness:.4}),f=.06,dp=.15,n=bifoldLeaves(it),lw=it.w/n,reach=doorReach(it);
  B(g,f,it.h+f,dp,frame,-it.w/2-f/2,0,0);B(g,f,it.h+f,dp,frame,it.w/2+f/2,0,0);B(g,it.w+2*f,f,dp,frame,0,it.h,0);
  for(let i=0;i<n;i++){const x=-it.w/2+lw*(i+.5);B(g,lw-.008,it.h-.01,.035,leaf,x,0,0);
    // raised panels, as on the room's six-panel closet doors
    [[.18,.42],[.8,.9],[1.78,.34]].forEach(([y,h])=>{if(y+h<it.h-.05)B(g,lw*.62,h,.008,leaf,x,y,.02)})}
  for(let i=0;i<n/2;i++)B(g,.035,.035,.05,metal,-it.w/2+lw*(2*i+1),1,.035); // one knob where each pair of leaves meets
  const pad=noBounds(new T.Mesh(new T.PlaneGeometry(it.w,reach),new T.MeshBasicMaterial({color:lin('#2f5bd0'),transparent:true,opacity:.1,side:T.DoubleSide,depthWrite:false})));
  pad.rotation.x=-Math.PI/2;pad.position.set(0,.013,reach/2);g.add(pad)}
function bWindow(g,it){const fr=mat(it.color,PAINTED),glass=glazing(),f=.05,dp=.15;
  B(g,it.w,f,dp,fr,0,0,0);B(g,it.w,f,dp,fr,0,it.h-f,0);B(g,f,it.h,dp,fr,-it.w/2+f/2,0,0);B(g,f,it.h,dp,fr,it.w/2-f/2,0,0);B(g,.035,it.h-2*f,.05,fr,0,f,.01);
  B(g,it.w-2*f,it.h-2*f,.012,glass,0,f,0,false);B(g,it.w+.12,.03,.2,mat('#f3f1ec'),0,-.03,.05);
  const sky=noPick(new T.Mesh(new T.PlaneGeometry(it.w+.6,it.h+.6),new T.MeshBasicMaterial({color:lin('#eef4f8'),alphaMap:SOFT_TEX,transparent:true,depthWrite:false})));sky.position.set(0,it.h/2,-.5);g.add(sky);
  bCurtains(g,it)}
function bCurtains(g,it){
  // Floor-length curtains: a rail 12 cm above the window, 15 cm past each side, panels pleated by a gentle wave.
  // They don't cast shadows themselves; the wall shell carries a stand-in so they still block sun when the wall is cut away.
  if(it.curtain==='open'||it.curtain==='closed'){const e=it.elev||0,top=it.h+.12,cw=it.w+.3,ch=e+top-.01,zc=.2,cloth=mat(it.curtainColor||'#55585b',Object.assign({},FABRIC,{side:T.DoubleSide}));
    B(g,cw+.12,.022,.022,mat('#2b2b2c',METAL),0,top+.005,zc,false);
    const panel=(w,x,folds)=>{const geo=new T.PlaneGeometry(w,ch,Math.max(8,Math.round(w/.015)),1),pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setZ(i,Math.sin((pos.getX(i)/w+.5)*Math.PI*2*folds)*.028);geo.computeVertexNormals();
      const m=new T.Mesh(geo,cloth);m.position.set(x,-e+.01+ch/2,zc);m.receiveShadow=true;g.add(m)};
    if(it.curtain==='closed'){const pw=cw/2+.02;panel(pw,-cw/4,Math.max(2,Math.round(pw/.13)));panel(pw,cw/4,Math.max(2,Math.round(pw/.13)))}
    else{const pw=Math.min(.45,cw*.22);panel(pw,-cw/2+pw/2,Math.max(2,Math.round(pw/.06)));panel(pw,cw/2-pw/2,Math.max(2,Math.round(pw/.06)))}}}

// An opening: a threshold in the wall, the floor carrying on beyond it and fading out, and a soft glow card further
// back so the view through it reads as "another room" without inventing that room's size.
function bOpening(g,it){B(g,it.w,.008,.16,mat('#cfc8bb',{roughness:.9}),0,0,0,false);
  const beyond=noPick(new T.Mesh(new T.PlaneGeometry(it.w+.3,1.2),mat('#b9ad9c',{roughness:.8,alphaMap:FADE_TEX,transparent:true,depthWrite:false})));beyond.rotation.x=-Math.PI/2;beyond.position.set(0,.002,-.08-.6);beyond.receiveShadow=true;g.add(beyond);
  const glow=noPick(new T.Mesh(new T.PlaneGeometry(it.w+.8,Math.min(it.h+.4,3)),new T.MeshBasicMaterial({color:lin('#e8e2d8'),alphaMap:GLOW_TEX,transparent:true,opacity:.55,depthWrite:false})));glow.position.set(0,Math.min(it.h+.4,3)/2,-1.1);g.add(glow);
  const pick=noBounds(B(g,it.w,it.h,.2,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),0,0,0,false));pick.castShadow=false;
  const zone=noBounds(new T.Mesh(new T.PlaneGeometry(it.w,.6),new T.MeshBasicMaterial({color:lin('#2f5bd0'),transparent:true,opacity:.08,side:T.DoubleSide,depthWrite:false})));zone.rotation.x=-Math.PI/2;zone.position.set(0,.013,.3);g.add(zone);
  const e=new T.EdgesGeometry(new T.PlaneGeometry(it.w,.6));const ln=new T.LineSegments(e,new T.LineDashedMaterial({color:lin('#2f5bd0'),dashSize:.06,gapSize:.05,transparent:true,opacity:.6}));ln.computeLineDistances();ln.rotation.x=-Math.PI/2;ln.position.set(0,.015,.3);g.add(ln)}
// How each catalogue type is drawn. Its label, group, usual size and kind (wall piece, person, and so on) are in
// plan-core.js as CATALOG_SPECS; CATALOG joins the two, in the same order.
const BUILDERS={
  sofa:(g,it)=>bSofa(g,it),
  loveseat:(g,it)=>bSofa(g,it),
  armchair:(g,it)=>bSofa(g,it,1),
  sectional:(g,it)=>{bSectional(g,it);bSectionalRecline(g,it)},
  recliner:(g,it)=>bRecliner(g,it,2),
  chair:bChair,
  coffee:(g,it)=>bTable(g,it),
  side:(g,it)=>bTable(g,it,true),
  dining:(g,it)=>bTable(g,it),
  desk:bDesk,
  ottoman:bOttoman,
  endtable:bEndTable,
  sofatable:bSofaTable,
  bed2:bBed,
  bed1:bBed,
  nightstand:(g,it)=>bDrawers(g,it,2,1),
  dresser:(g,it)=>bDrawers(g,it,3,2),
  wardrobe:bWardrobe,
  counter:bKitchen,
  sink:bSink,
  range:bRange,
  fridge:bFridge,
  dishwasher:bDishwasher,
  wallcab:bWallCab,
  island:bKitchen,
  stool:bStool,
  shelf:bShelf,
  console:(g,it)=>bDrawers(g,it,1,3),
  fireplace:bFireplaceStand,
  soundbar:bSoundbar,
  speaker:bSpeaker,
  subwoofer:bCabinetSpeaker,
  tower:bCabinetSpeaker,
  bookshelf:bCabinetSpeaker,
  tv:bTV,
  rug:bRug,
  lamp:bLamp,
  tablelamp:bTableLamp,
  plant:bPlant,
  art:bArt,
  xmastree:bXmasTree,
  wreath:bWreath,
  gifts:bGifts,
  door:bDoor,
  window:bWindow,
  opening:bOpening,
  // People, for scale. Width and depth follow the height (see personSize). They walk, sit or stand, and are left out
  // of every fit check, the list of things to fix and Find similar.
  man:bPerson,
  woman:bPerson,
};
const CATALOG=Object.fromEntries(Object.entries(CATALOG_SPECS).map(([k,c])=>[k,Object.assign({},c,{build:BUILDERS[k]})]));
const SKINS=[['Light','#f1c9a5'],['Medium','#d39a72'],['Tan','#b27a52'],['Brown','#875636'],['Deep','#5a3824']];
const SEAT_H=.45; // seat height a sitting person sits at: most sofas and chairs are 42–48 cm
const TV_SIZES=[50,55,75,85,100];
const tvRange=size=>[size*.0254*1.5,size*.0254*2.5];
let tvMountPref='stand';
const ICONS={
  sofa:'<rect x="3" y="9" width="22" height="12" rx="2"/><path d="M3 13h22M7 9v12M21 9v12"/>',
  loveseat:'<rect x="6" y="9" width="16" height="12" rx="2"/><path d="M6 13h16M9.5 9v12M18.5 9v12"/>',
  armchair:'<rect x="7" y="8" width="14" height="13" rx="2"/><path d="M7 12h14M10.5 8v13M17.5 8v13"/>',
  sectional:'<path d="M3 7h22v7h-8v8H3z"/><path d="M3 10.5h22M6 7v15M17 14h8"/>',
  recliner:'<rect x="6" y="6" width="16" height="12" rx="2.5"/><path d="M6 10h16M14 6v12"/><path d="M7 21.5h14" stroke-dasharray="2 1.6"/>',
  chair:'<rect x="9" y="10" width="10" height="10" rx="1"/><path d="M9 11.8h10"/>',
  coffee:'<rect x="5" y="9" width="18" height="10" rx="1.5"/>',
  side:'<circle cx="14" cy="14" r="6"/>',
  dining:'<rect x="6" y="9" width="16" height="10" rx="1"/><path d="M9 6.5h3M16 6.5h3M9 21.5h3M16 21.5h3"/>',
  desk:'<rect x="4" y="8" width="20" height="9" rx="1"/><rect x="11" y="19" width="6" height="4" rx="1"/>',
  ottoman:'<rect x="7" y="7" width="14" height="14" rx="3"/><rect x="9.5" y="9.5" width="9" height="9" rx="2"/>',
  endtable:'<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M8 8l12 12M20 8L8 20"/>',
  bed2:'<rect x="5" y="3" width="18" height="22" rx="1.5"/><rect x="7" y="5" width="6" height="3.5" rx="1"/><rect x="15" y="5" width="6" height="3.5" rx="1"/><path d="M5 12h18"/>',
  bed1:'<rect x="8" y="3" width="12" height="22" rx="1.5"/><rect x="10" y="5" width="8" height="3.5" rx="1"/><path d="M8 12h12"/>',
  nightstand:'<rect x="9" y="9" width="10" height="10" rx="1"/><path d="M12 14h4"/>',
  dresser:'<rect x="4" y="10" width="20" height="8" rx="1"/><path d="M14 10v8"/>',
  wardrobe:'<rect x="4" y="9" width="20" height="10"/><path d="M4 14h20M8 11.5l2 5M13 11.5l2 5M18 11.5l2 5"/>',
  counter:'<rect x="3" y="8" width="22" height="13" rx="1"/><path d="M2 8h24M14 10v11M7 12h3M18 12h3"/>',
  sink:'<rect x="3" y="8" width="22" height="13" rx="1"/><rect x="8" y="10" width="12" height="7" rx="2"/><path d="M14 12V5q0-3 3-2"/>',
  range:'<rect x="5" y="4" width="18" height="21" rx="1"/><rect x="8" y="15" width="12" height="7"/><circle cx="10" cy="8" r="2"/><circle cx="18" cy="8" r="2"/><path d="M8 12h12"/>',
  fridge:'<rect x="7" y="3" width="14" height="23" rx="1"/><path d="M7 17h14M10 8v5M10 20v3"/>',
  dishwasher:'<rect x="5" y="5" width="18" height="20" rx="1"/><path d="M5 10h18M10 13h8M17 7.5h3"/>',
  wallcab:'<rect x="3" y="6" width="22" height="15" rx="1"/><path d="M14 6v15M7 18h3M18 18h3M3 24h22" stroke-dasharray="2 1"/>',
  island:'<rect x="2" y="6" width="24" height="15" rx="1"/><path d="M4 8h20v9H4zM3 24h22"/>',
  stool:'<circle cx="14" cy="12" r="7"/><path d="M9 17l-2 8M19 17l2 8M9 22h10"/>',
  shelf:'<rect x="3" y="11" width="22" height="6"/><path d="M8.5 11v6M14 11v6M19.5 11v6"/>',
  console:'<rect x="4" y="13" width="20" height="6" rx="1"/><path d="M8 10.5h12" stroke-width="2"/>',
  fireplace:'<rect x="3" y="12" width="22" height="8" rx="1"/><path d="M4 10h20"/><path d="M11 18c0-2 1.5-2.5 1.5-4 1 1 1 2 1.5 2.5.5-1 1-1.5 1-2.5 1 1.5 1.5 2.5 1.5 4"/>',
  soundbar:'<rect x="3" y="12" width="22" height="4" rx="2"/><path d="M7 14h.01M21 14h.01" stroke-width="2"/>',
  speaker:'<circle cx="14" cy="14" r="6"/><circle cx="14" cy="14" r="2.5"/>',
  subwoofer:'<rect x="4" y="4" width="20" height="20" rx="1.5"/><circle cx="14" cy="14" r="7"/><circle cx="14" cy="14" r="2.5"/>',
  tower:'<rect x="9" y="2" width="10" height="23" rx="1"/><circle cx="14" cy="7" r="1.5"/><circle cx="14" cy="13" r="3"/><circle cx="14" cy="20" r="3"/><path d="M8 26h12"/>',
  bookshelf:'<rect x="6" y="3" width="16" height="22" rx="1"/><circle cx="14" cy="8" r="2"/><circle cx="14" cy="18" r="5"/><circle cx="14" cy="18" r="1.8"/>',
  sofatable:'<rect x="3" y="11" width="22" height="6" rx="1"/><path d="M5 13h.01M23 13h.01M5 15h.01M23 15h.01" stroke-width="2"/>',
  tv:'<path d="M5 12h18" stroke-width="2.4"/><path d="M11 16h6"/>',
  rug:'<rect x="4" y="7" width="20" height="14" rx="1" stroke-dasharray="2 1.6"/><rect x="7" y="10" width="14" height="8"/>',
  lamp:'<circle cx="14" cy="14" r="7"/><circle cx="14" cy="14" r="2"/><path d="M14 7v4M14 17v4M7 14h4M17 14h4"/>',
  tablelamp:'<circle cx="14" cy="14" r="5"/><circle cx="14" cy="14" r="1.5"/><rect x="6" y="6" width="16" height="16" rx="1" stroke-dasharray="2 1.6"/>',
  xmastree:'<path d="M14 2l4 6h-2l5 7h-3l6 7H4l6-7H7l5-7h-2zM12 22v4h4v-4"/>',
  wreath:'<circle cx="14" cy="13" r="9"/><circle cx="14" cy="13" r="5"/><path d="M14 20l-6-3v7l6-3 6 3v-7zM12 22l-2 4M16 22l2 4"/>',
  gifts:'<rect x="2" y="12" width="12" height="13"/><rect x="15" y="7" width="11" height="18"/><path d="M8 12v13M2 16h12M20.5 7v18M15 12h11M8 12C0 7 6 5 8 12c3-9 8-3 0 0M20 7c-8-5-2-8 0 0 3-9 8-3 0 0"/>',
  plant:'<circle cx="14" cy="14" r="4"/><path d="M14 4c2 3 2 5 0 6M24 14c-3 2-5 2-6 0M14 24c-2-3-2-5 0-6M4 14c3-2 5-2 6 0"/>',
  art:'<rect x="6" y="6" width="16" height="16"/><path d="M9 19l4-5 3 3 2-2 3 4"/>',
  door:'<path d="M2 22h6M20 22h6" stroke-width="2.6"/><path d="M8 22V10"/><path d="M8 10a12 12 0 0 1 12 12" stroke-dasharray="2 1.6"/>',
  window:'<path d="M1 14h3M24 14h3" stroke-width="4"/><path d="M4 12h20M4 16h20M4 12v4M24 12v4M14 12v4"/>',
  opening:'<path d="M1 14h6M21 14h6" stroke-width="4"/><path d="M7 18h14" stroke-dasharray="2 1.6"/><path d="M14 21v-5M12 18l2-2 2 2"/>',
  man:'<circle cx="14" cy="6" r="2.6"/><path d="M9.5 11.5h9l-1 7h-7z"/><path d="M11.5 18.5v6.5M16.5 18.5v6.5M9.5 11.5l-1.5 6M18.5 11.5l1.5 6"/>',
  woman:'<circle cx="14" cy="6" r="2.6"/><path d="M11.4 5.2c-.4 2.4.2 4 1 4.6M16.6 5.2c.4 2.4-.2 4-1 4.6"/><path d="M10.5 11.5h7l2 7.5h-11z"/><path d="M12 19v6M16 19v6M10.5 11.5l-1.8 5.5M17.5 11.5l1.8 5.5"/>',
};

/* ---------- state: Fitwright single room <-> planner room ---------- */
function loadFitRoom(){try{const raw=JSON.parse(localStorage.getItem('fitwright.room.v1'));return normalizeRoom(raw)}catch(e){return defaultRoom()}}
const roomDefaults=r=>{Object.assign(r,{shape:r.shape&&['cut','l','round'].includes(r.shape.kind)?r.shape:null,lower:/^#[0-9a-f]{6}$/i.test(r.lower||'')?r.lower:null,split:r.split||1,paints:r.paints&&typeof r.paints==='object'?r.paints:{},trim:r.trim||'#f4f4f1',decor:DECOR_KEYS.includes(r.decor)?r.decor:'none',rail:r.rail||.9,crown:!!r.crown,floor:FLOORS[r.floor]?r.floor:(LEGACY_FLOORS[r.floor]||'pale-oak')});r.floorPattern=floorPattern(r.floor,r.floorPattern);return r}
const FIT_TO_DEC={sofa:'sofa',loveseat:'loveseat',armchair:'armchair',sectional:'sectional',chair:'chair',coffee:'coffee',side_table:'side',tv_stand:'console',tv:'tv',dining_table:'dining',dining_chair:'chair',desk:'desk',chair:'chair',bed_double:'bed2',bed_king:'bed2',wardrobe:'wardrobe',dresser:'dresser',bookshelf:'shelf',rug:'rug',plant:'plant',floor_lamp:'lamp',ottoman:'ottoman',crib:'bed1'};
const DEC_TO_FIT={sofa:'sofa',loveseat:'loveseat',armchair:'armchair',sectional:'sectional',chair:'chair',coffee:'coffee',side:'side_table',console:'tv_stand',tv:'tv',dining:'dining_table',chair:'dining_chair',desk:'desk',bed2:'bed_double',bed1:'crib',wardrobe:'wardrobe',dresser:'dresser',shelf:'bookshelf',rug:'rug',plant:'plant',lamp:'floor_lamp',ottoman:'ottoman'};
const FIT_GROUPS=[['Seating',['sofa','loveseat','armchair','sectional','chair','dining_chair']],['Tables',['coffee','side_table','dining_table','desk','ottoman']],['Storage',['tv_stand','wardrobe','dresser','bookshelf']],['Bedroom',['bed_double','bed_king','crib']],['Decor',['rug','plant','floor_lamp']],['TV',['tv']]];
const FIT_ICON={sofa:'sofa',loveseat:'loveseat',armchair:'armchair',sectional:'sectional',chair:'chair',dining_chair:'chair',coffee:'coffee',side_table:'side',dining_table:'dining',desk:'desk',ottoman:'ottoman',tv_stand:'console',wardrobe:'wardrobe',dresser:'dresser',bookshelf:'shelf',bed_double:'bed2',bed_king:'bed2',crib:'bed1',rug:'rug',plant:'plant',floor_lamp:'lamp',tv:'tv'};
const WALL_TO_SIDE={north:'n',south:'s',west:'w',east:'e'},SIDE_TO_WALL={n:'north',s:'south',w:'west',e:'east'};
function mk(type,x,z,rot,extra){return makeItem(type,x,z,rot,extra,uid)}
function wallName(key,r){const w=wallByKey(r||room(),key);return w?w.name:''}
function roomArea(r){const p=outline(r);let a=0;for(let i=0;i<p.length;i++){const [x1,z1]=p[i],[x2,z2]=p[(i+1)%p.length];a+=x1*z2-x2*z1}return Math.abs(a)/2}
// The outline grown outwards by d, with mitred corners: for the base slab and the ceiling.
function grownOutline(r,d){const p=outline(r),ws=wallsOf(r),n=p.length;return p.map((pt,i)=>{const w1=ws[(i-1+n)%n],w2=ws[i],dot=w1.nx*w2.nx+w1.nz*w2.nz,k=d/Math.max(.2,1+dot);
  return [pt[0]-(w1.nx+w2.nx)*k,pt[1]-(w1.nz+w2.nz)*k]})}
// A flat horizontal slab in the shape of a list of points (x, z), from height y to y + depth.
function outlineSlab(pts,depth,m,y,round=0){const sh=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)));const g=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:round>0,bevelThickness:round,bevelSize:round,bevelSegments:3});
  const me=new T.Mesh(g,m);me.rotation.x=-Math.PI/2;me.position.y=y;me.receiveShadow=true;return me}
// A point inside the room near its front-left, for standing inside.
function insidePoint(r,inset){const p=outline(r),cx=p.reduce((a,q)=>a+q[0],0)/p.length,cz=p.reduce((a,q)=>a+q[1],0)/p.length,v=p.reduce((a,q)=>(-q[0]+q[1])>(-a[0]+a[1])?q:a,p[0]);
  const dx=cx-v[0],dz=cz-v[1],d=Math.hypot(dx,dz)||1,x=v[0]+dx/d*inset,z=v[1]+dz/d*inset;return insideRoom(r,x,z)?[x,z,cx,cz]:[cx,cz,cx,cz]}
function fitTypeOf(it){if(it.fitType&&FIT_CATALOGUE[it.fitType])return it.fitType;if(it.type==='bed2')return it.w>=1.8?'bed_king':'bed_double';if(it.type==='bed1')return 'crib';if(it.type==='chair')return 'dining_chair';return DEC_TO_FIT[it.type]||null}
function makeFitItem(fitType,x,z,rot,extra){const type=FIT_TO_DEC[fitType],c=FIT_CATALOGUE[fitType];if(!type||!c||!CATALOG[type])return null;
  const ex=Object.assign({},extra||{});
  if(fitType==='tv')Object.assign(ex,{size:ex.size||c.screen_inches,mount:ex.mount||tvMountPref});
  else Object.assign(ex,{w:c.w/100,d:c.d/100,h:c.h/100,color:ex.color||c.color});
  const it=mk(type,x,z,rot,ex);it.fitType=fitType;return it}
function fromFit(fit){
  const W=fit.width/100,L=fit.depth/100,H=fit.height/100;
  const r={id:'fit',name:'My room',w:W,l:L,h:H,wall:'#e9e2d3',floor:'pale-oak',trim:'#f4f4f1',decor:'none',rail:.9,crown:false,floorPattern:null,items:[]};
  roomDefaults(r);
  const decItems=[];
  for(const f of fit.items){
    const type=FIT_TO_DEC[f.type];if(!type||!CATALOG[type])continue;
    const x=f.x/100-W/2,z=f.y/100-L/2,rot=f.rotation||0;
    const extra=f.type==='tv'?{size:f.screen_inches||55,mount:'stand'}:{w:f.w/100,d:f.d/100,h:f.h/100,color:f.color};
    let it;
    if(f.type==='tv'){it=mk('tv',x,z,rot,{size:f.screen_inches||55,mount:'stand'});it.elev=0}
    else it=mk(type,x,z,rot,extra);
    it.id=f.id;it.fitType=f.type;it.rot=rot;if(f.name)it.name=f.name;
    decItems.push(it);
  }
  const door=fit.door||{wall:'south',offset:40,width:85,swing:'in',hinge:'low'};
  const side=WALL_TO_SIDE[door.wall]||'s',wallLen=(side==='n'||side==='s')?W:L;
  const alongWall=(side==='s'||side==='w')?wallLen-(door.offset/100+door.width/200):(door.offset/100+door.width/200);
  const dw=door.width/100;
  const hinge=(side==='n'||side==='e')?(door.hinge==='high'?'right':'left'):(door.hinge==='high'?'left':'right');
  let dx,dz,drot;
  if(side==='n'){dx=alongWall-W/2;dz=-L/2;drot=0}
  else if(side==='e'){dx=W/2;dz=alongWall-L/2;drot=90}
  else if(side==='s'){dx=W/2-alongWall;dz=L/2;drot=180}
  else{dx=-W/2;dz=L/2-alongWall;drot=270}
  const dit=mk('door',dx,dz,drot,{w:dw,h:Math.max(1.8,Math.min(H-.1,2.05))});
  dit.side=side;if(door.swing==='out')dit.swing='out';dit.hinge=hinge;dit.elev=0;
  decItems.push(dit);
  r.items=decItems;
  settleRoom(r);
  return r;
}
function toFit(){
  const r=room(),W=r.w,L=r.l,H=r.h;
  const items=[];let doorItem=null;
  for(const it of r.items){if(it.opaque)continue;if(it.type==='door'){doorItem=it;continue}const t=fitTypeOf(it);if(!t)continue;
    const out={id:it.id,type:t,x:cm(it.x+W/2),y:cm(it.z+L/2),rotation:Math.round(((it.rot%360)+360)%360)};
    if(it.name)out.name=it.name;
    if(t==='tv')out.screen_inches=Math.round(it.size||55);
    else{out.w=cm(it.w);out.d=cm(it.d);out.h=cm(it.h)}
    items.push(out);
  }
  let door={wall:'south',offset:40,width:85,swing:'in',hinge:'low'};
  if(doorItem){
    const side=doorItem.side||'s',wall=SIDE_TO_WALL[side]||'south',wallLen=(side==='n'||side==='s')?W:L;
    const al=along(wallByKey(r,side),doorItem.x,doorItem.z);
    const centre=(side==='s'||side==='w')?wallLen-al:al;
    const width=cm(doorItem.w),offset=cm(centre-doorItem.w/2);
    const hinge=(side==='n'||side==='e')?(doorItem.hinge==='right'?'high':'low'):(doorItem.hinge==='left'?'high':'low');
    door={wall,offset,width,swing:doorItem.swing==='out'?'out':'in',hinge};
  }
  return normalizeRoom({width:cm(W),depth:cm(L),height:cm(H),door,items});
}
let SHARED=false;
let store={unit:'cm',current:0,rooms:[fromFit(loadFitRoom())]};
let onRoomChange=null;
function save(){if(SHARED)return;let fit;try{fit=toFit();localStorage.setItem('fitwright.room.v1',JSON.stringify(fit))}catch(e){}if(typeof onRoomChange==='function')onRoomChange(fit||toFit())}
const room=()=>store.rooms[store.current];
const getItem=id=>room().items.find(i=>i.id===id);
let selectedId=null,wallMode='auto',snapOn=true,view='overview',warnings={},delConfirm=false;
const undoStack=[],redoStack=[],snapshot=()=>JSON.stringify({rooms:store.rooms,current:store.current});
function checkpoint(){undoStack.push(snapshot());if(undoStack.length>80)undoStack.shift();redoStack.length=0;updateUndo()}
function restore(s){groupPick=null;const o=JSON.parse(s);store.rooms=o.rooms;store.current=o.current||0;if(selectedId&&!getItem(selectedId))selectedId=null;rebuildAll()}
function redo(){const s=redoStack.pop();if(!s)return;undoStack.push(snapshot());restore(s);toast('Redone')}
function undo(){const s=undoStack.pop();if(!s)return;redoStack.push(snapshot());restore(s);toast('Undone')}
function updateUndo(){$('#undoBtn').disabled=!undoStack.length;$('#redoBtn').disabled=!redoStack.length}
/* ---------- units ---------- */
const isIn=()=>store.unit==='in';
function fmt(m){return formatLength(m,store.unit)}
const toUnit=m=>isIn()?Math.round(m/.0254):Math.round(m*100);
const fromUnit=v=>isIn()?v*.0254:v/100;
const unitLabel=()=>isIn()?'in':'cm';
const snapStep=()=>isIn()?.0508:.05;

/* ---------- three setup ---------- */
const canvasHost=$('#canvasHost'),overlay=$('#overlay');
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap; // soft edges come from shadow.radius
// Shadows are only recomputed when something in the room changes, not when the camera moves.
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
// Neutral tone mapping leaves colours below about 76% brightness unchanged (so swatches read true) and rolls off highlights.
renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1;
canvasHost.appendChild(renderer.domElement);
const canvas=renderer.domElement;
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(42,1,.1,60);
// The floor plan gets its own orthographic camera: with no perspective, a wall's top lines up with the floor under it
// and a piece's top sits over its footprint. The perspective camera stays for the 3D view and standing inside.
const planCam=new T.OrthographicCamera(-1,1,1,-1,.1,60);
const activeCam=()=>view==='plan'?planCam:camera;
// The plan camera looks straight down with -z as its up, which puts the back of the room at the top of the screen and
// keeps the view exactly flat. OrbitControls is built on the perspective camera, whose up is +y, so its internal up
// basis stays right for both: the offset it works in is (0, height, 0) for the plan, where +y is up anyway.
planCam.up.set(0,0,-1);
planCam.position.set(0,5,0); // a real starting point, so the first frame into the plan is never a degenerate lookAt
const hemi=new T.HemisphereLight(lin('#ffffff'),lin('#8d8578'),.65);scene.add(hemi);
const sun=new T.DirectionalLight(lin('#fff4e6'),2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.radius=3;scene.add(sun);scene.add(sun.target);
{const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();scene.environmentIntensity=ENV_I}
// Render on demand: the loop only draws when something changed. invalidate(true) also refreshes the shadows.
// invalidate(true, {shadows:false}) moves geometry without rebuilding the shadow map; call flushShadows() once the motion ends.
let dirty=true;function invalidate(sceneChanged,opts){dirty=true;if(sceneChanged){if(!opts||opts.shadows!==false)renderer.shadowMap.needsUpdate=true;if(typeof onSceneChange==='function')onSceneChange()}}
function flushShadows(){renderer.shadowMap.needsUpdate=true;dirty=true}
// Floor contact shading: one canvas, drawn top-down in room space, used as the floor's (and rugs') ambient-occlusion
// map. AO only dims indirect light, so it never doubles up with the sun's shadows.
const AO={cv:document.createElement('canvas')};AO.cv.width=AO.cv.height=8;AO.tex=new T.CanvasTexture(AO.cv);AO.tex.shared=true;
// The floor reads the map through its own uv (channel 0); rugs read the same canvas through a floor-space uv1.
AO.rug=AO.tex.clone();AO.rug.channel=1;AO.rug.shared=true;
const SKIRTED=new Set(['sofa','loveseat','armchair','recliner','ottoman','endtable','fireplace','bed1','bed2','nightstand','dresser','wardrobe','shelf','console','desk','tv','counter','sink','range','fridge','dishwasher','island']);
function softShape(x,cx,cy,w,h,rot,spread,strength,round){const n=7;x.save();x.translate(cx,cy);x.rotate(rot);
  for(let k=n;k>=1;k--){const e=spread*k/n;x.fillStyle=`rgba(0,0,0,${strength/n})`;x.beginPath();
    if(round)x.ellipse(0,0,w/2+e,h/2+e,0,0,Math.PI*2);else{const rw=w/2+e,rh=h/2+e,rr=Math.min(e+.02,rw,rh);x.moveTo(-rw+rr,-rh);x.arcTo(rw,-rh,rw,rh,rr);x.arcTo(rw,rh,-rw,rh,rr);x.arcTo(-rw,rh,-rw,-rh,rr);x.arcTo(-rw,-rh,rw,-rh,rr);x.closePath()}
    x.fill()}x.restore()}
function drawAO(){const r=room(),W=r.w,L=r.l,ppm=Math.min(110,1024/Math.max(W,L)),cw=Math.max(8,Math.round(W*ppm)),ch=Math.max(8,Math.round(L*ppm));
  // A new size needs fresh textures on the GPU: three.js allocates texture storage once, so a resized canvas would
  // otherwise only overwrite part of the old one, leaving the previous room's shading on the floor.
  if(AO.cv.width!==cw||AO.cv.height!==ch){AO.cv.width=cw;AO.cv.height=ch;AO.tex.dispose();AO.rug.dispose()}
  const x=AO.cv.getContext('2d');x.setTransform(1,0,0,1,0,0);x.fillStyle='#fff';x.fillRect(0,0,cw,ch);x.setTransform(ppm,0,0,ppm,cw/2,ch/2);
  const band=.4,edge=(x0,y0,x1,y1,w,h)=>{const g=x.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,'rgba(0,0,0,.42)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(Math.min(x0,x1)-(w?0:W),Math.min(y0,y1)-(h?0:L),w||2*W,h||2*L)};
  wallsOf(r).forEach(w=>{const g=x.createLinearGradient(w.cx,w.cz,w.cx+w.nx*band,w.cz+w.nz*band);g.addColorStop(0,'rgba(0,0,0,.42)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;
    x.beginPath();x.moveTo(w.a[0],w.a[1]);x.lineTo(w.b[0],w.b[1]);x.lineTo(w.b[0]+w.nx*band,w.b[1]+w.nz*band);x.lineTo(w.a[0]+w.nx*band,w.a[1]+w.nz*band);x.closePath();x.fill()});
  r.items.forEach(it=>{if(it.opaque||isWall(it)||it.type==='rug'||isPerson(it)||(it.elev||0)>.05)return;const rot=-it.rot*DEG;
    if(it.type==='sectional'&&it.style==='angled'){const pts=sectOutline(it);x.save();x.translate(it.x,it.z);x.rotate(rot);x.lineJoin='round';
      for(let k=7;k>=1;k--){x.fillStyle=x.strokeStyle=`rgba(0,0,0,${.6/7})`;x.lineWidth=.32*k/7;x.beginPath();pts.forEach(([u,v],i)=>i?x.lineTo(u,v):x.moveTo(u,v));x.closePath();x.stroke();x.fill()}x.restore()}
    else if(it.type==='sectional')parts(it).forEach(q=>softShape(x,(q.x0+q.x1)/2,(q.z0+q.z1)/2,q.x1-q.x0,q.z1-q.z0,0,.16,.6));
    else if(SKIRTED.has(it.type))softShape(x,it.x,it.z,it.w,it.d,rot,.16,.6);
    else if(it.type==='coffee'||it.type==='dining'||it.type==='chair'||it.type==='sofatable'||it.type==='stool'){const ins=it.type==='chair'||it.type==='sofatable'||it.type==='stool'?.04:.09;softShape(x,it.x,it.z,it.w,it.d,rot,.3,.16);
      const c=Math.cos(it.rot*DEG),sn=Math.sin(it.rot*DEG);corners(it.w,it.d,ins).forEach(([lx,lz])=>softShape(x,it.x+lx*c+lz*sn,it.z-lx*sn+lz*c,.04,.04,0,.06,.5,true))}
    else if(it.type==='side')softShape(x,it.x,it.z,it.w*.55,it.d*.55,0,.1,.5,true);
    else softShape(x,it.x,it.z,it.w*.8,it.d*.8,0,.1,.55,true)});
  AO.tex.needsUpdate=true;AO.rug.needsUpdate=true;invalidate()}
// Rugs sample the same contact map, so each rug's uv1 is its position on the floor.
function rugUV(o){const r=room();o.g.updateMatrixWorld(true);const v=new T.Vector3();o.g.traverse(n=>{if(!n.isMesh||!n.userData.floorAO)return;const pos=n.geometry.attributes.position,uv=new Float32Array(pos.count*2);
  for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(n.matrixWorld);uv[i*2]=(v.x+r.w/2)/r.w;uv[i*2+1]=1-(v.z+r.l/2)/r.l}n.geometry.setAttribute('uv1',new T.BufferAttribute(uv,2))})}
const itemsGroup=new T.Group();scene.add(itemsGroup);
const meshes=new Map();
/* Real lights are the expensive part of the room: every one adds work to every shaded pixel, and changing how many
   there are recompiles every material. So the scene owns a fixed budget of four point lights and lends them to the
   glowing pieces nearest the view (by camera and by what the view is centred on); the rest of the glow comes from the
   emissive shades, flames and LED strips on the pieces themselves. Adding a lamp past the budget adds no light. */
const LIGHT_BUDGET=4;
const budgetLights=Array.from({length:LIGHT_BUDGET},()=>{const L=new T.PointLight(0xffffff,0,0,2);scene.add(L);return L});
const glowPool=[]; // reused entries, one per glowing piece, so ranking the budget allocates nothing per frame
const byScore=(a,b)=>a.score-b.score;
function glowCount(){let n=0;meshes.forEach(o=>{if(o.g.userData.glow)n++});return n}
// Hands the budget to the glowing pieces nearest the camera and nearest what the view is centred on; the rest keep
// their own emissive glow. Only positions, colours and intensities change, never the number of lights.
function updateLightBudget(){let n=0;
  const cam=activeCam().position,tgt=controls.target;
  meshes.forEach(o=>{const gl=o.g.userData.glow;if(!gl)return;const e=glowPool[n]||(glowPool[n]={x:0,y:0,z:0,glow:null,score:0}),p=o.g.position,a=o.g.rotation.y,dz=gl.z||0;
    e.x=p.x+Math.sin(a)*dz;e.y=p.y+gl.y;e.z=p.z+Math.cos(a)*dz;e.glow=gl;
    e.score=Math.hypot(e.x-cam.x,e.y-cam.y,e.z-cam.z)+Math.hypot(e.x-tgt.x,e.y-tgt.y,e.z-tgt.z);n++});
  glowPool.length=n;glowPool.sort(byScore);
  for(let i=0;i<budgetLights.length;i++){const L=budgetLights[i],s=glowPool[i];
    if(s){L.position.set(s.x,s.y,s.z);L.color.copy(s.glow.color);L.intensity=s.glow.intensity}else L.intensity=0}}
let roomGroup=null,wallsGroup=null,walls=[],grid=null,slabMat=null;
// Walls are rebuilt when the room or anything on a wall changes: openings cut gaps, and the trim (baseboard,
// chair rail, panels, crown) is laid out in the stretches of wall that doors, windows and openings leave free.
let beadTex=null;
function beadTexture(){if(beadTex)return beadTex;const cv=document.createElement('canvas');cv.width=256;cv.height=32;const x=cv.getContext('2d');
  x.fillStyle='#ffffff';x.fillRect(0,0,256,32);for(let i=0;i<8;i++){const gx=i*32;x.fillStyle='rgba(0,0,0,.30)';x.fillRect(gx,0,2,32);x.fillStyle='rgba(0,0,0,.08)';x.fillRect(gx+2,0,2,32);x.fillStyle='rgba(0,0,0,.05)';x.fillRect(gx+16,0,1,32)}
  beadTex=new T.CanvasTexture(cv);beadTex.colorSpace=T.SRGBColorSpace;beadTex.wrapS=beadTex.wrapT=T.RepeatWrapping;beadTex.anisotropy=renderer.capabilities.getMaxAnisotropy();return beadTex}
// The shell: an invisible copy of the walls (slightly thinner, so it never coincides with a visible face) plus a
// ceiling when the room has windows. It draws nothing but casts shadows, so sunlight only enters through windows
// and openings, even when the cutaway hides the walls nearest the camera.
const GHOST=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});GHOST.userData.shared=true;
let shellGroup=null;
function ghostBox(w,h,d,x,y,z,into){const m=new T.Mesh(new T.BoxGeometry(w,h,d),GHOST);m.position.set(x,y+h/2,z);m.castShadow=true;m.receiveShadow=false;m.raycast=()=>{};(into||shellGroup).add(m)}
function sunDir(r){const area={};r.items.forEach(i=>{if(i.opaque||i.type!=='window')return;const k=sideOf(i,r);area[k]=(area[k]||0)+i.w*i.h});if(!Object.keys(area).length)area.none=0;
  const [side,a]=Object.entries(area).sort((p,q)=>q[1]-p[1])[0];if(!a)return new T.Vector3(r.w*.55,7,r.l*.85).normalize();
  const sw=wallByKey(r,side),o=sw?[-sw.nx,-sw.nz]:[0,-1],az=.45,el=.62,hx=o[0]*Math.cos(az)-o[1]*Math.sin(az),hz=o[0]*Math.sin(az)+o[1]*Math.cos(az);
  return new T.Vector3(hx*Math.cos(el),Math.sin(el),hz*Math.cos(el)).normalize()}
function buildWalls(){if(wallsGroup){scene.remove(wallsGroup);dispose(wallsGroup)}wallsGroup=new T.Group();scene.add(wallsGroup);walls=[];
  if(shellGroup){scene.remove(shellGroup);dispose(shellGroup)}shellGroup=new T.Group();scene.add(shellGroup);
  const r=room(),W=r.w,L=r.l,H=r.h,t=.12,decor=r.decor||'none',rail=clamp(r.rail||.9,.3,H-.3);
  const trim=mat(r.trim||'#f4f4f1',{roughness:.5}),split=paintSplit(r),paintMats={},paintMat=c=>paintMats[c]||(paintMats[c]=mat(c,{roughness:.92}));
  const onWalls=r.items.filter(i=>!i.opaque&&isWall(i));onWalls.forEach(clampItem);
  const daylit=r.items.some(i=>i.type==='window'),top=daylit?H+.08:H;
  if(daylit)ghostBox(W+2*t,.06,L+2*t,0,H+.02,0);
  hemi.intensity=daylit?.9:.65;scene.environmentIntensity=daylit?ENV_I*1.5:ENV_I; // a ceiling keeps the sun out, so lift the fill a little
  // Each wall is built in its own frame: x along the wall (0 at its middle), z into the room, with the wall's centre
  // line at z = 0 and its inner face at z = t/2. Convex corners are closed by running each wall on by a mitre.
  const ws=wallsOf(r),nW=ws.length,mitre=(u,v)=>{const cr=u.ux*v.uz-u.uz*v.ux,dt=clamp(u.ux*v.ux+u.uz*v.uz,-1,1);return cr>1e-6?t*Math.tan(Math.acos(dt)/2):0};
  ws.forEach((w,wi)=>{const d={side:w.key,len:w.len,e0:mitre(ws[(wi-1+nW)%nW],w),e1:mitre(w,ws[(wi+1)%nW])};
    const g=new T.Group(),tg=new T.Group(),gg=new T.Group();g.rotation.y=gg.rotation.y=Math.atan2(-w.uz,w.ux);g.position.set(w.cx-w.nx*t/2,0,w.cz-w.nz*t/2);gg.position.copy(g.position);g.add(tg);shellGroup.add(gg);
    const sgn=1,along0=o=>along(w,o.x,o.z)-w.len/2;
    const pc=paintOf(r,d.side),wm=paintMat(pc.wall),lm=pc.lower?paintMat(pc.lower):null;
    const seg=(a,b,y,h,m,thick,o,into)=>{if(b-a<.002||h<.002)return null;return B(into||g,b-a,h,thick,m,(a+b)/2,y,o,false)};
    const strip=(a,b,y,h,proud,m,into)=>seg(a,b,y,h,m,proud,sgn*(t/2+proud/2),into===undefined?tg:into);
    const blocks=onWalls.filter(o=>o.side===d.side).map(o=>{const c=along0(o),e=o.elev||0;
      if(o.type==='opening')return {a:c-o.w/2,b:c+o.w/2,y0:0,y1:Math.min(o.h,H),gap:true};
      if(o.type==='door')return {a:c-o.w/2-.06,b:c+o.w/2+.06,y0:0,y1:o.h+.06};
      if(o.type==='window')return {a:c-o.w/2-.03,b:c+o.w/2+.03,y0:e-.06,y1:e+o.h+.03};
      return null}).filter(Boolean);
    // the wall itself, with a hole through it for every opening, door and window
    const holes=onWalls.filter(o=>o.side===d.side&&(o.type==='opening'||o.type==='door'||o.type==='window')).map(o=>{const c=along0(o),e=o.type==='window'?(o.elev||0):0;return {a:c-o.w/2,b:c+o.w/2,y0:e,y1:Math.min(e+o.h,H)}});
    const s0=-d.len/2-d.e0,s1=d.len/2+d.e1,cuts=[...new Set([s0,s1,...holes.flatMap(o=>[o.a,o.b])])].filter(v=>v>=s0&&v<=s1).sort((p,q)=>p-q);
    for(let i=0;i<cuts.length-1;i++){const a=cuts[i],b=cuts[i+1];if(b-a<.002)continue;const mid=(a+b)/2;let spans=[[0,H]];
      holes.forEach(o=>{if(mid<o.a||mid>o.b)return;spans=spans.flatMap(([p,q])=>o.y1<=p||o.y0>=q?[[p,q]]:[[p,o.y0],[o.y1,q]].filter(([u,v])=>v-u>.002))});
      spans.forEach(([p,q])=>{if(lm&&p<split){seg(a,b,p,Math.min(q,split)-p,lm,t,0);if(q>split)seg(a,b,split,q-split,wm,t,0)}else seg(a,b,p,q-p,wm,t,0);const hh=(q>=H-.001?top:q)-p;ghostBox(b-a,hh,t-.04,(a+b)/2,p,0,gg)});
      // the top edge is lit as paint, never shaded by the invisible ceiling resting on it
      if(spans.length&&spans[spans.length-1][1]>=H-.001){const cap=seg(a,b,H-.002,.004,wm,t+.002,0);if(cap)cap.receiveShadow=false}}
    onWalls.filter(o=>o.side===d.side&&(o.type==='window'||o.type==='door')&&(o.curtain==='open'||o.curtain==='closed')).forEach(o=>{const c=along0(o),e=o.elev||0,cw=o.w+.3,top=e+o.h+.12;
      const pane=(a,b)=>ghostBox(b-a,top,.03,(a+b)/2,0,t/2+.2,gg);
      if(o.curtain==='closed')pane(c-cw/2,c+cw/2);else{const pw=Math.min(.45,cw*.22);pane(c-cw/2,c-cw/2+pw);pane(c+cw/2-pw,c+cw/2)}});
    // stretches of the inner face left free between heights y0 and y1
    const free=(y0,y1)=>{let sp=[[-d.len/2,d.len/2]];blocks.forEach(o=>{if(o.y1<=y0||o.y0>=y1)return;sp=sp.flatMap(([a,b])=>o.b<=a||o.a>=b?[[a,b]]:[[a,o.a],[o.b,b]].filter(([p,q])=>q-p>.01))});return sp};
    const frames=(y0,y1)=>{if(y1-y0<.15)return;free(y0,y1).forEach(([a,b])=>{a+=.1;b-=.1;const len=b-a;if(len<.2)return;
      const n=Math.max(1,Math.round(len/1.1)),gap=.1,pw=(len-gap*(n-1))/n,m=.035,pr=.016;
      for(let i=0;i<n;i++){const x0=a+i*(pw+gap),x1=x0+pw;strip(x0,x1,y0,m,pr,trim);strip(x0,x1,y1-m,m,pr,trim);strip(x0,x0+m,y0+m,y1-y0-2*m,pr,trim);strip(x1-m,x1,y0+m,y1-y0-2*m,pr,trim)}})};
    free(0,.1).forEach(([a,b])=>strip(a,b,0,.1,.016,trim,g));
    if(r.crown)free(H-.1,H).forEach(([a,b])=>{strip(a,b,H-.09,.09,.018,trim);strip(a,b,H-.045,.045,.04,trim)});
    if(decor!=='none'){
      const bb=decor==='board-batten',railLow=bb?rail-.09:rail-.03;
      free(railLow,rail+.035).forEach(([a,b])=>{if(bb){strip(a,b,rail-.09,.09,.015,trim);strip(a,b,rail,.022,.035,trim)}else{strip(a,b,rail-.03,.06,.018,trim);strip(a,b,rail+.01,.025,.03,trim)}});
      if(decor==='picture-frame'||decor==='full-panel')frames(.22,railLow-.1);
      if(decor==='full-panel')frames(rail+.13,H-(r.crown?.28:.2));
      if(bb)free(.1,railLow).forEach(([a,b])=>{const len=b-a,n=Math.max(1,Math.round(len/.45));for(let i=0;i<=n;i++){const c=clamp(a+len*i/n,a+.035,b-.035);strip(c-.035,c+.035,.1,railLow-.1,.015,trim)}});
      if(decor==='beadboard')free(.1,railLow).forEach(([a,b])=>{const tx=beadTexture().clone();tx.needsUpdate=true;tx.repeat.set(Math.max(.2,(b-a)/.6),1);strip(a,b,.1,railLow-.1,.008,mat(r.trim||'#f4f4f1',{map:tx,roughness:.6}))});
    }
    wallsGroup.add(g);walls.push({g,trim:tg,side:d.side,cx:w.cx,cz:w.cz,nx:w.nx,nz:w.nz})});invalidate(true)}
canvas.addEventListener('pointerdown',onDown); // registered before OrbitControls so dragging furniture can switch the camera off
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;controls.dampingFactor=.12;controls.minDistance=.4;controls.maxDistance=40;controls.maxPolarAngle=Math.PI/2-.03;
// Zooming changes the projection without moving either camera, so the loop's own controls.update() has nothing left to
// report and would skip the frame. The controls' change signal asks for the frame that shows it.
controls.addEventListener('change',()=>invalidate());

function resize(){const w=canvasHost.clientWidth,h=canvasHost.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();framePlan();invalidate()}
// The plan camera frames the room's footprint plus a margin, widened to the shape of the viewport, so the whole room
// fits at any window shape. Zooming and panning then work on top of that frame; resizing the room reframes it.
function framePlan(){const r=room(),m=Math.max(.3,Math.max(r.w,r.l)*.06),hw=r.w/2+m,hh=r.l/2+m,a=(canvasHost.clientWidth||1)/(canvasHost.clientHeight||1),half=Math.max(hh,hw/a);
  Object.assign(planCam,{left:-half*a,right:half*a,top:half,bottom:-half});planCam.updateProjectionMatrix()}
new ResizeObserver(resize).observe(canvasHost);

function dispose(o){o.traverse(n=>{if(n.geometry)n.geometry.dispose();if(n.material){if(n.material.map&&!n.material.map.shared)n.material.map.dispose();if(!n.material.userData.shared)n.material.dispose()}})}

function floorTexture(kind,pattern){const F=FLOORS[kind]||FLOORS.oak;pattern=floorPattern(kind,pattern);const cv=document.createElement('canvas');cv.width=cv.height=1024;const x=cv.getContext('2d');x.scale(2,2);const rnd=mulberry(hashStr(kind+(pattern||'')));
  const jit=a=>'#'+shade(F.base,(rnd()-.5)*a).getHexString();
  x.fillStyle=F.base;x.fillRect(0,0,512,512);
  // The texture covers 2 × 2 m (512 units), so every pattern repeats a whole number of times across it and tiles seamlessly.
  const plank=(pts)=>{x.fillStyle=jit(.08);x.beginPath();pts.forEach(([px,py],k)=>k?x.lineTo(px,py):x.moveTo(px,py));x.closePath();x.fill();x.strokeStyle=F.seam;x.lineWidth=1.2;x.stroke()};
  if(F.style==='plank'&&(pattern==='herringbone'||pattern==='chevron')){
    if(pattern==='herringbone'){
      // Blocks about 9 × 35 cm at 45° to the walls: each block and its partner repeat every 32 units down and 128 across.
      const Wd=32/Math.SQRT2,Ln=128/Math.SQRT2,rot=([u,v])=>[(u-v)/Math.SQRT2,(u+v)/Math.SQRT2];
      for(let i=-24;i<=24;i++)for(let j=-6;j<=10;j++){const ox=i*Wd+j*Ln,oy=i*Wd-j*Ln;
        [[[ox,oy],[ox+Ln,oy],[ox+Ln,oy+Wd],[ox,oy+Wd]],[[ox+Ln,oy+Wd-Ln],[ox+Ln+Wd,oy+Wd-Ln],[ox+Ln+Wd,oy+Wd],[ox+Ln,oy+Wd]]].forEach(r=>{const q=r.map(rot);
          if(q.every(([a])=>a<-40)||q.every(([a])=>a>552)||q.every(([,b])=>b<-40)||q.every(([,b])=>b>552))return;plank(q)})}}
    else{// Chevron: planks cut at 45° meeting in straight seams, in columns 25 cm wide.
      const cw=64,sp=32;for(let c=0;c<512/cw;c++){const x0=c*cw,x1=x0+cw,up=c%2===0;for(let k=-4;k<512/sp+4;k++){const y=k*sp;
        plank(up?[[x0,y],[x1,y-cw],[x1,y-cw+sp],[x0,y+sp]]:[[x0,y-cw],[x1,y],[x1,y+sp],[x0,y-cw+sp]])}}}}
  else if(F.style==='plank'){if(pattern==='across')x.setTransform(0,2,2,0,0,0);const rows=pattern==='wide'?6:(F.rows||10),ph=512/rows;for(let r=0;r<rows;r++){const y=r*ph;let s=-rnd()*256;while(s<512){x.fillStyle=jit(.07);x.fillRect(s,y,256,ph);
      x.strokeStyle=`rgba(0,0,0,${F.grain||.06})`;x.lineWidth=1;for(let k=0;k<4;k++){const gy=y+4+rnd()*(ph-8);x.beginPath();x.moveTo(s,gy);x.bezierCurveTo(s+80,gy+(rnd()-.5)*6,s+170,gy+(rnd()-.5)*6,s+256,gy);x.stroke()}
      x.fillStyle=F.seam;x.fillRect(s,y,1.5,ph);s+=256}x.fillStyle=F.seam;x.fillRect(0,y,512,1.5)}}
  else if(F.style==='tile'&&pattern==='diagonal'){// Square tiles turned 45°, about 35 cm a side.
    const d=128;for(let i=-1;i<=512/d+1;i++)for(let j=-1;j<=512/d+1;j++)for(const [cx,cy] of [[i*d,j*d],[i*d+d/2,j*d+d/2]]){x.fillStyle=jit(.04);x.beginPath();x.moveTo(cx,cy-d/2);x.lineTo(cx+d/2,cy);x.lineTo(cx,cy+d/2);x.lineTo(cx-d/2,cy);x.closePath();x.fill();x.strokeStyle=F.seam;x.lineWidth=3;x.stroke()}}
  else if(F.style==='tile'&&pattern==='offset'){// Rows of 50 cm tiles, each row shifted by half a tile.
    const ts=128;for(let j=0;j<512/ts;j++)for(let i=-1;i<=512/ts;i++){const ox=i*ts+(j%2?ts/2:0);x.fillStyle=jit(.04);x.fillRect(ox,j*ts,ts,ts);x.fillStyle=F.seam;x.fillRect(ox-1.5,j*ts,3,ts)}
    x.fillStyle=F.seam;for(let j=0;j<=512/ts;j++)x.fillRect(0,j*ts-1.5,512,3)}
  else if(F.style==='tile'){const n=4,ts=512/n,checker=pattern==='checker';for(let i=0;i<n;i++)for(let j=0;j<n;j++){x.fillStyle=checker&&(i+j)%2?'#'+shade(F.base,-.22).getHexString():jit(.04);x.fillRect(i*ts,j*ts,ts,ts)}x.fillStyle=F.seam;for(let i=0;i<=n;i++){x.fillRect(i*ts-1.5,0,3,512);x.fillRect(0,i*ts-1.5,512,3)}}
  else{for(let i=0;i<9000;i++){x.fillStyle=rnd()<.5?'rgba(0,0,0,.06)':'rgba(255,255,255,.07)';x.fillRect(rnd()*512,rnd()*512,1+rnd()*1.5,1+rnd()*1.5)}}
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t}

function buildRoom(){
  if(roomGroup){scene.remove(roomGroup);dispose(roomGroup)}
  roomGroup=new T.Group();scene.add(roomGroup);const r=room(),W=r.w,L=r.l,H=r.h,t=.12;
  const tex=floorTexture(r.floor,r.floorPattern);tex.repeat.set(W/2,L/2);
  const FL=FLOORS[r.floor]||FLOORS.oak,fg=new T.ShapeGeometry(new T.Shape(outline(r).map(([x,z])=>new T.Vector2(x,-z)))),fp0=fg.attributes.position,fuv=fg.attributes.uv;
  for(let i=0;i<fp0.count;i++)fuv.setXY(i,(fp0.getX(i)+W/2)/W,(fp0.getY(i)+L/2)/L);fuv.needsUpdate=true;
  const floor=new T.Mesh(fg,mat('#ffffff',{map:tex,roughness:FL.rough||.6,aoMap:AO.tex,clearcoat:FL.style==='plank'?.3:0,clearcoatRoughness:.35}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;roomGroup.add(floor);
  slabMat=mat(cssVar('--slab'),{roughness:1});roomGroup.add(outlineSlab(grownOutline(r,t+.15),.14,slabMat,-.142));
  buildWalls();
  // grid lines clipped to the room: each line keeps the stretches between its crossings with the outline
  const pts=[],step=isIn()?.3048:.5,poly=outline(r),cross=(fixed,isX)=>{const u=isX?0:1,v=isX?1:0,hit=[];poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length];
      if((a[u]<fixed)!==(b[u]<fixed))hit.push(a[v]+(fixed-a[u])/(b[u]-a[u])*(b[v]-a[v]))});return hit.sort((p,q)=>p-q)};
  for(let x=-W/2+step;x<W/2-.001;x+=step){const h=cross(x,true);for(let i=0;i+1<h.length;i+=2)pts.push(x,.009,h[i],x,.009,h[i+1])}
  for(let z=-L/2+step;z<L/2-.001;z+=step){const h=cross(z,false);for(let i=0;i+1<h.length;i+=2)pts.push(h[i],.009,z,h[i+1],.009,z)}
  const gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  grid=new T.LineSegments(gg,new T.LineBasicMaterial({color:lin(cssVar('--accent')),transparent:true,opacity:.22}));grid.visible=view==='plan';roomGroup.add(grid);
  const D=14,S=Math.hypot(W,L,H)/2+.5;sun.position.copy(sunDir(r).multiplyScalar(D));sun.target.position.set(0,0,0);
  Object.assign(sun.shadow.camera,{left:-S,right:S,top:S,bottom:-S,near:Math.max(.5,D-S-1),far:D+S+1});sun.shadow.camera.updateProjectionMatrix();drawAO();
}

/* ---------- item placement ----------
   The floor a piece covers (fp, localRect, parts) and keeping it in the room are in plan-core.js. */
function clampItem(it){clampToRoom(room(),it)}
function placeMesh(it,opts){const o=meshes.get(it.id);if(!o)return;let ox=0,oz=0;if(it.type==='window'&&room().items.some(d=>d.type==='door'&&d.side===it.side&&Math.abs(along(wallByKey(room(),it.side),d.x,d.z)-along(wallByKey(room(),it.side),it.x,it.z))<(d.w+it.w)/2&&(it.elev||0)<d.h)){const w=wallByKey(room(),it.side);ox=w.nx*.03;oz=w.nz*.03}o.g.position.set(it.x+ox,it.elev||0,it.z+oz);o.g.rotation.y=it.rot*DEG;if(it.type==='rug')rugUV(o);invalidate(true,opts)}
const sig=it=>[it.type,it.w,it.d,it.h,it.color,it.pose,it.skin,it.walk,it.mount,it.chaise,it.style,it.md,it.cw,it.recline,it.reclineDepth,it.wallGap,it.curtain,it.curtainColor,it.swing,it.hinge,it.glass,it.lights,it.decor,it.baubleColors].join('|');
function syncItems(){const r=room(),ids=new Set(r.items.filter(i=>!i.opaque).map(i=>i.id));
  for(const [id,o] of meshes){if(!ids.has(id)){itemsGroup.remove(o.g);dispose(o.g);meshes.delete(id)}}
  r.items.forEach(it=>{if(it.opaque)return;let o=meshes.get(it.id);const s=sig(it);if(!o||o.sig!==s){if(o){itemsGroup.remove(o.g);dispose(o.g)}const g=new T.Group();g.userData.id=it.id;CATALOG[it.type].build(g,it);itemsGroup.add(g);o={g,sig:s};meshes.set(it.id,o)}clampItem(it)});
  buildWalls();r.items.forEach(placeMesh);drawAO();computeWarnings();updateSelHelper();invalidate(true)}

/* ---------- checks ---------- */
// Each problem is recorded on every piece involved (warnings, for the inspector), and once in `problems` for the list of
// things to fix, with the piece to move first. Each message also has a level ('no' or 'trade', in levels). The checks
// themselves are checkRoom in plan-core.js.
let problems=[];
let levels={};
function computeWarnings(){({warnings,levels,problems}=checkRoom(room(),store.unit))}

/* ---------- selection, outline, dimension lines ---------- */
// The selection shows as a faint box around the piece's solid parts and an outline of its footprint on the floor.
// Both are depth-tested, so walls and other furniture hide them like anything else.
let selHelper=null,selFoot=null;const groupFeet=[];const selBox=new T.Box3(),tmpBox=new T.Box3();
const selColor=()=>lin(cssVar((warnings[selectedId]||[]).length?'--warn':'--accent'));
function updateSelHelper(){groupFeet.splice(0).forEach(o=>{o.visible=false});if(selHelper)selHelper.visible=false;if(selFoot)selFoot.visible=false;
  meshes.forEach((o,id)=>o.g.traverse(n=>{if(n.userData.sectionalRecline)n.visible=id===selectedId}));invalidate();
  const o=selectedId&&meshes.get(selectedId),it=selectedId&&getItem(selectedId);if(!o||!it)return;const c=selColor();
  // Helper materials are created once and reused: disposing them here made every select and turn recompile the
  // shader programs, which stalled the next frame for hundreds of milliseconds.
  if(!selHelper){selHelper=new T.Box3Helper(selBox,c.clone());selHelper.material.transparent=true;selHelper.material.opacity=.6;scene.add(selHelper)}
  else{selHelper.visible=true;selHelper.material.color.copy(c)}
  if(!isWall(it)){if(!selFoot){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3));selFoot=new T.LineLoop(g,new T.LineBasicMaterial({color:c.clone()}));scene.add(selFoot)}else{selFoot.visible=true;selFoot.material.color.copy(c)}}
  const gm=groupMembers(room(),it).filter(m=>m!==it);
  while(groupFeet.length<gm.length){const foot=new T.LineLoop(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(),new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:c.clone(),transparent:true,opacity:.65}));groupFeet.push(foot);scene.add(foot)}
  groupFeet.forEach((foot,i)=>{const m=gm[i];foot.visible=!!m;if(m){foot.userData.id=m.id;foot.material.color.copy(c)}});
  updateSelGeometry();invalidate()}
function updateSelGeometry(){const o=selectedId&&meshes.get(selectedId),it=selectedId&&getItem(selectedId);if(!o||!it||!selHelper||!selHelper.visible)return;
  selBox.makeEmpty();groupMembers(room(),it).forEach(m=>{const obj=meshes.get(m.id);if(!obj)return;obj.g.updateMatrixWorld(true);obj.g.traverse(n=>{if(n.isMesh&&!n.userData.noBounds){if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();tmpBox.copy(n.geometry.boundingBox).applyMatrix4(n.matrixWorld);selBox.union(tmpBox)}})});
  groupFeet.concat(selFoot?[selFoot]:[]).forEach(foot=>{if(!foot.visible)return;const it=foot===selFoot?getItem(selectedId):getItem(foot.userData.id);if(!it)return;const a=it.rot*DEG,c=Math.cos(a),sn=Math.sin(a),hw=it.w/2,hd=it.d/2,pts=it.type==='sectional'&&it.style==='angled'?sectOutline(it):[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]];
    if(foot.geometry.attributes.position.count!==pts.length)foot.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(pts.length*3),3));const p=foot.geometry.attributes.position;
    pts.forEach(([lx,lz],i)=>p.setXYZ(i,it.x+lx*c+lz*sn,.012,it.z-lx*sn+lz*c));p.needsUpdate=true;foot.geometry.computeBoundingSphere()})}
const dimLines=[],dimLabels=[];let dims=[];
for(let i=0;i<4;i++){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));
  const l=new T.Line(g,new T.LineBasicMaterial({color:lin('#2f5bd0'),depthTest:false,transparent:true}));l.renderOrder=999;l.visible=false;scene.add(l);dimLines.push(l);
  const d=document.createElement('div');d.className='dim';d.hidden=true;overlay.appendChild(d);dimLabels.push(d)}
function computeDims(){const it=selectedId&&getItem(selectedId);dims=it?measureGaps(room(),it):[];
  const drawn=dims.filter(d=>!d.textOnly);
  for(let i=0;i<4;i++){const d=drawn[i],l=dimLines[i];if(!d){l.visible=false;dimLabels[i].hidden=true;continue}
    const p=l.geometry.attributes.position;p.setXYZ(0,...d.a);p.setXYZ(1,...d.b);p.needsUpdate=true;l.geometry.computeBoundingSphere();l.visible=true;
    dimLabels[i].textContent=fmt(d.gap);dimLabels[i].hidden=false;d.mid=new T.Vector3((d.a[0]+d.b[0])/2,(d.a[1]+d.b[1])/2,(d.a[2]+d.b[2])/2)}
  dims._drawn=drawn;invalidate()}
const pv=new T.Vector3();
// The action bar floats just above the selected piece, following it as the camera moves.
const sbv=new T.Vector3();
function updateSelBar(){const bar=$('#selbar'),it=selectedId&&getItem(selectedId);if(!it||photo||!selHelper){bar.hidden=true;return}
  $('#sbName').textContent=itemLabel(it);const lock=bar.querySelector('[data-sb="lock"]');lock.setAttribute('aria-pressed',String(!!it.locked));lock.title=lock.ariaLabel=it.locked?'Unlock piece':'Lock piece';bar.querySelector('[data-sb="turn"]').hidden=isWall(it);
  sbv.set((selBox.min.x+selBox.max.x)/2,selBox.max.y,(selBox.min.z+selBox.max.z)/2).project(activeCam());
  if(sbv.z>1||sbv.z<-1){bar.hidden=true;return}bar.hidden=false;const w=canvasHost.clientWidth,h=canvasHost.clientHeight,bw=bar.offsetWidth||200;
  const x=clamp((sbv.x+1)/2*w,bw/2+8,w-bw/2-8),y=clamp((1-sbv.y)/2*h-46,56,h-90);bar.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`}
$('#selbar').addEventListener('click',e=>{const b=e.target.closest('[data-sb]');if(!b)return;const a=b.dataset.sb,it=getItem(selectedId);if(!it)return;
  if(a==='turn')rotate(90);else if(a==='lock')toggleLock(it);else if(a==='dup')duplicate();else if(a==='del')removeSel();});
function updateDimLabels(){updateSelBar();const drawn=dims._drawn||[],w=canvasHost.clientWidth,h=canvasHost.clientHeight;
  for(let i=0;i<4;i++){const d=drawn[i];if(!d)continue;pv.copy(d.mid).project(activeCam());const lab=dimLabels[i];
    if(pv.z>1||pv.z<-1){lab.style.visibility='hidden';continue}lab.style.visibility='';lab.style.transform=`translate(${((pv.x+1)/2*w).toFixed(1)}px,${((1-pv.y)/2*h).toFixed(1)}px) translate(-50%,-50%)`}}

const LOCK_ICON='<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 016 0v2"/></svg>';
let groupPick=null;const lockedHints=new Set();
const members=it=>groupMembers(room(),it),isLocked=it=>groupLocked(room(),it);
function lockedHint(it){if(!lockedHints.has(it.id)){lockedHints.add(it.id);toast('Locked. Unlock it to move it')}}
function toggleLock(it){if(SHARED)return;checkpoint();if(it.locked)delete it.locked;else it.locked=true;afterItemChange();renderInspector();toast(`${it.locked?'Locked':'Unlocked'} “${itemLabel(it)}”`,UNDO)}
function cancelGroup(message){groupPick=null;showHint(message||'Grouping cancelled');if(message)toast(message);renderInspector()}
function joinGroup(a,b){if(SHARED)return;if(!a||!b||a===b){cancelGroup('Pick a different piece to group it with');return}if(isWall(a)||isWall(b)){cancelGroup('Wall pieces cannot be grouped');return}
  const all=[...new Set([...members(a),...members(b)])];checkpoint();const id=a.group||b.group||uid();all.forEach(o=>o.group=id);groupPick=null;afterItemChange();renderInspector();if(phone.matches)setSheet('piece','peek');showHint('Drag any grouped piece to move them together');toast(`Grouped ${all.length} pieces. They move, turn and remove together.`,UNDO)}
function pickSelection(id,shift){const it=id&&getItem(id),from=groupPick&&getItem(groupPick);if(groupPick){if(it)joinGroup(from,it);else cancelGroup('No piece picked. Grouping cancelled.');return true}
  if(shift&&it&&selectedId&&selectedId!==id){joinGroup(getItem(selectedId),it);return true}select(id);return false}
function select(id){selectedId=id;computeDims();updateSelHelper();renderInspector();renderItemList();
  if(phone.matches){if(id)setSheet('piece','peek');else if(document.body.dataset.sheet==='piece')setSheet('')}}
// Phones: one sheet at a time (Add, Room, or the selected piece), at a short or tall height.
const phone=matchMedia('(max-width: 700px), (orientation: landscape) and (max-height: 500px)');
function setSheet(name,detent){document.body.dataset.sheet=name||'';document.body.dataset.detent=detent||'peek';
  document.querySelectorAll('#tabbar [data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(!!name&&(b.dataset.tab===name||(name==='piece'&&b.dataset.tab==='room')))))}

/* ---------- pointer interaction ---------- */
const ray=new T.Raycaster(),ndc=new T.Vector2(),floorPlane=new T.Plane(new T.Vector3(0,1,0),0);
function setNdc(e){const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,activeCam())}
function shown(o){while(o){if(!o.visible)return false;o=o.parent}return true}
function pickItem(){const hits=ray.intersectObjects(itemsGroup.children,true);for(const h of hits){if(!shown(h.object))continue;let o=h.object;while(o&&!o.userData.id)o=o.parent;if(o)return o.userData.id}return null}
function floorHit(){const v=new T.Vector3();return ray.ray.intersectPlane(floorPlane,v)?v:null}
let drag=null,down=null;
function onDown(e){if(e.pointerType==='mouse'&&e.button!==0)return;setNdc(e);const id=pickItem();down={x:e.clientX,y:e.clientY,id};
  if(groupPick&&!id){cancelGroup('No piece picked. Grouping cancelled.');down=null;return}if(id){const it=getItem(id),p=floorHit();if((groupPick||e.shiftKey||selectedId!==id)&&pickSelection(id,e.shiftKey)){down=null;return}if(it&&isLocked(it)&&!SHARED){lockedHint(it);controls.enabled=false;drag={id,moved:false,locked:true};try{canvas.setPointerCapture(e.pointerId)}catch(_){}return}if(p&&it&&!SHARED){drag={id,ox:it.x-p.x,oz:it.z-p.z,moved:false};controls.enabled=false;try{canvas.setPointerCapture(e.pointerId)}catch(_){}canvas.style.cursor='grabbing'}}}
canvas.addEventListener('pointermove',e=>{setNdc(e);
  if(drag){if(drag.locked)return;const it=getItem(drag.id),p=floorHit();if(!p||!it)return;
    if(!drag.moved){if(Math.hypot(e.clientX-down.x,e.clientY-down.y)<3)return;checkpoint();drag.moved=true}
    let nx=p.x+drag.ox,nz=p.z+drag.oz;if(snapOn){const s=snapStep();nx=Math.round(nx/s)*s;nz=Math.round(nz/s)*s}
    moveTogether(room(),it,nx-it.x,nz-it.z);members(it).forEach(m=>placeMesh(m,{shadows:false}));if(it.type==='door'||it.type==='window'||it.type==='opening'){buildWalls();room().items.filter(i=>!i.opaque&&isWall(i)).forEach(m=>placeMesh(m,{shadows:false}))}else if(!isWall(it))drawAO();computeWarnings();computeDims();refreshSelColor();updateClearance()}
  else if(e.pointerType==='mouse'&&!e.buttons){const id=pickItem();canvas.style.cursor=id?(isLocked(getItem(id))?'pointer':'grab'):''}});
// A tap on a wall (not on furniture) picks that wall in the paint controls.
function pickWall(){if(!wallsGroup)return null;const hits=ray.intersectObjects(wallsGroup.children,true);for(const h of hits){if(!shown(h.object))continue;let o=h.object;while(o&&!walls.some(w=>w.g===o))o=o.parent;if(o)return walls.find(w=>w.g===o).side}return null}
function endDrag(e){if(drag){if(drag.moved){flushShadows();renderItemList();updateChip();save()}drag=null;controls.enabled=true;canvas.style.cursor=''}
  else if(down&&!down.id&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<4&&!photo){setNdc(e);const side=pickWall();
    if(side){if(selectedId)select(null);paintTarget=side;renderRoomPanel();const pt=$('#roomPanel .paint-target');if(pt)pt.scrollIntoView({block:'nearest',behavior:reduceMotion?'auto':'smooth'});toast(`Painting the ${wallName(side)} wall: pick a colour`);down=null;return}
    if(selectedId)select(null);down=null;return}
  else if(down&&!down.id&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<4&&selectedId)select(null);down=null}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
function refreshSelColor(){const c=selColor();[selHelper,selFoot].forEach(o=>{if(o)o.material.color.copy(c)});invalidate()}

/* ---------- camera views ---------- */
let tw=null;const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
function tweenTo(pos,tgt,ms){const cam=activeCam();if(reduceMotion||!ms){cam.position.copy(pos);controls.target.copy(tgt);controls.update();return}tw={p0:cam.position.clone(),t0:controls.target.clone(),p1:pos,t1:tgt,s:performance.now(),ms}}
function goView(v,ms){view=v;const r=room(),S=Math.max(r.w,r.l);let pos,tgt;
  // The floor plan uses its own camera, so the controls follow whichever camera the view uses.
  if(controls.object!==activeCam())controls.object=activeCam();
  if(v==='plan'){pos=new T.Vector3(0,Math.max(r.h,2.2)+1.6,0);tgt=new T.Vector3(0,0,0);planCam.zoom=1;framePlan();
    controls.enableRotate=false;controls.mouseButtons.LEFT=T.MOUSE.PAN;controls.touches.ONE=T.TOUCH.PAN}
  else{controls.enableRotate=true;controls.mouseButtons.LEFT=T.MOUSE.ROTATE;controls.touches.ONE=T.TOUCH.ROTATE;
    if(v==='eye'){const [ex,ez,cx,cz]=insidePoint(r,.5);pos=new T.Vector3(ex,1.6,ez);tgt=new T.Vector3(cx+(cx-ex)*.35,1.05,cz+(cz-ez)*.35)}
    else{pos=new T.Vector3(r.w*.4,S*.95+1.3,r.l*.95+S*.35+1.6);tgt=new T.Vector3(0,.3,0)}}
  if(grid)grid.visible=v==='plan';tweenTo(pos,tgt,ms==null?650:ms);
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===v)));
  showHint(v==='plan'?'Drag furniture to move it · Drag empty floor to slide the view · Scroll or pinch to zoom'
    :v==='eye'?'You are standing in the corner at eye height (1.6 m) · Drag empty space to look around'
    :'Drag furniture to move it · Drag empty space to orbit · Right-drag to pan · Scroll or pinch to zoom')}
let hintT;function showHint(t){const h=$('#hint');h.textContent=t;h.classList.remove('faded');clearTimeout(hintT);hintT=setTimeout(()=>h.classList.add('faded'),6000)}

/* ---------- render loop ---------- */
let wallSig='';
function updateWalls(){const cp=activeCam().position,vis={},low=wallMode==='low'?Math.min(1,.9/room().h):1;
  walls.forEach(w=>{const v=wallMode!=='auto'||view==='plan'||((cp.x-w.cx)*w.nx+(cp.z-w.cz)*w.nz)>0;w.g.visible=v;w.g.scale.y=low;w.trim.visible=wallMode!=='low';vis[w.side]=v});
  room().items.forEach(it=>{if(it.opaque||!isWall(it))return;const o=meshes.get(it.id);if(o)o.g.visible=vis[it.side]!==false||it.id===selectedId});
  const sig=wallMode+Object.values(vis).join();if(sig!==wallSig){wallSig=sig;renderer.shadowMap.needsUpdate=true}}
function loop(now){requestAnimationFrame(loop);let moving=false;
  if(tw){const k=Math.min(1,(now-tw.s)/tw.ms),e=1-Math.pow(1-k,3);activeCam().position.lerpVectors(tw.p0,tw.p1,e);controls.target.lerpVectors(tw.t0,tw.t1,e);if(k>=1)tw=null;moving=true}
  if(controls.update())moving=true;
  if(typeof photoFrame==='function'&&photoFrame(moving))return;
  if(!photo&&!reduceMotion&&animatePeople(now)){moving=true;renderer.shadowMap.needsUpdate=true}
  if(!dirty&&!moving)return;dirty=false;
  updateWalls();updateSelGeometry();updateDimLabels();updateLightBudget();renderer.render(scene,activeCam());if(!firstFrame){firstFrame=true;busyEnd('boot')}}
let firstFrame=false;
/* ---------- loading ----------
   A pill over the 3D view with a spinner and a status word that changes every second while the planner is busy:
   loading at the start, building a room, preparing a photo. It shows only when the work takes longer than a moment,
   and the spinner turns on the compositor, so it keeps going while the page is busy building. */
const BUSY={jobs:new Map(),timer:null,shown:false,words:[],i:0},BOOT_WORDS=['Loading the planner…','Rendering…','Vectorizing…','Positioning…','Lighting the room…','Thinking…'];
BUSY.jobs.set('boot',BOOT_WORDS);BUSY.words=BOOT_WORDS;BUSY.shown=true;BUSY.timer=setInterval(nextBusyWord,1100);
function nextBusyWord(){const el=$('#busyWord');if(!el||!BUSY.words.length)return;BUSY.i=(BUSY.i+1)%BUSY.words.length;el.textContent=BUSY.words[BUSY.i];el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap')}
function busyStart(key,words,delay){BUSY.jobs.set(key,words);BUSY.words=words;BUSY.i=-1;
  const show=()=>{if(!BUSY.jobs.size)return;BUSY.shown=true;$('#busy').classList.add('on');nextBusyWord();clearInterval(BUSY.timer);BUSY.timer=setInterval(nextBusyWord,1100)};
  if(BUSY.shown)show();else setTimeout(show,delay==null?150:delay)}
function busyEnd(key){BUSY.jobs.delete(key);if(BUSY.jobs.size){BUSY.words=[...BUSY.jobs.values()].pop();return}
  clearInterval(BUSY.timer);BUSY.timer=null;BUSY.shown=false;const b=$('#busy');b.classList.remove('on');setTimeout(()=>{if(!BUSY.shown)b.classList.remove('boot')},250)}
// Runs slow work after the spinner has had a frame to appear.
function busyWhile(key,words,fn){busyStart(key,words);requestAnimationFrame(()=>setTimeout(()=>{try{fn()}finally{busyEnd(key)}},0))}

/* ---------- theme ---------- */
function cssVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()||'#888888'}
function applyTheme(){scene.background=new T.Color(cssVar('--scene'));if(slabMat)slabMat.color.copy(lin(cssVar('--slab')));const ac=lin(cssVar('--accent'));dimLines.forEach(l=>l.material.color.copy(ac));if(grid)grid.material.color.copy(ac);refreshSelColor();invalidate()}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

/* ---------- UI rendering ---------- */
const num=(id,label,val,u)=>`<label class="field" for="${id}"><span>${label}</span><span class="inp"><input id="${id}" type="number" inputmode="numeric" min="0" step="1" value="${val}"><em>${u}</em></span></label>`;
// Room name in the top bar.
function renderTabs(){const b=$('#roomBtnName');if(b)b.textContent=room().name}
function areaText(r){const a=roomArea(r);return isIn()?`${Math.round(a*10.7639)} ft²`:`${a.toFixed(1)} m²`}
/* Wall paint: one colour or two (top and bottom), for all walls or for one wall on its own.
   A wall's own paint lives in r.paints[side] = {wall, lower}; lower null means one colour. */
let paintTarget='all';
const paintOf=(r,side)=>{const o=r.paints&&r.paints[side];return o&&isHex(o.wall)?{wall:o.wall,lower:o.lower||null}:{wall:r.wall,lower:r.lower||null}};
const paintSplit=r=>r.decor!=='none'?clamp(r.rail||.9,.3,r.h-.3):clamp(r.split||1,.3,r.h-.3);
function paintNow(r){return paintTarget==='all'?{wall:r.wall,lower:r.lower||null}:paintOf(r,paintTarget)}
function setPaint(patch){const r=room();checkpoint();
  if(paintTarget==='all'){if('wall' in patch)r.wall=patch.wall;if('lower' in patch)r.lower=patch.lower}
  else{r.paints=r.paints||{};r.paints[paintTarget]=Object.assign(paintNow(r),patch)}
  buildRoom();renderRoomPanel();applyTheme();save()}
function paintSwatches(attr,cur,inputId,label){return `<div class="swatches">${WALL_PAINTS.map(([n,c])=>`<button class="sw" style="background:${c}" ${attr}="${c}" aria-label="${n}" title="${n}" aria-pressed="${!!cur&&c.toLowerCase()===cur.toLowerCase()}"></button>`).join('')}<label class="sw custom" title="Any colour"><input type="color" id="${inputId}" value="${cur||'#efede7'}" aria-label="${label}"></label></div>`}
// The room's shape: rectangle, a corner cut off at an angle, an L (a rectangle taken out of one corner), or round.
const SHAPE_NAMES=[['rect','Rectangle'],['cut','Cut corner'],['l','L-shape'],['round','Round']],SHAPE_ICONS={"rect": "<rect x=\"4\" y=\"5\" width=\"20\" height=\"16\"/>", "cut": "<path d=\"M4 5h20v10l-6 6H4z\"/>", "l": "<path d=\"M4 5h20v9h-9v7H4z\"/>", "round": "<ellipse cx=\"14\" cy=\"13\" rx=\"10\" ry=\"8\"/>"};
function shapePanelHtml(r,u){const k=shapeKind(r),sh=r.shape||{},corner=sh.corner||'fr';
  const corners=`<div class="seg sm full corner-pick" role="group" aria-label="Which corner">${Object.entries(CORNERS).map(([c,n])=>`<button data-scorner="${c}" aria-pressed="${c===corner}">${n.replace('-',' ').replace(/^./,m=>m.toUpperCase())}</button>`).join('')}</div>`;
  return `<div class="block-title">Shape</div><div class="shape-pick" role="group" aria-label="Room shape">${SHAPE_NAMES.map(([v,n])=>`<button type="button" data-shape="${v}" aria-pressed="${v===k}"><svg viewBox="0 0 28 26" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${SHAPE_ICONS[v]}</svg><span>${n}</span></button>`).join('')}</div>
  ${k==='cut'?`${corners}<div class="fields">${num('r-cut','Cut along each wall',toUnit(sh.size||.8),u)}</div>`
   :k==='l'?`${corners}<div class="fields">${num('r-nw','Cut-out width',toUnit(sh.w||r.w/2),u)}${num('r-nd','Cut-out depth',toUnit(sh.d||r.l/2),u)}</div>`
   :k==='round'?'<p class="muted small" style="margin:0">Width and length are the room’s widest points. The curved wall is made of straight sections about 90 cm long, so a door or window fits on one.</p>':''}`}
function paintPanelHtml(r,u){if(paintTarget!=='all'&&!wallByKey(r,paintTarget))paintTarget='all';const cur=paintNow(r),two=!!cur.lower,own=Object.keys(r.paints||{}).filter(k=>wallByKey(r,k)&&r.paints[k]&&isHex(r.paints[k].wall));
  const wallsList=ks=>{const n=ks.map(k=>wallName(k,r));return n.length<2?n[0]:n.slice(0,-1).join(', ')+' and '+n[n.length-1]};
  const note=paintTarget==='all'?(own.length?`<small class="muted">The ${wallsList(own)} wall${own.length>1?'s have their':' has its'} own paint.</small>`:'')
    :own.includes(paintTarget)?`<div class="paint-note"><small class="muted">The ${wallName(paintTarget,r)} wall has its own paint.</small><button class="btn sm" data-act="paint-reset">Paint it like the others</button></div>`
    :`<small class="muted">Pick a colour to paint only the ${wallName(paintTarget,r)} wall.</small>`;
  const where=r.decor!=='none'?`<small class="muted">The colours meet at the ${r.decor==='board-batten'?'top rail':'chair rail'}.</small>`:`<div class="fields">${num('r-split','Colours meet at',toUnit(r.split||1),u)}</div>`;
  return `${shapeKind(r)==='rect'?`<div class="seg sm paint-target" role="group" aria-label="Which walls to paint: all, or one wall on its own">${[['all','All'],['n','Back'],['s','Front'],['w','Left'],['e','Right']].map(([k,n])=>`<button data-ptarget="${k}" aria-pressed="${k===paintTarget}">${n}${k!=='all'&&own.includes(k)?' •':''}</button>`).join('')}</div>`
    :`<label class="field wide" for="paintSel"><span>Which walls</span><select id="paintSel" class="paint-target"><option value="all"${paintTarget==='all'?' selected':''}>All walls</option>${wallsOf(r).map(w=>`<option value="${w.key}"${w.key===paintTarget?' selected':''}>The ${esc(w.name)} wall${own.includes(w.key)?' (own paint)':''}</option>`).join('')}</select></label>`}
  ${note}
  <div class="seg sm paint-tone" role="group" aria-label="One or two colours"><button data-tone="one" aria-pressed="${!two}">One colour</button><button data-tone="two" aria-pressed="${two}">Top and bottom</button></div>
  ${two?'<small class="paint-sub">Top</small>':''}${paintSwatches('data-wall',cur.wall,'r-wallc','Pick any wall colour')}
  ${two?`<small class="paint-sub">Bottom</small>${paintSwatches('data-lower',cur.lower,'r-lowerc','Pick any colour for the bottom of the wall')}${where}`:''}`}
function renderRoomPanel(){const r=room(),u=unitLabel();
  $('#roomPanel').innerHTML=`<div class="panel-head"><div><div class="eyebrow">The room</div><h3>${esc(r.name)}</h3></div><span class="chip">${areaText(r)}</span></div><p class="muted small" style="margin:0">Tap a piece to edit it, or a wall to paint it.</p>
  <label class="field wide" for="r-name"><span>Name</span><input id="r-name" value="${esc(r.name)}" maxlength="40"></label>
  <div class="fields three">${num('r-w','Width',toUnit(r.w),u)}${num('r-l','Length',toUnit(r.l),u)}${num('r-h','Ceiling',toUnit(r.h),u)}</div>
  ${shapePanelHtml(r,u)}
  <div class="block-title">Wall paint</div>
  ${paintPanelHtml(r,u)}
  <div class="block-title">Wall trim</div>
  <div class="decor">${DECORS.map(([k,n])=>`<button data-decor="${k}" aria-pressed="${k===r.decor}"><svg viewBox="0 0 42 27" fill="none" stroke="currentColor" stroke-width="1.1" aria-hidden="true">${DECOR_ICONS[k]}</svg><span>${esc(n)}</span></button>`).join('')}</div>
  ${r.decor!=='none'?`<div class="fields">${num('r-rail',r.decor==='board-batten'?'Top rail height':'Chair rail height',toUnit(r.rail),u)}</div>`:''}
  <div class="block-title">Trim colour</div>
  <div class="swatches">${TRIMS.map(([n,c])=>`<button class="sw" style="background:${c}" data-trim="${c}" aria-label="${n} trim" title="${n}" aria-pressed="${c.toLowerCase()===r.trim.toLowerCase()}"></button>`).join('')}<label class="sw custom" title="Any colour"><input type="color" id="r-trimc" value="${r.trim}" aria-label="Pick any trim colour"></label></div>
  <label class="check" for="r-crown"><input type="checkbox" id="r-crown" ${r.crown?'checked':''}>Crown moulding along the ceiling</label>
  <div class="block-title">Floor</div>
  <div class="floors">${Object.entries(FLOORS).map(([k,f])=>`<button class="floor" data-floor="${k}" aria-pressed="${k===r.floor}"><i style="background:${f.base}"></i><span>${f.label}</span></button>`).join('')}</div>
  ${floorPatterns(r.floor).length?`<div class="block-title">Pattern</div><div class="floor-patterns" role="group" aria-label="Floor pattern">${floorPatterns(r.floor).map(([k,l])=>`<button class="floor" data-fpattern="${k}" aria-pressed="${k===r.floorPattern}"><span>${l}</span></button>`).join('')}</div>`:''}`}
const CAT_COLLAPSED_KEY='fitwright-catalog-collapsed';let catCollapsed=new Set();
try{const saved=JSON.parse(localStorage.getItem(CAT_COLLAPSED_KEY)||'[]');if(Array.isArray(saved))catCollapsed=new Set(saved.filter(g=>typeof g==='string'))}catch(e){}
function filterCatalog(){const q=$('#catSearch').value.trim().toLowerCase();
  document.querySelectorAll('#catalog .cat-group').forEach(g=>{let any=false;g.querySelectorAll('.cat,.tv-size').forEach(b=>{const k=b.dataset.add,c=FIT_CATALOGUE[k]||CATALOG[k],hit=!q||(c.label+' '+k+(k==='tv'?' television screen':'')).toLowerCase().includes(q);b.hidden=!hit;any=any||hit});g.hidden=!any;
    const open=!!q||!catCollapsed.has(g.dataset.catgroup);g.querySelector('.cat-toggle').setAttribute('aria-expanded',String(open));g.querySelector('.cat-body').hidden=!open})}
function renderCatalog(){const icons=ICONS;
  const html=FIT_GROUPS.map(([g,list],n)=>{
    const body=list.map(k=>{const c=FIT_CATALOGUE[k],ic=icons[FIT_ICON[k]]||icons.sofa;
      return '<button class="cat" data-add="'+k+'"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true">'+ic+'</svg><span><b>'+esc(c.label)+'</b><small data-dims="'+k+'"></small></span></button>'}).join('');
    const extra=g==='TV'?tvCatalogHtml():'';
    return '<div class="cat-group" data-catgroup="'+g+'"><button class="cat-toggle" type="button" aria-expanded="true" aria-controls="cat-body-'+n+'"><span class="block-title">'+g+'</span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button><div class="cat-body" id="cat-body-'+n+'">'+extra+'<div class="cat-grid">'+body+'</div></div></div>'}).join('');
  $('#catalog').innerHTML=html;renderCatalogDims();filterCatalog()}
function rugCatalogHtml(){return `<div class="rug-sizes" role="group" aria-label="Add a rug sized to the room"><button class="tv-size" data-add="rug" data-roomrug="0.3" title="A rug that fills the room, leaving 30 cm of floor around it"><b>Room-size rug</b><small>30 cm border</small></button><button class="tv-size" data-add="rug" data-roomrug="0" title="A rug that covers the whole floor"><b>Wall to wall</b><small>whole floor</small></button></div>`}
function bedCatalogHtml(){return `<div class="bed-sizes" role="group" aria-label="Add a bed by mattress size">${BED_SIZES.map(([k,l])=>{const b=bedSpec(k);return `<button class="tv-size" data-add="${b.type}" data-bedsize="${k}" title="Add a ${l} bed" aria-label="${l}"><b>${b.short}</b><small data-bedw="${k}"></small></button>`}).join('')}</div>
  <small class="muted">Mattress sizes (US). The bed frame is set a little bigger.</small>`}
function tvCatalogHtml(){return `<div class="seg sm" role="group" aria-label="Where new TVs go"><button data-tvmount="stand" aria-pressed="${tvMountPref==='stand'}">On a stand</button><button data-tvmount="wall" aria-pressed="${tvMountPref==='wall'}">On the wall</button></div>
  <div class="tv-sizes">${TV_SIZES.map(s=>`<button class="tv-size" data-add="tv" data-size="${s}" title="Add a ${s}″ TV"><b>${s}″</b><small data-tvw="${s}"></small></button>`).join('')}</div>
  <small class="muted">Size is the screen diagonal. The number under it is the TV’s width.</small>`}
function renderCatalogDims(){document.querySelectorAll('[data-tvw]').forEach(el=>{const w=tvSpec(+el.dataset.tvw,'stand').w;el.textContent=isIn()?`${toUnit(w)}″`:`${toUnit(w)}cm`});document.querySelectorAll('[data-dims]').forEach(el=>{const c=FIT_CATALOGUE[el.dataset.dims];if(!c)return;if(el.dataset.dims==='tv'){el.textContent=`${c.screen_inches}″`;return}el.textContent=isIn()?`${toUnit(c.w/100)}×${toUnit(c.d/100)} in`:`${c.w}×${c.d} cm`})}
// List names: a wall piece says which wall it's on; two of the same furniture are numbered.
function listLabel(i,items){const base=itemLabel(i);if(isWall(i))return `${base} · ${wallName(i.side)} wall`;
  const same=items.filter(o=>!isWall(o)&&itemLabel(o)===base);return same.length>1?`${base} ${same.indexOf(i)+1}`:base}
function renderItemList(){const r=room(),shown=r.items.filter(i=>!i.opaque);$('#itemCount').textContent=shown.length;
  $('#itemList').innerHTML=shown.length?shown.map(i=>`<li><button data-sel="${i.id}" aria-current="${i.id===selectedId}"><span class="nm">${i.locked?'<span role="img" aria-label="Locked">'+LOCK_ICON+'</span> ':''}${esc(listLabel(i,shown))}</span><span class="mono">${fmt(i.w)} × ${fmt(i.d)}</span>${(warnings[i.id]||[]).length?'<i class="dot" title="Needs attention"></i>':''}</button></li>`).join('')
    :'<li class="muted small">Empty room. Add a piece from the list above.</li>'}
function updateChip(){const r=room(),n=problems.length,b=$('#checksBtn');
  $('#roomChip').textContent=`${fmt(r.w)} × ${fmt(r.l)} · ${areaText(r)}`;
  b.textContent=n?`${n} ${n===1?'thing':'things'} to fix`:'All clear';b.classList.toggle('bad',!!n);b.setAttribute('aria-disabled',String(!n));
  b.title=n?'See what to fix':'No clashes, blocked doors, windows or walkways';
  const tc=$('#tabChecks');if(tc){tc.textContent=n?`${n} to fix`:'All clear';tc.parentElement.classList.toggle('bad',!!n)}
  if(!n)closeChecks();else if(!$('#checks').hidden)renderChecks()}
/* The "to check" list: every piece with a problem, and what the problem is. Picking one selects it and turns the camera to it. */
/* ---------- "Will it fit?" ----------
   One verdict for the selected piece, from the same checks as everything else: it doesn't fit if anything is at the
   'no' level; it fits with trade-offs if anything is a 'trade' (including walkways under 90 cm or a near-ceiling
   height); otherwise it fits. Each reason says what and how much.
   The rules are assessItem in plan-core.js; this passes it the checks and gaps the page already has. */
function fitCtx(){return {warnings,levels,dims,unit:store.unit}}
function assess(it){return assessItem(room(),it,fitCtx())}
// What Find a spot where it fits says after moving a piece (fitSpotText in plan-core.js).
function fitSpotMessage(it,turned){return fitSpotText(room(),it,turned,fitCtx())}
function verdictHtml(it){const a=assess(it),reasons=a.out.slice().sort((x,y)=>(x.lv==='no'?0:1)-(y.lv==='no'?0:1));
  return `<div class="verdict v-${a.v}" role="status"><b>${VERDICT[a.v]}</b>${reasons.map(o=>`<span class="lv-${o.lv}">${esc(o.text)}</span>`).join('')}
    <div class="v-acts">${a.v==='no'?'<button type="button" class="btn sm" data-act="fitspot">Find a spot where it fits</button>':''}${it.link?`<a class="btn sm primary" href="${esc(it.link)}" target="_blank" rel="noopener">Buy it</a>`:''}</div></div>`}
function renderChecks(){const n=problems.length;$('#checksTitle').textContent=`${n} ${n===1?'thing':'things'} to fix`;
  $('#checksList').innerHTML=problems.map(q=>{const it=getItem(q.ids[0]);return it?`<li><button type="button" data-check="${q.ids[0]}" aria-current="${q.ids[0]===selectedId}"><b>${esc(q.text)}</b><span>Show me</span></button></li>`:''}).join('')}
function openChecks(){renderChecks();$('#checks').hidden=false;const b=$('#checksBtn');if(b)b.setAttribute('aria-expanded','true');const f=$('#checksList button');if(f)f.focus()}
function closeChecks(focusBack){const c=$('#checks');if(c.hidden)return;c.hidden=true;const b=$('#checksBtn');if(b){b.setAttribute('aria-expanded','false');if(focusBack)b.focus()}}
function focusItem(it){const f=fp(it),boxes=members(it).map(fp),size=Math.max(it.w,it.d,it.h,.4,Math.max(...boxes.map(b=>b.x1))-Math.min(...boxes.map(b=>b.x0)),Math.max(...boxes.map(b=>b.z1))-Math.min(...boxes.map(b=>b.z0))),c=new T.Vector3((f.x0+f.x1)/2,(f.y0+f.y1)/2,(f.z0+f.z1)/2);
  // In the plan, centring on the piece and zooming in frames it: height changes nothing orthographic, so the zoom does
  // the work, leaving the piece about half the height of the view, as the 3D view's distance does.
  if(view==='plan'){planCam.zoom=clamp(planCam.top/size,1,12);planCam.updateProjectionMatrix();
    tweenTo(new T.Vector3(c.x,planCam.position.y,c.z),new T.Vector3(c.x,0,c.z),650);return}
  if(view==='eye')goView('overview',0);
  let dir;if(isWall(it)){const w=wallByKey(room(),sideOf(it,room()));dir=new T.Vector3(w.nx,.55,w.nz)}
  else{dir=activeCam().position.clone().sub(controls.target);dir.y=0;if(dir.lengthSq()<1e-4)dir.set(0,0,1);dir.normalize();dir.y=.9}
  dir.normalize();tweenTo(c.clone().add(dir.multiplyScalar(Math.max(2.4,size*2.6))),c,650)}
const sideName={n:'back',s:'front',w:'left',e:'right'};
// One panel on the right for whatever is being edited: the selected piece, or the room itself when nothing is selected.
function renderInspector(){const el=$('#inspector'),found=selectedId&&getItem(selectedId),it=found&&!found.opaque?found:null;
  el.hidden=!it;$('#roomPanel').hidden=!!it;
  if(!it){el.innerHTML=`<div class="empty" style="display:flex;flex-direction:column;gap:8px"><div class="eyebrow">Nothing selected</div><h2>Tap a piece to edit it</h2>
    <p>Pick anything in the room to move, resize, turn or recolour it. Blue lines show how much space is left around it.</p></div>
`;return}
  const c=CATALOG[it.type],u=unitLabel();
  const facts=[isWall(it)?`On the ${wallName(it.side)} wall`:'',`${fmt(it.w)} × ${fmt(isWall(it)?it.h:it.d)}`].filter(Boolean).join(' · ');
  const colourName=(FINISHES.find(([,col])=>col.toLowerCase()===String(it.color).toLowerCase())||[])[0];
  el.innerHTML=`<div class="insp-head"><div class="eyebrow">${it.type==='tv'?(it.mount==='wall'?'TV · wall-mounted':'TV · on a stand'):c.group}</div><h2>${esc(itemLabel(it))}</h2><p class="facts">${esc(facts)}</p></div>
  <div class="act-row"><button class="btn" type="button" data-act="lock" aria-pressed="${!!it.locked}">${LOCK_ICON} ${it.locked?'Unlock':'Lock'}</button>${!isWall(it)?'<button class="btn" type="button" data-act="group">Group with…</button>':''}</div>
  ${groupPick?'<p class="muted small" role="status">Tap another piece to group them. Tap empty space or press Esc to cancel.</p>':''}
  ${!isWall(it)&&members(it).length>1?`<p class="muted small">Grouped with ${members(it).length-1} other ${members(it).length===2?'piece':'pieces'}. <button type="button" class="btn sm" data-act="ungroup">Ungroup</button></p>`:''}
  ${isLocked(it)?'<p class="muted small" role="status">Locked. Unlock this piece and any locked group members to move, turn, resize or remove it.</p>':''}
  <div id="warns"></div>
  ${(()=>{const grp=(FIT_GROUPS.find(([,l])=>l.includes(fitTypeOf(it)))||[])[0];const same=grp?FIT_GROUPS.find(([g])=>g===grp)[1]:[];return same.length<2?'':`<label class="field wide type-pick" for="f-type"><span>Change type</span><select id="f-type">${same.map(k=>`<option value="${k}"${k===fitTypeOf(it)?' selected':''}>${esc(FIT_CATALOGUE[k].label)}</option>`).join('')}</select></label>`})()}
  ${it.type==='rug'?`<div class="block-title">Fit to the room</div><div class="rug-borders" role="group" aria-label="Fit the rug to the room">${RUG_BORDERS.map(([b,l])=>`<button class="tv-size" data-rugborder="${b}" aria-pressed="${it.roomRug===b}"><b>${b===0?l:fmt(b)}</b><small>${b===0?'no border':'border'}</small></button>`).join('')}</div>
  <p class="muted small" style="margin:0">${it.roomRug!=null?(it.roomRug===0?'Covers the whole floor, and follows the room if you resize it.':`Fills the room with ${fmt(it.roomRug)} of floor showing around it, and follows the room if you resize it.`):'Size it to the room, with a border of floor showing around it, or wall to wall.'}</p>`:''}
  ${isBed(it)?`<div class="block-title">Bed size</div><div class="bed-sizes" style="margin-top:0">${BED_SIZES.map(([k,l])=>{const b=bedSpec(k);return `<button class="tv-size" data-bedsize="${k}" aria-pressed="${it.bedSize===k}" title="${l}" aria-label="${l}"><b>${b.short}</b><small>${toUnit(b.mw)}×${toUnit(b.ml)}${isIn()?'″':''}</small></button>`}).join('')}</div>
  <p class="muted small" style="margin:0">${bedSpec(it.bedSize)?`${bedSpec(it.bedSize).label} mattress. The frame is set ${fmt(.08)} wider and ${fmt(.15)} longer; change Width and Depth below to match the one you’re looking at.`:'Pick a mattress size, or type the frame’s size below.'}</p>`:''}
  ${it.type==='xmastree'?`<div class="block-title">Tree height</div><div class="tv-sizes tree-heights" role="group" aria-label="Tree height">${[152,183,198,213,229,244,274].map((h,n)=>`<button class="tv-size" data-treeheight="${h}" aria-pressed="${Math.abs(it.h-h/100)<.005}" title="${[5,6,6.5,7,7.5,8,9][n]} ft"><b>${[5,6,6.5,7,7.5,8,9][n]} ft</b><small>${toUnit(h/100)}${isIn()?'″':' cm'}</small></button>`).join('')}</div>
  <div class="block-title">Lights</div><div class="seg full" role="group" aria-label="Lights"><button data-lights="on" aria-pressed="${it.lights!==false}">On</button><button data-lights="off" aria-pressed="${it.lights===false}">Off</button></div>
  <div class="block-title">Decorations</div><div class="tree-decor" role="group" aria-label="Decorations">${[['none','None'],['baubles','Baubles'],['garland','Baubles and garland']].map(([k,l])=>`<button class="tv-size" data-treedecor="${k}" aria-pressed="${(it.decor||'none')===k}">${l}</button>`).join('')}</div>
  ${it.decor?`<div class="block-title">Bauble colour</div><div class="tree-palettes" role="group" aria-label="Bauble colour">${TREE_PALETTES.map(([k,l,cs])=>`<button data-baublecolors="${k}" aria-pressed="${(it.baubleColors||'red-gold')===k}"><span class="tree-swatches" aria-hidden="true">${cs.map(c=>`<i style="--bauble:${c}"></i>`).join('')}</span>${l}</button>`).join('')}</div>`:''}`:''}
  ${it.type==='tv'?`<div class="block-title">Screen size</div><div class="tv-sizes">${TV_SIZES.map(s=>`<button class="tv-size" data-tvsize="${s}" aria-pressed="${s===it.size}" aria-label="${s} inch"><b>${s}″</b></button>`).join('')}</div>
  <div class="block-title">Mounting</div><div class="seg full" role="group" aria-label="Mounting"><button data-mount="stand" aria-pressed="${it.mount!=='wall'}">On a stand</button><button data-mount="wall" aria-pressed="${it.mount==='wall'}">On the wall</button></div>
  <div class="view-note" id="tvview"></div>`:''}
  ${it.type==='sectional'?`<div class="block-title">Style</div><div class="seg full" role="group" aria-label="Sofa style"><button data-sstyle="chaise" aria-pressed="${it.style!=='corner'&&it.style!=='angled'}">With a chaise</button><button data-sstyle="corner" aria-pressed="${it.style==='corner'}" title="Seats along both sides">Corner</button><button data-sstyle="angled" aria-pressed="${it.style==='angled'}">Angled corner</button></div>${it.style==='angled'?'<p class="muted small" style="margin:0">For a sofa listed by section lengths, use the overall width and depth from the listing, or add up the straight sections plus about 0.7 × the angled corner on each side.</p>':''}
  <div class="block-title">${it.style==='corner'||it.style==='angled'?'Long side':'Chaise'}</div><div class="seg full" role="group" aria-label="Which side"><button data-chaise="left" aria-pressed="${it.chaise!=='right'}">On the left</button><button data-chaise="right" aria-pressed="${it.chaise==='right'}">On the right</button></div><p class="muted small" style="margin:0">Left and right as you sit on it.</p>
  <label class="field wide"><span>Reclining seats</span><select id="f-recline">${[['none','None'],['ends','Both ends'],['left','Left end'],['right','Right end']].map(([k,l])=>`<option value="${k}"${(it.recline||'none')===k?' selected':''}>${l}</option>`).join('')}</select></label>
  ${it.recline?`<div class="fields">${num('f-reclineDepth','Footrest reaches',toUnit(sectRecline(it).depth),u)}${num('f-wallGap','Room behind to recline',toUnit(sectRecline(it).gap),u)}</div><p class="muted small" style="margin:0">Use the listing's reclined depth minus its upright depth, and its wall clearance.</p>`:''}`:''}
  ${it.type==='door'?`<div class="block-title">Opens as</div><div class="seg full door-styles" role="group" aria-label="How the door opens">${[['hinged','Hinged'],['double','Double'],['sliding','Sliding'],['bifold','Bifold closet']].map(([k,l])=>`<button data-dstyle="${k}" aria-pressed="${(it.style||'hinged')===k}">${l}</button>`).join('')}</div>
  ${!it.style||it.style==='double'?`<div class="block-title">Swings</div><div class="seg full" role="group" aria-label="Which way the door swings"><button data-dswing="in" aria-pressed="${it.swing!=='out'}">Into the room</button><button data-dswing="out" aria-pressed="${it.swing==='out'}">Out of the room</button></div>`:''}
  ${!it.style?`<div class="block-title">Hinges</div><div class="seg full" role="group" aria-label="Which side the hinges are on"><button data-dhinge="left" aria-pressed="${it.hinge!=='right'}">On the left</button><button data-dhinge="right" aria-pressed="${it.hinge==='right'}">On the right</button></div><p class="muted small" style="margin:0">Left and right as you face the door from inside the room.</p>`:''}
  ${it.style!=='bifold'?`<div class="block-title">Glass</div><div class="seg full door-glass" role="group" aria-label="Glass">${[['none','None'],['panel','Window panel'],['full','Glass']].map(([k,l])=>`<button data-glass="${k}" aria-pressed="${(it.glass||'none')===k}">${l}</button>`).join('')}</div>`:''}`:''}
  ${it.type==='window'||it.type==='door'?`<div class="block-title">Curtains</div><div class="seg full" role="group" aria-label="Curtains"><button data-curtain="none" aria-pressed="${it.curtain!=='open'&&it.curtain!=='closed'}">None</button><button data-curtain="open" aria-pressed="${it.curtain==='open'}">Open</button><button data-curtain="closed" aria-pressed="${it.curtain==='closed'}">Closed</button></div>
  ${it.curtain==='open'||it.curtain==='closed'?`<div class="swatches">${CURTAINS.map(([n,c])=>`<button class="sw" style="background:${c}" data-ccolor="${c}" aria-label="${n} curtains" title="${n}" aria-pressed="${c.toLowerCase()===String(it.curtainColor||'').toLowerCase()}"></button>`).join('')}<label class="sw custom" title="Any colour"><input type="color" id="f-ccolor" value="${it.curtainColor||'#55585b'}" aria-label="Pick any curtain colour"></label></div><p class="muted small" style="margin:0">Floor-length, on a rail 12 cm above the ${it.type==='door'?'door':'window'} and 15 cm past each side. They stand about 25 cm out from the wall.</p>`:''}`:''}
  ${isPerson(it)?`<div class="block-title">Pose</div><div class="seg full" role="group" aria-label="Pose">${POSES.map(([k,l])=>`<button data-pose="${k}" aria-pressed="${(it.pose||'stand')===k}">${l}</button>`).join('')}</div>
  <p class="muted small" style="margin:0">${it.pose==='walk'?'Walks forward and back from where it stands. Turn it to change direction.':it.pose==='sit'?'Sits at a 45 cm seat. Drag it onto a sofa or chair.':'For scale: see how the room feels around a real person.'}</p>
  <div class="block-title">Size</div><div class="fields">${num('f-h','Height',toUnit(it.h),u)}${it.pose==='walk'?num('f-walk','Walks',toUnit(it.walk||1.5),u):''}</div>
  <div class="block-title">Skin</div><div class="swatches">${SKINS.map(([n,col])=>`<button class="sw" style="background:${col}" data-skin="${col}" aria-label="${n} skin" title="${n}" aria-pressed="${col===it.skin}"></button>`).join('')}</div>`:''}
  ${it.type==='recliner'?'<p class="muted small" style="margin:0">The dashed area in front is where the footrests go when it reclines. Most recliners also need 10–30 cm behind them; wall-hugger models need less.</p>':''}
  ${isPerson(it)?'':`<div class="block-title">Size</div><div class="fields">${num('f-w','Width',toUnit(it.w),u)}${num('f-d','Depth',toUnit(it.d),u)}${c.flat?'':num('f-h','Height',toUnit(it.h),u)}${c.noElev?'':num('f-e','Off the floor',toUnit(it.elev||0),u)}${it.type==='sectional'?num('f-md','Main depth',toUnit(sectMain(it)),u)+num('f-cw',it.style==='corner'||it.style==='angled'?'Long side depth':'Chaise width',toUnit(sectChaise(it)),u):''}</div>`}
  ${isWall(it)?`<p class="muted small" style="margin:0">On the ${wallName(it.side)} wall. Drag to slide it along, or toward another wall to move it there.${it.type==='opening'?' Set the height to the ceiling for a fully open wall, or lower it to add a beam above.':''}</p>`
    :`<div class="block-title">Rotate</div><div class="rot"><button class="btn" data-rot="-90" aria-label="Rotate 90° left">↺ 90</button><button class="btn" data-rot="-15" aria-label="Rotate 15° left">−15</button><output id="rotv" class="mono">${Math.round(it.rot)}°</output><button class="btn" data-rot="15" aria-label="Rotate 15° right">+15</button><button class="btn" data-rot="90" aria-label="Rotate 90° right">90 ↻</button></div>`}
  ${c.fixedColor?'':`<div class="block-title">${isPerson(it)?'Clothes':'Colour'}${colourName?` · <span class="cname">${esc(colourName)}</span>`:''}</div><div class="swatches">${FINISHES.map(([n,col])=>`<button class="sw" style="background:${col}" data-color="${col}" aria-label="${n}" title="${n}" aria-pressed="${col.toLowerCase()===String(it.color).toLowerCase()}"></button>`).join('')}<label class="sw custom" title="Any colour"><input type="color" id="f-color" value="${it.color}" aria-label="Pick any colour"></label></div>`}
  ${it.type==='opening'||isPerson(it)?'':`<div class="block-title">The product</div>
  <label class="field wide" for="f-name"><span>Name</span><input id="f-name" maxlength="60" value="${esc(it.name||'')}" placeholder="${esc(CATALOG[it.type].label)}"></label>`}
  <div class="block-title">Space around it</div><div id="gaps"></div>
  <div class="act-row"><button class="btn" data-act="dup">Duplicate</button><button class="btn danger" data-act="del">Remove</button></div>`;
  if(isLocked(it))el.querySelectorAll('input[type=number],#f-type,#f-recline,[data-rot],[data-tvsize],[data-treeheight],[data-mount],[data-rugborder],[data-bedsize],[data-dstyle],[data-sstyle],[data-chaise]').forEach(f=>f.disabled=true);
  updateClearance()}
function updateClearance(){const g=$('#gaps');if(!g)return;const it=getItem(selectedId);if(!it)return;
  const target=d=>d.to==='wall'?'wall':esc(d.to.charAt(0).toLowerCase()+d.to.slice(1)),line=(l,v)=>`<li><span>${l}</span><span class="mono">${v}</span></li>`;
  const extra=dims.filter(d=>d.to==='floor'||d.to==='centre').map(d=>line(d.to==='floor'?'Bottom edge off the floor':'Screen centre off the floor',fmt(d.gap))).join('');
  if(isWall(it))g.innerHTML=`<ul class="gaps">${dims.filter(d=>d.to==='corner').map(d=>line(`To the ${d.wall} wall`,fmt(d.gap))).join('')}${extra}</ul>`;
  else{const cell=dir=>{const d=dims.find(x=>x.dir===dir);return `<span class="sg sg-${dir}">${d?(d.gap<.01?`<b>touching</b><small>${target(d)}</small>`:`<b>${fmt(d.gap)}</b><small>to the ${target(d)}</small>`):'<b>–</b>'}</span>`};
    g.innerHTML=`<div class="space" role="img" aria-label="${esc(['back','left','right','front'].map(dir=>{const d=dims.find(x=>x.dir===dir);return d?`${dir}: ${d.gap<.01?'touching':fmt(d.gap)} to the ${d.to==='wall'?'wall':d.to}`:''}).filter(Boolean).join('; '))}">${cell('back')}${cell('left')}<span class="sg-piece">${esc(itemLabel(it))}</span>${cell('right')}${cell('front')}</div><p class="muted small space-key">As seen on the floor plan, with the back wall at the top.</p>${extra?`<ul class="gaps">${extra}</ul>`:''}`}
  const w=warnings[selectedId]||[];$('#warns').innerHTML=isPerson(it)?'':!isWall(it)?verdictHtml(it):w.length?`<div class="warn"><b>${w.length===1?'1 thing':w.length+' things'} to fix</b>${w.map(esc).map(s=>`<span>${s}</span>`).join('')}</div>`:'';
  const rv=$('#rotv');if(rv)rv.textContent=Math.round(it.rot)+'°';
  const tvv=$('#tvview');if(tvv&&it.type==='tv'){const [a,b]=tvRange(it.size||55);let near=null;
    room().items.filter(o=>!o.opaque&&/^(sofa|loveseat|armchair|sectional|recliner|bed1|bed2)$/.test(o.type)).forEach(s=>{const q=s.type==='sectional'?(s.style==='angled'?localRect(s,-sectSide(s)*sectAngled(s).cut/2,-s.d/2+sectMain(s)/2,(s.w-sectAngled(s).cut)/2,sectMain(s)/2):parts(s)[0]):null,sx=q?(q.x0+q.x1)/2:s.x,sz=q?(q.z0+q.z1)/2:s.z,vx=it.x-sx,vz=it.z-sz,d=Math.hypot(vx,vz),f=s.rot*DEG;
      if(d<.01||(Math.sin(f)*vx+Math.cos(f)*vz)/d<.7)return;if(!near||d<near.d)near={s,d}}); // only seats that face the TV
    let h=`<span class="muted">Best watched from ${fmt(a)} to ${fmt(b)} away.</span>`;
    if(near){const fit=TV_SIZES.filter(s=>{const r=tvRange(s);return near.d>=r[0]&&near.d<=r[1]}),bad=near.d<a||near.d>b;
      h+=`<span>The ${esc(lbl(near.s))} is ${fmt(near.d)} away <span class="pill${bad?' bad':''}">${near.d<a?'Too close':near.d>b?'Too far':'Good distance'}</span></span>`;
      if(fit.length)h+=`<span class="muted">Sizes that suit that seat: ${fit.map(s=>s+'″').join(', ')}</span>`}
    tvv.innerHTML=h}}
function renderUnits(){document.querySelectorAll('[data-unit]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.unit===store.unit)));if(typeof renderCatalogDims==='function')renderCatalogDims();$('#snapBtn').textContent=`Snap to ${isIn()?'2″':'5 cm'}`}
function renderWalls(){invalidate();document.querySelectorAll('[data-walls]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.walls===wallMode)));$('#snapBtn').setAttribute('aria-pressed',String(snapOn))}
function rebuildAll(){delConfirm=false;refitRoomRugs(room());buildRoom();syncItems();framePlan();computeDims();renderTabs();renderRoomPanel();renderItemList();renderInspector();updateChip();updateUndo();renderUnits();applyTheme();save()}
// A short message at the bottom of the room. With an action (usually Undo) it stays longer and carries a button.
let toastT;function toast(m,action,ms){const t=$('#toast');t.textContent=m;
  if(action){const b=document.createElement('button');b.type='button';b.className='t-act';b.textContent=action.label;b.addEventListener('click',()=>{t.hidden=true;action.fn()});t.appendChild(b)}
  t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,ms||(action?5000:2600))}
const UNDO={label:'Undo',fn:()=>undo()};
// Pieces of a type this page doesn't know are kept in the file as they are, so say so rather than dropping them quietly.


/* ---------- actions ---------- */
function afterItemChange(){syncItems();computeDims();updateClearance();renderItemList();updateChip();refreshSelColor();save()}
function addItem(fitType,extra){const type=FIT_TO_DEC[fitType],r=room(),c=CATALOG[type];if(!type||!c)return;checkpoint();const n=r.items.filter(i=>i.type===type).length,wall=!!(c.wall||(extra&&extra.mount==='wall'));
  let it;
  if(fitType==='tv'){const size=(extra&&extra.size)||FIT_CATALOGUE.tv.screen_inches,mount=(extra&&extra.mount)||tvMountPref;it=makeFitItem('tv',(n%4)*.25-.35,(n%3)*.2-.2,0,{size,mount})||mk('tv',(n%4)*.25-.35,(n%3)*.2-.2,0,{size,mount})}
  else if(fitType==='bed_double'||fitType==='bed_king'||fitType==='rug'||fitType==='sectional'||fitType==='tv_stand'||fitType==='bookshelf'||fitType==='crib')it=makeFitItem(fitType,(n%4)*.25-.35,(n%3)*.2-.2,0,extra||null)||mk(type,0,0,0,extra||null);
  else{it=makeFitItem(fitType,(n%4)*.25-.35,(n%3)*.2-.2,0,extra||null)||mk(type,0,0,0,extra||null)}
  if(!it)return;it.fitType=fitType;let con=null;
  if(type==='tv'&&!wall){con=r.items.find(o=>o.type==='console'&&!r.items.some(t=>t.type==='tv'&&t.mount!=='wall'&&Math.hypot(t.x-o.x,t.z-o.z)<.3))||null;
    if(con){it.x=con.x;it.z=con.z;it.rot=con.rot;it.elev=(con.elev||0)+con.h}else it.elev=0}
  if(wall)wallSpot(it);else if(!con&&type!=='rug')freeSpot(it);clampItem(it);r.items.push(it);syncItems();select(it.id);updateChip();save();if(view!=='plan')focusItem(it);
  toast(type==='tv'?`Added a ${it.size}″ TV ${wall?'on the back wall':con?'on the TV console':'on the floor'}. Drag it into place.`:type==='rug'&&it.roomRug!=null?`Added a ${lbl(it)}: ${fmt(it.w)} × ${fmt(it.d)}${it.roomRug?`, with ${fmt(it.roomRug)} of floor around it`:''}. It follows the room if you resize it.`:`Added ${lbl(it)}. Drag it into place.`,UNDO)}
// A free spot for a new piece: the clear floor nearest the middle of the room, so it never lands inside other furniture,
// keeping door swings and openings clear (findFloorSpot in plan-core.js). If the floor is full, it goes where it overlaps
// least. A door, window or wall piece gets a free stretch of wall instead (findWallSpot).
function freeSpot(it){return findFloorSpot(room(),it)}
function wallSpot(it){findWallSpot(room(),it)}
// Swap a piece for another of the same group (an ottoman for a coffee table, a door for a window). It keeps its place
// and turn, and takes the new piece's usual size and finish; settings that only made sense for the old piece go.
function changeType(it,fitType){if(isLocked(it)){lockedHint(it);return}const type=FIT_TO_DEC[fitType];if(!type||!CATALOG[type]||type===it.type)return;checkpoint();const from=itemLabel(it);
  let next=makeFitItem(fitType,it.x,it.z,isWall(it)?it.rot:it.rot,null);if(!next)next=mk(type,it.x,it.z,it.rot);next.id=it.id;if(it.group&&!isWall(next))next.group=it.group;
  if(fitType==='tv'){next.size=it.size||55;next.mount=it.mount||tvMountPref;next.elev=it.elev||0}
  const r=room(),i=r.items.indexOf(it);if(i<0)return;r.items[i]=next;clampItem(next);afterItemChange();renderInspector();
  toast(`Changed the ${from.toLowerCase()} to ${/^[A-Z][a-z]/.test(itemLabel(next))?itemLabel(next).toLowerCase():itemLabel(next)}`,UNDO)}
function setTv(it,size,mount){const was=it.mount||'stand',centre=(it.elev||0)+it.h/2;Object.assign(it,{size,mount},tvSpec(size,mount));
  if(mount==='wall'){delete it.group;it.elev=was==='wall'?Math.max(0,Math.round((centre-it.h/2)*100)/100):wallTvElev(it.h)}
  else{clampItem(it);let top=0;room().items.forEach(o=>{if(o.opaque||o===it||isWall(o)||o.type==='rug'||o.type==='tv')return;const f=fp(o);if(it.x>f.x0&&it.x<f.x1&&it.z>f.z0&&it.z<f.z1)top=Math.max(top,f.y1)});it.elev=top}
  clampItem(it);afterItemChange();renderInspector()}
function rotate(deg){const it=getItem(selectedId);if(!it||isWall(it)||SHARED)return;if(isLocked(it)){lockedHint(it);return}checkpoint();if(!turnTogether(room(),it,deg)){toast('Not enough room to turn the group here. Move it away from the wall first.');return}afterItemChange()}
function duplicate(){const it=getItem(selectedId);if(!it||SHARED)return;checkpoint();const all=members(it),gid=all.length>1?uid():null,copies=all.map(o=>{const c=Object.assign({},o,{id:uid()});delete c.locked;delete c.group;if(gid)c.group=gid;return c});room().items.push(...copies);moveTogether(room(),copies[0],.3,.3);syncItems();select(copies[all.indexOf(it)].id);updateChip();save();toast(gid?`Duplicated the group (${copies.length} pieces). The copies are unlocked.`:'Duplicated. The copy is unlocked.',UNDO)}
function removeSel(){const it=getItem(selectedId);if(!it||SHARED)return;if(isLocked(it)){toast('Unlock it first to remove it');return}const all=members(it);checkpoint();room().items=room().items.filter(i=>!all.includes(i));selectedId=null;syncItems();select(null);updateChip();save();toast(all.length>1?`Removed the group (${all.length} pieces)`:`Removed the ${lbl(it)}`,UNDO)}

$('#roomPanel').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const r=room();
  if(b.dataset.ptarget){paintTarget=b.dataset.ptarget;renderRoomPanel()}
  else if(b.dataset.shape){const k=b.dataset.shape;if(k===shapeKind(r))return;checkpoint();r.shape=k==='rect'?null:Object.assign({kind:k,corner:(r.shape&&r.shape.corner)||'fr'},k==='cut'?{size:.8}:k==='l'?{w:Math.round(r.w/2*10)/10,d:Math.round(r.l/2*10)/10}:{});paintTarget='all';rebuildAll()}
  else if(b.dataset.scorner){if(!r.shape||r.shape.corner===b.dataset.scorner)return;checkpoint();r.shape.corner=b.dataset.scorner;rebuildAll()}
  else if(b.dataset.wall)setPaint({wall:b.dataset.wall})
  else if(b.dataset.lower)setPaint({lower:b.dataset.lower})
  else if(b.dataset.tone){const cur=paintNow(r);if((b.dataset.tone==='two')===!!cur.lower)return;setPaint({lower:b.dataset.tone==='two'?'#'+shade(cur.wall,-.18).getHexString():null})}
  else if(b.dataset.act==='paint-reset'){checkpoint();delete r.paints[paintTarget];buildRoom();renderRoomPanel();applyTheme();save()}
  else if(b.dataset.floor){checkpoint();r.floor=b.dataset.floor;r.floorPattern=floorPattern(r.floor,r.floorPattern);buildRoom();renderRoomPanel();applyTheme();save()}
  else if(b.dataset.fpattern){if(SHARED||b.dataset.fpattern===r.floorPattern)return;checkpoint();r.floorPattern=floorPattern(r.floor,b.dataset.fpattern);buildRoom();renderRoomPanel();save()}
  else if(b.dataset.decor){if(b.dataset.decor===r.decor)return;checkpoint();const k=b.dataset.decor;
    if(k==='board-batten'&&Math.abs(r.rail-.9)<.005)r.rail=1.2;else if(r.decor==='board-batten'&&Math.abs(r.rail-1.2)<.005)r.rail=.9;
    r.decor=k;buildWalls();renderRoomPanel();save()}
  else if(b.dataset.trim){checkpoint();r.trim=b.dataset.trim;buildWalls();renderRoomPanel();save()}});

$('#roomPanel').addEventListener('change',e=>{const r=room(),t=e.target;
  if(t.id==='r-name'){checkpoint();r.name=t.value.trim()||'My room';renderTabs();save();return}
  if(t.id==='paintSel'){paintTarget=t.value;renderRoomPanel();return}
  if(t.id==='r-wallc'){setPaint({wall:t.value});return}
  if(t.id==='r-lowerc'){setPaint({lower:t.value});return}
  if(t.id==='r-split'){const v=parseFloat(t.value);if(!isFinite(v)){t.value=toUnit(r.split||1);return}checkpoint();r.split=clamp(fromUnit(v),.3,r.h-.3);t.value=toUnit(r.split);buildWalls();save();return}
  if(t.id==='r-trimc'){checkpoint();r.trim=t.value;buildWalls();renderRoomPanel();save();return}
  if(t.id==='r-crown'){checkpoint();r.crown=t.checked;buildWalls();save();return}
  if((t.id==='r-cut'||t.id==='r-nw'||t.id==='r-nd')&&r.shape){const v=parseFloat(t.value);if(!isFinite(v)||v<=0){renderRoomPanel();return}checkpoint();r.shape[{'r-cut':'size','r-nw':'w','r-nd':'d'}[t.id]]=fromUnit(v);rebuildAll();return}
  if(t.id==='r-rail'){const v=parseFloat(t.value);if(!isFinite(v)){t.value=toUnit(r.rail);return}checkpoint();r.rail=clamp(fromUnit(v),.3,r.h-.3);t.value=toUnit(r.rail);buildWalls();save();return}
  const map={'r-w':'w','r-l':'l','r-h':'h'};if(map[t.id]){const v=parseFloat(t.value);if(!isFinite(v)){t.value=toUnit(r[map[t.id]]);return}
    checkpoint();r[map[t.id]]=clamp(fromUnit(v),map[t.id]==='h'?2:1,map[t.id]==='h'?6:30);rebuildAll();goView(view,400)}});
$('#catSearch').addEventListener('input',filterCatalog);
$('#catalog').addEventListener('click',e=>{const toggle=e.target.closest('.cat-toggle');if(toggle){if($('#catSearch').value.trim())return;const g=toggle.closest('.cat-group').dataset.catgroup;catCollapsed.has(g)?catCollapsed.delete(g):catCollapsed.add(g);try{localStorage.setItem(CAT_COLLAPSED_KEY,JSON.stringify([...catCollapsed]))}catch(e){}filterCatalog();return}const m=e.target.closest('[data-tvmount]');
  if(m){tvMountPref=m.dataset.tvmount;document.querySelectorAll('[data-tvmount]').forEach(x=>x.setAttribute('aria-pressed',String(x===m)));return}
  const b=e.target.closest('[data-add]');if(!b)return;addItem(b.dataset.add,b.dataset.size?{size:+b.dataset.size,mount:tvMountPref}:null)});
$('#itemList').addEventListener('click',e=>{const b=e.target.closest('[data-sel]');if(!b)return;if(pickSelection(b.dataset.sel,e.shiftKey))return;const it=getItem(b.dataset.sel);if(it)focusItem(it)});
$('#checksBtn').addEventListener('click',()=>{if(!problems.length)return;$('#checks').hidden?openChecks():closeChecks()});
$('#checksClose').addEventListener('click',()=>closeChecks(true));
$('#checksList').addEventListener('click',e=>{const b=e.target.closest('[data-check]');if(!b)return;const it=getItem(b.dataset.check);if(!it)return;closeChecks();select(it.id);focusItem(it)});
document.addEventListener('pointerdown',e=>{const c=$('#checks');if(!c.hidden&&!c.contains(e.target)&&!e.target.closest('#checksBtn'))closeChecks()});
$('#inspector').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled||SHARED)return;const it=getItem(selectedId);if(!it)return;
  if(isLocked(it)&&b.matches('[data-rot],[data-tvsize],[data-treeheight],[data-rugborder],[data-bedsize],[data-mount],[data-dstyle],[data-sstyle],[data-chaise],[data-act=fitspot]')){lockedHint(it);return}
  if(b.dataset.act==='lock'){toggleLock(it);return}
  if(b.dataset.act==='group'){groupPick=it.id;const text=`Tap another piece to group it with “${itemLabel(it)}”. Esc to cancel`;showHint(text);renderInspector();if(phone.matches)setSheet('piece','peek');toast(text,null,6000);return}
  if(b.dataset.act==='ungroup'){checkpoint();members(it).forEach(o=>delete o.group);afterItemChange();renderInspector();toast('Ungrouped. Each piece now moves on its own.',UNDO);return}
  if(b.dataset.rot)rotate(+b.dataset.rot);
  else if(b.dataset.treeheight&&it.type==='xmastree'){checkpoint();it.h=+b.dataset.treeheight/100;it.w=it.d=Math.round(it.h*.6*100)/100;clampItem(it);afterItemChange();renderInspector();toast(`Tree height set to ${fmt(it.h)}`,UNDO)}
  else if(b.dataset.lights&&it.type==='xmastree'){checkpoint();it.lights=b.dataset.lights!=='off';afterItemChange();renderInspector()}
  else if(b.dataset.treedecor&&it.type==='xmastree'){if((it.decor||'none')===b.dataset.treedecor)return;checkpoint();if(b.dataset.treedecor==='none')delete it.decor;else it.decor=b.dataset.treedecor;afterItemChange();renderInspector()}
  else if(b.dataset.baublecolors&&it.type==='xmastree'){if((it.baubleColors||'red-gold')===b.dataset.baublecolors)return;checkpoint();if(b.dataset.baublecolors==='red-gold')delete it.baubleColors;else it.baubleColors=b.dataset.baublecolors;afterItemChange();renderInspector()}
  else if(b.dataset.tvsize){if(+b.dataset.tvsize===it.size)return;checkpoint();setTv(it,+b.dataset.tvsize,it.mount||'stand')}
  else if(b.dataset.rugborder!=null&&it.type==='rug'){if(SHARED)return;const bd=+b.dataset.rugborder;checkpoint();Object.assign(it,roomRugSpec(room(),bd));it.roomRug=bd;clampItem(it);placeMesh(it);afterItemChange();renderInspector();
    toast(bd===0?`The rug now covers the whole floor: ${fmt(it.w)} × ${fmt(it.d)}`:`The rug now fills the room with a ${fmt(bd)} border: ${fmt(it.w)} × ${fmt(it.d)}`,UNDO)}
  else if(b.dataset.bedsize){const bs=bedSpec(b.dataset.bedsize);if(SHARED||!bs||(it.bedSize===bs.key&&it.type===bs.type))return;checkpoint();
    if(it.type!==bs.type){it.type=bs.type;it.h=CATALOG[bs.type].h}Object.assign(it,{bedSize:bs.key,w:bs.w,d:bs.d});clampItem(it);afterItemChange();renderInspector();
    toast(`Now a ${bs.label} bed: the frame is ${fmt(bs.w)} × ${fmt(bs.d)}`,UNDO)}
  else if(b.dataset.mount){if(b.dataset.mount===(it.mount||'stand'))return;checkpoint();setTv(it,it.size||55,b.dataset.mount);toast(b.dataset.mount==='wall'?'Mounted on the nearest wall':'Standing on the furniture below it')}
  else if(b.dataset.act==='fitspot'){if(members(it).length>1){toast('Ungroup these pieces before finding a spot for one piece');return}checkpoint();const spot=freeSpot(it);clampItem(it);placeMesh(it);afterItemChange();computeDims();updateClearance();focusItem(it);toast(fitSpotMessage(it,spot.turned),UNDO)}
  else if(b.dataset.dswing){const v=b.dataset.dswing==='out'?'out':undefined;if(v===it.swing)return;checkpoint();it.swing=v;afterItemChange();renderInspector()}
  else if(b.dataset.dhinge){const v=b.dataset.dhinge==='right'?'right':undefined;if(v===it.hinge)return;checkpoint();it.hinge=v;afterItemChange();renderInspector()}
  else if(b.dataset.dstyle){const v=b.dataset.dstyle==='hinged'?undefined:b.dataset.dstyle;if(v===it.style)return;checkpoint();if(Math.abs(it.w-.85)<.001&&(v==='sliding'||v==='double'))it.w=v==='sliding'?1.8:1.5;it.style=v;if(v)delete it.hinge;if(v==='sliding'||v==='bifold')delete it.swing;afterItemChange();buildWalls();renderInspector()}
  else if(b.dataset.glass){const v=b.dataset.glass==='none'?undefined:b.dataset.glass;if(v===it.glass)return;checkpoint();it.glass=v;afterItemChange();renderInspector()}
  else if(b.dataset.curtain){const v=b.dataset.curtain==='none'?undefined:b.dataset.curtain;if(v===it.curtain)return;checkpoint();it.curtain=v;if(v&&!it.curtainColor)it.curtainColor='#55585b';afterItemChange();renderInspector()}
  else if(b.dataset.ccolor){checkpoint();it.curtainColor=b.dataset.ccolor;afterItemChange();renderInspector()}
  else if(b.dataset.pose){if(b.dataset.pose===(it.pose||'stand'))return;checkpoint();it.pose=b.dataset.pose;if(it.pose==='walk'&&!it.walk)it.walk=1.5;afterItemChange();renderInspector()}
  else if(b.dataset.skin){checkpoint();it.skin=b.dataset.skin;afterItemChange();document.querySelectorAll('#inspector [data-skin]').forEach(s=>s.setAttribute('aria-pressed',String(s===b)))}
  else if(b.dataset.sstyle){if(b.dataset.sstyle===(it.style||'chaise'))return;checkpoint();it.style=b.dataset.sstyle;afterItemChange();renderInspector()}
  else if(b.dataset.chaise){if(b.dataset.chaise===(it.chaise||'left'))return;checkpoint();it.chaise=b.dataset.chaise;afterItemChange();renderInspector()}
  else if(b.dataset.color){checkpoint();it.color=b.dataset.color;afterItemChange();document.querySelectorAll('#inspector [data-color]').forEach(s=>s.setAttribute('aria-pressed',String(s===b)))}
  else if(b.dataset.act==='dup')duplicate();else if(b.dataset.act==='del')removeSel()});
$('#inspector').addEventListener('change',e=>{const it=getItem(selectedId),t=e.target;if(!it||SHARED)return;if(isLocked(it)&&(t.type==='number'||t.id==='f-type'||t.id==='f-recline')){lockedHint(it);renderInspector();return}
  if(t.id==='f-type'){changeType(it,t.value);return}
  if(t.id==='f-recline'){const v=t.value==='none'?undefined:t.value;if(v===it.recline)return;checkpoint();if(v)it.recline=v;else delete it.recline;afterItemChange();renderInspector();return}
  if(t.id==='f-reclineDepth'||t.id==='f-wallGap'){const k=t.id.slice(2),v=parseFloat(t.value),was=sectRecline(it)[k==='wallGap'?'gap':'depth'];if(!isFinite(v)){t.value=toUnit(was);return}const next=clamp(fromUnit(v),k==='wallGap'?0:.3,k==='wallGap'?.8:1);if(Math.abs(next-was)<1e-8){t.value=toUnit(was);return}checkpoint();it[k]=next;afterItemChange();renderInspector();return}
  if(t.id==='f-name'){const v=t.value.trim().slice(0,60),was=it.name||'';if(v===was)return;checkpoint();if(v)it.name=v;else delete it.name;afterItemChange();renderInspector();return}
  if(t.id==='f-color'){checkpoint();it.color=t.value;afterItemChange();return}
  if(t.id==='f-ccolor'){checkpoint();it.curtainColor=t.value;afterItemChange();renderInspector();return}
  if(t.id==='f-walk'){const v=parseFloat(t.value);if(!isFinite(v)||v<=0){t.value=toUnit(it.walk||1.5);return}checkpoint();it.walk=clamp(fromUnit(v),.3,12);afterItemChange();t.value=toUnit(it.walk);return}
  if(t.id==='f-h'&&isPerson(it)){const v=parseFloat(t.value);if(!isFinite(v)||v<=0){t.value=toUnit(it.h);return}checkpoint();it.h=clamp(fromUnit(v),.5,2.4);Object.assign(it,personSize(it.h));clampItem(it);afterItemChange();t.value=toUnit(it.h);return}
  const map={'f-w':'w','f-d':'d','f-h':'h','f-e':'elev','f-md':'md','f-cw':'cw'},k=map[t.id];if(!k)return;const v=parseFloat(t.value);
  if(!isFinite(v)||v<0||(k!=='elev'&&v===0)){t.value=toUnit(it[k]||0);return}
  checkpoint();if(isBed(it)&&(k==='w'||k==='d'))delete it.bedSize;if(it.type==='rug'&&(k==='w'||k==='d'))delete it.roomRug;it[k]=Math.min(fromUnit(v),k==='elev'?room().h:Math.max(room().w,room().l,room().h));clampItem(it);
  // Every piece placed from the same list item is that one product, so it takes the same size.
  // A piece in another room keeps its place; only pieces in this room are kept inside its walls here.

  afterItemChange();t.value=toUnit(it[k]||0)});
$('#undoBtn').addEventListener('click',undo);$('#redoBtn').addEventListener('click',redo);
document.querySelectorAll('[data-unit]').forEach(b=>b.addEventListener('click',()=>{store.unit=b.dataset.unit;buildRoom();applyTheme();computeDims();renderUnits();renderRoomPanel();renderCatalogDims();renderItemList();renderInspector();updateChip();save()}));
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>goView(b.dataset.view)));
document.querySelectorAll('[data-walls]').forEach(b=>b.addEventListener('click',()=>{wallMode=b.dataset.walls;renderWalls();closeMenus()}));
$('#snapBtn').addEventListener('click',()=>{snapOn=!snapOn;renderWalls();closeMenus();toast(snapOn?'Snapping on':'Snapping off. Pieces move freely')});

document.addEventListener('keydown',e=>{const mod=e.metaKey||e.ctrlKey;

  if(e.key==='Escape'&&groupPick){cancelGroup();return}
  if(e.key==='Escape'&&photo){exitPhoto();return}
  if(e.key==='Escape'&&!$('#checks').hidden){closeChecks(true);return}
  if(e.key==='Escape'&&anyMenuOpen()){closeMenus();return}
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||document.querySelector('dialog[open]'))return;
  if(SHARED){if(e.key==='Escape')select(null);return}
  if(mod&&(e.key.toLowerCase()==='y'||(e.shiftKey&&e.key.toLowerCase()==='z'))){e.preventDefault();redo();return}
  if(mod&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return}
  if(e.key==='Escape'&&phone.matches&&document.body.dataset.sheet&&!selectedId){setSheet('');return}
  const it=getItem(selectedId);if(!it)return;
  if(mod&&e.key.toLowerCase()==='d'){e.preventDefault();duplicate();return}
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeSel();return}
  if(e.key==='Escape'){select(null);return}
  if(e.key==='r'||e.key==='R'){rotate(e.shiftKey?-90:90);return}
  const st=(e.shiftKey?5:1)*(isIn()?.0254:.01),mv={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key];
  if(mv){e.preventDefault();if(isLocked(it)){lockedHint(it);return}checkpoint();moveTogether(room(),it,...mv);afterItemChange()}});

// Drop-down menus: the walls menu. One open at a time; a click outside, Escape or choosing an item closes it.
const MENUS=[['#wallsBtn','#wallsMenu']].filter(([b,m])=>$(b)&&$(m)).map(([b,m])=>({b:$(b),m:$(m)}));
function closeMenus(){MENUS.forEach(({b,m})=>{m.hidden=true;b.setAttribute('aria-expanded','false')})}
const anyMenuOpen=()=>MENUS.some(({m})=>!m.hidden);
MENUS.forEach(({b,m})=>b.addEventListener('click',()=>{const open=m.hidden;closeMenus();if(open){m.hidden=false;b.setAttribute('aria-expanded','true');const f=m.querySelector('button:not([disabled]):not([hidden])');if(f)f.focus()}}));
document.addEventListener('pointerdown',e=>{if(anyMenuOpen()&&!e.target.closest('.menu-wrap'))closeMenus()});
const closeMenu=closeMenus;
/* ---------- photo mode ----------
   Renders the current view with a path tracer (three-gpu-pathtracer, loaded on first use): real bounced light, soft
   shadows and reflections. It refines with every pass; moving the camera restarts it, and editing the room ends it. */
let photo=null;
function onSceneChange(){if(photo&&!photo.starting)exitPhoto()}
async function enterPhoto(){if(photo){exitPhoto();return}
  select(null);photo={starting:true};$('#stage').classList.add('photo');$('#photoBtn').setAttribute('aria-pressed','true');
  $('#photoBar').hidden=false;$('#photoMsg').textContent='Preparing the photo…';$('#photoSave').disabled=true;
  busyStart('photo',['Preparing the photo…','Tracing light…','Rendering…','Thinking…'],0);
  let mod;try{mod=await import('three-gpu-pathtracer')}catch(e){console.error(e);busyEnd('photo');exitPhoto();toast('Couldn’t load the photo renderer. Check the internet connection and try again.');return}
  if(!photo){busyEnd('photo');return}
  await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));if(!photo){busyEnd('photo');return}
  const hidden=[];scene.traverse(o=>{if(o.visible&&(o.userData.photoHide||o.isLine||o.isPoints||o.isSprite))hidden.push(o)});if(shellGroup)hidden.push(shellGroup);hidden.forEach(o=>o.visible=false);
  const r=room(),c=activeCam().position;let ceiling=null;
  if(c.y<r.h-.05&&insideRoom(r,c.x,c.z)){ceiling=outlineSlab(grownOutline(r,.12),.05,mat('#f4f4f1',{roughness:.9}),r.h);scene.add(ceiling)}
  const env=new mod.GradientEquirectTexture(128);env.topColor.set('#dfe7ee');env.bottomColor.set('#6d6559');env.exponent=1.5;env.update();
  const saved={environment:scene.environment,intensity:scene.environmentIntensity};scene.environment=env;scene.environmentIntensity=1;
  Object.assign(photo,{hidden,ceiling,env,saved});
  try{const pt=new mod.WebGLPathTracer(renderer);pt.tiles.set(2,2);pt.filterGlossyFactor=.5;pt.minSamples=1;pt.renderDelay=0;pt.fadeDuration=300;
    // Photo mode traces whatever the view shows: the perspective camera, or the flat plan camera from the floor plan.
    pt.setScene(scene,activeCam());Object.assign(photo,{pt,starting:false});busyEnd('photo')}
  catch(e){console.error(e);busyEnd('photo');photo.starting=false;exitPhoto();toast('This device can’t render photos. It needs WebGL 2 with float textures.')}}
function exitPhoto(){busyEnd('photo');const p=photo;photo=null;$('#stage').classList.remove('photo');$('#photoBtn').setAttribute('aria-pressed','false');$('#photoBar').hidden=true;
  if(p){if(p.pt)p.pt.dispose();(p.hidden||[]).forEach(o=>o.visible=true);
    if(p.ceiling){scene.remove(p.ceiling);p.ceiling.geometry.dispose();p.ceiling.material.dispose()}
    if(p.saved){scene.environment=p.saved.environment;scene.environmentIntensity=p.saved.intensity}if(p.env)p.env.dispose()}
  wallSig='';invalidate(true)}
function photoFrame(moving){if(!photo)return false;if(!photo.pt)return true;
  if(moving)photo.pt.updateCamera();photo.pt.renderSample();
  const raw=photo.pt.samples,n=Math.floor(raw),key=n<1?'p'+Math.floor(raw*10):n;if(key!==photo.n){photo.n=key;$('#photoSave').disabled=n<1;
    $('#photoMsg').textContent=n<1?`Rendering the first pass… ${Math.round(raw*100)}%`:`Photo · ${n} pass${n===1?'':'es'} so far. It gets cleaner the longer you wait; moving the camera starts again.`}
  if(photo.save){photo.save=false;canvas.toBlob(b=>{if(!b){toast('Couldn’t capture the image. Try again.');return}
    const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=`${room().name.replace(/[^\w\- ]+/g,'').trim()||'Room'} photo.png`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);toast('Image saved')},'image/png')}
  return true}
$('#photoBtn').addEventListener('click',enterPhoto);$('#photoDone').addEventListener('click',exitPhoto);$('#photoSave').addEventListener('click',()=>{if(photo)photo.save=true});

$('#tabbar').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b)return;const t=b.dataset.tab,cur=document.body.dataset.sheet;closeMenus();
  if(t==='add')setSheet(cur==='add'?'':'add');
  else if(t==='room'){if(selectedId)select(null);setSheet(cur==='room'?'':'room')}
  else if(t==='list'){if(selectedId)select(null);setSheet(cur==='list'?'':'list')}
  else if(t==='checks'){setSheet('');if(problems.length)$('#checks').hidden?openChecks():closeChecks();else toast('All clear: nothing blocks a door, window or walkway')}
  else if(t==='chat')setSheet(cur==='chat'?'':'chat','full')});

// Phones: the grabber follows the finger. Let go above the middle for the tall sheet, below it for the short one, or
// near the bottom to close it. A tap (or Enter on the keyboard) switches between short and tall; × closes.
function closeSheet(){if(document.body.dataset.sheet==='piece'&&selectedId)select(null);else setSheet('')}
let grab=null,grabUp=0;
document.addEventListener('pointerdown',e=>{const g=e.target.closest('[data-grab]');if(!g||!phone.matches)return;const sh=g.parentElement;
  grab={sh,id:e.pointerId,y:e.clientY,h:sh.getBoundingClientRect().height,moved:false};try{g.setPointerCapture(e.pointerId)}catch(_){}});
document.addEventListener('pointermove',e=>{if(!grab||e.pointerId!==grab.id)return;const dy=e.clientY-grab.y;if(!grab.moved&&Math.abs(dy)<6)return;
  grab.moved=true;grab.sh.classList.add('dragging');grab.sh.style.height=Math.max(40,grab.h-dy)+'px';e.preventDefault()},{passive:false});
function endGrab(e){if(!grab||e.pointerId!==grab.id)return;const g=grab;grab=null;g.sh.classList.remove('dragging');g.sh.style.height='';if(e.type==='pointerup')grabUp=performance.now();
  if(!g.moved){if(e.type==='pointerup')document.body.dataset.detent=document.body.dataset.detent==='full'?'peek':'full';return}
  const h=g.h-(e.clientY-g.y),vh=innerHeight;if(h<vh*.2)closeSheet();else document.body.dataset.detent=h>vh*.55?'full':'peek'}
document.addEventListener('pointerup',endGrab);document.addEventListener('pointercancel',endGrab);
// Keyboard (and anything without pointer events) still switches heights with a click; a pointer tap was handled above.
document.addEventListener('click',e=>{const c=e.target.closest('[data-sheet-close]');if(c){closeSheet();return}
  const g=e.target.closest('[data-grab]');if(!g)return;if(performance.now()-grabUp<600)return; // the click that follows a handled tap or drag
  document.body.dataset.detent=document.body.dataset.detent==='full'?'peek':'full'});
document.addEventListener('focusin',e=>{const t=e.target;if(!phone.matches||!t.matches('input,select,textarea')||!t.closest('aside'))return;
  if(document.body.dataset.detent!=='full')document.body.dataset.detent='full';setTimeout(()=>t.scrollIntoView({block:'center',behavior:'smooth'}),300)});
const topBar=document.querySelector('header.top');new ResizeObserver(()=>document.documentElement.style.setProperty('--top-h',topBar.offsetHeight+'px')).observe(topBar);
/* ---------- boot ---------- */
renderCatalog();renderWalls();rebuildAll();resize();goView('overview',0);requestAnimationFrame(loop);
window.__fitwrightPlanner={
  getRoom:()=>toFit(),
  setRoom(fit){checkpoint();store.rooms[0]=fromFit(normalizeRoom(fit));store.current=0;selectedId=null;rebuildAll();goView(view,0);save()},
  onRoomChange(fn){onRoomChange=fn},
  select(id){if(getItem(id))select(id);else select(null)},
  rebuildAll(){rebuildAll()},
  addFitItem(type,extra){addItem(type,extra)},
  toDec(){return room()},
  get selectedId(){return selectedId},
};
})();

