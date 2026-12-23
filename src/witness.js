// Sovereignty: one actor-relative 3D flourish, shared by rendering and contact.
import {smooth} from './martial-motion.js';
import {WEAPON_DIMENSIONS} from './manifestation.js';
export const WITNESS={activation:1,duration:10,speed:.55,damageScale:.35,levitation:.9,killExtension:2,yawRate:Math.PI/2};
const TAU=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const REST=[[-.69,-.64,1.58,-.16],[-.25,-.87,1.95,-.10],[.32,-.76,1.78,.11],[.76,-.55,1.43,.21]];
export function newWitness(){return {activation:0,remaining:WITNESS.duration,phase:'activation',used:0,queued:false,clock:0,extensionAt:-Infinity};}
// Called only on a player-caused living-to-dead transition.
export function extendWitness(w,enemy){
 if(!w||!enemy?.v)return false;
 w.remaining+=WITNESS.killExtension;w.extensionAt=w.clock;return true;
}
export function dominanceShake(combat){
 const a=combat.action;
 if(!combat.witness||a?.id!=='dominance'||combat.dischargeCinema||combat.reflex||combat.recovery||combat.v.dead)return {x:0,z:0};
 const t=Math.max(0,Math.min(a.duration,a.t)),brake=dominanceCutEnd(a);
 const envelope=smooth(t/.15)*(1-smooth((t-brake)/(a.duration-brake))),angle=t*TAU*3;
 return {x:.045*envelope*Math.sin(angle),z:.028*envelope*Math.sin(angle+.8)};
}
export function witnessGlow(combat){
 if(combat.v.dead)return 0;
 const w=combat.witness;
 if(w)return (w.phase==='activation'?smooth(w.activation/WITNESS.activation):1)*(.85+.15*Math.sin(w.clock*2.2));
 return combat.witnessEnd?(1-smooth(witnessCollapseProgress(combat)))*.85:0;
}
// The stick gives heading and throttle, not a lateral velocity. No snapping
// even from rest. Momentum stays on the current forward axis.
export function witnessMotion(p,input,dt,maxSpeed){
 const mag=Math.min(1,Math.hypot(input.x||0,input.y||0)),speed=Math.hypot(p.vx||0,p.vz||0);
 const d=mag>=.015?delta(Math.atan2((input.x+input.y)*Math.SQRT1_2,(-input.x+input.y)*Math.SQRT1_2),p.yaw):0;
 const yaw=p.yaw+Math.sign(d)*Math.min(Math.abs(d),WITNESS.yawRate*dt);
 const target=mag<.015?0:maxSpeed*mag*(.60+.40*Math.max(0,Math.cos(d)));
 const next=Math.max(0,Math.min(maxSpeed,speed+Math.sign(target-speed)*Math.min(Math.abs(target-speed),(target<speed?7.2:4.8)*dt)));
 return {yaw,vx:Math.sin(yaw)*next,vz:Math.cos(yaw)*next};
}
const DOMINANCE_OPEN=.30;
// First half of folding is still a live cut; final half is recovery.
export const dominanceCutEnd=a=>a.spec.sweep+(a.duration-a.spec.sweep)*.5;
// Integral of smoothstep velocity: zero acceleration at both joins.
const easeArea=x=>x*x*x-.5*x*x*x*x;
export function dominanceFrame(a,t=a.t){
 const sweep=a.spec.sweep,settle=a.duration-sweep,opening=smooth(t/DOMINANCE_OPEN),fold=smooth((t-sweep)/settle);
 const rampIn=DOMINANCE_OPEN*.5,brake=dominanceCutEnd(a),rampOut=a.duration-brake;
 const time=Math.max(0,Math.min(a.duration,t)),cruise=brake-rampIn;
 const area=time<rampIn?rampIn*easeArea(time/rampIn):time<brake?rampIn*.5+time-rampIn:rampIn*.5+cruise+rampOut*((time-brake)/rampOut-easeArea((time-brake)/rampOut));
 const phase=clamp(area/(rampIn*.5+cruise+rampOut*.5));
 return {phase,spread:opening*(1-fold),yaw:Math.atan2(a.dir.x,a.dir.z),sign:a.sign,angles:REST.map(([x,z])=>Math.atan2(a.dir.x,a.dir.z)+Math.atan2(x,z)+a.sign*TAU*phase)};
}
function montante(origin,yaw,clock,i,a,t,alpha=1){
 const [x,z,height,tilt]=REST[i],w=WEAPON_DIMENSIONS.montante,f=a?dominanceFrame(a,t):null,spread=f?.spread||0;
 const drift=(clock||0),r0=Math.hypot(x,z)+.035*Math.sin(drift*2.1+i*2.3),angle0=Math.atan2(x,z)+.025*Math.sin(drift*1.6+i*1.8)*(1-spread);
 const angle=yaw+angle0+(f?f.sign*TAU*f.phase:0);
 const r=mix(r0,(a?.spec?.range||3)-w.front,spread),pitch=mix(Math.PI/2+tilt+.035*Math.sin(drift*2.4+i*1.7),0,spread);
 const y=mix(height+WITNESS.levitation*alpha+.065*Math.sin(drift*2.2+i*1.9),1.24,spread);
 const scale=.75+.25*alpha,dir={x:Math.sin(angle),z:Math.cos(angle)};
 return {kind:'montante',base:[origin.x+dir.x*r,y,origin.z+dir.z*r],dir,pitch,scale,alpha,formation:1-alpha,ready:.16,trail:0};
}
export function witnessVisuals(player,w,a,t=a?.t){
 if(!w)return [];
 const active=a?.id==='dominance'?a:null,clock=(w.clock??(w.activation||0))+(active&&Number.isFinite(t)?t-active.t:0),origin={x:player.x,z:player.z};
 return REST.map((_,i)=>montante(origin,player.yaw,clock,i,active,t,w.phase==='activation'?smooth((w.activation-i*.085)/.65):1));
}
export function montantePoint(p,along){
 return [p.base[0]+p.dir.x*along*Math.cos(p.pitch)*p.scale,p.base[1]+along*Math.sin(p.pitch)*p.scale,p.base[2]+p.dir.z*along*Math.cos(p.pitch)*p.scale];
}
export function dominanceSample(a,t=a.t,origin=a.origin,dir=a.dir,clock=a.clock||0){
 const yaw=Math.atan2(dir.x,dir.z);return {t,origin:{...origin},yaw,clock,poses:REST.map((_,i)=>montante(origin,yaw,clock,i,{...a,dir},t))};
}
export function dominanceSamples(a,previous){
 const cutEnd=dominanceCutEnd(a),stop=Math.min(a.t,cutEnd),start=Math.min(previous.t,cutEnd);
 if(start>=cutEnd||stop<start)return [];
 const n=Math.max(1,Math.ceil((stop-start)*240)),dyaw=delta(Math.atan2(a.dir.x,a.dir.z),previous.yaw),total=Math.max(1e-9,a.t-previous.t),samples=[];
 const times=Array.from({length:n+1},(_,i)=>mix(start,stop,i/n));for(const boundary of [DOMINANCE_OPEN*.5,DOMINANCE_OPEN,a.spec.sweep,cutEnd])if(start<boundary&&stop>boundary)times.push(boundary);times.sort((x,y)=>x-y);
 for(const t of times){const u=clamp((t-previous.t)/total),yaw=previous.yaw+dyaw*u;samples.push(dominanceSample(a,t,{x:mix(previous.origin.x,a.origin.x,u),z:mix(previous.origin.z,a.origin.z,u)},{x:Math.sin(yaw),z:Math.cos(yaw)},mix(previous.clock,a.clock||0,u)));}
 return samples;
}
// Ground-projected cutting sector follows the actual blade tip between
// substeps. Each sword keeps its own hit set. The sector includes the inner
// space to avoid a point-blank dead zone; reach varies while unfolding.
export function dominanceHit(a,e,r,samples,i,clear=()=>true){
 for(let j=1;j<samples.length;j++){
  const p=samples[j-1],q=samples[j],u=montantePoint(p.poses[i],WEAPON_DIMENSIONS.montante.front),v=montantePoint(q.poses[i],WEAPON_DIMENSIONS.montante.front);
  const origin={x:(p.origin.x+q.origin.x)/2,z:(p.origin.z+q.origin.z)/2},x=e.x-origin.x,z=e.z-origin.z,d=Math.hypot(x,z);
  const reach=Math.min(a.spec.range,Math.max(Math.hypot(u[0]-p.origin.x,u[2]-p.origin.z),Math.hypot(v[0]-q.origin.x,v[2]-q.origin.z)));
  if(d>reach+r+1e-8)continue;
  if(d<=r){if(clear(origin.x,origin.z,e.x,e.z))return {origin,t:(p.t+q.t)/2};continue;}
  const start=Math.atan2(u[0]-p.origin.x,u[2]-p.origin.z),end=delta(Math.atan2(v[0]-q.origin.x,v[2]-q.origin.z),start),angle=delta(Math.atan2(x,z),start),pad=Math.asin(Math.min(1,r/d));
  if(angle>=Math.min(0,end)-pad-1e-8&&angle<=Math.max(0,end)+pad+1e-8&&clear(origin.x,origin.z,e.x,e.z))return {origin,t:(p.t+q.t)/2};
 }return null;
}
export function dominanceContact(a,e,r,samples,i){return !!dominanceHit(a,e,r,samples,i);}
export function witnessCollapseProgress(combat){
 const end=combat.witnessEnd;if(!end)return 1;
 if(combat.dischargeCinema!==end.cinema||!end.burst)return 1;
 return clamp((end.cinema.elapsed-end.burst.start-end.burst.duration*.40625)/.42);
}
export function witnessLift(combat){
 const w=combat.witness;if(w)return WITNESS.levitation*(w.phase==='activation'?smooth(w.activation/WITNESS.activation):1);
 return combat.witnessEnd&&!combat.v.dead?WITNESS.levitation*(1-smooth(witnessCollapseProgress(combat))):0;
}
export function witnessVignette(combat){
 const w=combat.witness;if(w?.phase==='activation')return .83*smooth(w.activation/.17)*(1-smooth((w.activation-.75)/.25));
 const end=combat.witnessEnd;if(end?.cinema===combat.dischargeCinema&&end?.burst)return .62*(1-smooth(witnessCollapseProgress(combat)));
 return w?.phase==='active'?.12:0;
}
export function witnessCamera(player,combat){
 const w=combat.witness;if(!w||w.phase!=='activation'||combat.dischargeCinema)return null;
 const u=clamp(w.activation/WITNESS.activation),push=smooth(u/.28)*(1-smooth((u-.72)/.28));
 return {x:player.x-.22*Math.sin(player.yaw)*push,z:player.z-.22*Math.cos(player.yaw)*push,zoom:1-.39*push,shake:.009*push};
}
