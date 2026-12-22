import {enemyType} from './enemy-types.js';
import {physicsBusy} from './body-physics.js';
export function preferredDistance(level,e){return enemyType(e).distance[Math.min(5,Math.max(1,level))-1];}
export function standbyDistance(level,e){const d=preferredDistance(level,e);return e?.type==='skirmisher'?Math.max(2.35,d):e?.type==='vanguard'?Math.max(2.55,d+.85):Math.max(2.3,d+.82);}
export function attackSlots(level){return level===5?2:1;}
export function rearPosition(e,p){const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz)||1;return (dx*Math.sin(p.yaw||0)+dz*Math.cos(p.yaw||0))/d<-.25;}
// Reads only observable committed actions, not input or aim.
export function opening(e,p,action,level){
 if(level===5)return true;
 if(level===4)return false;
 if(action?.id==='focus')return true;
 if(action&&['attack','beat','edge','arc'].includes(action.id)){
  if(action.hit&&(!action.connected||action.t>=action.windup+.08))return true;
  if(rearPosition(e,p))return true;
 }
 return level<=2&&rearPosition(e,p)&&(e.wait||0)>2.5;
}
export function flankDirection(e,p){
 const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d;
 const fx=Math.sin(p.yaw||0),fz=Math.cos(p.yaw||0),tx=-uz,tz=ux;
 const score=tx*(-fx)+tz*(-fz),side=Math.abs(score)>.08?Math.sign(score):e.side||1;
 return {x:tx*side,z:tz*side};
}
export function selectAttackers(enemies,p,level,clear,action=null){
 const living=enemies.filter(e=>e.hp>0&&!physicsBusy(e)&&!(e.attackLock>0)),active=living.filter(e=>['commit','windup','parry','counter'].includes(e.mode)&&e.stagger<=0);
 const selected=new Set(active.map(e=>e.id)),capacity=Math.max(0,attackSlots(level)-selected.size);
 const eligible=living.filter(e=>!selected.has(e.id)&&e.stagger<=0&&e.attackCD<=0&&e.mode==='guard'&&!e.v?.collapsed&&Math.hypot(e.x-p.x,e.z-p.z)<=(living.length>1?standbyDistance(level,e):preferredDistance(level,e))+.85&&clear(e.x,e.z,p.x,p.z)&&attackLane(e,p,enemies)&&(e.type!=='skirmisher'||((e.openTime||0)>=.12&&opening(e,p,action,level))));
 const priority=e=>(e.wait||0)+(opening(e,p,action,level)?1.2:0)+(e.type==='skirmisher'&&action?.id==='focus'?2:0)+(e.type==='vanguard'&&level>=3&&level<5?1.5:0);
 eligible.sort((a,b)=>priority(b)-priority(a)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)||a.id-b.id);
 for(const e of eligible.slice(0,capacity))selected.add(e.id);return selected;
}

