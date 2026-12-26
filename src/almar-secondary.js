/**
 * Almar • secondary motion for the 81-joint character.
 *
 * const cloth = bindAlmarMotion(BABYLON, actorRoot)
 * // After animating the skeleton and moving the actor root, once per frame
 * cloth.update(dtSeconds, {wind:[.4,0,0], refocus:0, witness:0, discharge:0})
 *
 * Use world-space wind (metres/sec), simulation time (seconds) and effects
 * between 0 and 1. Pulse discharge for about 0.15 s. Pass travel:[vx,vy,vz]
 * for a stationary preview only. Movement of the actor is sensed automatically.
 * The scarf rests beneath the shoulder blades during a backward fall.
 * Use groundY for the support plane in world metres if the arena floor
 * is above or below zero. Supply the ground height under the actor on slopes.
 * Use cloth.reset() on respawn, seeking or teleporting.
 * Automatic alternative to manual update for scenes with a real-time clock
 * const stop = cloth.attach(scene, () => ({wind:[0,0,1]}))
 * Call stop() to detach, then resample an animation to restore its baked motion.
 * Supply one GLB instance with linked glTF transform nodes, in metres.
 * The module replaces only the spring rotations to avoid double simulation.
 */
export const layout = {
 "Brow_R": {
  "parent": "mixamorig:Head",
  "root": [
   -0.039,
   -0.113,
   1.654
  ],
  "length": [
   0.045,
   0.063
  ],
  "type": "fringe",
  "side": -1,
  "keys": [
   "SM_Brow_R_01",
   "SM_Brow_R_02"
  ],
  "q0": [
   0.99595928,
   -2e-8,
   2.6e-7,
   0.08980618
  ]
 },
 "Brow_L": {
  "parent": "mixamorig:Head",
  "root": [
   0.032,
   -0.116,
   1.658
  ],
  "length": [
   0.044,
   0.044,
   0.05
  ],
  "type": "fringe",
  "side": 1,
  "keys": [
   "SM_Brow_L_01",
   "SM_Brow_L_02",
   "SM_Brow_L_03"
  ],
  "q0": [
   0.99595928,
   -2e-8,
   2.6e-7,
   0.08980627
  ]
 },
 "Temple_L": {
  "parent": "mixamorig:Head",
  "root": [
   0.061,
   -0.087,
   1.653
  ],
  "length": [
   0.048,
   0.058
  ],
  "type": "flyaway",
  "side": 1,
  "keys": [
   "SM_Temple_L_01",
   "SM_Temple_L_02"
  ],
  "q0": [
   0.99595928,
   -2e-8,
   2.6e-7,
   0.08980618
  ]
 },
 "Temple_R": {
  "parent": "mixamorig:Head",
  "root": [
   -0.057,
   -0.086,
   1.649
  ],
  "length": [
   0.041,
   0.058
  ],
  "type": "flyaway",
  "side": -1,
  "keys": [
   "SM_Temple_R_01",
   "SM_Temple_R_02"
  ],
  "q0": [
   0.99595928,
   -2e-8,
   2.6e-7,
   0.08980621
  ]
 },
 "Knot": {
  "parent": "mixamorig:Head",
  "root": [
   0,
   0.081,
   1.701
  ],
  "length": [
   0.065
  ],
  "type": "tie",
  "side": 0,
  "keys": [
   "SM_Knot_01"
  ],
  "q0": [
   0.99595928,
   -2e-8,
   2.6e-7,
   0.08980589
  ]
 },
 "Nape": {
  "parent": "mixamorig:Head",
  "root": [
   0,
   0.037,
   1.598
  ],
  "length": [
   0.055
  ],
  "type": "tie",
  "side": 0,
  "keys": [
   "SM_Nape_01"
  ],
  "q0": [
   0.99595928,
   -2e-8,
   2.6e-7,
   0.08980588
  ]
 },
 "Scarf_Outer": {
  "parent": "mixamorig:Spine2",
  "root": [
   0.144,
   0.114,
   1.409
  ],
  "length": [
   0.072,
   0.075,
   0.082
  ],
  "type": "scarf",
  "side": 1,
  "keys": [
   "SM_Scarf_Outer_01",
   "SM_Scarf_Outer_02",
   "SM_Scarf_Outer_03"
  ],
  "q0": [
   -0.99968809,
   0,
   1.3e-7,
   0.02497497
  ]
 },
 "Scarf_Inner": {
  "parent": "mixamorig:Spine2",
  "root": [
   0.067,
   0.124,
   1.41
  ],
  "length": [
   0.069,
   0.074,
   0.066
  ],
  "type": "scarf",
  "side": -1,
  "keys": [
   "SM_Scarf_Inner_01",
   "SM_Scarf_Inner_02",
   "SM_Scarf_Inner_03"
  ],
  "q0": [
   -0.99968809,
   0,
   1.3e-7,
   0.02497499
  ]
 },
 "Scarf_Lap": {
  "parent": "mixamorig:Spine2",
  "root": [
   0.116,
   -0.103,
   1.382
  ],
  "length": [
   0.057,
   0.08
  ],
  "type": "lap",
  "side": 1,
  "keys": [
   "SM_Scarf_Lap_01",
   "SM_Scarf_Lap_02"
  ],
  "q0": [
   -0.99968809,
   0,
   1.3e-7,
   0.02497497
  ]
 },
 "Coat_Front_R": {
  "parent": "mixamorig:RightUpLeg",
  "root": [
   -0.109,
   -0.128,
   0.942
  ],
  "length": [
   0.169,
   0.244
  ],
  "type": "front",
  "side": -1,
  "keys": [
   "SM_Coat_Front_R_01",
   "SM_Coat_Front_R_02"
  ],
  "q0": [
   -0.00757061,
   -0.99971348,
   -0.02270808,
   0.00003619
  ]
 },
 "Coat_Back_R": {
  "parent": "mixamorig:RightUpLeg",
  "root": [
   -0.109,
   0.093,
   0.942
  ],
  "length": [
   0.169,
   0.244
  ],
  "type": "back",
  "side": -1,
  "keys": [
   "SM_Coat_Back_R_01",
   "SM_Coat_Back_R_02"
  ],
  "q0": [
   -0.00757061,
   -0.99971348,
   -0.02270808,
   0.00003619
  ]
 },
 "Coat_Front_L": {
  "parent": "mixamorig:LeftUpLeg",
  "root": [
   0.109,
   -0.128,
   0.942
  ],
  "length": [
   0.169,
   0.244
  ],
  "type": "front",
  "side": 1,
  "keys": [
   "SM_Coat_Front_L_01",
   "SM_Coat_Front_L_02"
  ],
  "q0": [
   -0.00757062,
   0.99971348,
   0.02270808,
   0.00003583
  ]
 },
 "Coat_Back_L": {
  "parent": "mixamorig:LeftUpLeg",
  "root": [
   0.109,
   0.093,
   0.942
  ],
  "length": [
   0.169,
   0.244
  ],
  "type": "back",
  "side": 1,
  "keys": [
   "SM_Coat_Back_L_01",
   "SM_Coat_Back_L_02"
  ],
  "q0": [
   -0.00757062,
   0.99971348,
   0.02270808,
   0.00003583
  ]
 },
 "Sash": {
  "parent": "mixamorig:LeftUpLeg",
  "root": [
   0.115,
   -0.149,
   0.946
  ],
  "length": [
   0.091,
   0.1
  ],
  "type": "sash",
  "side": 1,
  "keys": [
   "SM_Sash_01",
   "SM_Sash_02"
  ],
  "q0": [
   -0.00757062,
   0.99971342,
   0.02270812,
   0.00003583
  ]
 }
};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), deg=Math.PI/180,zero=[0,0,0];
const dot=(a,b,i)=>a[0]*b[i]+a[1]*b[i+1]+a[2]*b[i+2];
const mul=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c];
function localRotation(pitch,side) {
  const a=pitch*deg/2,b=-side*deg/2;
  return [Math.sin(a)*Math.cos(b),-Math.sin(a)*Math.sin(b),Math.cos(a)*Math.sin(b),Math.cos(a)*Math.cos(b)];
}
// During a fall the inner and outer scarf tails fan apart under the torso.
// Each local correction is applied in the same order as the authored pose.
const fold=(pitch,side)=>{
 const a=pitch*deg/2,b=-side*deg/2;
 return mul([0,0,Math.sin(b),Math.cos(b)],[Math.sin(a),0,0,Math.cos(a)]);
};
const grounded={
 Scarf_Outer:[fold(-19,20),fold(9,10),fold(7,-7)],
 Scarf_Inner:[fold(-27,-13),fold(14,7),fold(9,4)]
};
function soften(x){
 const t=clamp(x,0,1);
 return t*t*(3-2*t);
}
function blendRotation(q,r,t){
 const v=q.map((x,i)=>x+(r[i]-x)*t);
 const d=Math.hypot(...v);
 return v.map(x=>x/d);
}
// Angular stops follow the thigh, torso and head attachment frames.
// Columns: angular frequency, damping ratio, min and max pitch,
// maximum lateral deflection, inertial coupling and gravity response.
const limits={
 fringe:[21,.58,-15,2.6,12,.33,.12],flyaway:[18,.53,-18,4,14,.43,.13],
 tie:[23,.66,-6,12,14,.29,.10],scarf:[13.4,.51,-3,62,23,.87,.53],
 lap:[17,.69,-15,.9,7,.32,.13],sash:[15,.61,-19,0,8,.21,.13],
 front:[18,.71,-9,.45,4.5,.091,.08],back:[16.8,.70,-.35,16,5.5,.12,.13]
};
const makeState=([id,c],index)=>({
 id,c,phase:index*1.8,pos:null,vel:null,accel:[0,0,0],
 parts:c.keys.map(()=>({p:0,s:0,dp:0,ds:0}))
});
/** A sample holds pivot xyz, unit right xyz and unit back xyz, Y up. */
export function springSolver(){
 let state=Object.entries(layout).map(makeState);
 function reset(){state=Object.entries(layout).map(makeState)}
 function step(dt,samples,options={}){
  if(!(dt>0) || !Number.isFinite(dt))throw new RangeError("Use positive elapsed seconds");
  if(dt>.125){reset();dt=1/30;}
  const wind=options.wind??zero,travel=options.travel??zero;
  const rise=clamp(options.witness||0,0,1),charge=clamp(options.refocus||0,0,1),burst=clamp(options.discharge||0,0,1);
  const results={};
  const n=Math.max(1,Math.ceil(dt*120)), h=dt/n;
  for(let i=0;i<state.length;i++){
   const a=state[i],b=samples[i],c=a.c,typ=c.type,sign=c.side;
   const [freq,zeta,lo,hi,wide,inertia,gravity]=limits[typ];
   const flow=[0,0,0];
   if(!a.pos){a.pos=b.slice(0,3);a.vel=Array.from(travel);}
   const alpha=1-Math.exp(-dt*25);
   for(let k=0;k<3;k++){
    const v=clamp((b[k]-a.pos[k])/dt+travel[k],-11,11);
    const acc=clamp((v-a.vel[k])/dt,-48,48);
    a.accel[k]+=(acc-a.accel[k])*alpha;
    a.pos[k]=b[k];a.vel[k]=v;
    flow[k]=clamp(wind[k]-v,-8,8);
   }
   const ax=dot(a.accel,b,3),ay=dot(a.accel,b,6),x=dot(flow,b,3),y=dot(flow,b,6);
   const g=gravity*(1-.81*rise)*57.3;
   let p=-inertia*ay-g*b[7],s=-inertia*ax-g*b[4];
   if(typ==='scarf'){
    p+=3.3+(6.9+.77*sign)*y+34*rise+13*charge+47*burst;
    s+=4.5*x+sign*(3.6+rise*6+charge*4+burst*9);
   }else if(typ==='lap'||typ==='sash'){
    p+=-2.4+.82*y-5*rise-8*burst-2.2*charge;
    s+=1.55*x+sign*(2*rise+3.5*burst);
   }else if(typ==='front'||typ==='back'){
    const dir=typ==='front'?-1:1;
    p+=dir*(1.2+3.1*rise+charge+4.5*burst)+(dir<0?.24*y-1.65:.8*y);
    s+=.44*x+sign*(.65+1.85*rise+1.6*burst);
    if(sign*s<-.6)s=-.6*sign;
   }else{
    p+=typ==='tie'?2.3*y+9*rise+9*burst:-1.6+.57*y-5*rise-3*charge-8*burst;
    s+=1.9*x+sign*(.5+.56*Math.max(0,y)+4*rise+1.4*charge+5*burst);
   }
   const flutter=(options.flutter??1)*Math.min(4.5,.52+Math.abs(y)*.84+rise*1.9);
   if(['scarf','tie','flyaway','fringe'].includes(typ)){
    p+=flutter*Math.sin(a.phase)*(typ==='scarf'?1.7:.62);
    s+=flutter*Math.cos(a.phase*1.31);
   }
   a.phase+=dt*(6.4+.35*(i%4)+Math.min(3,Math.abs(y))*.7);
   for(let k=0;k<n;k++){
    let pp=0,ss=0;
    for(let j=0;j<a.parts.length;j++){
     const e=a.parts[j],w=freq*(1-.079*j);
     const share=(j===0?.66:.34)*(a.parts.length===1?1.4:1);
     const gp=clamp(pp+share*p,lo,hi),gs=clamp(ss+share*s,-wide,wide);
     e.dp+=h*(w*w*(gp-e.p)-2*zeta*w*e.dp);
     e.ds+=h*(w*w*(gs-e.s)-2*zeta*w*e.ds);
     e.p+=h*e.dp;e.s+=h*e.ds;
     if(e.p<lo||e.p>hi){e.dp=0;e.p=clamp(e.p,lo,hi)}
     if(Math.abs(e.s)>wide){e.ds=0;e.s=clamp(e.s,-wide,wide)}
     pp=e.p;ss=e.s;
    }
   }
   // The back axis points down as the character lands. Keep integrating the
   // springs during contact so the return to free motion is continuous.
   const height=b[1]-(options.groundY??0);
   const contact=typ==='scarf'?soften((.385-height)/.245)*soften((-.74-b[7])/.21):0;
   let pp=0,ss=0;
   a.parts.forEach((e,j)=>{
    const q=localRotation(e.p-pp,e.s-ss);
    results[c.keys[j]]=contact>0?blendRotation(q,grounded[a.id][j],contact):q;
    pp=e.p;ss=e.s;
   });
  }
  return results;
 }
 return {step,reset};
}
export function bindAlmarMotion(B,actorRoot) {
 const nodes=new Map();
 for(const t of [actorRoot,...actorRoot.getDescendants(false)]){
  const n=String(t.name||'').split('|').at(-1);
  if(n.startsWith('SM_')){
   if(nodes.has(n))throw new Error('Pass a single actor root');
   nodes.set(n,t);
  }
 }
 const chains=Object.values(layout);
 for(const {keys} of chains)for(const n of keys){
  const node=nodes.get(n);
  if(!node)throw new Error('Missing Almar joint '+n);
  if(!node.rotationQuaternion)node.rotationQuaternion=B.Quaternion.Identity();
 }
 const solver=springSolver();
 const write=(n,q)=>nodes.get(n).rotationQuaternion.copyFromFloats(...q);
 let latest=null;
 function resample(){
  if(!latest)return;
  for(const {q0,keys} of chains)for(let i=0;i<keys.length;i++){
   const key=keys[i];
   write(key,i===0?mul(q0,latest[key]):latest[key]);
  }
 }
 const update=(dt,options={})=>{
  if(!(dt>0))return resample();
  const samples=chains.map(({q0,keys})=>{
   write(keys[0],q0);
   const m=nodes.get(keys[0]).computeWorldMatrix(true).m;
   const r=Math.hypot(m[0],m[1],m[2])||1,b=Math.hypot(m[8],m[9],m[10])||1;
   return [m[12],m[13],m[14],m[0]/r,m[1]/r,m[2]/r,m[8]/b,m[9]/b,m[10]/b];
  });
  latest=solver.step(dt,samples,options);
  resample();
 };
 function attach(scene,readOptions=()=>({})){
  const hook=scene.onBeforeRenderObservable;
  const token=hook.add(()=>update(scene.getEngine().getDeltaTime()*.001,readOptions()));
  return ()=>hook.remove(token);
 }
 return {update,reset(){latest=null;solver.reset();},attach};
}
