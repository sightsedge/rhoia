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


// One uninterrupted sweep clock. Contact is the midpoint, not a new easing
// segment: both sides of contact have identical nonzero angular velocity.
export function meleeForm(stage,t,windup,duration,impactTime=.12){
 const hit=Math.max(.001,windup),end=Math.max(hit+.001,duration),span=Math.min(hit*.35,Math.max(.001,impactTime),(end-hit)*.65),finish=hit+span,start=hit-span,w=clamp(t/hit),load=smooth(w/.65),launch=smooth((w-.65)/.35),post=smooth((t-hit)/Math.max(.001,span)),recover=smooth((t-finish)/Math.max(.001,end-finish));
 const ready=[-.12,-.36,.18],sweep=stage===2;
 const phase=smooth((t-start)/(2*span)),angle=sweep?60-120*phase:0;
 const yaw=sweep?mix(mix(0,58,smooth(t/start)),mix(58,-62,phase),smooth(t/start))*(1-recover):(t<=hit?mix(-34*load,85,launch):mix(85,65,post)*(1-recover));
 let hand,extension=launch;
 if(sweep){
  const prep=[.29,-.10,.27],extended=a=>[Math.sin(a*RAD)*.505,-.045,Math.cos(a*RAD)*.505];
  // Bring the weapon to the circular path BEFORE the active sweep starts.
  extension=smooth((t-start*.72)/Math.max(.001,start*.28));
  hand=vecMix(vecMix(vecMix(ready,prep,smooth(t/Math.max(.001,start*.72))),extended(angle),extension),ready,recover);
 }else hand=t<=hit?vecMix(vecMix(ready,[-.17,-.12,-.28],load),[0,-.035,.535],launch):vecMix([0,-.035,mix(.535,.48,post)],ready,recover);
 return {yaw,angle,hand,launch,extension,recover,post,sweepStart:start,sweepEnd:finish,weight:smooth(t/Math.min(.075,hit*.3))*smooth((end-t)/Math.min(.12,(end-hit)*.5))};
}
// Pierce shares the torso's exact launch and withdrawal curves. Impale
// retains its post-release leap. Movement does not imply Arnaga commitment.
export const PIERCE_STEP=.60,IMPALE_LEAP=.80;
export function commitmentMotion(stage,t,windup,duration){
 const hit=Math.max(.001,windup),end=Math.max(hit+.001,duration),span=Math.min(stage===3?.36:.20,Math.max(.001,end-hit-.075)),q=clamp((t-hit)/span),p=smooth(q),recovery=smooth((t-hit-span)/Math.max(.001,end-hit-span));
 if(stage===1){const f=meleeForm(1,t,hit,end),extension=f.launch*(1-f.recover);return {travel:PIERCE_STEP*extension,progress:extension,q:extension,recovery:f.recover,span,hop:0};}
 return {travel:stage===3?-IMPALE_LEAP*p:0,progress:p,q,recovery,span,hop:stage===3?.23*4*q*(1-q):0};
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
function lowerForm(stage,t,hit,end,form,motion,actualTravel){
 const load=smooth(t/(hit*.65)),recover=stage===3?motion.recovery:form.recover,ready=.055;
 const drop=stage===3?ready+.075*load*(1-motion.progress)+.075*Math.sin(Math.PI*motion.q)+.055*motion.progress*(1-recover):ready+.045*load*(1-recover);
 const rotations={},legs={};
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1,stance=side==='L'?.12:-.12;
  let z=stance,footYaw=sign*9;
  if(stage===1){
   // Lead foot reaches first, rear foot follows. Scale the authored extension
   // down when collision stopped the actual movement, not the whole pose.
   const p=motion.progress,travel=actualTravel===undefined?PIERCE_STEP*p:Math.max(0,actualTravel);
   // Lead leg follows the lunge and retracts; trailing foot anchors to the
   // starting point as far as the authored leg reach permits.
   z+=side==='L'?.10*p: -Math.min(.36,travel*.72);
  }else if(stage===2){z+=sign*.035*Math.sin(form.angle*RAD)*(1-recover);footYaw+=form.angle*.22*(1-recover);}
  else{z+=sign*.06*Math.sin(Math.PI*motion.q);footYaw=sign*12;}
  const a=[sign*.010,-.392,.012],b=[sign*.005,-.388,-.018],target=[sign*.042,-.780+drop,z-.006],leg=limbSolve(a,b,target,[sign*.18,0,1]);
  const ankle=qmul(inv(qmul(leg.upper,leg.fore)),martialQuaternion([0,footYaw,0]));
  rotations['hip'+side]=euler(leg.upper);rotations['knee'+side]=euler(leg.fore);rotations['ankle'+side]=euler(ankle);legs[side]={knee:leg.knee,foot:leg.foot};
 }
 return {rotations,legs,pelvisDrop:drop,rootLift:motion.hop};
}
export function martialPose(stage,t,windup,duration,impactTime=.12,actualTravel){
 const hit=Math.max(.001,windup),end=Math.max(hit+.001,duration),motion=commitmentMotion(stage,t,hit,end);
 let form,hands;
 if(stage===3){
  const gather=smooth(t/(hit*.70)),release=smooth((t-hit*.70)/(hit*.30)),recover=motion.recovery,readyL=[-.12,-.36,.18],readyR=[.12,-.36,.18];
  const gatherL=[.13,-.11,.28],gatherR=[-.13,-.11,.28];
  const left=vecMix(vecMix(vecMix(readyL,gatherL,gather),[.045,-.025,.505],release),readyL,recover);
  const right=vecMix(vecMix(vecMix(readyR,gatherR,gather),[-.045,-.025,.505],release),readyR,recover);
  form={yaw:0,angle:0,hand:left,recover,weight:smooth(t/Math.min(.075,hit*.3))*smooth((end-t)/Math.min(.12,(end-hit)*.5))};hands={L:left,R:right};
 }else{form=meleeForm(stage,t,hit,end,impactTime);hands={L:form.hand,R:[.12,-.30,.13]};}
 const lower=lowerForm(stage,t,hit,end,form,motion,actualTravel);
 const rotations={spine:[stage===3?-5*(1-motion.recovery):0,form.yaw*.35,0],chest:[0,form.yaw*.65,0],...armForm('L',hands.L,form.yaw),...armForm('R',hands.R,form.yaw),...lower.rotations};
 return {weight:form.weight,rotations,form,hand:stage===3?'both':'L',hands,legs:lower.legs,pelvisDrop:lower.pelvisDrop,rootLift:lower.rootLift,motion};
}

