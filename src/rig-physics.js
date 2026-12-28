import {ANATOMY,JOINTS,AIM_CHILD,mapAnatomy,BODY_HEIGHT} from './anatomy.js';
import {sub,add,mul,len,norm,dot,cross,visualRagdollPoints} from './body-physics.js';
const quat=(q)=>[q.x,q.y,q.z,q.w],v3=v=>[v.x,v.y,v.z];
const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
function unitQ(q){const d=Math.hypot(...q)||1;return q.map(x=>x/d);}
export function arcRotation(from,to){
 const a=norm(from),b=norm(to),d=dot(a,b);
 if(len(a)<.001||len(b)<.001||d>.999999)return [0,0,0,1];
 if(d<-.999999){const axis=norm(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0]));return [...axis,0];}
 return unitQ([...cross(a,b),1+d]);
}
function rotate(q,v){return qmul(qmul(q,[...v,0]),inv(q)).slice(0,3);}
function frameRotation(initial,points,key){
 const child=AIM_CHILD[key],a=sub(initial[child],initial[key]),b=sub(points[child],points[key]);
 const base=arcRotation(a,b);
 if(!['pelvis','spine','chest'].includes(key))return base;
 const pair=key==='pelvis'?['hipL','hipR']:['shoulderL','shoulderR'];
 const axis=norm(b),proj=v=>norm(sub(v,mul(axis,dot(v,axis))));
 const u=proj(rotate(base,sub(initial[pair[1]],initial[pair[0]]))),v=proj(sub(points[pair[1]],points[pair[0]]));
 if(len(u)<.01||len(v)<.01)return base;
 const angle=Math.atan2(dot(axis,cross(u,v)),dot(u,v)),twist=[...mul(axis,Math.sin(angle/2)),Math.cos(angle/2)];
 return unitQ(qmul(twist,base));
}
export function worldTransform(B,node){
 const m=node.computeWorldMatrix(true),s=new B.Vector3(),q=new B.Quaternion(),p=new B.Vector3();m.decompose(s,q,p);return {p:v3(p),q:quat(q),s:v3(s)};
}
export function bindAnatomicalRig(B,root,entry,role){
 const nodes=new Map();
 for(const skeleton of entry.skeletons)for(const bone of skeleton.bones){const node=bone.getTransformNode?.();if(node)nodes.set(bone.name,node);}
 for(const node of root.getDescendants(false))if(node.scaling&&node.position&&!nodes.has(node.name))nodes.set(node.name,node);
 const map=mapAnatomy([...nodes.keys()]);if(!map.valid)return null;
 const joints=Object.fromEntries(Object.entries(map.joints).map(([k,n])=>[k,nodes.get(n)]));
 const depth=n=>{let i=0;while(n.parent){i++;n=n.parent;}return i;};
 const order=Object.keys(joints).sort((a,b)=>depth(joints[a])-depth(joints[b]));
 return {joints,order,map,role,reference:null,rest:Object.fromEntries(order.map(k=>{const n=joints[k];return [k,{position:n.position.clone(),rotation:n.rotationQuaternion?.clone?.()||B.Quaternion.FromEulerAngles(n.rotation.x,n.rotation.y,n.rotation.z)}]}))};
}
export function captureRigPose(B,item,actor){
 const rig=item.anatomy;if(!rig)return;
 const points={},rotations={};
 for(const k of rig.order){const t=worldTransform(B,rig.joints[k]);points[k]=t.p;rotations[k]=t.q;}
 // Virtual head endpoint along the actual head's local up axis. The head
 // scale correction is already represented by the model's target height.
 const headUp=rotate(rotations.head,[0,1,0]);
 points.headTip=add(points.head,mul(headUp,BODY_HEIGHT[rig.role]*.115));
 actor.rigPose={x:actor.x,z:actor.z,points};
 rig.reference={points,rotations};
}
export function setWorld(B,node,p,q){
 const parent=node.parent;
 if(parent?.computeWorldMatrix){
  const m=parent.computeWorldMatrix(true),invM=m.clone();invM.invert();
  node.position.copyFrom(B.Vector3.TransformCoordinates(new B.Vector3(...p),invM));
  const scale=new B.Vector3(),rotation=new B.Quaternion(),translation=new B.Vector3();m.decompose(scale,rotation,translation);
  const local=unitQ(qmul(inv(quat(rotation)),q));
  if(!node.rotationQuaternion)node.rotationQuaternion=new B.Quaternion();
  node.rotationQuaternion.copyFrom(new B.Quaternion(...local));
 }else{node.position.set(...p);if(!node.rotationQuaternion)node.rotationQuaternion=new B.Quaternion();node.rotationQuaternion.copyFrom(new B.Quaternion(...q));}
 node.computeWorldMatrix(true);
}
export function renderRagdoll(B,item,s){
 const rig=item.anatomy;if(!rig||!rig.reference)return false;
 if(item.physicsSource!==s){item.physicsSource=s;item.ragReference=rig.reference;}
 const reference=item.ragReference,points=visualRagdollPoints(s);
 for(const k of rig.order){
  const parentKey=Object.keys(AIM_CHILD).find(a=>AIM_CHILD[a]===k);
  let delta=AIM_CHILD[k]?frameRotation(reference.points,points,k):parentKey?frameRotation(reference.points,points,parentKey):[0,0,0,1];
  const q=unitQ(qmul(delta,reference.rotations[k]));
  setWorld(B,rig.joints[k],points[k],q);
 }
 return true;
}
export function addPhysicsTracks(item){
 const tracks=item.poseTracks,nodes=new Set();
 for(const skeleton of item.entry.skeletons)for(const bone of skeleton.bones){const n=bone.getTransformNode?.();if(n)nodes.add(n);}
 if(item.anatomy)for(const k of item.anatomy.order)nodes.add(item.anatomy.joints[k]);
 for(const n of nodes)for(const property of ['position','rotationQuaternion','scaling'])if(n[property]?.clone&&!tracks.some(t=>t.target===n&&t.property===property))tracks.push({target:n,property,rest:n[property].clone()});
}
// Start from immutable local transforms before every recovery sample. Otherwise
// unkeyed translations are blended toward their own previous blended value.
export function resetLocalPose(item){for(const b of item.poseTracks)if(b.target[b.property]?.copyFrom)b.target[b.property].copyFrom(b.rest);}
// All unkeyed properties, including pelvis translations, must be reset on
// EVERY sample, not only on a clip switch. A transition snapshot is immutable.
export function sampleLocalPose(item,group,frame){resetLocalPose(item);if(item.headRest)item.headNode.scaling.copyFrom(item.headRest);group.goToFrame(frame);}
export function captureLocalPose(item){return item.poseTracks.filter(b=>b.property!=='scaling').map(b=>({...b,value:b.target[b.property].clone()}));}
export function blendLocalPose(B,snapshot,progress){const p=Math.max(0,Math.min(1,progress)),f=p*p*(3-2*p);for(const b of snapshot){const value=b.target[b.property];if(value?.copyFrom)value.copyFrom(b.property==='rotationQuaternion'?B.Quaternion.Slerp(b.value,value,f):B.Vector3.Lerp(b.value,value,f));}}
export function footHeight(item){const rig=item.anatomy;if(!rig)return null;const feet=['toeL','toeR'].map(k=>rig.joints[k].computeWorldMatrix(true).getTranslation().y);return feet.every(Number.isFinite)?Math.min(...feet):null;}
export function groundLift(reference,current,height){return Number.isFinite(reference)&&Number.isFinite(current)?Math.min(height,Math.max(0,reference-current-.015)):0;}


