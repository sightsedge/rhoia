// Shared continuous timing and geometry for the Autarchic state.
import {smooth} from './martial-motion.js';
import {WEAPON_DIMENSIONS} from './manifestation.js';
export const WITNESS={activation:1,duration:10,speed:.25,damageScale:.35,levitation:.48,maxSweeps:4};
const TAU=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,mod=(x,m)=>((x%m)+m)%m;
export function newWitness(){return {activation:0,remaining:WITNESS.duration,phase:'activation',used:0,queued:false};}
export function dominanceFrame(a,t=a.t){
 const unfold=smooth(t/a.windup),fold=smooth((t-a.windup-a.spec.sweep)/(a.duration-a.windup-a.spec.sweep)),phase=smooth((t-a.windup)/a.spec.sweep),spread=unfold*(1-fold),yaw=Math.atan2(a.dir.x,a.dir.z),sign=a.sign;
 return {phase,spread,yaw,sign,angles:[0,1,2,3].map(i=>yaw+sign*(-Math.PI/2+(i-1.5)*.22+TAU*phase))};
}
// Each sword has an independent angular contact interval. No damage during
// the folding phases; the caller holds one hit set per sword and execution.
export function dominanceContact(a,e,r,previous,current,i){
 const dx=e.x-a.origin.x,dz=e.z-a.origin.z,d=Math.hypot(dx,dz);
 if(d>a.spec.range+r+1e-8)return false;if(d<=r)return true;
 const base=Math.atan2(a.dir.x,a.dir.z),angle=mod(a.sign*(Math.atan2(dx,dz)-base)+Math.PI/2-(i-1.5)*.22,TAU),pad=Math.asin(Math.min(1,r/d)),lo=previous*TAU,hi=current*TAU;
 return Math.ceil((lo-angle-pad-1e-8)/TAU)<=Math.floor((hi-angle+pad+1e-8)/TAU);
}
export function witnessVisuals(player,w,a){
 if(!w)return [];
 const f=a?.id==='dominance'?dominanceFrame(a):null,yaw=f?.yaw??player.yaw,c=Math.cos(yaw),s=Math.sin(yaw),alpha=w.phase==='activation'?smooth(w.activation/WITNESS.activation):1,spread=f?.spread||0,weapon=WEAPON_DIMENSIONS.montante;
 return [0,1,2,3].map(i=>{
  const lateral=(i-1.5)*.62,outer=i===0||i===3,rest=[player.x+c*lateral-s*.70,1.44+(outer?0:.31)+WITNESS.levitation*alpha,player.z-s*lateral-c*.70],angle=f?.angles[i]??yaw,dir={x:Math.sin(angle),z:Math.cos(angle)},r=(a?.spec?.range||6)-weapon.front,open=[player.x+dir.x*r,1.24,player.z+dir.z*r];
  const tilt=(i-1.5)*.075,restAngle=yaw+tilt,orient=restAngle+Math.atan2(Math.sin(angle-restAngle),Math.cos(angle-restAngle))*spread;
  return {kind:'montante',base:rest.map((v,j)=>mix(v,open[j],spread)),dir:{x:Math.sin(orient),z:Math.cos(orient)},pitch:mix(Math.PI/2,0,spread),scale:.72+.28*alpha,alpha,formation:1-alpha,ready:.24,trail:0};
 });
}
export function witnessCollapseProgress(combat){
 const end=combat.witnessEnd;if(!end)return 1;
 if(combat.dischargeCinema!==end.cinema||!end.burst)return 1;
 return clamp((end.cinema.elapsed-end.burst.start-end.burst.duration*.40625)/.42);
}
export function witnessLift(combat){
 const w=combat.witness;if(w)return WITNESS.levitation*(w.phase==='activation'?smooth(w.activation/WITNESS.activation):1);
 return combat.witnessEnd&&!combat.v.dead?WITNESS.levitation*(1-smooth(witnessCollapseProgress(combat))):0;
}
export function witnessCamera(player,combat){
 const w=combat.witness;if(!w||w.phase!=='activation'||combat.dischargeCinema)return null;
 const u=clamp(w.activation/WITNESS.activation);
 return {x:player.x,z:player.z,zoom:1-.28*Math.sin(Math.PI*u*.85),shake:0};
}