// Dedicated left-handed overhead javelin throw, planted feet throughout.
export function stayForm(t,windup,duration){
 const hit=Math.max(.001,windup),end=Math.max(hit+.001,duration),u=clamp(t/hit),load=smooth(u/.65),release=smooth((u-.65)/.35),recover=smooth((t-hit)/Math.max(.001,end-hit)),ready=[-.12,-.36,.18];
 const hand=vecMix(vecMix(vecMix(ready,[-.17,.23,-.27],load),[-.02,.16,.51],release),ready,recover);
 return {yaw:mix(-38*load,62,release)*(1-recover),angle:0,hand,pitch:mix(.35,.03,release),recover,weight:smooth(t/Math.min(.075,hit*.3))*smooth((end-t)/Math.min(.12,(end-hit)*.5))};
}
export function stayPose(t,windup,duration){
 const form=stayForm(t,windup,duration),motion=commitmentMotion(2,t,windup,duration),lower=lowerForm(2,t,windup,duration,form,motion,0),hands={L:form.hand,R:vecMix([.12,-.30,.13],[.12,.04,.32],(1-form.recover)*smooth(t/(windup*.6)))};
 return {weight:form.weight,rotations:{spine:[-6*(1-form.recover),form.yaw*.35,0],chest:[0,form.yaw*.65,0],...armForm('L',hands.L,form.yaw),...armForm('R',hands.R,form.yaw),...lower.rotations},form,hands,hand:'L',legs:lower.legs,pelvisDrop:lower.pelvisDrop,rootLift:0,motion};
}

// A planted, left-hand command; the sabres orbit independently of the torso.
export function makeWayPose(t,windup,duration,sweep=.6){
 const load=smooth(t/windup),q=smooth((t-windup)/sweep),recover=smooth((t-windup-sweep)/Math.max(.001,duration-windup-sweep));
 const ready=[-.12,-.36,.18],raised=[-.22,.27,.25],gesture=vecMix(raised,[-.48,.06,.12],smooth((t-windup)/Math.min(.13,sweep))),hand=vecMix(vecMix(ready,gesture,load),ready,recover),yaw=12*Math.sin(Math.PI*q)*(1-recover);
 const form={yaw,angle:0,hand,recover,weight:smooth(t/.075)*smooth((duration-t)/.12)},motion=commitmentMotion(2,t,windup,duration),lower=lowerForm(2,t,windup,duration,form,motion,0),hands={L:hand,R:vecMix([.12,-.36,.18],[.25,-.16,.22],load*(1-recover))};
 return {weight:form.weight,rotations:{spine:[-4*load*(1-recover),yaw*.35,0],chest:[0,yaw*.65,0],...armForm('L',hands.L,yaw),...armForm('R',hands.R,yaw),...lower.rotations},form,hands,hand:'L',legs:lower.legs,pelvisDrop:lower.pelvisDrop,rootLift:0,motion};
}

// Floating, still torso and compact wrist command. No locomotion gait.
export function witnessPose(pose){const t=pose?.t||0,active=pose?.id==='dominance',f=active?smooth(t/.13)*(1-smooth((t-1.15)/.35)):0,sign=pose?.key?.sign||1,hand=vecMix([-.19,-.26,.24],[-.28,.05,.36+sign*.04],f),hands={L:hand,R:[.19,-.26,.24]},form={yaw:0,hand,weight:1};return {weight:1,rotations:{spine:[0,0,0],chest:[0,0,0],...armForm('L',hand,0),...armForm('R',hands.R,0),hipL:[-4,0,-2],hipR:[-4,0,2],kneeL:[9,0,0],kneeR:[9,0,0],ankleL:[-5,0,0],ankleR:[-5,0,0]},form,hands,hand:'L',pelvisDrop:0,rootLift:0};}
