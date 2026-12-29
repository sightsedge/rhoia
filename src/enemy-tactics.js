import {enemyType,loadout,weaponAction} from './enemy-types.js';
import {CLASS,INSTINCT,hostile,relationship} from './combatants.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=n=>Math.max(0,Math.min(1,n));
const projected=(a,t)=>({x:a.x+(a.vx||0)*t,z:a.z+(a.vz||0)*t});

// The grid is rebuilt after player movement and impulses. A local query
// returns actors, never positions cached across an attack boundary.
export class Neighbours {
 constructor(){this.cells=new Map();}
 rebuild(units,player){
  const size=this.size=INSTINCT.cellSize;
  for(const cell of this.cells.values())cell.length=0;
  for(const unit of units){
   if(unit.hp<=0)continue;
   this.insert(unit,size);
  }
  if(player)this.insert(player,size);
 }
 insert(unit,size){
  const key=Math.floor(unit.x/size)+65536*Math.floor(unit.z/size);
  let cell=this.cells.get(key);
  if(!cell)this.cells.set(key,cell=[]);
  cell.push(unit);
 }
 around(unit,radius,out=[]){
  out.length=0;
  const {x,z}=unit,s=this.size;
  for(let j=Math.floor((z-radius)/s);j<=Math.floor((z+radius)/s);j++)
   for(let i=Math.floor((x-radius)/s);i<=Math.floor((x+radius)/s);i++){
    const cell=this.cells.get(i+65536*j);
    if(cell)for(const a of cell)if(unit!==a&&!(a.hp<=0)&&(x-a.x)**2+(z-a.z)**2<=radius*radius)out.push(a);
   }
  return out;
 }
}

export const SPACE={padding:1.5,anticipation:.32,lanePrediction:.22};
export function personalDistance(a,b){
 const left=enemyType(a),right=enemyType(b);
 return left.radius+right.radius+SPACE.padding+Math.max(left.spacing||0,right.spacing||0);
}
export function separation(e,others){
 let x=0,z=0;
 const future=projected(e,SPACE.anticipation);
 for(const o of others){
  if(o===e||o.hp<=0||hostile(e,o))continue;
  const r=personalDistance(e,o),other=projected(o,SPACE.anticipation),now=gap(e,o),ahead=gap(future,other);
  if(Math.min(now,ahead)>=r)continue;
  const predict=ahead<now-.08&&ahead>.08,dx=predict?future.x-other.x:e.x-o.x,dz=predict?future.z-other.z:e.z-o.z,d=Math.hypot(dx,dz);
  const f=(1-Math.min(now,ahead)/r)*2.25;
  x+=(d>1e-5?dx/d:e.id<o.id?-1:1)*f;z+=(d>1e-5?dz/d:0)*f;
 }
 return {x,z};
}
export function attackLane(e,p,others,predict=true){
 const dx=p.x-e.x,dz=p.z-e.z,length=dx*dx+dz*dz;
 if(length<1e-6)return false;
 for(const o of others){
  if(o===e||o===p||o.hp<=0||o.physics?.points||hostile(e,o))continue;
  const r=enemyType(o).radius+.13;
  for(let i=0;i<=(predict?1:0);i++){
   const x=o.x-e.x+(o.vx||0)*i*SPACE.lanePrediction,z=o.z-e.z+(o.vz||0)*i*SPACE.lanePrediction;
   const t=(x*dx+z*dz)/length;
   if(t>0&&t<1&&(x-dx*t)**2+(z-dz*t)**2<r*r)return false;
  }
 }
 return true;
}

