// Almar's 60 Hz motion study. Read it on the combat clock, including hitstop.
// The study has no authority over capsule travel, attack orientation or cost.
import {bapProgress,clamp01} from './flow.js';
import {startStance} from './flow-steps.js';
import {qmul,inv} from './martial-motion.js';
import {bodyNames,fingerNames,bootBind,performanceKeys,gripKeys} from './flow-track.js';

const mix=(x,y,t)=>x+(y-x)*t;
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x);};
const segments=[[0,24,43],[43,70,94],[94,124,146]];
export function flowFrame(pose){
 const {combo:t,t:time,windup,phase,progress,key}=pose;
 const [entry,load,exit]=segments[t-1];
 if(pose.riposte)return ['Riposte',phase==='recovery'?10:time<windup?mix(1,3,time/windup):mix(3,10,bapProgress(pose))];
 let f=phase==='recovery'?exit+(t===3?38*clamp01(progress??time/pose.duration):0):
   time<windup?mix(entry,load,time/windup):mix(load,exit,bapProgress(pose));
 // A second Pierce starts on the low release of Impale, not on the guard.
 if(t===1&&(key?.linked||key?.entry?.stage===3)&&f<21)f+=185;
 return [['Pierce','Reave','Impale'][t-1],f];
}

function decode(data){
 const raw=atob(data),keys=new Float32Array(raw.length/2);
 for(let i=0;i<keys.length;i++){
  const lo=raw.charCodeAt(2*i),hi=raw.charCodeAt(2*i+1);
  keys[i]=((hi<<24|lo<<16)>>16)/32767;
 }
 return keys;
}
const track=decode(performanceKeys),grips=decode(gripKeys);
// 14 joint rotations, two grip pressures, pelvis XYZ,
// hip yaw and planted/advancing foot angles (radians / 2).
const stride=70,gripStride=fingerNames.length*4;
function interpolate(out,off,keys,i,j,u){
 const dot=keys[i]*keys[j]+keys[i+1]*keys[j+1]+keys[i+2]*keys[j+2]+keys[i+3]*keys[j+3];
 const v=dot<0?-u:u;
 let length=0;
 for(let k=0;k<4;k++){
  const n=keys[i+k]*(1-u)+keys[j+k]*v;
  out[off+k]=n;length+=n*n;
 }
 const scale=1/Math.sqrt(length);
 for(let k=0;k<4;k++)out[off+k]*=scale;
}

const rotate=(q,p)=>qmul(qmul(q,[...p,0]),inv(q)).slice(0,3);
const norm=([x,y,z])=>{const k=1/(Math.hypot(x,y,z)||1);return [x*k,y*k,z*k];};
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const dot=([a,b,c],[x,y,z])=>a*x+b*y+c*z;
const turn=y=>[0,Math.sin(y/2),0,Math.cos(y/2)];
const pitch=x=>[Math.sin(x/2),0,0,Math.cos(x/2)];

// Map the bind leg's +Y to the solved segment, +Z into the knee plane.
// The twist around the long axis is important on a wide, deep stance.
function legBasis(y,pole){
 const x=norm(cross(y,pole)),z=cross(x,y);
 const w=1+x[0]+y[1]+z[2];
 let q;
 if(w>1e-5)q=[y[2]-z[1],z[0]-x[2],x[1]-y[0],w];
 else if(z[2]>=x[0])q=[z[0]+x[2],z[1]+y[2],1+z[2]-x[0]-y[1],x[1]-y[0]];
 else q=[1+x[0]-y[1]-z[2],x[1]+y[0],x[2]+z[0],y[2]-z[1]];
 const k=1/Math.hypot(...q);
 return q.map(a=>a*k);
}
function solveLeg(out,pelvis,leg){
 const {delta,pole,indices,shoe,toe}=leg;
 const axis=norm(delta),length=Math.max(.08,Math.min(.821,Math.hypot(...delta)));
 const d=dot(axis,pole),bend=norm(pole.map((v,i)=>v-d*axis[i]));
 const a=.449108,b=.374939,along=(a*a-b*b+length*length)/(2*length);
 const height=Math.sqrt(Math.max(0,a*a-along*along));
 const knee=axis.map((v,i)=>v*along+height*bend[i]);
 const thigh=legBasis(norm(knee),bend),shin=legBasis(norm(axis.map((v,i)=>v*length-knee[i])),bend);
 out.set(qmul(inv(pelvis),thigh),indices[0]);
 out.set(qmul(inv(thigh),shin),indices[1]);
 out.set(qmul(inv(shin),shoe),indices[2]);
 out.set(qmul(inv(shoe),toe),indices[3]);
}

