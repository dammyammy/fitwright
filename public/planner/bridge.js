// Conversion between Fitwright's room format (geometry.js: cm from the back-left corner, catalogue types)
// and the 3D planner's room format (plan-core.js: metres from the room centre, planner types).
// Pure ES module: no DOM, no three.js, so node tests can exercise the round trip.
import { CATALOG_SPECS, makeItem, cm, along, wallByKey, settleRoom } from '../../plan-core.js';
import { normalizeRoom, CATALOGUE as FIT_CATALOGUE } from '../../geometry.js';
export { FIT_CATALOGUE };
import { FLOORS, LEGACY_FLOORS, DECOR_KEYS, floorPattern } from './palettes.js';

export const uid=()=>'i'+Math.random().toString(36).slice(2,10);

// One row per Fitwright catalogue type: [fit type, planner type, catalogue icon].
export const FIT_TYPE_ROWS=[
  ['sofa','sofa','sofa'],['loveseat','loveseat','loveseat'],['armchair','armchair','armchair'],['sectional','sectional','sectional'],
  ['recliner','recliner','recliner'],['chair','chair','chair'],['dining_chair','chair','chair'],
  ['coffee','coffee','coffee'],['side_table','side','side'],['dining_table','dining','dining'],['desk','desk','desk'],['ottoman','ottoman','ottoman'],
  ['end_table','endtable','endtable'],['sofa_table','sofatable','sofatable'],['nightstand','nightstand','nightstand'],
  ['tv_stand','console','console'],['tv','tv','tv'],['fireplace','fireplace','fireplace'],
  ['wardrobe','wardrobe','wardrobe'],['dresser','dresser','dresser'],['bookshelf','shelf','shelf'],
  ['counter','counter','counter'],['sink_unit','sink','sink'],['cooker','range','range'],['fridge','fridge','fridge'],['dishwasher','dishwasher','dishwasher'],
  ['wall_cabinet','wallcab','wallcab'],['island','island','island'],['stool','stool','stool'],
  ['bed_double','bed2','bed2'],['bed_king','bed2','bed2'],['single_bed','bed1','bed1'],['crib','bed1','bed1'],
  ['soundbar','soundbar','soundbar'],['speaker','speaker','speaker'],['subwoofer','subwoofer','subwoofer'],['tower_speaker','tower','tower'],['bookshelf_speaker','bookshelf','bookshelf'],
  ['table_lamp','tablelamp','tablelamp'],['floor_lamp','lamp','lamp'],['wall_art','art','art'],
  ['rug','rug','rug'],['plant','plant','plant'],['christmas_tree','xmastree','xmastree'],['wreath','wreath','wreath'],['gifts','gifts','gifts'],
  ['window','window','window'],['opening','opening','opening'],
  ['man','man','man'],['woman','woman','woman'],
];
export const FIT_TO_DEC=Object.fromEntries(FIT_TYPE_ROWS.map(([f,d])=>[f,d]));
export const DEC_TO_FIT=Object.fromEntries(FIT_TYPE_ROWS.map(([f,d])=>[d,f]));
export const FIT_GROUPS=[
  ['Seating',['sofa','loveseat','armchair','sectional','recliner','chair','dining_chair','stool']],
  ['Tables',['coffee','side_table','end_table','sofa_table','dining_table','desk','ottoman','nightstand']],
  ['Storage',['tv_stand','fireplace','wardrobe','dresser','bookshelf']],
  ['Kitchen',['counter','sink_unit','cooker','fridge','dishwasher','wall_cabinet','island']],
  ['Bedroom',['bed_double','bed_king','single_bed','crib']],
  ['TV & sound',['tv','soundbar','speaker','subwoofer','tower_speaker','bookshelf_speaker']],
  ['Decor',['rug','plant','floor_lamp','table_lamp','wall_art','christmas_tree','wreath','gifts']],
  ['Doors & windows',['window','opening']],
  ['People',['man','woman']],
];
export const FIT_ICON=Object.fromEntries(FIT_TYPE_ROWS.map(([f,,i])=>[f,i]));

export const WALL_TO_SIDE={north:'n',south:'s',west:'w',east:'e'};
export const SIDE_TO_WALL={n:'north',s:'south',w:'west',e:'east'};

export function mk(type,x,z,rot,extra){return makeItem(type,x,z,rot,extra,uid)}

