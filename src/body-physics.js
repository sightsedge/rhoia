import {BODY_MASS,BODY_HEIGHT,JOINTS,SEGMENTS,BRACES,HINGES,jointMass,jointRadius,anatomicalPose} from './anatomy.js';
export const FIXED_STEP=1/120;
// Y is vertical; X/Z remain a radial ground-plane impulse.
export const FORCE={2:{impulse:300,up:0,drag:5.6,stagger:.32},3:{impulse:410,up:.25,drag:4.8,stagger:.65},4:{impulse:480,up:.65,drag:4.4,stagger:1}};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,n)=>a.map(x=>x*n),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.hypot(...a),norm=a=>mul(a,1/(len(a)||1));
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function forceVelocity(level,mass,distance,radius){
 const f=FORCE[level];if(!f)return {speed:0,up:0,ragdoll:false};
 const falloff=1-.40*clamp(distance/Math.max(.01,radius),0,1),speed=Math.min(8.5,f.impulse*falloff/mass);
 return {speed,up:f.up*falloff*65/mass,ragdoll:level===4||(level===3&&speed>=4)};
}
export function physicsBusy(actor){return !!actor.physics&&actor.physics.mode!=='corpse';}
function sourcePose(actor,role){
 const s=actor.rigPose;
 if(s&&JOINTS.every(k=>s.points[k]?.length===3&&s.points[k].every(Number.isFinite))){
  return Object.fromEntries(JOINTS.map(k=>[k,add(s.points[k],[actor.x-s.x,0,actor.z-s.z])]));
 }
 return anatomicalPose(actor,role);
}
function makeRagdoll(actor,role,velocity,dead=false){
 const previous=actor.physics,points=previous?.mode==='recover'&&previous.points?Object.fromEntries(JOINTS.map(k=>[k,previous.points[k].p.slice()])):sourcePose(actor,role),p={};
 for(const k of JOINTS){
  const pos=points[k].slice(),relative=pos[1]-points.pelvis[1],kick=mul(velocity,1+clamp(relative*.65,-.35,.45));
  // Differential impulse causes the trunk and limbs to tumble; no canned fall.
  kick[1]+=Math.hypot(velocity[0],velocity[2])*relative*.035;
  p[k]={p:pos,prev:sub(pos,mul(kick,FIXED_STEP)),inv:1/jointMass(k,role),r:jointRadius(k,role)};
 }
 const constraints=[...SEGMENTS,...BRACES].map(([a,b])=>({a,b,length:Math.max(.012,len(sub(p[a].p,p[b].p)))}));
 const hinges=HINGES.map(([a,b,c,deg])=>{const x=len(sub(p[a].p,p[b].p)),y=len(sub(p[b].p,p[c].p));return {a,b,c,min:Math.sqrt(Math.max(.0001,x*x+y*y+2*x*y*Math.cos(deg*Math.PI/180))),max:x+y};});
 const linked=new Set(constraints.map(c=>[c.a,c.b].sort().join(':'))),self=[];
 for(let i=0;i<JOINTS.length;i++)for(let j=i+1;j<JOINTS.length;j++){const a=JOINTS[i],b=JOINTS[j],d=p[a].r+p[b].r;if(!linked.has([a,b].sort().join(':'))&&len(sub(p[a].p,p[b].p))>d*1.35)self.push({a,b,min:d*.82});}
 return {mode:'ragdoll',role,dead,points:p,constraints,hinges,self,initial:points,age:0,quiet:0,accumulator:previous?.accumulator||0,yaw:actor.yaw||0};
}
export function startDeath(actor,role,dir={x:0,z:1}){
 if(actor.physics?.points){actor.physics.dead=true;actor.physics.mode='ragdoll';actor.physics.quiet=0;actor.physics.age=0;return;}
 const old=actor.physics,v=[(actor.vx||0)+dir.x*1.4,.65,(actor.vz||0)+dir.z*1.4];
 if(old?.mode==='impulse'){v[0]+=old.vx;v[2]+=old.vz;}
 actor.physics=makeRagdoll(actor,role,v,true);actor.vx=actor.vz=0;
}
export function applyImpulse(actor,role,level,dir,distance,radius,dead=false){
 const f=FORCE[level];if(!f)return null;
 const v=forceVelocity(level,BODY_MASS[role],distance,radius),old=actor.physics;
 const vx=dir.x*v.speed,vz=dir.z*v.speed;
 if(old?.points&&old.mode!=='recover'){
  for(const k of JOINTS){const j=old.points[k],ratio=k==='chest'||k==='head'||k==='headTip'?1.15:1;const motion=add(sub(j.p,j.prev),[vx*FIXED_STEP*ratio,v.up*FIXED_STEP,vz*FIXED_STEP*ratio]),horizontal=Math.hypot(motion[0],motion[2]),cap=8.5*FIXED_STEP;if(horizontal>cap){motion[0]*=cap/horizontal;motion[2]*=cap/horizontal;}motion[1]=Math.min(motion[1],1.2*FIXED_STEP);j.prev=sub(j.p,motion);}
  old.mode='ragdoll';old.dead=dead||old.dead;old.quiet=0;old.age=0;if(old.quickRecovery)old.recoveryAt=0;if(role==='almar'&&!old.dead)old.forceRecovery=true;return old;
 }
 const momentum=[vx+(old?.mode==='impulse'?old.vx:actor.vx||0),v.up,vz+(old?.mode==='impulse'?old.vz:actor.vz||0)];
 const magnitude=Math.hypot(momentum[0],momentum[2]);if(magnitude>8.5){momentum[0]*=8.5/magnitude;momentum[2]*=8.5/magnitude;}
 actor.physics=v.ragdoll||dead||old?.mode==='recover'?makeRagdoll(actor,role,momentum,dead):{mode:'impulse',role,level,vx:momentum[0],vz:momentum[2],age:0,drag:f.drag,minimum:f.stagger,accumulator:0};
 if(actor.physics.mode==='ragdoll'&&role==='almar'&&!dead)actor.physics.forceRecovery=true;
 actor.vx=actor.vz=0;return actor.physics;
}
// Make Way uses bounded mass-scaled ordinary impulse, not a discharge.
// A light target falls after the push, with zero new horizontal momentum.
export function applySweepImpulse(actor,role,dir,maxDistance=2){
 if(actor.physics?.points||actor.hp<=0)return false;
 const mass=BODY_MASS[role],distance=maxDistance*Math.min(1,58/mass),drag=4.8,velocity=distance*(1-Math.exp(-drag*FIXED_STEP))/FIXED_STEP;
 actor.physics={mode:'impulse',role,level:2,vx:dir.x*velocity,vz:dir.z*velocity,age:0,drag,minimum:.25,accumulator:0,sweep:true,remaining:distance,knockdown:mass<=60};
 actor.vx=actor.vz=0;return true;
}
// Contact impulses use physical momentum directly, not a fictional strain
// threshold. They never alter HP or strain.
export function applyContactImpulse(actor,role,jx,jz){
 const old=actor.physics,m=BODY_MASS[role],vx=jx/m,vz=jz/m;
 if(old?.points||Math.hypot(vx,vz)<.25)return false;
 const x=vx+(old?.mode==='impulse'?old.vx:actor.vx||0),z=vz+(old?.mode==='impulse'?old.vz:actor.vz||0),n=Math.hypot(x,z),factor=Math.min(1,6/Math.max(.001,n));
 actor.physics={mode:'impulse',role,level:2,vx:x*factor,vz:z*factor,age:0,drag:5.6,minimum:.25,accumulator:0};
 actor.vx=actor.vz=0;return true;
}
function distanceConstraint(a,b,target,strength=1){
 const x=b.p[0]-a.p[0],y=b.p[1]-a.p[1],z=b.p[2]-a.p[2];
 const d=Math.sqrt(x*x+y*y+z*z),w=a.inv+b.inv;
 if(d<1e-8||!w)return;
 const k=(d-target)/d*strength/w,ka=k*a.inv,kb=k*b.inv;
 a.p[0]+=x*ka;a.p[1]+=y*ka;a.p[2]+=z*ka;
 b.p[0]-=x*kb;b.p[1]-=y*kb;b.p[2]-=z*kb;
}
function minimumDistance(a,b,min){
 const x=b.p[0]-a.p[0],y=b.p[1]-a.p[1],z=b.p[2]-a.p[2];
 if(x*x+y*y+z*z<min*min)distanceConstraint(a,b,min,.8);
}
function limitHinge(p,h){
 const a=p[h.a],b=p[h.b],c=p[h.c],d=len(sub(a.p,c.p));
 if(d<h.min)distanceConstraint(a,c,h.min,.9);
 else if(d>h.max)distanceConstraint(a,c,h.max,.9);
 // Knee bending stays on the anatomical forward side of the hip–ankle line.
 // The torso's transverse axis is asset-handedness independent.
 if(h.b.startsWith('knee')){
  const up=norm(sub(p.chest.p,p.pelvis.p)),side=norm(sub(p.hipR.p,p.hipL.p)),forward=norm(cross(side,up));
  const axis=norm(sub(c.p,a.p)),line=add(a.p,mul(axis,dot(sub(b.p,a.p),axis))),bend=sub(b.p,line);
  // direction may rotate with the body; sign is fixed separately below.
  const f=p._forwardSign===-1?mul(forward,-1):forward,n=dot(bend,f);
  if(n<-.015)b.p=add(b.p,mul(f,(-n-.015)*.6));
 }
}
export function projectWorld(pos,r,world){
 return projectInPlace(pos.slice(),r,world);
}
function projectInPlace(p,r,world){
 p[1]=Math.max(r,p[1]);
 p[0]=clamp(p[0],-world.bounds.x+r,world.bounds.x-r);p[2]=clamp(p[2],-world.bounds.z+r,world.bounds.z-r);
 for(const c of world.colliders){
  const dx=p[0]-c.x,dz=p[2]-c.z;
  if(Math.abs(dx)>=c.hx+r||Math.abs(dz)>=c.hz+r)continue;
  const qx=clamp(dx,-c.hx,c.hx),qz=clamp(dz,-c.hz,c.hz),ex=dx-qx,ez=dz-qz,d=Math.hypot(ex,ez);
  if(d>=r)continue;
  if(d>1e-8){p[0]+=(r-d)*ex/d;p[2]+=(r-d)*ez/d;}
  else if(c.hx-Math.abs(dx)<c.hz-Math.abs(dz))p[0]=c.x+(dx<0?-1:1)*(c.hx+r);
  else p[2]=c.z+(dz<0?-1:1)*(c.hz+r);
 }
 p[0]=clamp(p[0],-world.bounds.x+r,world.bounds.x-r);p[2]=clamp(p[2],-world.bounds.z+r,world.bounds.z-r);
 return p;
}
// Use one scratch point per step for the two segment samples. Only current
// positions are mutable during constraint solving, never the previous pose.
function capsuleContact(a,b,world,q){
 const r=Math.min(a.r,b.r)*.85;
 for(let i=0;i<2;i++){
  const t=i===0 ? .33 : .67,u=1-t;
  const x=q[0]=a.p[0]*u+b.p[0]*t,y=q[1]=a.p[1]*u+b.p[1]*t,z=q[2]=a.p[2]*u+b.p[2]*t;
  projectInPlace(q,r,world);
  const dx=q[0]-x,dy=q[1]-y,dz=q[2]-z;
  if(dx*dx+dy*dy+dz*dz<=1e-16)continue;
  const w=u*u*a.inv+t*t*b.inv;
  if(!w)continue;
  const ka=u*a.inv/w,kb=t*b.inv/w;
  a.p[0]+=dx*ka;a.p[1]+=dy*ka;a.p[2]+=dz*ka;
  b.p[0]+=dx*kb;b.p[1]+=dy*kb;b.p[2]+=dz*kb;
 }
}
function ragStep(s,world,dt){
 const p=s.points,sample=[0,0,0];
 // The native hip labels can have opposite lateral signs in different assets.
 const initial=s.initial,side=norm(sub(initial.hipR,initial.hipL)),up=norm(sub(initial.chest,initial.pelvis));
 p._forwardSign=dot(cross(side,up),[Math.sin(s.yaw),0,Math.cos(s.yaw)])<0?-1:1;
 const drag=Math.exp(-2.15*dt);
 for(const k of JOINTS){
  const j=p[k],pos=j.p,prev=j.prev;
  j.prev=pos;
  j.p=[pos[0]+(pos[0]-prev[0])*drag,pos[1]+(pos[1]-prev[1])*drag-9.81*dt*dt,pos[2]+(pos[2]-prev[2])*drag];
 }
 for(let i=0;i<8;i++){
  for(const c of s.constraints)distanceConstraint(p[c.a],p[c.b],c.length);
  for(const h of s.hinges)limitHinge(p,h);
  for(const c of s.self)minimumDistance(p[c.a],p[c.b],c.min);
  for(const [a,b] of SEGMENTS)capsuleContact(p[a],p[b],world,sample);
  for(const k of JOINTS)projectInPlace(p[k].p,p[k].r,world);
 }
 let speed=0,ground=0;
 for(const k of JOINTS){const j=p[k],v=sub(j.p,j.prev),onGround=j.p[1]<=j.r+.003;
  if(onGround){ground++;v[0]*=.70;v[2]*=.70;v[1]=Math.max(0,v[1])*.08;}
  const projected=projectInPlace(add(j.p,v),j.r,world);
  const clipped=sub(projected,j.p);j.prev=sub(j.p,clipped);speed+=len(clipped)/dt;
 }
 s.age+=dt;s.quiet=ground>=2&&speed/JOINTS.length<.28?s.quiet+dt:0;
}
function standPosition(actor,s,valid){
 const p=s.points.pelvis.p,choices=[[p[0],p[2]]];
 for(let r=.15;r<=1.05;r+=.15)for(let i=0;i<12;i++){const a=i*Math.PI/6;choices.push([p[0]+Math.cos(a)*r,p[2]+Math.sin(a)*r]);}
 return choices.find(([x,z])=>valid(actor,x,z));
}
function stepImpulse(actor,s,dt,valid){
 s.age+=dt;
 const speed=Math.hypot(s.vx,s.vz),amount=s.sweep?Math.min(s.remaining,speed*dt):speed*dt,scale=speed>0?amount/speed:0;
 const x=actor.x+s.vx*scale,z=actor.z+s.vz*scale;
 if(valid(actor,x,z)){actor.x=x;actor.z=z;}
 else{if(valid(actor,x,actor.z))actor.x=x;else s.vx=0;if(valid(actor,actor.x,z))actor.z=z;else s.vz=0;}
 const friction=Math.exp(-s.drag*dt);s.vx*=friction;s.vz*=friction;
 if(s.sweep)s.remaining=Math.max(0,s.remaining-amount);
 if(s.age>=s.minimum&&(Math.hypot(s.vx,s.vz)<.27||s.sweep&&s.remaining<=1e-8)){
  if(s.sweep&&s.knockdown&&actor.hp>0){actor.physics=makeRagdoll(actor,s.role,[0,.06,0]);const p=actor.physics.points;for(const k of ['chest','head','headTip'])p[k].prev=sub(p[k].p,[Math.sin(actor.yaw||0)*.035,0,Math.cos(actor.yaw||0)*.035]);}
  else actor.physics=null;
 }
}
export function stepPhysics(actor,dt,world,valid){
 const s=actor.physics;if(!s||s.mode==='corpse')return false;
 if(s.mode==='recover'){s.age+=dt;s.progress=clamp(s.age/s.duration,0,1);if(s.progress>=1)actor.physics=null;return true;}
 s.accumulator=Math.min(.12,(s.accumulator||0)+Math.max(0,dt));
 while(actor.physics===s&&s.accumulator+1e-9>=FIXED_STEP){
  s.accumulator-=FIXED_STEP;
  if(s.mode==='impulse')stepImpulse(actor,s,FIXED_STEP,valid);
  else{
   ragStep(s,world,FIXED_STEP);const p=s.points.pelvis.p;
   actor.x=p[0];actor.z=p[2];
   if(s.quiet>.24||(s.age>3.5&&s.points.pelvis.p[1]<BODY_HEIGHT[s.role]*.35)){
    for(const k of JOINTS)s.points[k].prev=s.points[k].p.slice();
    if(s.dead)s.mode='corpse';
    else{const stand=standPosition(actor,s,valid);if(stand){actor.x=stand[0];actor.z=stand[1];if(s.quickRecovery){s.quickLanded=true;actor.physics=null;actor.vx=actor.vz=0;}else{s.mode='recover';s.age=0;s.duration=.85;s.progress=0;s.accumulator=0;}}}
    break;
   }
  }
 }
 return true;
}
export function physicalState(actor){
 const s=actor.physics;if(!s)return null;
 if(s.mode==='impulse')return {clip:'Hit_A',key:s,progress:clamp(s.age/Math.max(.32,s.minimum),0,1),physical:s};
 if(s.mode==='recover')return {clip:'Lie_StandUp',key:s,progress:s.progress,physical:s,recover:true};
 return {physical:s,ragdoll:true,clip:'Lie_Down',key:s};
}

