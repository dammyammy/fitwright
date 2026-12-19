// Conversion between Fitwright's room format (geometry.js: cm from the back-left corner, catalogue types)
// and the 3D planner's room format (plan-core.js: metres from the room centre, planner types).
// Pure ES module: no DOM, no three.js, so node tests can exercise the round trip.
import { CATALOG_SPECS, makeItem, cm, along, wallByKey, settleRoom } from '../../plan-core.js';
import { normalizeRoom, CATALOGUE as FIT_CATALOGUE } from '../../geometry.js';
export { FIT_CATALOGUE };
import { FLOORS, LEGACY_FLOORS, DECOR_KEYS, floorPattern } from './palettes.js';

export const uid=()=>'i'+Math.random().toString(36).slice(2,10);

// One row per Fitwright catalogue type: [fit type, planner type, catalogue icon].
export const FIT_TYPE_ROWS=[['sofa','sofa','sofa'],['loveseat','loveseat','loveseat'],['armchair','armchair','armchair'],['sectional','sectional','sectional'],['chair','chair','chair'],['coffee','coffee','coffee'],['side_table','side','side'],['tv_stand','console','console'],['tv','tv','tv'],['dining_table','dining','dining'],['dining_chair','chair','chair'],['desk','desk','desk'],['bed_double','bed2','bed2'],['bed_king','bed2','bed2'],['wardrobe','wardrobe','wardrobe'],['dresser','dresser','dresser'],['bookshelf','shelf','shelf'],['rug','rug','rug'],['plant','plant','plant'],['floor_lamp','lamp','lamp'],['ottoman','ottoman','ottoman'],['crib','bed1','bed1']];
export const FIT_TO_DEC=Object.fromEntries(FIT_TYPE_ROWS.map(([f,d])=>[f,d]));
export const DEC_TO_FIT=Object.fromEntries(FIT_TYPE_ROWS.map(([f,d])=>[d,f]));
export const FIT_GROUPS=[['Seating',['sofa','loveseat','armchair','sectional','chair','dining_chair']],['Tables',['coffee','side_table','dining_table','desk','ottoman']],['Storage',['tv_stand','wardrobe','dresser','bookshelf']],['Bedroom',['bed_double','bed_king','crib']],['Decor',['rug','plant','floor_lamp']],['TV',['tv']]];
export const FIT_ICON=Object.fromEntries(FIT_TYPE_ROWS.map(([f,,i])=>[f,i]));

export const WALL_TO_SIDE={north:'n',south:'s',west:'w',east:'e'};
export const SIDE_TO_WALL={n:'north',s:'south',w:'west',e:'east'};

export function mk(type,x,z,rot,extra){return makeItem(type,x,z,rot,extra,uid)}

export const roomDefaults=r=>{Object.assign(r,{shape:r.shape&&['cut','l','round'].includes(r.shape.kind)?r.shape:null,lower:/^#[0-9a-f]{6}$/i.test(r.lower||'')?r.lower:null,split:r.split||1,paints:r.paints&&typeof r.paints==='object'?r.paints:{},trim:r.trim||'#f4f4f1',decor:DECOR_KEYS.includes(r.decor)?r.decor:'none',rail:r.rail||.9,crown:!!r.crown,floor:FLOORS[r.floor]?r.floor:(LEGACY_FLOORS[r.floor]||'pale-oak')});r.floorPattern=floorPattern(r.floor,r.floorPattern);return r}

export function fitTypeOf(it){if(it.fitType&&FIT_CATALOGUE[it.fitType])return it.fitType;if(it.type==='bed2')return it.w>=1.8?'bed_king':'bed_double';if(it.type==='bed1')return 'crib';if(it.type==='chair')return 'dining_chair';return DEC_TO_FIT[it.type]||null}

export function makeFitItem(fitType,x,z,rot,extra,defaultMount='stand'){const type=FIT_TO_DEC[fitType],c=FIT_CATALOGUE[fitType];if(!type||!c||!CATALOG_SPECS[type])return null;
  const ex=Object.assign({},extra||{});
  if(fitType==='tv')Object.assign(ex,{size:ex.size||c.screen_inches,mount:ex.mount||defaultMount});
  else Object.assign(ex,{w:c.w/100,d:c.d/100,h:c.h/100,color:ex.color||c.color});
  const it=mk(type,x,z,rot,ex);it.fitType=fitType;return it}

export function fromFit(fit){
  const W=fit.width/100,L=fit.depth/100,H=fit.height/100;
  const r={id:'fit',name:'My room',w:W,l:L,h:H,wall:'#e9e2d3',floor:'pale-oak',trim:'#f4f4f1',decor:'none',rail:.9,crown:false,floorPattern:null,items:[]};
  roomDefaults(r);
  const decItems=[];
  for(const f of fit.items){
    const type=FIT_TO_DEC[f.type];if(!type||!CATALOG_SPECS[type])continue;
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

export function toFit(r){
  const W=r.w,L=r.l,H=r.h;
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
