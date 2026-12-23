// Three sabres share a continuous three-revolution clock.
import {smooth} from './martial-motion.js';
import {WEAPON_DIMENSIONS} from './manifestation.js';
const TAU=Math.PI*2,SECTOR=TAU/3,clamp=x=>Math.max(0,Math.min(1,x)),mod=(x,m)=>((x%m)+m)%m;
export function sweepPhase(t,windup=.5,duration=.7){return smooth((t-windup)/duration);}
export function makeWayFrame(a,t=a.t){
 const s=a.spec,phase=sweepPhase(t,a.windup,s.sweep),form=smooth(t/a.windup),fade=1-smooth((t-a.windup-s.sweep)/Math.max(.001,a.duration-a.windup-s.sweep)),yaw=Math.atan2(a.dir.x,a.dir.z);
 return {phase,form,fade,angles:[0,1,2].map(i=>yaw+i*SECTOR+phase*TAU*(s.turns??3)),radius:s.range,origin:a.origin};
}
// Damage covers the full radial sector; visual trails remain curved ribbons.
// The target's collision disc is included; the radius is capped by its near edge.
// Check the continuous angular interval, not discrete blade positions.
export function sweepContact(a,e,r,previous,current){
 const dx=e.x-a.origin.x,dz=e.z-a.origin.z,d=Math.hypot(dx,dz);if(d>a.spec.range+r+1e-8)return false;
 if(d<=r)return true;
 const yaw=Math.atan2(a.dir.x,a.dir.z),angle=mod(Math.atan2(dx,dz)-yaw,SECTOR),pad=Math.asin(Math.min(1,r/d)),lo=previous*TAU*(a.spec.turns??3),hi=current*TAU*(a.spec.turns??3);
 // The three blades repeat every 120 degrees, including across wraparound.
 return Math.ceil((lo-angle-pad-1e-8)/SECTOR)<=Math.floor((hi-angle+pad+1e-8)/SECTOR);
}
export function makeWayVisuals(a,t=a?.t){
 if(a?.id!=='makeWay')return [];
 const f=makeWayFrame(a,t),w=WEAPON_DIMENSIONS.sabre,reach=.90+(f.radius-.90)*f.form,scale=.48+.52*f.form,alpha=(.38+.62*f.form)*f.fade;
 return f.angles.map(angle=>{const dir={x:Math.sin(angle),z:Math.cos(angle)},r=reach-w.front*scale;return {kind:'sabre',base:[f.origin.x+dir.x*r,1.14,f.origin.z+dir.z*r],dir,scale,alpha,pitch:0,formation:Math.max(1-f.form,1-f.fade),ready:f.form*.5,trail:0};});
}
export function makeWayCamera(player,combat){
 const a=combat.action;if(a?.id!=='makeWay'||combat.v.dead||combat.dischargeCinema||combat.reflex||combat.recovery)return null;
 const f=makeWayFrame(a),expand=smooth(a.t/.4)*f.fade;
 const u=clamp((a.t-a.windup)/a.spec.sweep),active=a.t>=a.windup&&a.t<a.windup+a.spec.sweep;
 // A small bounded shake only during the sweep; never compete with QTEs.
 const shake=active?.028*Math.sin(Math.PI*u)**.65:0;
 return {x:a.origin.x,z:a.origin.z,zoom:1+.20*expand,shake};
}
