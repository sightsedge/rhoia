import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RiggedCharacters} from '../src/rigged-characters.js';
import {playerCharacterState} from '../src/character-state.js';
import {almarAttackSpec} from '../src/manifestation.js';
import {sampleLocalPose,captureLocalPose,blendLocalPose} from '../src/rig-physics.js';
// Mock the public Babylon interfaces used by the production draw method.
// All source clips deliberately omit translation tracks, like Almar's asset.
class V{
 constructor(x=0,y=0,z=0){this.set(x,y,z);}
 set(x,y,z){Object.assign(this,{x,y,z});return this;}
 copyFrom(v){return this.set(v.x,v.y,v.z);}
 clone(){return new V(this.x,this.y,this.z);}
 scaleInPlace(k){return this.set(this.x*k,this.y*k,this.z*k);}
 static Lerp(a,b,t){return new V(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t);}
}
class Q{
 constructor(x=0,y=0,z=0,w=1){Object.assign(this,{x,y,z,w});}
 copyFrom(q){Object.assign(this,{x:q.x,y:q.y,z:q.z,w:q.w});return this;}
 clone(){return new Q(this.x,this.y,this.z,this.w);}
 static Slerp(a,b,t){const p=[a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t,a.w+(b.w-a.w)*t],n=Math.hypot(...p)||1;return new Q(...p.map(v=>v/n));}
}
const B={Vector3:V,Quaternion:Q},near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
function fixture(){
 const root={position:new V(),rotation:new V(),enabled:true,setEnabled(v){this.enabled=v;}},joints={};
 const keys=['pelvis','spine','chest','head','shoulderL','shoulderR','elbowL','elbowR','handL','handR','hipL','hipR','kneeL','kneeR','ankleL','ankleR','toeL','toeR'];
 const baseline={pelvis:.89,head:1.51,toeL:.04,toeR:.04};
 for(const k of keys){
  const n={position:new V(0,k==='pelvis'?.89:0,0),rotationQuaternion:new Q(),scaling:new V(1,1,1)};
  n.computeWorldMatrix=()=>{const p=new V(root.position.x,root.position.y+(baseline[k]??1)+joints.pelvis.position.y-.89,root.position.z);return {getTranslation:()=>p,decompose(s,q,v){s.copyFrom(n.scaling);q.copyFrom(n.rotationQuaternion);v.copyFrom(p);}};};
  joints[k]=n;
 }
 const tracks=Object.values(joints).flatMap(target=>['position','rotationQuaternion','scaling'].map(property=>({target,property,rest:target[property].clone()})));
 const groups=new Map();
 for(const clip of ['Idle','Walking_A','Running_A','1H_Melee_Attack_Stab','1H_Melee_Attack_Slice_Horizontal','Block_Attack','Spellcast_Long','Hit_A','Dodge_Forward','Death_A']){
  const group={from:0,to:60,starts:0,stops:0,targetedAnimations:[{target:joints.chest,animation:{targetProperty:'rotationQuaternion',framePerSecond:60}}],
   start(){this.starts++;},stop(){this.stops++;},pause(){},goToFrame(frame){const a=Math.sin(frame/60*Math.PI)*.12;joints.chest.rotationQuaternion.copyFrom(new Q(0,Math.sin(a),0,Math.cos(a)));}};
  groups.set(clip,group);
 }
 const actor={x:0,z:0,yaw:0,vx:0,vz:0,phase:0},rigs=new RiggedCharacters(B,{}),item={role:'almar',model:'Almar',root,asset:{spec:{minY:0}},scale:1,groups,poseTracks:tracks,anatomy:{joints,order:keys,role:'almar'},headNode:joints.head,headRest:new V(1,1,1),headScale:.9,groundReference:.04,clip:null,key:null,since:0,lastTime:0,visualYaw:null,logicalGait:'',staggerStart:0,staggerLast:0};
 rigs.instances.set(actor,item);
 return {root,joints,groups,actor,rigs,item};
}
const cond={level:1},f={x:0,z:1};
function pose(id,i,t,d,w,key){return {id,combo:i,t,duration:d,windup:w,progress:t/d,dir:f,key};}
test('real draw path stays grounded over 1,000 attack, skill, stagger and idle transitions',()=>{
 const {root,joints,actor,rigs,item}=fixture();let now=0,frames=0;
 function draw(p,c=cond){now+=1/60;const state=playerCharacterState(actor,p,c,now);assert.equal(rigs.draw(actor,'almar',state,now),true);frames++;
  assert.ok(joints.pelvis.position.y>=.70&&joints.pelvis.position.y<=.90);
  assert.ok(joints.toeL.computeWorldMatrix(true).getTranslation().y>=.025-1e-8);
  assert.ok(root.enabled);near(joints.head.scaling.y,.9);assert.ok(Object.values(actor.rigPose.points).flat().every(Number.isFinite));
  return state;
 }
 for(let cycle=0;cycle<125;cycle++){
  for(let i=1;i<=3;i++){const s=almarAttackSpec(i),key={spec:s};for(let k=0;k<12;k++)draw(pose('attack',i,s.duration*k/12,s.duration,s.windup,key));}
  for(const id of ['stay','makeWay','stay','focus','dodge']){const key={};for(let k=0;k<12;k++)draw(pose(id,0,k/12,1,.4,key));}
  for(let k=0;k<14;k++)draw(null,{level:1,stagger:.24*(1-k/14)});
  for(let k=0;k<18;k++)draw(null);
  near(joints.pelvis.position.y,.89);near(root.position.y,0);
 }
 assert.equal(frames,16000);assert.ok(item.poseTracks.every(b=>b.property!=='position'||b.rest.y===(b.target===joints.pelvis?.89:0)));
});
test('repeated same-time draw does not reapply pelvis lowering or head scaling',()=>{
 const {root,joints,actor,rigs}=fixture(),s=almarAttackSpec(3),key={spec:s},p=pose('attack',3,s.windup+.18,s.duration,s.windup,key);
 const state=playerCharacterState(actor,p,cond,1);
 rigs.draw(actor,'almar',state,1);const y=joints.pelvis.position.y,lift=root.position.y;
 for(let i=0;i<500;i++){rigs.draw(actor,'almar',state,1);near(joints.pelvis.position.y,y);near(root.position.y,lift);near(joints.head.scaling.y,.9);}
 assert.ok(state.martial.rootLift>.22);near(root.position.y,Math.max(0,.04-(.04+y-.89)-.015)+state.martial.rootLift);
});
test('same idle clip is not restarted for attack keys; new skills still start',()=>{
 const {actor,rigs,groups}=fixture();rigs.draw(actor,'almar',playerCharacterState(actor,null,cond,1),1);
 for(let i=1;i<=3;i++){const s=almarAttackSpec(i);rigs.draw(actor,'almar',playerCharacterState(actor,pose('attack',i,0,s.duration,s.windup,{spec:s}),cond,1+i*.1),1+i*.1);}
 assert.equal(groups.get('Idle').starts,1);
 const p=pose('edge',0,0,1,.4,{});rigs.draw(actor,'almar',playerCharacterState(actor,p,cond,2),2);
 assert.equal(groups.get('1H_Melee_Attack_Stab').starts,1);
});
test('clean unkeyed sample and immutable snapshot converge rather than accumulate',()=>{
 const {joints,item,groups}=fixture(),p=joints.pelvis; p.position.y=.79;const snapshot=captureLocalPose(item);
 for(let i=0;i<1000;i++){sampleLocalPose(item,groups.get('Idle'),30);blendLocalPose(B,snapshot,.5);near(p.position.y,.84);}
 near(snapshot.find(b=>b.target===p&&b.property==='position').value.y,.79);
 sampleLocalPose(item,groups.get('Idle'),30);near(p.position.y,.89);
});

test('repeated levitation never accumulates root lift or pelvis drift; Collapse restores ground',()=>{const {root,joints,actor,rigs}=fixture();const witness={phase:'active'},key={sign:1};let now=0;for(let cycle=0;cycle<50;cycle++){for(let i=0;i<150;i++){now+=1/60;const p=pose('dominance',0,i/60,2.5,.65,key),state=playerCharacterState(actor,p,{level:4,witness,witnessLift:.48},now);assert.ok(rigs.draw(actor,'almar',state,now));near(root.position.y,.48);near(joints.pelvis.position.y,.89);near(joints.head.scaling.y,.9);}for(let i=0;i<30;i++){now+=1/60;rigs.draw(actor,'almar',playerCharacterState(actor,null,{level:5,witnessLift:.48*(1-i/29)},now),now);}near(root.position.y,0);near(joints.pelvis.position.y,.89);}});
