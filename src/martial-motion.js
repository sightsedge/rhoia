import {reaveAngle,stepOffset} from './flow.js';
// Presentation-only articulation in the custom Almar rig's original local XYZ
// convention (+Z forward, Y up). Committed attacks articulate the full body.
const clamp=t=>Math.max(0,Math.min(1,t));
export const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
// Equivalent to scipy Rotation.from_euler('xyz', degrees), used by Almar's
// original asset builder. No reliance on Babylon's yaw/pitch/roll order.
export function martialQuaternion(e){
 const [x,y,z]=e.map(a=>a*Math.PI/360),a=Math.sin(x),b=Math.cos(x),c=Math.sin(y),d=Math.cos(y),f=Math.sin(z),g=Math.cos(z);
 return [a*d*g-b*c*f,b*c*g+a*d*f,b*d*f-a*c*g,b*d*g+a*c*f];
}

 // Left-handed martial form. A common motion clock drives the body and weapon.
 // The custom Almar asset's left shoulder/forearm rest vectors are measured
 // from its authored joints, not guessed from a vertical T-pose.
 const RAD=Math.PI/180;
 const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
 const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const inv=q=>[-q[0],-q[1],-q[2],q[3]],rotate=(q,v)=>qmul(qmul(q,[...v,0]),inv(q)).slice(0,3);
 function arc(a,b){a=unit(a);b=unit(b);const d=dot(a,b);return d<-.999999?[...unit(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0])),0]:unit([...cross(a,b),1+d]);}
 function euler(q){const [x,y,z,w]=q;return [Math.atan2(2*(w*x+y*z),1-2*(x*x+y*y)),Math.asin(Math.max(-1,Math.min(1,2*(w*y-z*x)))),Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))].map(x=>x/RAD);}
 const vecMix=(a,b,f)=>a.map((x,i)=>mix(x,b[i],f));


// The procedural renderer shares the live clip timings and leg transfer.
export function meleeForm(stage,t,windup,duration){
 const u=clamp((t-windup)/(duration-windup)),load=smooth(t/windup);
 const launch=smooth(u/(stage===3?.32:.56)),post=smooth((u-.56)/.44);
 const angle=stage===2?reaveAngle(u)/RAD:0;
 const ready=[-.12,-.28,.2];
 let hand,yaw,right=[.12,-.28,.15];
 if(stage===1){
  hand=vecMix(vecMix(ready,[-.17,-.12,-.28],load),[0,-.035,.535-.055*post],launch);
  yaw=mix(-36*load,85-16*post,launch);
  right=vecMix(right,[.24,-.20,-.22],launch);
 }else if(stage===2){
  hand=vecMix(ready,[Math.sin(angle*RAD)*.51,-.06,Math.cos(angle*RAD)*.51],load);
  yaw=angle*.67*load;
  right=vecMix(right,[.22,-.16,.16],load);
 }else{
  hand=vecMix(vecMix(ready,[.13,-.11,.28],load),[-.02-.15*post,-.025,.525-.10*post],launch);
  right=vecMix(vecMix(right,[-.13,-.11,.28],load),[.045+.15*post,-.06,.48-.10*post],launch);
  yaw=load*(-14+29*launch);
 }
 return {yaw,angle,hand,right,launch,post,load,u,sweepStart:windup,sweepEnd:windup+.94*(duration-windup)};
}

