import {PROPS,newPropWorld} from './prop-definitions.js';
import {FIXED_STEP,projectWorld} from './body-physics.js';
import {BODY_MASS,JOINTS} from './anatomy.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const MAX_SPEED=7,MAX_DEBRIS=48,MAX_SPIN=8;
const spec=p=>PROPS[p.type];
export function propBlocked(state,x,z,r=.33,ignore=null){return state.props.some(p=>!p.broken&&p!==ignore&&Math.hypot(p.x-x,p.z-z)<spec(p).radius+r-.015);}
function capVelocity(p){const n=Math.hypot(p.vx,p.vz);if(n>MAX_SPEED){p.vx*=MAX_SPEED/n;p.vz*=MAX_SPEED/n;}p.spin=clamp(p.spin,-MAX_SPIN,MAX_SPIN);}
export function kickProp(p,jx,jz,off=.18){if(p.broken)return;const d=spec(p);p.vx+=jx/d.mass;p.vz+=jz/d.mass;const n=Math.hypot(jx,jz);p.spin+=off*n/(d.mass*Math.max(.1,d.radius));p.tiltV+=Math.min(4,n/d.mass*.55);p.tiltYaw=Math.atan2(jx,jz);capVelocity(p);}
function shatter(state,p){if(p.broken)return;p.broken=true;state.broken++;const d=spec(p);for(let i=0;i<5&&state.debris.length<MAX_DEBRIS;i++){const a=i*2.399963+p.id*.73,r=d.radius*.45;state.debris.push({type:p.type,x:p.x+Math.cos(a)*r,y:.10+d.height*.32,z:p.z+Math.sin(a)*r,vx:p.vx*.6+Math.cos(a)*1.5,vy:.6+(i%3)*.35,vz:p.vz*.6+Math.sin(a)*1.5,spin:(i%2?1:-1)*3,angle:a,life:8,size:d.radius*(.32+i%2*.1)});}}
export function damageProp(state,p,energy){if(p.broken||!Number.isFinite(p.durability)||energy<=0)return false;p.durability-=energy;if(p.durability<=0){shatter(state,p);return true;}return false;}
export function blastProps(state,x,z,level,radius,clear=()=>true,damage=true){
 if(level<2||level>4)return 0;let count=0;
 for(const p of state.props){if(p.broken)continue;const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);if(d>radius+spec(p).radius||!clear(x,z,p.x,p.z))continue;const n=d||1,fall=1-.5*clamp(d/radius,0,1),j=({2:65,3:105,4:155})[level]*fall;
  kickProp(p,d>1e-6?dx/n*j:0,d>1e-6?dz/n*j:j,.12);if(damage)damageProp(state,p,({2:4,3:11,4:20})[level]*fall);count++;
 }return count;
}
export function strikeProps(state,s,origin,dir,contains,clear=()=>true,id='attack'){
 let count=0;for(const p of state.props){if(p.broken||!contains(s,origin,dir,p,spec(p).radius)||!clear(origin.x,origin.z,p.x,p.z))continue;
  const d=spec(p),j=({attack:22,beat:48,edge:84,arc:98})[id]||38;
  kickProp(p,dir.x*j,dir.z*j,.22);damageProp(state,p,({attack:14,beat:12,edge:32,arc:35})[id]||18);count++;
 }return count;
}
function wallContact(state,p,world,dt){
 const d=spec(p),next=[p.x+p.vx*dt,d.radius,p.z+p.vz*dt],q=projectWorld(next,d.radius,world),dx=q[0]-next[0],dz=q[2]-next[2],n=Math.hypot(dx,dz);
 p.x=q[0];p.z=q[2];if(n>1e-7){const nx=dx/n,nz=dz/n,v=p.vx*nx+p.vz*nz;if(v<0){p.vx-=nx*v*(1+d.restitution);p.vz-=nz*v*(1+d.restitution);damageProp(state,p,.16*d.mass*v*v);}}
}
function pair(state,a,b,world){
 const da=spec(a),db=spec(b),dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),over=da.radius+db.radius-d;if(over<=0)return;
 const nx=d>1e-6?dx/d:1,nz=d>1e-6?dz/d:0,wa=1/da.mass,wb=1/db.mass,w=wa+wb;
 const qa=projectWorld([a.x-nx*over*wa/w,da.radius,a.z-nz*over*wa/w],da.radius,world),qb=projectWorld([b.x+nx*over*wb/w,db.radius,b.z+nz*over*wb/w],db.radius,world);
 a.x=qa[0];a.z=qa[2];b.x=qb[0];b.z=qb[2];
 const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;if(closing<=0)return;
 const j=closing*(1+Math.min(da.restitution,db.restitution))/w;kickProp(a,-nx*j,-nz*j,.06);kickProp(b,nx*j,nz*j,-.06);
 damageProp(state,a,.12*j*closing);damageProp(state,b,.12*j*closing);
}
function standingContact(state,p,entry,world,react){
 const a=entry.actor;if(!entry.alive||a.physics?.points)return;
 const d=spec(p),dx=p.x-a.x,dz=p.z-a.z,n=Math.hypot(dx,dz),over=d.radius+entry.radius-n;if(over<=0)return;
 const nx=n>1e-6?dx/n:1,nz=n>1e-6?dz/n:0;
 const avx=a.physics?.mode==='impulse'?a.physics.vx:a.vx||0,avz=a.physics?.mode==='impulse'?a.physics.vz:a.vz||0;
 const relative=(avx-p.vx)*nx+(avz-p.vz)*nz,wa=entry.immovable?0:1/BODY_MASS[entry.role],wp=1/d.mass,w=wa+wp;
 const q=projectWorld([p.x+nx*over*wp/w,d.radius,p.z+nz*over*wp/w],d.radius,world);p.x=q[0];p.z=q[2];
 const remain=Math.max(0,d.radius+entry.radius-Math.hypot(p.x-a.x,p.z-a.z)),ax=a.x-nx*remain,az=a.z-nz*remain;
 if(!entry.immovable&&entry.valid(ax,az,entry.radius)){a.x=ax;a.z=az;}
 if(relative<=0)return;
 const j=relative*(1+d.restitution)/w, incoming=-(p.vx*nx+p.vz*nz);
 kickProp(p,nx*j,nz*j,.09);
 if(incoming>1.25&&j/BODY_MASS[entry.role]>.45){react(entry,-nx*j,-nz*j);damageProp(state,p,.08*j*incoming);}
}
function ragContact(state,p,entry,world){
 const s=entry.actor.physics;if(!s?.points||s.mode==='recover')return;const d=spec(p);
 // One contact per prop/body/substep, chosen by greatest overlap. Avoid
 // multiplying the same impulse by every nearby anatomical point.
 let best=null;for(const k of JOINTS){const j=s.points[k];if(j.p[1]-j.r>d.height||j.p[1]+j.r<0)continue;const dx=p.x-j.p[0],dz=p.z-j.p[2],n=Math.hypot(dx,dz),over=d.radius+j.r-n;if(over>0&&(!best||over>best.over))best={j,nx:n>1e-6?dx/n:1,nz:n>1e-6?dz/n:0,over};}
 if(!best)return;const {j,nx,nz,over}=best,wp=1/d.mass,wj=j.inv,w=wp+wj;
 const q=projectWorld([p.x+nx*over*wp/w,d.radius,p.z+nz*over*wp/w],d.radius,world);p.x=q[0];p.z=q[2];
 const remain=Math.max(0,d.radius+j.r-Math.hypot(p.x-j.p[0],p.z-j.p[2]));
 const corrected=projectWorld([j.p[0]-nx*remain,j.p[1],j.p[2]-nz*remain],j.r,world);
 // Preserve previous velocity when correcting penetration.
 j.prev=j.prev.map((v,i)=>v+corrected[i]-j.p[i]);j.p=corrected;
 const closing=clamp(((j.p[0]-j.prev[0])/FIXED_STEP-p.vx)*nx+((j.p[2]-j.prev[2])/FIXED_STEP-p.vz)*nz,0,10);
 if(closing<=.05)return;const impulse=Math.min(120,closing*(1+d.restitution)/w);kickProp(p,nx*impulse,nz*impulse,.10);j.prev[0]+=nx*impulse*wj*FIXED_STEP;j.prev[2]+=nz*impulse*wj*FIXED_STEP;
 const vx=(j.p[0]-j.prev[0])/FIXED_STEP,vz=(j.p[2]-j.prev[2])/FIXED_STEP,speed=Math.hypot(vx,vz);if(speed>8.5){j.prev[0]=j.p[0]-vx/speed*8.5*FIXED_STEP;j.prev[2]=j.p[2]-vz/speed*8.5*FIXED_STEP;}
 if(s.mode==='corpse'&&impulse>1){s.mode='ragdoll';s.age=s.quiet=0;}
 damageProp(state,p,.10*impulse*closing);
}
export function stepProps(state,dt,world,actors=[],react=()=>{}){
 if(!state.props.length&&!state.debris.length)return;
 state.accumulator=Math.min(.10,state.accumulator+Math.max(0,dt));
 while(state.accumulator+1e-9>=FIXED_STEP){state.accumulator-=FIXED_STEP;
  for(const p of state.props){if(p.broken)continue;const d=spec(p);
   if(Math.hypot(p.vx,p.vz)>.006)wallContact(state,p,world,FIXED_STEP);
   const friction=Math.exp(-d.drag*FIXED_STEP);p.vx*=friction;p.vz*=friction;p.spin*=Math.exp(-2.8*FIXED_STEP);p.yaw+=p.spin*FIXED_STEP;
   p.tiltV+=(-12*p.tilt-4*p.tiltV)*FIXED_STEP;p.tilt=clamp(p.tilt+p.tiltV*FIXED_STEP,-.72,.72);
  }
  for(let i=0;i<state.props.length;i++){const a=state.props[i];if(a.broken)continue;for(let j=i+1;j<state.props.length;j++){const b=state.props[j];if(!a.broken&&!b.broken)pair(state,a,b,world);}for(const e of actors){if(a.broken)break;if(e.actor.physics?.points&&e.actor.physics.mode!=='recover')ragContact(state,a,e,world);else standingContact(state,a,e,world,react);}}
  for(const p of state.props)if(!p.broken)capVelocity(p);
  for(const p of state.debris){p.life-=FIXED_STEP;p.vy-=9.81*FIXED_STEP;const q=projectWorld([p.x+p.vx*FIXED_STEP,p.y+p.vy*FIXED_STEP,p.z+p.vz*FIXED_STEP],p.size*.4,world);p.x=q[0];p.y=q[1];p.z=q[2];if(p.y<=p.size*.4+.001){p.vy=Math.max(0,-p.vy*.15);p.vx*=.88;p.vz*=.88;p.spin*=.87;}p.angle+=p.spin*FIXED_STEP;}
  state.debris=state.debris.filter(p=>p.life>0);
 }
}
