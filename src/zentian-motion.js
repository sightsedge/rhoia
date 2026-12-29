import {RANK_RENDER} from './rank-visibility.js';
// All clip positions are fractions of the authored take. The combat clock
// controls contact, interruption, recoil and the last stroke of the ramrod.
import {loadout} from './enemy-types.js';
import {enemyAttack} from './instinct-math.js';
import {blendLocalPose,captureLocalPose,captureRigPose,renderRagdoll,
 renderRestrained,resetLocalPose,setWorld,worldTransform} from './rig-physics.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const cycle=x=>x-Math.floor(x);
// Each kit uses the same timing for a primary attack, a wide sweep and
// a third take. Only the Fusilier fires, and only on a committed shot.
const officers={
 vanguard:['Chop','Slash','Thrust'],
 halberdier:['Hew','Sweep','Point'],
 fusilier:['Sabre_Cut','Sabre_Sweep','Pistol_Shot']
};
const dodges=['Forward','Forward_Right','Right','Back_Right','Backward','Back_Left','Left','Forward_Left'];
function officerDodge(actor,state){
 const dir=actor.attackDir,yaw=state.visualYaw??actor.yaw;
 const relative=dir?Math.atan2(dir.x,dir.z)-yaw:0;
 const heading=(Math.round(relative*4/Math.PI)%8+8)%8;
 return {clip:'Dodge_'+dodges[heading],progress:state.progress,yaw};
}
const contact={Chop:18/36,Slash:18/35,Thrust:21/39,Jab:16/30};

export function hitSide(actor){
 const dir=actor.hitFrom;
 if(!dir)return 'Front';
 const angle=Math.atan2(dir.x,dir.z)-actor.yaw;
 return ['Front','Left','Back','Right'][(Math.round(angle*2/Math.PI)%4+4)%4];
}

export function strikeSample(actor,role){
 const a=enemyAttack(actor),kit=loadout(actor);
 const pre=actor.mode==='windup',after=actor.mode==='recovery';
 const follow=(a.execution??(actor.v?0:kit.execution))+(a.recovery??kit.recovery);
 const left=actor.timer+(after?0:(a.recovery??kit.recovery));
 const t=pre?a.windup-actor.timer:a.windup+follow-left;
 const tail=clamp(1-left/Math.max(.001,follow));
 if(role==='gunner'){
  // 0.42 s of preparation plus the start of the wind-up raise the gun.
  // Frame 6 of Fire is the single simulation shot, including on a miss.
  const raise=Math.min(.70,(kit.ready||0)+a.windup*.55);
  const lead=Math.min(.20,a.windup*.45);
  const elapsed=(kit.ready||0)+t;
  if(pre&&elapsed<raise)return {clip:'Raise',progress:clamp(elapsed/raise)};
  if(pre&&actor.timer>lead)return {clip:'Aim',progress:cycle((elapsed-raise)/1.8)};
  return {clip:'Fire',progress:pre?clamp(1-actor.timer/lead)*6/27:(6+21*tail)/27};
 }
 const preferred=actor.clips?.attack;
 const takes=officers[role];
 if(takes){
  const thrust=actor.v?a.id==='edge'||a.stage===1||a.stage===3:a.shape==='line';
  const sweep=actor.v?a.id==='arc'||a.stage===2:actor.special;
  // A cosmetic override cannot cause or hide a pistol discharge.
  const override=takes.includes(preferred)&&preferred!=='Pistol_Shot';
  const clip=a.shot&&role==='fusilier'?'Pistol_Shot':override?preferred:takes[sweep?1:thrust?2:0];
  const impact=clip===takes[1]?1.22:1.02;
  const marker=impact/(impact+.12+1.40);
  return {clip,progress:pre?marker*clamp(t/a.windup):marker+(1-marker)*tail};
 }
 const available=role==='pikeman'?['Thrust','Jab']:['Chop','Slash','Thrust'];
 const clip=available.includes(preferred)?preferred:role==='pikeman'?
   (actor.attackCount%2?'Thrust':'Jab'):
   (actor.special?'Slash':a.shape==='line'?'Thrust':'Chop');
 const marker=contact[clip];
 return {clip,progress:pre?marker*clamp(t/Math.max(.001,a.windup)):marker+(1-marker)*tail};
}