function limbSolve(restA,restB,target,pole){
 const l1=Math.hypot(...restA),l2=Math.hypot(...restB),axis=unit(target),d=Math.max(Math.abs(l1-l2)+.001,Math.min(l1+l2-.001,Math.hypot(...target)));
 let bend=unit(sub(pole,mul(axis,dot(axis,pole))));if(Math.hypot(...bend)<.01)bend=unit(cross(axis,Math.abs(axis[0])<.8?[1,0,0]:[0,0,1]));
 const along=(l1*l1-l2*l2+d*d)/(2*d),elbow=add(mul(axis,along),mul(bend,Math.sqrt(Math.max(0,l1*l1-along*along)))),hand=mul(axis,d);
 const upper=arc(restA,elbow),fore=arc(restB,rotate(inv(upper),sub(hand,elbow)));
 return {upper,fore,knee:elbow,foot:hand};
}
function armForm(side,hand,yaw){
 const sign=side==='L'?-1:1,a=[sign*.131,-.253,.005],b=[sign*.112,-.230,.020],torso=martialQuaternion([0,yaw,0]);
 const solved=limbSolve(a,b,rotate(inv(torso),hand),rotate(inv(torso),[sign*.65,-1,-.30]));
 return {['shoulder'+side]:euler(solved.upper),['elbow'+side]:euler(solved.fore),['hand'+side]:[0,0,0]};
}
// Measured Mixamo pivots. Align the leg's local +Y with each solved bone
// and preserve the boot's original world orientation through the hip turn.
export {qmul,inv};
export function solvePlantedLeg(pelvis,root,sign,offset){
 const pivot=rotate(pelvis,[sign*.122344,-.046973,-.010169]);
 const target=sub([sign*.15+offset[0]-root[0],.13654+offset[1]-root[1],
  (sign===1?.082:-.105)+offset[2]-root[2]],pivot);
 const leg=limbSolve([0,-.449108,0],[0,-.37494,0],target,[.16*sign,0,1]);
 const thigh=qmul(leg.upper,[0,0,1,0]);
 const shin=qmul(qmul(leg.upper,leg.fore),[0,0,1,0]);
 return {thigh,shin};
}
function lowerForm(stage,t,hit,form,action){
 const load=form.load??smooth(t/(hit*.65));
 const drop=.055+(stage===3?.075:.045)*load*(1-(form.recover||0));
 const rotations={},legs={};
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1,stance=side==='L'?.12:-.12;
  const [dx,dy,dz]=stepOffset(action,-sign);
  const a=[sign*.010,-.392,.012],b=[sign*.005,-.388,-.018];
  const leg=limbSolve(a,b,[sign*.042+dx,-.780+drop+dy,stance-.006+dz],[sign*.18,0,1]);
  const ankle=qmul(inv(qmul(leg.upper,leg.fore)),martialQuaternion([0,sign*9,0]));
  rotations['hip'+side]=euler(leg.upper);rotations['knee'+side]=euler(leg.fore);rotations['ankle'+side]=euler(ankle);
  legs[side]={knee:leg.knee,foot:leg.foot};
 }
 return {rotations,legs,pelvisDrop:drop,rootLift:0};
}
export function martialPose(stage,t,windup,duration,impactTime,action){
 const settling=action?.phase==='recovery';
 const s=action?.spec;
 const form=settling?meleeForm(stage,s.duration,s.windup,s.duration):meleeForm(stage,t,windup,duration);
 const recover=settling?smooth(t/duration):0;
 if(!settling&&action?.entry){
  const e=action.entry,from=meleeForm(e.stage,1,.5,1),blend=smooth(t/.15);
  form.hand=vecMix(vecMix(from.hand,[-.12,-.2,.25],e.recover),form.hand,blend);
  form.right=vecMix(vecMix(from.right,[.12,-.25,.18],e.recover),form.right,blend);
  form.yaw=mix(from.yaw*(1-e.recover),form.yaw,blend);
 }
 form.hand=vecMix(form.hand,[-.12,-.2,.25],recover);
 form.right=vecMix(form.right,[.12,-.25,.18],recover);
 form.yaw*=1-recover;form.recover=recover;
 form.weight=settling||action?.entry?1:smooth(t/.1);
 const hands={L:form.hand,R:form.right};
 const lower=lowerForm(stage,t,windup,form,action);
 const rotations={spine:[9*Math.sin(form.u*Math.PI),form.yaw*.35,0],chest:[0,form.yaw*.65,0],
  ...armForm('L',hands.L,form.yaw),...armForm('R',hands.R,form.yaw),...lower.rotations};
 return {weight:form.weight,rotations,form,hand:stage===3?'both':'L',hands,legs:lower.legs,pelvisDrop:lower.pelvisDrop,rootLift:0};
}