export const roomDefaults=r=>{Object.assign(r,{shape:r.shape&&['cut','l','round'].includes(r.shape.kind)?r.shape:null,lower:/^#[0-9a-f]{6}$/i.test(r.lower||'')?r.lower:null,split:r.split||1,paints:r.paints&&typeof r.paints==='object'?r.paints:{},trim:r.trim||'#f4f4f1',decor:DECOR_KEYS.includes(r.decor)?r.decor:'none',rail:r.rail||.9,crown:!!r.crown,floor:FLOORS[r.floor]?r.floor:(LEGACY_FLOORS[r.floor]||'pale-oak')});r.floorPattern=floorPattern(r.floor,r.floorPattern);return r}

export function fitTypeOf(it){if(it.fitType&&FIT_CATALOGUE[it.fitType])return it.fitType;if(it.type==='bed2')return it.w>=1.8?'bed_king':'bed_double';if(it.type==='bed1')return it.w>=1.2?'crib':'single_bed';if(it.type==='chair')return 'dining_chair';return DEC_TO_FIT[it.type]||null}

export function makeFitItem(fitType,x,z,rot,extra,defaultMount='stand'){const type=FIT_TO_DEC[fitType],c=FIT_CATALOGUE[fitType];if(!type||!c||!CATALOG_SPECS[type])return null;
  const ex=Object.assign({},extra||{});
  if(fitType==='tv')Object.assign(ex,{size:ex.size||c.screen_inches,mount:ex.mount||defaultMount});
  else Object.assign(ex,{w:c.w/100,d:c.d/100,h:c.h/100,color:ex.color||c.color});
  const it=mk(type,x,z,rot,ex);it.fitType=fitType;return it}

// Planner items the fit format cannot name (a chair with a custom fit type, a table, an opaque helper).
// They survive an AI edit by id: fromFitPreserving copies them from the room the user had.
const isPlannerOnly=it=>!!CATALOG_SPECS[it.type]&&!fitTypeOf(it);

// Fit shape (cm) → planner shape (metres). normalizeRoom already validated the fit shape.
const shapeFromFit=s=>{if(!s||typeof s!=='object')return null;
  if(s.kind==='cut')return {kind:'cut',corner:s.corner||'fr',size:s.size/100};
  if(s.kind==='l')return {kind:'l',corner:s.corner||'fr',w:s.notchWidth/100,d:s.notchDepth/100};
  if(s.kind==='round'||s.kind==='oval')return {kind:'round'};
  return null};
// Planner shape (metres) → fit shape (cm); normalizeRoom on the way out rounds and clamps it.
const shapeToFit=s=>{if(!s||typeof s!=='object')return null;
  if(s.kind==='cut')return {kind:'cut',corner:s.corner||'fr',size:Math.round(s.size*100)};
  if(s.kind==='l')return {kind:'l',corner:s.corner||'fr',notchWidth:Math.round(s.w*100),notchDepth:Math.round(s.d*100)};
  if(s.kind==='round')return {kind:'round'};
  return null};

// Compass side of a planner wall from its inward normal (shaped rooms key walls k0…, not n/e/s/w).
function sideOfWall(w){
  if(!w)return 's';
  if(w.nz>.7)return 'n';if(w.nz<-.7)return 's';if(w.nx>.7)return 'w';if(w.nx<-.7)return 'e';
  const a=Math.abs(w.nx),b=Math.abs(w.nz);
  return a>b?(w.nx>0?'w':'e'):(w.nz>0?'n':'s');
}
// A wall item's position in the planner: flat against its wall, centred on (x, y) from the fit format.
function wallSpot(f,W,L){
  const side=WALL_TO_SIDE[f.wall]||'s';
  const wallLen=(side==='n'||side==='s')?W:L;
  if(side==='n')return {side,x:f.x/100-W/2,z:-L/2,rot:0};
  if(side==='e')return {side,x:W/2,z:f.y/100-L/2,rot:90};
  if(side==='s')return {side,x:f.x/100-W/2,z:L/2,rot:180};
  return {side,x:-W/2,z:f.y/100-L/2,rot:270};
}

export function fromFit(fit){
  const W=fit.width/100,L=fit.depth/100,H=fit.height/100;
  const r={id:'fit',name:'My room',w:W,l:L,h:H,wall:'#e9e2d3',floor:'pale-oak',trim:'#f4f4f1',decor:'none',rail:.9,crown:false,floorPattern:null,items:[]};
  roomDefaults(r);
  const shape=shapeFromFit(fit.shape);
  if(shape)r.shape=shape;
  const decItems=[];
  for(const f of fit.items){
    const type=FIT_TO_DEC[f.type];if(!type||!CATALOG_SPECS[type])continue;
    const cat=CATALOG_SPECS[type];
    const extra=f.type==='tv'?{size:f.screen_inches||55,mount:'stand'}:{w:f.w/100,d:f.d/100,h:f.h/100,color:f.color};
    let it;
    if(cat.wall){
      const pos=wallSpot(f,W,L);
      it=mk(type,pos.x,pos.z,pos.rot,extra);
      it.side=pos.side;it.rot=pos.rot;
      if(f.elev!=null)it.elev=Math.min(Math.max(0,H-it.h),f.elev/100);
    }else{
      const x=f.x/100-W/2,z=f.y/100-L/2,rot=f.rotation||0;
      if(f.type==='tv'){it=mk('tv',x,z,rot,{size:f.screen_inches||55,mount:'stand'});it.elev=0}
      else it=mk(type,x,z,rot,extra);
      if(f.elev!=null&&cat.elev)it.elev=Math.min(Math.max(0,H-it.h),f.elev/100);
    }
    it.id=f.id;it.fitType=f.type;if(f.name)it.name=f.name;
    if(f.locked===true)it.locked=true;
    if(typeof f.group==='string'&&f.group.trim())it.group=f.group.trim();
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

/**
 * Run the AI's room change without losing what the planner can do and chat cannot.
 * `current` is the planner room before the edit: its paints, trim, decor, floor, shape, and any planner-only
 * pieces (or pieces the AI did not name) are kept; the AI's items win where both name the same id.
 */
export function fromFitPreserving(fit,current){
  const next=fromFit(fit);
  if(!current||typeof current!=='object')return next;
  for(const k of ['name','wall','lower','split','paints','trim','decor','rail','crown','floor','floorPattern'])
    if(current[k]!==undefined)next[k]=structuredClone(current[k]);
  if(!fit.shape&&current.shape)next.shape=structuredClone(current.shape);
  const aiIds=new Set(next.items.map(i=>i.id));
  const doorId=next.items.find(i=>i.type==='door')?.id;
  for(const it of current.items||[]){
    if(aiIds.has(it.id))continue;
    if(!CATALOG_SPECS[it.type]&&!it.opaque)continue;
    // The planner door comes from fit.door; a planner-only door item would duplicate it.
    if(it.type==='door'&&doorId!==undefined)continue;
    if(it.opaque||isPlannerOnly(it))next.items.push(structuredClone(it));
  }
  settleRoom(next);
  return next;
}

export function toFit(r){
  const W=r.w,L=r.l,H=r.h;
  const items=[];let doorItem=null;
  for(const it of r.items){if(it.opaque)continue;if(it.type==='door'){doorItem=it;continue}const t=fitTypeOf(it);if(!t)continue;
    const out={id:it.id,type:t};
    if(it.name)out.name=it.name;
    if(it.locked===true)out.locked=true;
    if(typeof it.group==='string'&&it.group.trim())out.group=it.group.trim();
    if(CATALOG_SPECS[it.type].wall){
      const w=wallByKey(r,it.side||'s'),side=sideOfWall(w);
      const al=w?along(w,it.x,it.z):0;
      const wallLen=(side==='n'||side==='s')?W:L;
      const centre=(side==='s'||side==='w')?wallLen-al:al;
      out.wall=SIDE_TO_WALL[side]||'south';
      if(side==='n'||side==='s'){out.x=cm(centre);out.y=0}
      else{out.x=0;out.y=cm(centre)}
      out.rotation=Math.round(((it.rot%360)+360)%360);
      if(CATALOG_SPECS[it.type].elev!=null||(it.elev||0)>0)out.elev=cm(it.elev||0);
    }else{
      out.x=cm(it.x+W/2);out.y=cm(it.z+L/2);out.rotation=Math.round(((it.rot%360)+360)%360);
      if(CATALOG_SPECS[it.type].elev!=null||(it.elev||0)>=40)out.elev=cm(it.elev||0);
    }
    if(t==='tv')out.screen_inches=Math.round(it.size||55);
    else{out.w=cm(it.w);out.d=cm(it.d);out.h=cm(it.h)}
    items.push(out);
  }
  let door={wall:'south',offset:40,width:85,swing:'in',hinge:'low'};
  if(doorItem){
    const dw=wallByKey(r,doorItem.side||'s'),side=sideOfWall(dw),wall=SIDE_TO_WALL[side]||'south',wallLen=(side==='n'||side==='s')?W:L;
    const al=dw?along(dw,doorItem.x,doorItem.z):0;
    const centre=(side==='s'||side==='w')?wallLen-al:al;
    const width=cm(doorItem.w),offset=cm(centre-doorItem.w/2);
    const hinge=(side==='n'||side==='e')?(doorItem.hinge==='right'?'high':'low'):(doorItem.hinge==='left'?'high':'low');
    door={wall,offset,width,swing:doorItem.swing==='out'?'out':'in',hinge};
  }
  const shape=shapeToFit(r.shape);
  return normalizeRoom({width:cm(W),depth:cm(L),height:cm(H),door,shape,items});
}
