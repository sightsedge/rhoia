// Engagement and defence are independent of the renderer and input device.
import {facing} from './combat-math.js';
export const ENGAGEMENT={acquire:2.65,release:3.15,step:.72,stop:1.35,guardArc:120*Math.PI/180,guardRearm:.40,tapGrace:.09};
export const DEFENCE=[{window:.22,cost:.30},{window:.18,cost:.40},{window:.13,cost:.55},{window:.09,cost:.70},{window:.12,cost:.40}];
export function engagementTarget(p,enemies,dir,current,clear,range=ENGAGEMENT.acquire){
 const eligible=enemies.filter(e=>e.hp>0&&!e.physics?.points&&Math.hypot(e.x-p.x,e.z-p.z)<=range&&clear(p.x,p.z,e.x,e.z));
 if(!dir&&eligible.includes(current))return current;
 const candidates=eligible.map(e=>{const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz),dot=dir?(dx*dir.x+dz*dir.z)/Math.max(.001,d):1;return {e,d,dot};}).filter(a=>a.dot>=.72);
 candidates.sort((a,b)=>(a.d+(1-a.dot)*1.3)-(b.d+(1-b.dot)*1.3)||a.e.id-b.e.id);
 return candidates[0]?.e||null;
}
export function directionTo(p,e){const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);return d>.001?{x:dx/d,z:dz/d}:facing(p.yaw);}
export function guardResult(guard,p,enemy,level,packet,now){
 if(!guard||(!guard.held&&now>guard.until))return null;
 const d=directionTo(p,enemy),f=facing(p.yaw);
 if(d.x*f.x+d.z*f.z<Math.cos(ENGAGEMENT.guardArc/2))return null;
 const s=DEFENCE[level-1]||DEFENCE[0],fresh=!guard.spent&&now-guard.start<=s.window;
 if(fresh)return {kind:'deflect',packet:{hp:0,strain:0}};
 if(!guard.held)return null;
 return {kind:'guard',packet:{hp:Math.max(1,Math.ceil(packet.hp*s.cost)),strain:Math.max(1,Math.ceil(packet.strain*s.cost))}};
}
export function mayCancelForGuard(action){return !action||action.id==='attack'&&(!action.hit&&action.t<=action.windup*.45||action.hit&&action.t>=action.windup+.08);}
export function enemyCanGuard(e,p){return ['swordsman','practitioner'].includes(e.type)&&e.mode==='guard'&&!e.stagger&&!e.physics&&!e.v?.collapsed&&(e.guardCD||0)<=0&&Math.hypot(p.x-e.x,p.z-e.z)<=2.2&&(()=>{const f=facing(e.yaw),d=directionTo(e,p);return f.x*d.x+f.z*d.z>.5;})();}
