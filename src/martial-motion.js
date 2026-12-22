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
export function martialPose(stage,t,windup,duration,impactTime=.12){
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