// Events store the observed point. They cannot disclose where an unseen
// opponent has moved since then. Each observer consumes a cue at most once.
export function signal(combat,source,kind){
 const events=combat.observations;
 events.push({id:++combat.eventId,time:combat.clock,source,x:source.x,z:source.z,kind});
 if(events.length>INSTINCT.maxEvents)events.shift();
}
export function perceive(e,nearby,scene,elapsed){
 const {player,witness,visible,events,time}=scene;
 const vulnerable=o=>o===player?scene.exposed:o.stagger>0||o.mode==='recovery'||o.mode==='focus';
 let allies=0,officers=0,active=0,closest=null,foe=null,best=Infinity;
 for(const o of nearby){
  if(o.hp<=0||o.physics?.points)continue;
  const d=gap(e,o),relation=relationship(e,o);
  if(d<=INSTINCT.fearRadius&&o.mode==='windup')active++;
  if(relation==='allied'){
   if(d<=INSTINCT.fearRadius){
    allies++;
    if(o.classification&&o.classification!==CLASS.infantry&&visible(e,o))officers++;
    if(!closest||d<gap(e,closest))closest=o;
   }
   continue;
  }
  if(relation!=='hostile')continue;
  // Prefer a visible opening within a short step. A distant interruption
  // should not pull soldiers off an opponent already within reach.
  const exposed=d<=loadout(e).regular.reach+1&&vulnerable(o)&&visible(e,o);
  const score=d-(o===e.opponent ? .65 : 0)-(o===e.order?.target?INSTINCT.sight:0)-(exposed?1.15:0);
  if(score<best){foe=o;best=score;}
 }
 const line=foe&&visible(e,foe);
 // A silhouette behind cover may guide an approach, never a precise shot
 // or a reaction to an unseen vulnerability.
 const overwhelming=witness&&hostile(e,player)&&nearby.includes(player)&&visible(e,player);
 let shock=0;
 for(const cue of events){
  if(cue.id<=(e.seenEvent||0))continue;
  e.seenEvent=cue.id;
  // A collapsing manifestation is visible from beyond the usual retreat distance.
  const radius=cue.kind==='collapse'?INSTINCT.collapseRadius:INSTINCT.fearRadius;
  if(cue.source===e||time-cue.time>INSTINCT.eventLifetime||gap(e,cue)>radius||!visible(e,cue))continue;
  if(cue.kind==='casualty')shock+=hostile(e,cue.source)?-.08:.36;
  if(cue.kind==='burst')shock+=hostile(e,cue.source) ? .32 : -.08;
  if(cue.kind==='collapse'&&!hostile(e,cue.source))shock+=.25;
  if(cue.kind==='collapse'&&hostile(e,cue.source)){
   shock-=.85;e.opportunity=time+2.25;
  }
 }
 const exposed=(line&&vulnerable(foe))||(e.opportunity||0)>time;
 const danger=(overwhelming?1.35:0)+(!allies ? .08 : 0)+Math.min(.18,active*.055);
 const relief=INSTINCT.decay+officers*.15+(exposed ? .65 : 0);
 const courage=clamp(e.courage??.5);
 e.fear=clamp((e.fear||0)+(Math.max(0,shock)+elapsed*danger)*(1.4-courage)
  +Math.min(0,shock)-elapsed*relief);
 return {foe,closest,line,exposed,overwhelming};
}

// Optional external orders supply intent or a destination only. The local
// controller still owns collisions, reach, commitment, and weapon timing.
export function decide(e,nearby,scene,elapsed){
 const {foe,closest,line,exposed,overwhelming}=perceive(e,nearby,scene,elapsed);
 e.opponent=foe;
 const order=e.order,kit=loadout(e);
 if(order?.point&&['rout','regroup','withdraw','retreat','reposition'].includes(order.intent))
  return {intent:order.intent,goal:order.point};
 const d=foe?gap(e,foe):Infinity;
 const reach=e.v?4.25:weaponAction(e,d).reach;
 if(order?.intent==='station'&&!overwhelming&&e.fear<INSTINCT.caution){
  const offset=gap(e,order.point);
  if(!foe||offset>order.leash||d>reach)
   return {intent:'advance',goal:order.point};
 }
 // Never abandon the line to pursue a distant opponent on another flank.
 if(order?.intent==='engage'&&!overwhelming&&(!foe||d>Math.max(4.5,reach)))
  return {intent:'regroup',goal:order.station};
 if(!foe)return closest&&gap(e,closest)>3?{intent:'regroup',goal:closest}:{intent:'observe'};
 const soldier=e.classification===CLASS.infantry;
 if(soldier&&overwhelming){
  if(gap(e,scene.player)<INSTINCT.withdrawDistance)return {intent:'retreat',threat:scene.player};
  if(foe===scene.player)return {intent:'observe'};
 }
 if(soldier&&!exposed&&e.fear>=INSTINCT.panic){
  if(closest&&gap(foe,closest)>d+1)return {intent:'regroup',goal:closest};
  return {intent:d<INSTINCT.withdrawDistance?'retreat':'observe'};
 }
 if(soldier&&!exposed&&e.fear>=INSTINCT.caution&&d<kit.preferred+1.2)return {intent:'withdraw'};
 if(d<kit.min)return {intent:'withdraw'};
 // A hold is local defence. An endowed officer under that order does
 // not start a new exchange from spell range.
 if(order?.intent==='hold'&&d>(e.v?kit.regular.reach:reach))return {intent:'observe'};
 if(!line||!attackLane(e,foe,nearby)){
  // A blocked lane calls for a short side-step, never a reserved slot.
  return {intent:'reposition',side:e.side};
 }
 if(d>reach)return {intent:'approach'};
 if(e.attackCD<=0&&e.reload<=0)return {intent:'attack'};
 if(d<kit.preferred-.4&&kit.min)return {intent:'withdraw'};
 return {intent:d>kit.preferred+.4?'approach':'maintain'};
}