// Success changes presentation and the terminal recovery state, not the physical
// joint positions, velocities, collision solver or collision-resolved destination.
export function armQuickRecovery(s){
 if(!s||s.mode!=='ragdoll'||s.dead)return false;
 s.quickRecovery=true;s.recoveryAt=s.age;return true;
}
export function visualRagdollPoints(s){
 const actual=Object.fromEntries(JOINTS.map(k=>[k,s.points[k].p]));
 if(!s.quickRecovery||s.dead)return actual;
 const t=clamp((s.age-s.recoveryAt)/.32,0,1),blend=t*t*(3-2*t),p=actual.pelvis,h=BODY_HEIGHT[s.role];
 // A short twist/tuck unfolds into an upright pose, anchored to the live pelvis.
 // This is a render-only procedural pose, never fed back to the solver.
 const twist=Math.sin(Math.PI*t)*.85,yaw=s.yaw+twist;
 const pose=anatomicalPose({x:p[0],z:p[2],yaw},s.role);
 const lift=Math.max(0,p[1]-pose.pelvis[1])+.11*Math.sin(Math.PI*t);
 const tuck=Math.sin(Math.PI*t)*.12*h;
 return Object.fromEntries(JOINTS.map(k=>{
  const goal=pose[k].slice();goal[1]+=lift;
  if(k.startsWith('knee')||k.startsWith('ankle')||k.startsWith('toe')){goal[1]+=tuck*(k.startsWith('knee')?1:.65);goal[0]+=Math.sin(yaw)*tuck;goal[2]+=Math.cos(yaw)*tuck;}
  if(k.startsWith('hand')||k.startsWith('elbow'))goal[1]+=tuck;
  return [k,actual[k].map((v,i)=>i===1?Math.max(s.points[k].r,v+(goal[i]-v)*blend):v+(goal[i]-v)*blend)];
 }));
}