// Dedicated left-handed overhead javelin throw, planted feet throughout.
export function stayForm(t,windup,duration){
 const hit=Math.max(.001,windup),end=Math.max(hit+.001,duration),u=clamp(t/hit),load=smooth(u/.65),release=smooth((u-.65)/.35),recover=smooth((t-hit)/Math.max(.001,end-hit)),ready=[-.12,-.36,.18];
 const hand=vecMix(vecMix(vecMix(ready,[-.17,.23,-.27],load),[-.02,.16,.51],release),ready,recover);
 return {yaw:mix(-38*load,62,release)*(1-recover),angle:0,hand,pitch:mix(.35,.03,release),recover,weight:smooth(t/Math.min(.075,hit*.3))*smooth((end-t)/Math.min(.12,(end-hit)*.5))};
}
export function stayPose(t,windup,duration){
 const form=stayForm(t,windup,duration),lower=lowerForm(2,t,windup,form),hands={L:form.hand,R:vecMix([.12,-.30,.13],[.12,.04,.32],(1-form.recover)*smooth(t/(windup*.6)))};
 return {weight:form.weight,rotations:{spine:[-6*(1-form.recover),form.yaw*.35,0],chest:[0,form.yaw*.65,0],...armForm('L',hands.L,form.yaw),...armForm('R',hands.R,form.yaw),...lower.rotations},form,hands,hand:'L',legs:lower.legs,pelvisDrop:lower.pelvisDrop,rootLift:0};
}

// A planted, left-hand command; the sabres orbit independently of the torso.
export function makeWayPose(t,windup,duration,sweep=.6){
 const load=smooth(t/windup),q=smooth((t-windup)/sweep),recover=smooth((t-windup-sweep)/Math.max(.001,duration-windup-sweep));
 const ready=[-.12,-.36,.18],raised=[-.22,.27,.25],gesture=vecMix(raised,[-.48,.06,.12],smooth((t-windup)/Math.min(.13,sweep))),hand=vecMix(vecMix(ready,gesture,load),ready,recover),yaw=12*Math.sin(Math.PI*q)*(1-recover);
 const form={yaw,angle:0,hand,recover,weight:smooth(t/.075)*smooth((duration-t)/.12)},lower=lowerForm(2,t,windup,form),hands={L:hand,R:vecMix([.12,-.36,.18],[.25,-.16,.22],load*(1-recover))};
 return {weight:form.weight,rotations:{spine:[-4*load*(1-recover),yaw*.35,0],chest:[0,yaw*.65,0],...armForm('L',hands.L,yaw),...armForm('R',hands.R,yaw),...lower.rotations},form,hands,hand:'L',legs:lower.legs,pelvisDrop:lower.pelvisDrop,rootLift:0};
}

// Floating, still torso and compact wrist command. No locomotion gait.
export function witnessPose(pose){const t=pose?.t||0,active=pose?.id==='dominance',f=active?smooth(t/.13)*(1-smooth((t-1.15)/.35)):0,sign=pose?.key?.sign||1,hand=vecMix([-.19,-.26,.24],[-.28,.05,.36+sign*.04],f),hands={L:hand,R:[.19,-.26,.24]},form={yaw:0,hand,weight:1};return {weight:1,rotations:{spine:[0,0,0],chest:[0,0,0],...armForm('L',hand,0),...armForm('R',hands.R,0),hipL:[-4,0,-2],hipR:[-4,0,2],kneeL:[9,0,0],kneeR:[9,0,0],ankleL:[-5,0,0],ankleR:[-5,0,0]},form,hands,hand:'L',pelvisDrop:0,rootLift:0};}