export function gaitSample(actor,role,distance,previous){
 const speed=Math.hypot(actor.vx,actor.vz);
 if(speed<.08)return null;
 const backwards=actor.vx*Math.sin(actor.yaw)+actor.vz*Math.cos(actor.yaw)<-speed*.45;
 const run=speed>(previous==='Run'?1.85:2.1);
 const rout=actor.intent==='retreat'||actor.intent==='rout';
 const clip=rout?'Rout':backwards&&(role==='pikeman'||role==='gunner')?'Withdraw':run&&!backwards?'Run':'Walk';
 // Travel of the lower supporting toe, measured in metres over one cycle.
 const walking=clip==='Walk'||clip==='Withdraw';
 const stride=officers[role]?(walking?1.7198:1.3726):walking?1.59:role==='swordsman'?1.344:1.275;
 const reverse=backwards&&clip==='Walk';
 return {clip,progress:cycle((reverse?-distance:distance)/stride),yaw:rout?Math.atan2(actor.vx,actor.vz):actor.yaw};
}

export function rankSample(actor,role,state,time,previous){
 const side=hitSide(actor),dualReady=role==='swordsman'||!!officers[role];
 if(actor.hp<=0)return {clip:'Death_'+(side==='Front'?'Back':side==='Back'?'Front':'Side'),oneShot:true};
 if(state.recover)return {clip:dualReady?'Ready_A':'Ready',progress:0};
 if(state.physical||state.staggerRemaining>0){
  const heavy=state.physical||state.staggerRemaining>=.45||previous?.startsWith('Stagger_');
  const clip=heavy?(side==='Front'||side==='Back'?'Stagger_Back':'Stagger_Side'):'Hit_'+side;
  return {clip,progress:state.progress??0};
 }
 if(officers[role]&&actor.mode==='dodge'&&state.clip?.startsWith('Dodge_'))return officerDodge(actor,state);
 const gait=gaitSample(actor,role,(actor.walkPhase||0)/8,previous);
 if(!actor.pin&&!(actor.attackLock>1e-8)){
  if(['windup','execution','recovery'].includes(actor.mode))return strikeSample(actor,role);
  if(role==='gunner'&&actor.mode==='reload'){
   return {clip:'Reload',progress:clamp(1-actor.reload/loadout(actor).reload),legs:gait};
  }
  if(role==='gunner'&&actor.ready>0)return {clip:'Raise',progress:clamp(actor.ready/.7)};
  if(gait)return gait;
 }
 const clip=dualReady?((actor.id??0)%2?'Ready_B':'Ready_A'):
   role==='pikeman'&&actor.attackCount%2===1?'Brace':'Ready';
 const duration=clip==='Brace'||clip==='Ready_B'?1.9:2.1;
 return {clip,progress:cycle(time/duration+(actor.id??0)*.381966)};
}

const lower=/(?:^|[:|])(?:(?:Left|Right)(?:UpLeg|Leg|Foot|ToeBase|Toe_End)|Hips|Drape_0[12])$/;
const standardTrack=/[|]Standard_(?:Mount|Mast|Cloth_\d+)$/;
const nameOf=node=>node.name.split('|').at(-1);

// Sample imported keys directly, without registering a running Babylon clock.
// The weapon, ramrod and upper body always share a single sample time.
function clipsFor(item,bearer){
 const clips=new Map();
 for(const [name,group] of item.groups){
  const tracks=group.targetedAnimations.filter(t=>bearer||!standardTrack.test(t.target.name));
  const legs=tracks.filter(t=>lower.test(t.target.name));
  const fps=tracks[0].animation.framePerSecond;
  clips.set(name,{seconds:(group.to-group.from)/fps,write(u,legsOnly=false){
   const frame=group.from+(group.to-group.from)*clamp(u);
   for(const {target,animation} of legsOnly?legs:tracks){
    target[animation.targetProperty].copyFrom(animation.evaluate(frame));
   }
  }});
 }
 return clips;
}