// Space is measured centre-to-centre. Hard body collision stays in combat.js.
export const SPACE={padding:1.50,anticipation:.45,replan:.24,angles:16,settle:.16};
export function personalDistance(a,b){return enemyType(a).radius+enemyType(b).radius+SPACE.padding+((a.type==='vanguard'||b.type==='vanguard') ? .20 : 0);}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const projected=(a,t=SPACE.anticipation)=>({x:a.x+(a.vx||0)*t,z:a.z+(a.vz||0)*t});
export function separation(e,enemies){
 let x=0,z=0;
 for(const o of enemies){
  if(o===e||o.hp<=0)continue;
  const r=personalDistance(e,o),future=projected(e),other=projected(o),now=gap(e,o),ahead=gap(future,other);
  if(Math.min(now,ahead)>=r)continue;
  const predict=ahead<now-.08&&ahead>.08,dx=predict?future.x-other.x:e.x-o.x,dz=predict?future.z-other.z:e.z-o.z,d=Math.hypot(dx,dz);
  const f=(1-Math.min(now,ahead)/r)*2.25;
  x+=(d>1e-5?dx/d:e.id<o.id?-1:1)*f;z+=(d>1e-5?dz/d:0)*f;
 }
 return {x,z};
}
function laneDistance(o,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,dd=dx*dx+dz*dz;
 if(dd<.001)return {t:0,d:gap(o,a)};
 const x=o.x-a.x,z=o.z-a.z,t=(x*dx+z*dz)/dd;
 return {t,d:Math.hypot(x-dx*t,z-dz*t)};
}
export function attackLane(e,p,enemies){
 return !enemies.some(o=>o!==e&&o.hp>0&&!o.physics?.points&&[o,projected(o,.22)].some(q=>{const l=laneDistance(q,e,p);return l.t>.08&&l.t<.92&&l.d<enemyType(o).radius+.20;}));
}
export function roomToStrike(e,enemies){
 return enemies.every(o=>o===e||o.hp<=0||gap(e,o)>=enemyType(e).radius+enemyType(o).radius+.65);
}
// Evaluate and reserve distinct role-aware destinations. Immobile/committed
// actors occupy their actual position; mobile allies choose alternatives.
export function tacticalPositions(enemies,p,level,selected,positionValid,lineClear){
 const living=enemies.filter(e=>e.hp>0),goals=new Map(),reserved=[];
 if(living.length<2)return goals;
 const fixed=e=>physicsBusy(e)||e.attackLock>0||e.stagger>0||['windup','recovery','parry','counter','dodge','focus','retreat','pinned'].includes(e.mode);
 for(const e of living.filter(fixed))reserved.push({e,pos:e});
 const moving=living.filter(e=>!fixed(e)).sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id))||Number(b.type==='vanguard')-Number(a.type==='vanguard')||gap(a,p)-gap(b,p)||a.id-b.id);
 for(const e of moving){
  const profile=enemyType(e),isAttacker=selected.has(e.id),preferred=preferredDistance(level,e);
  const radius=isAttacker?Math.min(preferred,Math.max(profile.regular.reach,profile.special.reach)-.12):standbyDistance(level,e);
  const heading=Math.atan2(e.z-p.z,e.x-p.x),old=e.tacticalGoal;
  let best=null,scoreBest=Infinity;
  for(const radial of [radius,radius+.55,radius+1.1]){
   for(let i=0;i<SPACE.angles;i++){
    const angle=heading+i*Math.PI*2/SPACE.angles,q={x:p.x+Math.cos(angle)*radial,z:p.z+Math.sin(angle)*radial};
    if(!positionValid(e,q.x,q.z)||!lineClear(q.x,q.z,p.x,p.z))continue;
    let score=gap(q,e)*.72+(radial-radius)*2.5;
    if(old)score+=Math.min(3,gap(q,old))*.30;
    if(!lineClear(e.x,e.z,q.x,q.z))score+=2.8;
    if(e.type==='skirmisher'&&!isAttacker&&level<4&&!rearPosition(q,p))score+=1.2;
    for(const {e:o,pos} of reserved){
     const need=personalDistance(e,o),g=gap(q,pos);
     if(g<need)score+=25*(need-g)**2+8*(need-g);
     if(g<enemyType(e).radius+enemyType(o).radius+.30)score+=40;
     if(selected.has(o.id)||['windup','counter'].includes(o.mode)){
      const l=laneDistance(q,pos,p);
      if(l.t>.06&&l.t<1&&l.d<enemyType(e).radius+.55)score+=10;
     }
    }
    for(const o of living){
     if(o===e)continue;
     const g=gap(q,projected(o)),need=personalDistance(e,o);
     if(g<need)score+=1.3*(need-g)**2;
    }
    if(isAttacker&&!attackLane(q,p,living.filter(o=>o!==e)))score+=6;
    if(score<scoreBest){scoreBest=score;best=q;}
   }
  }
  if(best){goals.set(e.id,best);reserved.push({e,pos:best});}
  else reserved.push({e,pos:e});
 }
 return goals;
}
// Score lookahead directions before momentum carries an actor into a neighbour.
export function movementClearance(e,x,z,enemies){
 let cost=0;
 for(const o of enemies){
  if(o===e||o.hp<=0)continue;
  const q=projected(o,.25),d=Math.min(Math.hypot(x-o.x,z-o.z),Math.hypot(x-q.x,z-q.z)),need=personalDistance(e,o);
  if(d<need)cost+=(need-d)**2*3.4;
 }
 return cost;
}