// Visual-only one-knee restraint, derived from actual sampled joint lengths.
// The right leg settles back while the left foot supports the torso. No
// simulated actor translation or ragdoll is created by this presentation.
export function restrainedPoints(reference,yaw,height,remaining,duration){
 const points=Object.fromEntries(Object.entries(reference).map(([k,p])=>[k,p.slice()])),clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v);},weight=smooth((duration-remaining)/.14)*smooth(remaining/.18);
 if(weight<1e-8)return points;
 const forward=[Math.sin(yaw),0,Math.cos(yaw)],sway=.014*weight*Math.sin((duration-remaining)*13);
 const leg=(side,drop)=>{
  const hip=add(reference['hip'+side],add([0,-drop,0],mul(forward,sway))),a=reference['hip'+side],b=reference['knee'+side],c=reference['ankle'+side],l1=len(sub(b,a)),l2=len(sub(c,b));
  let ankle=add(c,mul(forward,height*weight*(side==='L'?.08:-.23)));
  // A rig with shorter legs must never be stretched to reach the nominal
  // kneeling foot position. Clamp the horizontal shift if necessary.
  if(len(sub(ankle,hip))>l1+l2-.001){const dy=ankle[1]-hip[1],max=Math.sqrt(Math.max(0,(l1+l2-.001)**2-dy*dy)),flat=[ankle[0]-hip[0],0,ankle[2]-hip[2]],n=len(flat);if(n>max&&n>.0001){const v=mul(flat,max/n);ankle=[hip[0]+v[0],ankle[1],hip[2]+v[2]];}}
  const axis=norm(sub(ankle,hip)),d=Math.max(Math.abs(l1-l2)+.001,Math.min(l1+l2-.001,len(sub(ankle,hip)))),along=(l1*l1-l2*l2+d*d)/(2*d),bend=norm(sub(forward,mul(axis,dot(forward,axis))));
  return {hip,ankle,knee:add(add(hip,mul(axis,along)),mul(bend,Math.sqrt(Math.max(0,l1*l1-along*along))))};
 };
 let drop=height*.225*weight,legs={L:leg('L',drop),R:leg('R',drop)};
 // Ground clearance for the kneeling knee varies by imported rig.
 const floor=Math.min(reference.toeL[1],reference.toeR[1]),minKnee=floor+height*.035;
 for(let i=0;i<8&&Math.min(legs.L.knee[1],legs.R.knee[1])<minKnee&&drop>0;i++){drop*=.9;legs={L:leg('L',drop),R:leg('R',drop)};}
 for(const [k,p] of Object.entries(points))if(!/^(knee|ankle|toe)/.test(k)){p[1]-=drop;p[0]+=forward[0]*sway;p[2]+=forward[2]*sway;}
 for(const side of ['L','R']){const l=legs[side];points['hip'+side]=l.hip;points['knee'+side]=l.knee;points['ankle'+side]=l.ankle;points['toe'+side]=add(reference['toe'+side],sub(l.ankle,reference['ankle'+side]));}
 return points;
}
export function renderRestrained(B,item,actor,pin){
 const rig=item.anatomy;if(!rig)return false;
 const initial={},rotations={};for(const k of rig.order){const t=worldTransform(B,rig.joints[k]);initial[k]=t.p;rotations[k]=t.q;}
 // A virtual endpoint is required to rotate the head correctly.
 initial.headTip=add(initial.head,mul(rotate(rotations.head,[0,1,0]),BODY_HEIGHT[rig.role]*.115));
 const points=restrainedPoints(initial,actor.yaw||0,BODY_HEIGHT[rig.role],pin.remaining,pin.duration);
 for(const k of rig.order){const parentKey=Object.keys(AIM_CHILD).find(a=>AIM_CHILD[a]===k),delta=AIM_CHILD[k]?frameRotation(initial,points,k):parentKey?frameRotation(initial,points,parentKey):[0,0,0,1];setWorld(B,rig.joints[k],points[k],unitQ(qmul(delta,rotations[k])));}
 return true;
}