export function bindFlowPose(bank){
 const {offsets,buffer,sample,blend}=bank;
 const body=bodyNames.map(n=>offsets[n]),fingers=fingerNames.map(n=>offsets[n]);
 const legs=['Left','Right'].map(side=>({
  indices:['UpLeg','Leg','Foot','ToeBase'].map(n=>offsets[side+n])
 }));
 const neutral=buffer(),guard=buffer(),still=startStance({x:0,z:1},null);
 sample(neutral,'Idle',0);
 function read(out,f){
  out.set(neutral);
  const index=Math.floor(f),i=index*stride,j=Math.min(index+1,206)*stride,u=f-index;
  const key=n=>mix(track[i+n],track[j+n],u);
  for(let m=0;m<body.length;m++)interpolate(out,body[m],track,i+m*4,j+m*4,u);
  for(let side=0;side<2;side++){
   const flex=16*clamp01(key(56+side)),bin=Math.min(15,Math.floor(flex));
   for(let m=side*15;m<side*15+15;m++){
    const k=bin*gripStride+m*4;
    interpolate(out,fingers[m],grips,k,k+gripStride,flex-bin);
   }
  }
  for(let m=0;m<3;m++)out[m]=key(58+m);
  return key;
 }
 const guardKeys=read(guard,178);
 return function compose(out,pose,frame=flowFrame(pose)[1]){
  const a=pose.key,feet=a?.feet||still;
  const settling=pose.phase==='recovery';
  const keys=read(out,pose.riposte?(settling?43:24+19*bapProgress(pose)):frame);
  const relax=settling?smooth(pose.progress??pose.t/pose.duration):0;
  // Keep Riposte's own attack, and settle a partial chain from the exact
  // last sample. Impale has its own authored follow-through into guard.
  if(pose.riposte){
   const y=out[1];
   sample(out,'Riposte',frame);
   out[1]=y;
  }
  if(relax&&pose.combo!==3)blend(out,out,guard,relax);
  const angle=n=>2*mix(keys(n),guardKeys(n),pose.combo===3?0:relax);
  const advancing=feet.advancing;
  const pelvis=out.subarray(offsets.Hips,offsets.Hips+4);
  // Preserve the study's lower moving centre of mass. Each boot's roll
  // pivots on its toe or heel instead of translating through the floor.
  out[1]-=.046*advancing;
  const dropLift=settling?0:1-smooth((bapProgress(pose)-.80)/.20);
  for(let i=0;i<2;i++){
   const leg=legs[i],foot=feet.steps[i],sign=i?-1:1;
   const yaw=mix(angle(62+2*i),angle(66+2*i),advancing);
   const roll=mix(angle(63+2*i),angle(67+2*i),advancing);
   const y=turn(yaw),rot=qmul(y,pitch(roll));
   const point=[0,-.133,roll>0?.117:-.052];
   const flat=rotate(y,point),toe=rotate(rot,point);
   const hip=rotate(pelvis,[sign*.122344,-.046973,-.010169]);
   const x=foot.x+flat[0]-toe[0]-hip[0]-out[0];
   const z=foot.z+flat[2]-toe[2]-hip[2]-out[2];
   const h=.135+flat[1]-toe[1]-hip[1]+foot.lift*dropLift;
   const theta=yaw+sign*.227+.16*angle(61);
   leg.pole=[Math.sin(theta),0,Math.cos(theta)];
   leg.delta=[x,h,z];
   leg.shoe=qmul(rot,bootBind[2*i]);
   leg.toe=qmul(qmul(y,pitch(Math.min(roll,.01745))),bootBind[2*i+1]);
  }
  // Weight a long or reversed step towards the boot that would otherwise
  // overextend. This is local to the skeleton. Never move the capsule.
  let shiftX=0,shiftZ=0;
  for(const {delta:[x,,z]} of legs){
   const r=Math.hypot(x,z);
   if(r>.45){
    const weight=(r-.45)*smooth((r-.45)/.16)/r;
    shiftX+=x*weight;shiftZ+=z*weight;
   }
  }
  out[0]+=shiftX;out[2]+=shiftZ;
  for(const {delta} of legs){
   delta[0]-=shiftX;delta[2]-=shiftZ;
   const [x,h,z]=delta;
   out[1]=Math.min(out[1],h+Math.sqrt(Math.max(.105,.817**2-x*x-z*z)));
  }
  for(const leg of legs){leg.delta[1]-=out[1];solveLeg(out,pelvis,leg);}
 };
}
