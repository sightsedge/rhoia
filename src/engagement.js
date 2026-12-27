// Engagement and defence are independent of the renderer and input device.
import {ENEMY_TYPES} from './enemy-types.js';
import {facing} from './combat-math.js';
export const ENGAGEMENT={clashWindow:.19,buffer:.24};
export const baRadius=p=>p.baRadius??3.15;
export const isPropTarget=e=>!!e&&Object.hasOwn(e,'durability');
export const targetAlive=e=>!!e&&(isPropTarget(e)?!e.broken&&Number.isFinite(e.durability)&&e.durability>0:e.hp>0&&!e.dead&&!e.v?.dead&&!e.physics?.points);
export function reachableTarget(p,e,clear,range=baRadius(p)){return targetAlive(e)&&Math.hypot(e.x-p.x,e.z-p.z)<=range+1e-8&&clear(p.x,p.z,e.x,e.z);}
// An encounter can opt an actor in or out without changing its archetype.
// Range and line of sight belong to individual strikes and skills.
export function canLock(e){
 if(!e||isPropTarget(e)||e.targetable===false)return false;
 const rank=e.rank??ENEMY_TYPES[e.type]?.rank;
 return rank!=='infantry'&&(e.targetable===true||rank==='elite'||rank==='officer'||rank==='namedOfficer');
}
export function lockableTarget(e){
 return canLock(e)&&targetAlive(e)&&Number.isFinite(e.x)&&Number.isFinite(e.z);
}

// Temporary assistance has no memory. Use it only on a neutral stick.
export function engagementTarget(p,enemies,clear){
 let best=null,distance=Infinity;
 for(const e of enemies){
  if(isPropTarget(e)||!reachableTarget(p,e,clear))continue;
  const d=Math.hypot(e.x-p.x,e.z-p.z);
  if(d<distance||d===distance&&e.id<best.id){best=e;distance=d;}
 }
 return best;
}
export function directionTo(p,e){const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);return d>.001?{x:dx/d,z:dz/d}:facing(p.yaw);}
export const RECOVERY={2:.50,3:.70,4:.95,5:1.10,ragdoll:.75};
export function locked(actor){return (actor.attackLock||0)>1e-8||!!actor.physics;}
export function lockRecovery(actor,seconds){actor.attackLock=Math.max(actor.attackLock||0,seconds);}
export function tickRecovery(actor,dt,previous){if(previous&&!actor.physics){lockRecovery(actor,previous.mode==='recover'?RECOVERY.ragdoll:.45);return;}if(!actor.physics)actor.attackLock=Math.max(0,(actor.attackLock||0)-dt);}
export function facingEachOther(p,e,dir,enemyDir){const d=directionTo(p,e);return dir.x*d.x+dir.z*d.z>.55&&enemyDir.x*(-d.x)+enemyDir.z*(-d.z)>.55;}
export function swordContact(p,e,a,enemy,clear){
 if(!a||a.id!=='attack'||a.spec?.manifestation==='projectile'||!enemy||enemy.id&&enemy.id!=='attack'||e.mode!=='windup'||locked(p)||locked(e))return false;
 if(Math.abs(Math.max(0,a.windup-a.t)-Math.max(0,e.timer))>ENGAGEMENT.clashWindow)return false;
 return Math.hypot(p.x-e.x,p.z-e.z)<=Math.min((a.spec?.range||1.85)+.30,(enemy.range||1.65)+.48)&&clear(p.x,p.z,e.x,e.z)&&facingEachOther(p,e,a.dir,e.attackDir||facing(e.yaw));
}
export function canParry(e,p,a,clear){return ['swordsman','practitioner'].includes(e.type)&&['guard','commit'].includes(e.mode)&&!e.stagger&&!locked(e)&&!e.v?.collapsed&&(e.parryCD||0)<=0&&a?.id==='attack'&&a.spec?.manifestation!=='projectile'&&!a.hit&&a.t>=.075&&a.windup-a.t>=.13&&Math.hypot(p.x-e.x,p.z-e.z)<=(a.spec?.range||1.85)+.30&&clear(p.x,p.z,e.x,e.z)&&facingEachOther(p,e,a.dir,facing(e.yaw));}
export function riposteSpec(s){return {...s,shape:'corridor',radius:.14,windup:.22,bap:.22,step:.44,impactTime:.22,recovery:.20,duration:.44,damage:Math.round(s.damage*1.25),strainDamage:Math.round(s.strainDamage*1.25)};}
