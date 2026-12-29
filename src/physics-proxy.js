import {SEGMENTS,anatomicalPose,BODY_HEIGHT,jointRadius} from './anatomy.js';
import {visualRagdollPoints} from './body-physics.js';
import {obj} from './world.js';
import {restrainedPoints} from './rig-physics.js';
// Fallback renderer: actual joint positions, rather than a standing puppet
// or invisible corpse when the GLB renderer is unavailable.
export function drawPhysicsProxy(r,actor,role){
 const s=actor.physics;if(!s?.points)return false;
 const points=visualRagdollPoints(s);
 const color=role==='almar'?'#6d777c':['vanguard','halberdier','fusilier'].includes(role)?'#777c72':'#72574b';
 for(const [a,b] of SEGMENTS){const p=points[a],q=points[b],dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],d=Math.hypot(dx,dy,dz);
  if(d<.008)continue;const width=Math.max(.045,Math.min(s.points[a].r,s.points[b].r)*1.7);
  r.draw(obj('cyl',(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,width,d,width,color,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy)));
 }
 const h=points.headTip;r.draw(obj('sphere',h[0],h[1],h[2],.18,.21,.18,'#b3987f'));return true;
}

export function drawPinnedProxy(r,actor,role){
 const pin=actor.pin;if(!pin)return false;
 const points=restrainedPoints(anatomicalPose(actor,role),actor.yaw||0,BODY_HEIGHT[role],pin.remaining,pin.duration),color=['vanguard','halberdier','fusilier'].includes(role)?'#777c72':'#72574b';
 for(const [a,b] of SEGMENTS){const p=points[a],q=points[b],dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],d=Math.hypot(dx,dy,dz);if(d<.008)continue;const width=Math.max(.045,Math.min(jointRadius(a,role),jointRadius(b,role))*1.7);r.draw(obj('cyl',(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,width,d,width,color,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy)));}
 const h=points.headTip;r.draw(obj('sphere',h[0],h[1],h[2],.18,.21,.18,'#b3987f'));return true;
}
