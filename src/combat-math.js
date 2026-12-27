import {hostileToPlayer} from './combatants.js';
export function screenDirection(x,y){const n=Math.hypot(x,y);if(n<1e-8)return null;return {x:(x+y)*Math.SQRT1_2/n,z:(-x+y)*Math.SQRT1_2/n};}

export function facing(yaw){return {x:Math.sin(yaw),z:Math.cos(yaw)};}

export function shapeHit(s,x,z,dir,tx,tz,r=0){
 const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz),forward=dx*dir.x+dz*dir.z,lateral=Math.abs(dx*dir.z-dz*dir.x);
 if(s.shape==='line')return forward>=-r&&forward<=s.range+r&&lateral<=s.width/2+r;
 if(s.shape==='circle')return d<=s.range+r;
 if(d<=r)return true;
 return d<=s.range+r&&forward/d>=Math.cos(s.angle/2+Math.asin(Math.min(1,r/d)));
}

export function sweptMove(p,dir,distance,valid,r=.33){
 let moved=0;const steps=Math.max(1,Math.ceil(distance/.12)),step=distance/steps;
 for(let i=0;i<steps;i++){const x=p.x+dir.x*step,z=p.z+dir.z*step;if(!valid(x,z,r))break;p.x=x;p.z=z;moved+=step;}
 return moved;
}

// Round capacity belongs to the actor; damage is never multiplied by capacity.
export const strainRound=v=>v.roundCapacity??25;
export const strainCapacity=v=>strainRound(v)*4;
export const strainCost=(v,base)=>base*strainRound(v)/25;
export function strainLevel(v){return v.collapsed?5:Math.min(4,Math.floor(v.strain/strainRound(v))+1);}

export function levelProgress(v){return v.collapsed?0:(v.strain-(strainLevel(v)-1)*strainRound(v))/strainRound(v);}

export function newVitals(roundCapacity=25){return {strain:0,hp:100,collapsed:false,dead:false,quiet:0,roundCapacity};}

export function addStrain(v,n){if(v.dead||v.collapsed||n<=0)return [];const before=strainLevel(v),cap=strainCapacity(v);v.strain=Math.min(cap,v.strain+n);v.quiet=0;if(v.strain>=cap)v.collapsed=true;return Array.from({length:strainLevel(v)-before},(_,i)=>before+i+1);}

export function takeDamage(v,n){if(v.dead||n<=0)return [];if(v.collapsed){v.hp=Math.max(0,v.hp-n);v.dead=v.hp===0;v.quiet=0;return [];}return addStrain(v,n);}

export function recover(v){if(v.dead)return;const level=strainLevel(v);v.collapsed=false;v.strain=Math.max(0,level-2)*strainRound(v);v.quiet=0;}

export function tickVitals(v,dt){if(v.dead||v.collapsed)return;const before=v.quiet;v.quiet+=dt;const active=Math.max(0,v.quiet-2)-Math.max(0,before-2);v.strain=Math.max((strainLevel(v)-1)*strainRound(v),v.strain-strainRound(v)*.2*(strainRound(v)===100?2/3:1)*active);}

export function arnagaPower(level){return [1,1.15,1.35,1.6][Math.min(4,Math.max(1,level))-1];}

export function canStart(v,s,cd,busy){return !v.dead&&!busy&&cd<=0&&!(v.collapsed&&s.strain>0);}

export function skillTarget(s,p,enemies,clear){let best=null,dist=Infinity;for(const e of enemies){if(e.hp<=0||!hostileToPlayer(e))continue;const d=Math.hypot(e.x-p.x,e.z-p.z);if(d<dist&&d<=s.range+(s.lunge||0)+.4&&clear(p.x,p.z,e.x,e.z)){dist=d;best=e;}}return best&&dist>1e-6?{x:(best.x-p.x)/dist,z:(best.z-p.z)/dist}:facing(p.yaw);}

// Physical damage is used only when there is no active Arnaga defence.
export function damagePacket(spec,power=1){return {hp:spec.damage,strain:Math.round((spec.strainDamage??spec.damage)*power)};}
export function receiveDamage(v,packet){const kind=v&&!v.collapsed?'strain':'hp',amount=v?Math.min(kind==='strain'?strainCapacity(v)-v.strain:v.hp,packet[kind]):packet.hp;return {kind,amount,levels:v?takeDamage(v,amount):[]};}

// Player Refocus changes only the level, preserving within-round strain.
 // Nothing is paid out before a complete uninterrupted hold. NPC recover() is unchanged.
export function channelRefocus(v,action,dt){
 if(v.dead||strainLevel(v)===1)return true;
 v.quiet=0;
 const duration=v.collapsed?2:1;
 action.held=(action.held||0)+Math.max(0,dt);
 if(action.held+1e-8<duration)return false;
 if(v.collapsed){v.collapsed=false;v.strain=3*strainRound(v);}
 else v.strain=Math.max(0,v.strain-strainRound(v));
 return true;
}
