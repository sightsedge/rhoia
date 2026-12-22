import {martialQuaternion} from './martial-motion.js';
import {manifestationMeshHidden} from './manifestation.js';
import {CHARACTER_ROLES} from './character-state.js';
import {headProportion,assetClip,gaitProfile,stepGait,selectGait,blendSpan} from './character-motion.js';
import {bindAnatomicalRig,captureRigPose,renderRagdoll,addPhysicsTracks,resetLocalPose,captureLocalPose,blendLocalPose,footHeight,groundLift} from './rig-physics.js';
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
const nameMatches=(name,token)=>name===token||name.endsWith('|'+token)||name.endsWith(' '+token)||name.endsWith(token);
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
   await Promise.all(Object.entries(manifest).map(async([name,spec])=>{
    let container;
    try{
     container=await timeout(B.SceneLoader.LoadAssetContainerAsync(assetBase.href,spec.file,this.scene),18000);
     if(!container.skeletons?.length||!REQUIRED.every(clip=>container.animationGroups?.some(a=>nameMatches(a.name,clip))))throw Error('Missing skeleton or required clips');
     this.assets.set(name,{container,spec});
    }catch(error){container?.dispose?.();this.errors.push(name+': '+error.message);console.warn('Character asset unavailable',name,error);}
   }));
  }catch(error){this.errors.push(error.message);console.warn('Rigged characters unavailable',error);}
  return this.assets.size;
 }
 begin(){for(const i of this.instances.values())i.seen=false;}
 create(actor,role){
  const style=CHARACTER_ROLES[role];if(!style||this.failedActors.has(actor))return null;
  const model=(role==='almar'?[style.model]:[style.model,style.fallback]).find(m=>m&&this.assets.has(m)&&!this.failedModels.has(role+':'+m)),asset=this.assets.get(model);if(!asset)return null;
  const B=this.B,prefix='rig:'+role+':'+(++this.serial)+'|';let entry,root;
  try{
   // Use actual mesh clones, not GPU instances, so each actor owns its skeleton.
   entry=asset.container.instantiateModelsToScene(name=>prefix+name,true,{doNotInstantiate:true});
   root=new B.TransformNode(prefix+'world',this.scene);
   for(const node of entry.rootNodes)node.parent=root;
   let scale=style.height/asset.spec.height;root.scaling.setAll(scale);
   const groups=new Map();
   for(const name of asset.spec.clips){const group=entry.animationGroups.find(a=>nameMatches(a.name,name));if(group){group.stop();groups.set(name,group);}}
   if(!groups.has('Idle')||!entry.skeletons.length)throw Error('Could not clone character rig');
   const materials=new Set();
   // Linked glTF joint nodes drive the skin and any rigid head accessories.
   const headBone=entry.skeletons.flatMap(s=>s.bones).find(b=>b.name.split('|').at(-1).toLowerCase()==='head');
   const headNode=headBone?.getTransformNode?.()||root.getDescendants(false).find(n=>n.name.split('|').at(-1).toLowerCase()==='head'&&n.scaling);
   const proportion=headProportion(model,asset.spec,style),headRest=headNode?.scaling?.clone?.();
   if(headRest){scale=proportion.bodyScale;root.scaling.setAll(scale);}
   else this.errors.push(role+': head joint unavailable for proportion correction');
   for(const mesh of root.getChildMeshes(false)){
    mesh.isPickable=false;
    const name=mesh.name;
    if(manifestationMeshHidden(role,model,name))mesh.setEnabled(false);
    if(name.includes('Knight_Helmet')||name.includes('Barbarian_Hat'))mesh.setEnabled(style.helmet);
    if(name.includes('_Cape'))mesh.setEnabled(style.cape);
    if(mesh.material)materials.add(mesh.material);
   }
   for(const mat of materials){if(mat.albedoColor)mat.albedoColor=new B.Color3(...style.tint);else if(mat.diffuseColor)mat.diffuseColor=new B.Color3(...style.tint);}
   // Every property is captured once; clips that omit a track return to
   // the cloned rest pose rather than inheriting a stale combat rotation.
   const poseTracks=[],seenTracks=new Map();
   for(const g of groups.values())for(const {target,animation} of g.targetedAnimations){
    const property=animation.targetProperty;
    if(!['rotationQuaternion','position','scaling'].includes(property)||!target[property]?.clone)continue;
    let set=seenTracks.get(target);if(!set)seenTracks.set(target,set=new Set());
    if(!set.has(property)){set.add(property);poseTracks.push({target,property,rest:target[property].clone()});}
   }
   const item={role,model,asset,root,entry,groups,materials,scale,headNode,headRest,headScale:headRest?proportion.headScale:1,poseTracks,
    clip:null,key:null,since:0,lastTime:0,seen:true,blend:null,blendTime:0,gait:null,logicalGait:'',staggerStart:0,staggerLast:0,visualYaw:null};
   item.anatomy=bindAnatomicalRig(B,root,entry,role);if(!item.anatomy){this.errors.push(role+': incomplete anatomical mapping');if(role==='almar')throw Error('Custom Almar requires mapped joints for Martial Form');}addPhysicsTracks(item);
   root.position.y=-asset.spec.minY*scale;item.groundReference=footHeight(item);item.physicsOwned=false;
   this.instances.set(actor,item);return item;
  }catch(error){entry?.dispose?.();root?.dispose?.();this.errors.push(role+': '+error.message);this.failedModels.add(role+':'+model);console.warn('Rig clone unavailable',error);if(style.fallback&&model!==style.fallback)return this.create(actor,role);this.failedActors.add(actor);return null;}
 }
 draw(actor,role,state,time){
  const item=this.instances.get(actor)||this.create(actor,role);if(!item)return false;
  item.seen=true;
  // Restore the underlying gait sample before sampling or capturing a blend.
  // The procedural override never compounds across frames.
  const outgoingMartial=item.martialBase?captureLocalPose(item):null;
  if(item.martialBase){for(const {node,value,property='rotationQuaternion'} of item.martialBase)node[property]?.copyFrom(value);item.martialBase=null;}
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
   item.blend=item.clip&&span>0&&!reset?(outgoingMartial||captureLocalPose(item)):null;
   if(item.clip)item.groups.get(item.clip)?.stop();
   // Avoid pose residue on joints not keyed by the next clip.
   const active=new Map();
   for(const {target,animation} of group.targetedAnimations){let set=active.get(target);if(!set)active.set(target,set=new Set());set.add(animation.targetProperty);}
   for(const b of item.poseTracks)if(!active.get(b.target)?.has(b.property))b.target[b.property].copyFrom(b.rest);
   group.start(false,1,group.from,group.to);group.pause();
   item.clip=clip;item.key=key;item.since=time;
   item.staggerStart=state.staggerRemaining||0;
  }
  item.lastTime=time;item.staggerLast=state.staggerRemaining||0;
  const seconds=Math.max(.001,(group.to-group.from)/(group.targetedAnimations[0]?.animation.framePerSecond||60));
  const progress=gaitActive&&profile?item.gait.progress:state.idle?((time/seconds)%1+1)%1:state.staggerRemaining!==undefined?Math.min(1,Math.max(0,1-state.staggerRemaining/Math.max(.001,item.staggerStart))):state.oneShot?Math.min(1,Math.max(0,(time-item.since)/seconds)):Math.min(1,Math.max(0,state.progress??0));
  // Restore before sampling so applying a static proportion never compounds.
  if(item.headRest)item.headNode.scaling.copyFrom(item.headRest);
  group.goToFrame(group.from+(group.to-group.from)*progress);
  if(item.blend){const t=Math.min(1,Math.max(0,(time-item.since)/Math.max(.001,item.blendTime))),f=t*t*(3-2*t);
   for(const b of item.blend){const value=b.target[b.property];if(value?.copyFrom)value.copyFrom(b.property==='rotationQuaternion'?this.B.Quaternion.Slerp(b.value,value,f):this.B.Vector3.Lerp(b.value,value,f));}
   if(t>=1)item.blend=null;
  }
  if(item.recoveryPose&&state.recover)blendLocalPose(this.B,item.recoveryPose,Math.min(1,(state.progress||0)/.72));
  if(state.martial&&item.anatomy){
   item.martialBase=[];
   const pelvis=item.anatomy.joints.pelvis;if(pelvis?.position&&Number.isFinite(state.martial.pelvisDrop)){item.martialBase.push({node:pelvis,property:'position',value:pelvis.position.clone()});pelvis.position.y-=state.martial.pelvisDrop*state.martial.weight;}
   for(const [joint,angles] of Object.entries(state.martial.rotations)){
    const node=item.anatomy.joints[joint],q=node?.rotationQuaternion;if(!q?.clone)continue;
    const value=q.clone();item.martialBase.push({node,value});
    q.copyFrom(this.B.Quaternion.Slerp(value,new this.B.Quaternion(...martialQuaternion(angles)),state.martial.weight));
   }
  }
  if(item.headRest)item.headNode.scaling.scaleInPlace(item.headScale);
  if(!state.recover){
   // Ground safety net is visual only, never changes gameplay position.
   const lift=state.loop?groundLift(item.groundReference,footHeight(item),CHARACTER_ROLES[role].height):0;if(lift>0)root.position.y+=lift;
   if(state.martial?.rootLift>0)root.position.y+=state.martial.rootLift;
   item.physicsSource=null;item.ragReference=null;item.wasRagdoll=false;captureRigPose(this.B,item,actor);
  }
  return true;
 }
 headHeight(actor){const item=this.instances.get(actor);return item?CHARACTER_ROLES[item.role].height:undefined;}
 status(actor){const item=this.instances.get(actor);return this.assets.size+'/4 RIGS · '+(item?.model==='Almar'?'ALMAR CUSTOM':item?'ALMAR FALLBACK':'PRIMITIVE ALMAR')+' · '+(item?.anatomy?'ANATOMY OK':'PHYSICS PROXY');}
 end(){for(const [actor,item] of this.instances)if(!item.seen){this.disposeInstance(item);this.instances.delete(actor);}}
 disposeInstance(item){
  // The cloned entry owns its animation groups, skeletons and meshes. The
  // material clones are kept separate from shared atlas textures.
  item.entry.dispose();item.root.dispose();
  for(const mat of item.materials)mat.dispose(false,false);
 }
 dispose(){for(const item of this.instances.values())this.disposeInstance(item);this.instances.clear();for(const {container} of this.assets.values())container.dispose();this.assets.clear();}
}
