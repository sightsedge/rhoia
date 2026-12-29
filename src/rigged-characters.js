import {rankView} from './rank-visibility.js';
import {createZentianAnimator} from './zentian-motion.js';
import {loadLivery,dressZentian,releaseUniforms} from './zentian-livery.js';
import {EQUIPMENT} from './infantry-visuals.js';
import {martialQuaternion} from './martial-motion.js';
import {manifestationMeshHidden} from './manifestation.js';
import {createAlmarAnimator} from './almar-animation.js';
import {CHARACTER_ROLES,playerCharacterState} from './character-state.js';
import {headProportion,assetClip,gaitProfile,stepGait,selectGait,blendSpan} from './character-motion.js';
import {bindAnatomicalRig,captureRigPose,renderRagdoll,addPhysicsTracks,resetLocalPose,captureLocalPose,blendLocalPose,footHeight,groundLift,sampleLocalPose,renderRestrained} from './rig-physics.js';
const LOADER_VERSION='8.47.2';
const LOADER_URL='https://cdn.jsdelivr.net/npm/babylonjs-loaders@'+LOADER_VERSION+'/babylonjs.loaders.min.js';
const assetBase=new URL('../assets/characters/',import.meta.url);
export async function loadGltfPlugin(B){
 if(B.SceneLoader?.IsPluginForExtensionAvailable?.('.gltf'))return;
 await new Promise((resolve,reject)=>{
  const tag=document.createElement('script');tag.src=LOADER_URL;tag.async=true;tag.crossOrigin='anonymous';
  const fail=()=>{clearTimeout(timer);tag.remove();reject(new Error('glTF loader unavailable'));};
  const timer=setTimeout(fail,12000);
  tag.onerror=fail;tag.onload=()=>{clearTimeout(timer);if(B.SceneLoader?.IsPluginForExtensionAvailable?.('.gltf'))resolve();else fail();};
  document.head.appendChild(tag);
 });
}
const REQUIRED=['Idle','Walking_A','Running_A','1H_Melee_Attack_Chop','Dodge_Forward','Hit_A','Death_A','Spellcast_Long'];
const nameMatches=(name,token)=>name===token||name.endsWith('|'+token)||name.endsWith(' '+token);
function timeout(promise,ms){
 return new Promise((resolve,reject)=>{let done=false;const timer=setTimeout(()=>{done=true;reject(new Error('Character loading timed out'));},ms);
  promise.then(value=>{if(done){value?.dispose?.();return;}done=true;clearTimeout(timer);resolve(value);},error=>{if(!done){done=true;clearTimeout(timer);reject(error);}});
 });
}
export class RiggedCharacters{
 constructor(B,scene){this.B=B;this.scene=scene;this.assets=new Map();this.instances=new Map();this.serial=0;this.errors=[];this.failedModels=new Set();this.failedActors=new WeakSet();}
 async load(){
  const B=this.B;
  try{
   await loadGltfPlugin(B);
   const response=await timeout(fetch(new URL('manifest.json',assetBase)),12000);
   if(!response.ok)throw Error('Character manifest '+response.status);
   const manifest=await response.json();
   this.total=Object.keys(manifest).length;
   const livery=timeout(loadLivery(B,this.scene,assetBase),12000)
    .catch(error=>{this.errors.push('Livery: '+error.message);return null;});
   await Promise.all(Object.entries(manifest).map(async([name,spec])=>{
    let container;
    try{
     const file=new URL(spec.file,assetBase);
     container=await timeout(B.SceneLoader.LoadAssetContainerAsync(new URL('.',file).href,file.pathname.split('/').at(-1),this.scene),18000);
     const required=spec.animationSet?spec.clips:REQUIRED;
     if(!container.skeletons?.length||!required.every(clip=>container.animationGroups?.some(a=>nameMatches(a.name,clip))))throw Error('Missing skeleton or required clips');
     this.assets.set(name,{container,spec});
    }catch(error){container?.dispose?.();this.errors.push(name+': '+error.message);console.warn('Character asset unavailable',name,error);}
   }));
   this.livery=await livery;
  }catch(error){this.errors.push(error.message);console.warn('Rigged characters unavailable',error);}
  return this.assets.size;
 }
 begin(frame){
  this.view=frame?rankView(frame):null;
  for(const i of this.instances.values())i.seen=false;
 }
 create(actor,role){
  const style=CHARACTER_ROLES[role];if(!style||this.failedActors.has(actor))return null;
  const mismatch=style.weapon&&actor.weaponVisual&&actor.weaponVisual!==style.weapon;
  const candidates=role==='almar'?[style.model]:mismatch?[style.fallback]:[style.model,style.fallback];
  const model=candidates.find(m=>m&&this.assets.has(m)&&!this.failedModels.has(role+':'+m)),asset=this.assets.get(model);if(!asset)return null;
  const B=this.B,prefix='rig:'+role+':'+(++this.serial)+'|';let entry,root;
  const uniforms=new Set();
  try{
   // Each actor owns a skeleton. Matching uniforms share their material.
   const zentian=asset.spec.animationSet==='Zentian';
   entry=asset.container.instantiateModelsToScene(name=>prefix+name,!zentian,{doNotInstantiate:true});
   root=new B.TransformNode(prefix+'world',this.scene);
   for(const node of entry.rootNodes)node.parent=root;
   let scale=style.height/asset.spec.height;root.scaling.setAll(scale);
   const groups=new Map();
   for(const name of asset.spec.clips){const group=entry.animationGroups.find(a=>nameMatches(a.name,name));if(group){group.stop();groups.set(name,group);}}
   if(!groups.has(asset.spec.ready||'Idle')||!entry.skeletons.length)throw Error('Could not clone character rig');
   const authored=zentian||role==='almar'&&!!asset.spec.animationSet;
   const materials=new Set();
   // Linked glTF joint nodes drive the skin and any rigid head accessories.
   const headBone=!authored&&entry.skeletons.flatMap(s=>s.bones).find(b=>b.name.split('|').at(-1).toLowerCase()==='head');
   const headNode=headBone?.getTransformNode?.()||!authored&&root.getDescendants(false).find(n=>n.name.split('|').at(-1).toLowerCase()==='head'&&n.scaling);
   const proportion=authored?{bodyScale:scale,headScale:1}:headProportion(model,asset.spec,style),headRest=headNode?.scaling?.clone?.();
   if(headRest){scale=proportion.bodyScale;root.scaling.setAll(scale);}
   else if(!authored)this.errors.push(role+': head joint unavailable for proportion correction');
   for(const mesh of root.getChildMeshes(false)){
    mesh.isPickable=false;
    // Skinned bounds from the rest pose can become stale in procedural
    // poses. Keep authored skins submitted while respecting hidden meshes.
    if(authored&&mesh.skeleton)mesh.alwaysSelectAsActiveMesh=true;
    const name=mesh.name;
    if(manifestationMeshHidden(role,model,name)||EQUIPMENT[actor.weaponVisual]?.replaceWeapon&&/1H_Sword|2H_Axe|Dagger/i.test(name))mesh.setEnabled(false);
    if(name.includes('Knight_Helmet')||name.includes('Barbarian_Hat'))mesh.setEnabled(style.helmet);
    if(name.includes('_Cape'))mesh.setEnabled(style.cape);
    if(mesh.material&&!zentian)materials.add(mesh.material);
   }
   const uniform=zentian&&dressZentian(B,this.scene,root,actor,this.livery,uniforms,!!asset.spec.standardTriangles);
   if(!zentian)for(const mat of materials){
    if(authored){
     // The arena has no environment map. Return a little colour to the
     // shaded tunic and face, using the existing textures and cutout.
     if(mat.albedoTexture){mat.directIntensity=1.55;mat.emissiveTexture=mat.albedoTexture;mat.emissiveColor=new B.Color3(.24,.24,.24);}
     continue;
    }
    if(mat.albedoColor)mat.albedoColor=new B.Color3(...(actor.tint||style.tint));else if(mat.diffuseColor)mat.diffuseColor=new B.Color3(...(actor.tint||style.tint));}
   // Every property is captured once; clips that omit a track return to
   // the cloned rest pose rather than inheriting a stale combat rotation.
   const poseTracks=[],seenTracks=new Map();
   for(const g of groups.values())for(const {target,animation} of g.targetedAnimations){
    const property=animation.targetProperty;
    if(!['rotationQuaternion','position','scaling'].includes(property)||!target[property]?.clone)continue;
    let set=seenTracks.get(target);if(!set)seenTracks.set(target,set=new Set());
    if(!set.has(property)){set.add(property);poseTracks.push({target,property,rest:target[property].clone()});}
   }
   const item={role,model,asset,root,entry,groups,materials,uniforms,scale,headNode,headRest,headScale:headRest?proportion.headScale:1,poseTracks,
    clip:null,key:null,since:0,lastTime:0,seen:true,blend:null,blendTime:0,gait:null,logicalGait:'',staggerStart:0,staggerLast:0,visualYaw:null};
   item.anatomy=bindAnatomicalRig(B,root,entry,role);if(!item.anatomy){this.errors.push(role+': incomplete anatomical mapping');if(authored)throw Error('Custom rig requires mapped joints');}addPhysicsTracks(item);
   root.position.y=-asset.spec.minY*scale;item.groundReference=footHeight(item);item.physicsOwned=false;
   if(zentian)item.zentian=createZentianAnimator(B,item,uniform.bearer);
   else if(authored)item.almar=createAlmarAnimator(B,item);
   this.instances.set(actor,item);return item;
  }catch(error){entry?.dispose?.();root?.dispose?.();releaseUniforms(this.livery,uniforms);this.errors.push(role+': '+error.message);this.failedModels.add(role+':'+model);console.warn('Rig clone unavailable',error);if(style.fallback&&model!==style.fallback)return this.create(actor,role);this.failedActors.add(actor);return null;}
 }
 draw(actor,role,state,time){
  const item=this.instances.get(actor)||this.create(actor,role);if(!item)return false;
  item.seen=true;
  if(item.zentian){
   const view=actor.arenaPreview?null:this.view;
   if(view&&item.clip&&!view.visible(actor)){
    if(!item.hidden){item.root.setEnabled(false);item.hidden=true;}
    return true;
   }
   if(item.hidden){item.hidden=false;item.lastSample=null;}
   return item.zentian.draw(actor,state,time,view?.distant(actor));
  }
  if(item.almar)return item.almar.draw(actor,state,time);
  if(role==='almar'&&state.condition)state=playerCharacterState(actor,state.pose,state.condition,time);
  // The outgoing rendered pose is still intact here. Capture it only on a
  // transition; the incoming pose is rebuilt from immutable rest tracks.
  if(state.martial&&(item.model!=='Almar'||!item.anatomy))state={...state.martialFallback,lean:0};
  const {root,asset,scale}=item,reset=time<item.lastTime;
  root.setEnabled(true);
  if(reset){item.physicsSource=null;item.ragReference=null;item.recoveryPose=null;item.wasRagdoll=false;}
  if(reset||(!state.ragdoll&&!state.recover&&item.physicsOwned)){
   if(item.clip)item.groups.get(item.clip)?.stop();resetLocalPose(item);item.clip=null;item.key=null;item.blend=null;item.recoveryPose=null;item.physicsOwned=false;
  }
  const dt=reset?0:Math.max(0,Math.min(.10,time-item.lastTime));
  root.position.set(actor.x,-asset.spec.minY*scale,actor.z);
  const customCollapse=state.idle&&state.collapsed&&item.groups.has('Collapse_Idle');
  const yaw=state.visualYaw??actor.yaw??0;
  // Hold pre-dodge facing for directional clips, then ease the visual turn
  // back to simulation facing. A committed attack always faces its hit area.
  if(reset||item.visualYaw===null||!state.loop||state.visualYaw!==undefined)item.visualYaw=yaw;
  else{const delta=Math.atan2(Math.sin(yaw-item.visualYaw),Math.cos(yaw-item.visualYaw));item.visualYaw+=Math.sign(delta)*Math.min(Math.abs(delta),dt*18);}
  root.rotation.set(customCollapse?0:state.lean||0,item.visualYaw,0);
  if(state.ragdoll){
   item.physicsOwned=true;
   if(item.clip){item.groups.get(item.clip)?.stop();item.clip=null;item.key=null;item.blend=null;}
   if(renderRagdoll(this.B,item,state.physical)){item.lastTime=time;item.wasRagdoll=true;return true;}
   root.setEnabled(false);return false;
  }
  if(state.recover){
   item.physicsOwned=true;
   if(item.wasRagdoll){renderRagdoll(this.B,item,state.physical);item.recoveryPose=captureLocalPose(item);item.wasRagdoll=false;}
   // Sample stand-up from clean local transforms, never from last frame's blend.
   resetLocalPose(item);
  }else item.recoveryPose=null;
  const gaitActive=state.loop&&!state.idle&&state.speed!==undefined;
  const logical=gaitActive?selectGait(state.speed,state.forward,state.lateral,item.logicalGait):state.clip;
  item.logicalGait=gaitActive?logical:'';
  const requested=customCollapse?'Collapse_Idle':assetClip(item.model,logical);
  const clip=item.groups.has(requested)?requested:'Idle',group=item.groups.get(clip),key=state.key||clip;
  const profile=gaitActive?gaitProfile(item.model,clip):null;
  const distance=(actor.phase??actor.walkPhase??0)/8;
  item.gait=stepGait(reset?null:item.gait,distance,profile,scale,gaitActive);
  const newStagger=state.staggerRemaining!==undefined&&(item.key!=='stagger'||state.staggerRemaining>item.staggerLast+1e-6);
  if(item.clip!==clip||item.key!==key||reset||newStagger){
   const span=state.recover?0:blendSpan(state);
   item.blendTime=span;
   item.blend=item.clip&&span>0&&!reset?captureLocalPose(item):null;
   // A new action key on the same paused clip changes the blend clock,
   // not its playback lifetime. Avoid unnecessary stop/start churn.
   if(item.clip!==clip||reset){if(item.clip)item.groups.get(item.clip)?.stop();group.start(false,1,group.from,group.to);group.pause();}
   item.clip=clip;item.key=key;item.since=time;
   item.staggerStart=state.staggerRemaining||0;
  }
  item.lastTime=time;item.staggerLast=state.staggerRemaining||0;
  const seconds=Math.max(.001,(group.to-group.from)/(group.targetedAnimations[0]?.animation.framePerSecond||60));
  const progress=gaitActive&&profile?item.gait.progress:state.idle?((time/seconds)%1+1)%1:state.staggerRemaining!==undefined?Math.min(1,Math.max(0,1-state.staggerRemaining/Math.max(.001,item.staggerStart))):state.oneShot?Math.min(1,Math.max(0,(time-item.since)/seconds)):Math.min(1,Math.max(0,state.progress??0));
  // Never sample into a previously blended or articulated pose. In
  // particular Almar's clips do not key the pelvis translation at all.
  sampleLocalPose(item,group,group.from+(group.to-group.from)*progress);
  if(item.recoveryPose&&state.recover)blendLocalPose(this.B,item.recoveryPose,Math.min(1,(state.progress||0)/.72));
  if(state.martial&&item.anatomy){
   const pelvis=item.anatomy.joints.pelvis;if(pelvis?.position&&Number.isFinite(state.martial.pelvisDrop))pelvis.position.y-=state.martial.pelvisDrop*state.martial.weight;
   for(const [joint,angles] of Object.entries(state.martial.rotations)){
    const node=item.anatomy.joints[joint],q=node?.rotationQuaternion;if(!q?.clone)continue;
    q.copyFrom(this.B.Quaternion.Slerp(q,new this.B.Quaternion(...martialQuaternion(angles)),state.martial.weight));
   }
  }
  if(state.pinned)renderRestrained(this.B,item,actor,state.pinned);
  // Construct the complete incoming pose BEFORE blending. Blending first
  // would apply a second martial crouch on top of the outgoing crouch.
  if(item.blend){const t=Math.min(1,Math.max(0,(time-item.since)/Math.max(.001,item.blendTime)));blendLocalPose(this.B,item.blend,t);if(t>=1)item.blend=null;}
  if(item.headRest)item.headNode.scaling.scaleInPlace(item.headScale);
  if(!state.recover){
   // Ground all living Almar poses, not just looping gait. Death and
   // ragdoll/recovery keep their own floor/physics reference. Add authored
   // jump height AFTER grounding, never blend it into local bone offsets.
   const grounded=state.loop||(role==='almar'&&!state.clip?.startsWith('Death'));
   const lift=grounded?groundLift(item.groundReference,footHeight(item),CHARACTER_ROLES[role].height):0;if(lift>0)root.position.y+=lift;
   if(state.martial?.rootLift>0)root.position.y+=state.martial.rootLift;
   if(state.rootLift>0)root.position.y+=state.rootLift;
   item.physicsSource=null;item.ragReference=null;item.wasRagdoll=false;captureRigPose(this.B,item,actor);
  }
  return true;
 }
 headHeight(actor){const item=this.instances.get(actor);return item?CHARACTER_ROLES[item.role].height:undefined;}
 status(actor){const item=this.instances.get(actor);return this.assets.size+'/'+this.total+' RIGS · '+(item?.model==='Almar'?'ALMAR CUSTOM':item?'ALMAR FALLBACK':'PRIMITIVE ALMAR')+' · '+(item?.anatomy?'ANATOMY OK':'PHYSICS PROXY');}
 end(){
  for(const [actor,item] of this.instances)if(!item.seen){
   if(actor.arenaPreview)item.root.setEnabled(false);
   else {this.disposeInstance(item);this.instances.delete(actor);}
  }
 }
 releasePreviews(){
  for(const [actor,item] of this.instances)if(actor.arenaPreview){
   this.disposeInstance(item);this.instances.delete(actor);
  }
 }
 disposeInstance(item){
  // The cloned entry owns its animation groups, skeletons and meshes. The
  // material clones are kept separate from shared atlas textures.
  item.entry.dispose();item.root.dispose();
  releaseUniforms(this.livery,item.uniforms);
  for(const mat of item.materials)mat.dispose(false,false);
 }
 dispose(){this.livery?.mask.dispose();this.livery?.command.dispose();for(const item of this.instances.values())this.disposeInstance(item);this.instances.clear();for(const {container} of this.assets.values())container.dispose();this.assets.clear();}
}
