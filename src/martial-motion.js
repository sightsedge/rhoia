// Presentation-only articulation in the custom Almar rig's original local XYZ
// convention (+Z forward, Y up). Existing gait clips still drive the legs.
const clamp=t=>Math.max(0,Math.min(1,t));
export const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const keys=['chest','shoulderR','elbowR','handR','shoulderL','elbowL'];
const neutral=[[0,0,0],[-6,0,-13],[-12,0,0],[0,0,0],[3,0,13],[-7,0,0]];
// Preparation, contact, and follow-through. No root/pelvis transforms.
const stages={
 1:[
  [[-2,-7,0],[-25,12,12],[-82,0,0],[0,0,-12],[-10,0,8],[-18,0,0]],
  [[4,5,0],[-78,0,10],[-12,0,0],[0,0,8],[-12,0,10],[-15,0,0]],
  [[2,5,0],[-65,0,12],[-22,0,0],[0,0,4],[-8,0,10],[-12,0,0]]
 ],
 2:[
  [[0,12,0],[-48,38,28],[-50,0,0],[0,12,0],[-14,0,8],[-22,0,0]],
  [[1,0,0],[-74,-6,8],[-15,0,0],[0,0,-12],[-12,0,10],[-18,0,0]],
  [[1,-13,0],[-55,-35,-16],[-26,0,0],[0,-12,-12],[-8,0,10],[-12,0,0]]
 ],
 3:[
  [[-3,-4,0],[-33,8,7],[-100,0,0],[12,0,-5],[-22,0,-8],[-42,0,0]],
  [[3,2,0],[-76,0,6],[-15,0,0],[-8,0,6],[-20,0,8],[-35,0,0]],
  [[1,0,0],[-62,0,9],[-30,0,0],[0,0,2],[-12,0,12],[-22,0,0]]
 ]
};
function originalMartialPose(stage,t,windup,duration,impactTime=.12){
 const frames=stages[stage]||stages[1];
 const hit=Math.max(.001,windup),end=Math.max(hit+.001,duration);
 const follow=Math.min(end-.001,hit+Math.max(.001,impactTime));
 const times=[0,hit*.64,hit,follow,end],poses=[neutral,...frames,neutral];
 let i=1;while(i<times.length-1&&t>times[i])i++;
 const f=smooth((t-times[i-1])/Math.max(.001,times[i]-times[i-1]));
 return {weight:smooth(t/Math.min(.10,hit*.4))*smooth((end-t)/Math.min(.16,(end-hit)*.6)),
  rotations:Object.fromEntries(keys.map((k,j)=>[k,poses[i-1][j].map((v,n)=>mix(v,poses[i][j][n],f))]))};
}
// Equivalent to scipy Rotation.from_euler('xyz', degrees), used by Almar's
// original asset builder. No reliance on Babylon's yaw/pitch/roll order.
export function martialQuaternion(e){
 const [x,y,z]=e.map(a=>a*Math.PI/360),a=Math.sin(x),b=Math.cos(x),c=Math.sin(y),d=Math.cos(y),f=Math.sin(z),g=Math.cos(z);
 return [a*d*g-b*c*f,b*c*g+a*d*f,b*d*f-a*c*g,b*d*g+a*c*f];
}

 // Left-handed martial form. A common motion clock drives the body and weapon.
 // The custom Almar asset's left shoulder/forearm rest vectors are measured
 // from its authored joints, not guessed from a vertical T-pose.
 const RAD=Math.PI/180, L1=[-.131,-.253,.005],L2=[-.112,-.230,.020];
 const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
 const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const inv=q=>[-q[0],-q[1],-q[2],q[3]],rotate=(q,v)=>qmul(qmul(q,[...v,0]),inv(q)).slice(0,3);
 function arc(a,b){a=unit(a);b=unit(b);const d=dot(a,b);return d<-.999999?[...unit(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0])),0]:unit([...cross(a,b),1+d]);}
 function euler(q){const [x,y,z,w]=q;return [Math.atan2(2*(w*x+y*z),1-2*(x*x+y*y)),Math.asin(Math.max(-1,Math.min(1,2*(w*y-z*x)))),Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))].map(x=>x/RAD);}
 const vecMix=(a,b,f)=>a.map((x,i)=>mix(x,b[i],f));
 const neutralHand=add(L1,L2);
 export function meleeForm(stage,t,windup,duration,impactTime=.12){
  const hit=Math.max(.001,windup),end=Math.max(hit+.001,duration),follow=Math.min(end-.001,hit+Math.max(.001,impactTime)),w=clamp(t/hit),load=smooth(w/.65),launch=smooth((w-.65)/.35),post=smooth((t-hit)/Math.max(.001,follow-hit)),recover=smooth((t-follow)/Math.max(.001,end-follow));
  const sweep=stage===2;
  const yaw=sweep?(t<=hit?mix(0,58,load)*(1-launch):mix(0,-62,post)*(1-recover)):(t<=hit?mix(-34*load,85,launch):mix(85,65,post)*(1-recover));
  const angle=sweep?(t<=hit?mix(60,0,launch):mix(0,-60,post)):0;
  let hand;
  if(sweep){
   const prep=[.29,-.10,.27],extended=a=>[Math.sin(a*RAD)*.505,-.045,Math.cos(a*RAD)*.505];
   hand=t<=hit?vecMix(vecMix(neutralHand,prep,load),extended(angle),launch):vecMix(extended(angle),neutralHand,recover);
  }else hand=t<=hit?vecMix(vecMix(neutralHand,[-.17,-.12,-.28],load),[0,-.035,.535],launch):vecMix([0,-.035,mix(.535,.48,post)],neutralHand,recover);
  return {yaw,angle,hand,launch,recover,post,weight:smooth(t/Math.min(.075,hit*.3))*smooth((end-t)/Math.min(.12,(end-hit)*.5))};
 }
 // IK in the actor-facing frame, transformed back into the authored shoulder
 // parent space. This produces a retracted elbow, a one-handed extension,
 // and a continuous cross-body sweep without changing joint lengths.
 function leftArm(form){
  const torso=martialQuaternion([0,form.yaw,0]),target=rotate(inv(torso),form.hand),l1=Math.hypot(...L1),l2=Math.hypot(...L2),axis=unit(target),d=Math.max(Math.abs(l1-l2)+.001,Math.min(l1+l2-.001,Math.hypot(...target)));
  const pole=rotate(inv(torso),[-.65,-1,-.30]),bend=unit(sub(pole,mul(axis,dot(axis,pole)))),along=(l1*l1-l2*l2+d*d)/(2*d),elbow=add(mul(axis,along),mul(bend,Math.sqrt(Math.max(0,l1*l1-along*along)))),hand=mul(axis,d);
  const upper=arc(L1,elbow),fore=arc(L2,rotate(inv(upper),sub(hand,elbow)));
  return {shoulderL:euler(upper),elbowL:euler(fore),handL:[0,0,0]};
 }
 export function martialPose(stage,t,windup,duration,impactTime=.12){
  if(stage!==1&&stage!==2)return originalMartialPose(stage,t,windup,duration,impactTime);
  const form=meleeForm(stage,t,windup,duration,impactTime);
  const rotations={spine:[0,form.yaw*.35,0],chest:[0,form.yaw*.65,0],...leftArm(form),shoulderR:[-6,0,-13],elbowR:[-12,0,0],handR:[0,0,0]};
  return {weight:form.weight,rotations,form,hand:'L'};
 }
 