export function createZentianAnimator(B,item,bearer){
 const {root,role}=item,clips=clipsFor(item,bearer);
 const nodes=new Map(root.getDescendants(false).map(n=>[nameOf(n),n]));
 const weapon=nodes.get(({pikeman:'SOCKET_Pike',gunner:'SOCKET_Arquebus'})[role]||'SOCKET_Grip_R');
 const release=(officers[role]||role==='swordsman') ? .20 : 4/30;
 const equipment=[[weapon,release]];
 if(role==='fusilier')equipment.push([nodes.get('SOCKET_Grip_L'),release]);
 if(bearer)equipment.push([nodes.get('Standard_Mast'),4/30]);
 let fall=null,lastStagger=0,staggerLength=0,gait=null,legBlend=null;
 function sample(key,u){
  resetLocalPose(item);
  clips.get(key).write(u);
 }
 function ragdoll(actor,state,time){
  const body=state.physical;
  item.restingBody=null;
  if(!item.anatomy.reference){
   sample(item.asset.spec.ready,0);
   captureRigPose(B,item,actor);
  }
  // Keep the existing live body solver. Evaluate the separate release paths
  // against a fixed origin so the corpse cannot drag the fallen equipment.
  if(body.dead&&!fall){
   const {clip}=rankSample(actor,role,state,time);
   fall={clip,start:time,x:actor.x,z:actor.z,yaw:actor.yaw,drops:[]};
  }
  if(fall){
   const age=time-fall.start;
   root.position.set(fall.x,0,fall.z);root.rotation.y=fall.yaw;
   if(!fall.settled){
    const take=clips.get(fall.clip),u=clamp(age/take.seconds);
    sample(fall.clip,u);
    fall.drops.length=0;
    for(const [node,releaseTime] of equipment){
     if(node&&age>=releaseTime)
      fall.drops.push({node,...worldTransform(B,node)});
    }
    fall.settled=u===1;
   }
  }
  if(!renderRagdoll(B,item,body))return false;
  if(fall)for(const {node,p,q} of fall.drops)setWorld(B,node,p,q);
  if(body.mode==='corpse'&&fall?.settled)item.restingBody=body;
  item.wasRagdoll=true;item.clip=fall?.clip||'Ragdoll';item.blend=null;
  return true;
 }
 function draw(actor,state,time,distant=false){
  root.setEnabled(true);
  if(state.ragdoll&&state.physical.mode==='corpse'&&item.restingBody===state.physical)return true;
  root.position.set(actor.x,0,actor.z);
  root.rotation.set(0,actor.yaw,0);
  if(state.ragdoll)return ragdoll(actor,state,time);
  if(item.wasRagdoll){
   item.recoveryPose=captureLocalPose(item);item.wasRagdoll=false;
  }
  let pose=rankSample(actor,role,state,time,gait);
  if(pose.clip==='Brace'&&item.clip!=='Brace'){
   const progress=item.clip==='Lower_Pike'?(time-item.since)/clips.get('Lower_Pike').seconds:0;
   if(progress<1)pose={clip:'Lower_Pike',progress};
  }
  const nextGait=pose.legs?.clip||pose.clip;
  if(pose.clip!=='Reload')legBlend=null;
  else if(item.clip==='Reload'&&nextGait!==gait){
   // Blend only the stride when the gunner starts or stops moving. The
   // hands and ramrod must stay at the current simulation time.
   legBlend={start:time,tracks:captureLocalPose(item).filter(b=>lower.test(b.target.name))};
  }
  gait=nextGait;
  if(pose.yaw!==undefined)root.rotation.y=pose.yaw;
  const stagger=state.staggerRemaining||0;
  const newHit=stagger>lastStagger+1e-6;
  if(newHit)staggerLength=stagger;
  lastStagger=stagger;
  const clip=clips.get(pose.clip),key=state.physical||state.pinned||pose.clip;
  if(item.clip!==pose.clip||item.key!==key||newHit){
   item.blend=item.clip&&!state.recover?captureLocalPose(item):null;
   item.blendTime=pose.clip==='Fire'?Math.min(.05,actor.mode==='windup'?actor.timer:0):
    state.windup!==undefined?Math.min(.085,Math.max(0,state.windup-state.t)):stagger?.045:.105;
   item.clip=pose.clip;item.key=key;item.since=time;
  }
  const age=Math.max(0,time-item.since);
  // The root has already advanced. Use the current simulation phase at
  // the next sample, so the stride never accumulates timing error.
  const idle=distant&&actor.mode==='guard'&&actor.hp>0&&!actor.ready&&
   !state.physical&&!state.pinned&&!stagger&&!item.blend&&!actor.attackLock;
  if(idle&&item.lastSample!=null&&time>=item.lastSample&&time-item.lastSample<RANK_RENDER.interval)return true;
  item.lastSample=idle?time:null;
  const u=pose.oneShot?age/clip.seconds:stagger?1-stagger/staggerLength:pose.progress;
  sample(pose.clip,u);
  if(pose.legs)clips.get(pose.legs.clip).write(pose.legs.progress,true);
  if(legBlend){
   const t=(time-legBlend.start)/.1;
   if(t>=1)legBlend=null;
   else blendLocalPose(B,legBlend.tracks,t);
  }
  if(state.pinned)renderRestrained(B,item,actor,state.pinned);
  if(state.recover&&item.recoveryPose)blendLocalPose(B,item.recoveryPose,state.progress/.85);
  if(item.blend){
   if(age>=item.blendTime)item.blend=null;
   else blendLocalPose(B,item.blend,age/item.blendTime);
  }
  if(!state.recover){
   item.physicsSource=item.ragReference=item.recoveryPose=null;
   captureRigPose(B,item,actor);
  }
  return true;
 }
 return {draw};
}
