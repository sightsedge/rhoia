import {enemyType} from './enemy-types.js';
import {physicsBusy} from './body-physics.js';
export function preferredDistance(level,e){return enemyType(e).distance[Math.min(5,Math.max(1,level))-1];}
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
 const living=enemies.filter(e=>e.hp>0&&!physicsBusy(e)&&!(e.attackLock>0)),active=living.filter(e=>['commit','windup','recovery','retreat','parry','counter'].includes(e.mode)&&e.stagger<=0);
 const selected=new Set(active.map(e=>e.id)),capacity=Math.max(0,attackSlots(level)-selected.size);
 const eligible=living.filter(e=>!selected.has(e.id)&&e.stagger<=0&&e.attackCD<=0&&e.mode==='guard'&&!e.v?.collapsed&&Math.hypot(e.x-p.x,e.z-p.z)<=preferredDistance(level,e)+.8&&clear(e.x,e.z,p.x,p.z)&&attackLane(e,p,enemies)&&(e.type!=='skirmisher'||((e.openTime||0)>=.12&&opening(e,p,action,level))));
 const priority=e=>(e.wait||0)+(e.type==='skirmisher'&&action?.id==='focus'?2:0)+(e.type==='vanguard'&&level>=3&&level<5?1.5:0);
 eligible.sort((a,b)=>priority(b)-priority(a)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)||a.id-b.id);
 for(const e of eligible.slice(0,capacity))selected.add(e.id);return selected;
}

export function separation(e,enemies){let x=0,z=0;for(const o of enemies){if(o===e||o.hp<=0)continue;const dx=e.x-o.x,dz=e.z-o.z,d=Math.hypot(dx,dz),r=enemyType(e).radius+enemyType(o).radius+.95;if(d>=r)continue;const f=(1-d/r)**2*3.2;x+=(d>1e-5?dx/d:e.id<o.id?-1:1)*f;z+=(d>1e-5?dz/d:0)*f;}return {x,z};}
export function attackLane(e,p,enemies){const dx=p.x-e.x,dz=p.z-e.z,dd=dx*dx+dz*dz;if(dd<.001)return true;return !enemies.some(o=>{if(o===e||o.hp<=0||o.physics?.points)return false;const x=o.x-e.x,z=o.z-e.z,t=(x*dx+z*dz)/dd;return t>.08&&t<.92&&Math.hypot(x-dx*t,z-dz*t)<enemyType(o).radius+.16;});}
