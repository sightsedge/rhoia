import {ATTACKS} from './skills.js';
import {facing,shapeHit} from './combat-math.js';
import {enemyType} from './enemy-types.js';
export const COMBO_WINDOW=1.2;
export const TARGET_RADIUS=.30;
export function attackSpec(stage){return ATTACKS[Math.max(0,Math.min(2,stage-1))];}
export function nextStage(combo,timer){return timer>0?combo%3+1:1;}
export function attackContains(s,origin,dir,e){
 const dx=e.x-origin.x,dz=e.z-origin.z,d=Math.hypot(dx,dz),radius=e.type&&e.type!=='swordsman'?enemyType(e).radius:TARGET_RADIUS;
 if(s.shape==='corridor'){
  const forward=dx*dir.x+dz*dir.z,lateral=Math.abs(dx*dir.z-dz*dir.x);
  return d<=s.range+radius&&forward>=0&&lateral<=s.radius+radius;
 }
 return shapeHit(s,origin.x,origin.z,dir,e.x,e.z,radius);
}
export function selectAttack(s,p,enemies,dir,clear){
 const valid=enemies.filter(e=>e.hp>0&&Math.hypot(e.x-p.x,e.z-p.z)<=s.range+(e.type&&e.type!=='swordsman'?enemyType(e).radius:TARGET_RADIUS)&&clear(p.x,p.z,e.x,e.z));
 if(!dir){
  const sorted=valid.slice().sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)||a.id-b.id);
  const target=sorted[0],d=target?Math.hypot(target.x-p.x,target.z-p.z):0;
  dir=d>1e-6?{x:(target.x-p.x)/d,z:(target.z-p.z)/d}:facing(p.yaw);
  if(s.stage<3)return {dir,targets:target&&attackContains(s,p,dir,target)?[target]:[]};
 }
 const targets=valid.filter(e=>attackContains(s,p,dir,e));
 if(s.stage<3){
  const lateral=e=>Math.abs((e.x-p.x)*dir.z-(e.z-p.z)*dir.x);
  targets.sort((a,b)=>lateral(a)-lateral(b)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)||a.id-b.id);
  return {dir,targets:targets.slice(0,1)};
 }
 return {dir,targets};
}
export function attackVictims(s,origin,dir,enemies,locked,clear){
 const pool=s.stage<3?(locked?[locked]:[]):enemies;
 return pool.filter(e=>e.hp>0&&attackContains(s,origin,dir,e)&&clear(origin.x,origin.z,e.x,e.z));
}
function smooth(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
function mix(a,b,t){return a+(b-a)*smooth(t);}
export function swordSwing(t,stage){
 const s=attackSpec(stage),sign=stage===2?-1:1,amp=stage===3?1.35:1,prep=s.windup*.75;
 let angle;
 if(t<=prep)angle=mix(0,-1.45*amp,t/prep);
 else if(t<=s.windup)angle=mix(-1.45*amp,.55*amp,(t-prep)/(s.windup-prep));
 else if(t<=s.windup+s.impactTime)angle=mix(.55*amp,1.55*amp,(t-s.windup)/s.impactTime);
 else angle=mix(1.55*amp,0,(t-s.windup-s.impactTime)/s.recovery);
 return angle*sign;
}
