import {CHARACTER_ROLES} from './character-state.js';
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
  const model=[style.model,style.fallback].find(m=>m&&this.assets.has(m)&&!this.failedModels.has(role+':'+m)),asset=this.assets.get(model);if(!asset)return null;
  const B=this.B,prefix='rig:'+role+':'+(++this.serial)+'|';let entry,root;
  try{
   // Use actual mesh clones, not GPU instances, so each actor owns its skeleton.
   entry=asset.container.instantiateModelsToScene(name=>prefix+name,true,{doNotInstantiate:true});
   root=new B.TransformNode(prefix+'world',this.scene);
   for(const node of entry.rootNodes)node.parent=root;
   const scale=style.height/asset.spec.height;root.scaling.setAll(scale);
   const groups=new Map();
   for(const name of asset.spec.clips){const group=entry.animationGroups.find(a=>nameMatches(a.name,name));if(group){group.stop();groups.set(name,group);}}
   if(!groups.has('Idle')||!entry.skeletons.length)throw Error('Could not clone character rig');
   const materials=new Set();
   for(const mesh of root.getChildMeshes(false)){
    mesh.isPickable=false;
    const name=mesh.name;
    if(name.includes('Knight_Helmet')||name.includes('Barbarian_Hat'))mesh.setEnabled(style.helmet);
    if(name.includes('_Cape'))mesh.setEnabled(style.cape);
    if(mesh.material)materials.add(mesh.material);
   }
   for(const mat of materials){if(mat.albedoColor)mat.albedoColor=new B.Color3(...style.tint);else if(mat.diffuseColor)mat.diffuseColor=new B.Color3(...style.tint);}
   const item={role,model,asset,root,entry,groups,materials,scale,clip:null,key:null,since:0,lastTime:0,seen:true,blend:null};
   this.instances.set(actor,item);return item;
  }catch(error){entry?.dispose?.();root?.dispose?.();this.errors.push(role+': '+error.message);this.failedModels.add(role+':'+model);console.warn('Rig clone unavailable',error);if(style.fallback&&model!==style.fallback)return this.create(actor,role);this.failedActors.add(actor);return null;}
 }
 draw(actor,role,state,time){
  const item=this.instances.get(actor)||this.create(actor,role);if(!item)return false;
  item.seen=true;
  const {root,asset,scale}=item;
  root.position.set(actor.x,-asset.spec.minY*scale,actor.z);
  const customCollapse=state.idle&&state.collapsed&&item.groups.has('Collapse_Idle');
  root.rotation.set(customCollapse?0:state.lean||0,actor.yaw||0,0);
  const requested=customCollapse?'Collapse_Idle':state.clip,clip=item.groups.has(requested)?requested:'Idle',group=item.groups.get(clip),key=state.key||clip;
  if(item.clip!==clip||item.key!==key||time<item.lastTime){
   // Blend return to locomotion, but never smear a committed strike's contact.
   item.blend=item.clip&&state.loop&&time>=item.lastTime?group.targetedAnimations.map(({target,animation})=>{const property=animation.targetProperty;const value=target[property];return (property==='rotationQuaternion'||property==='position')&&value?.clone?{target,property,value:value.clone()}:null;}).filter(Boolean):null;
   if(item.clip)item.groups.get(item.clip)?.stop();
   group.start(false,1,group.from,group.to);group.pause();
   item.clip=clip;item.key=key;item.since=time;
  }
  item.lastTime=time;
  const seconds=Math.max(.001,(group.to-group.from)/(group.targetedAnimations[0]?.animation.framePerSecond||60));
  const progress=state.idle?((time/seconds)%1+1)%1:state.oneShot?Math.min(1,Math.max(0,(time-item.since)/seconds)):Math.min(1,Math.max(0,state.progress??0));
  group.goToFrame(group.from+(group.to-group.from)*progress);
  if(item.blend){const t=Math.min(1,Math.max(0,(time-item.since)/.14)),f=t*t*(3-2*t);for(const b of item.blend){const value=b.target[b.property];if(value?.copyFrom)value.copyFrom(b.property==='rotationQuaternion'?this.B.Quaternion.Slerp(b.value,value,f):this.B.Vector3.Lerp(b.value,value,f));}if(t>=1)item.blend=null;}
  return true;
 }
 headHeight(actor){const item=this.instances.get(actor);return item?CHARACTER_ROLES[item.role].height:undefined;}
 status(actor){const item=this.instances.get(actor);return this.assets.size+'/4 RIGS · '+(item?.model==='Almar'?'ALMAR CUSTOM':item?'ALMAR FALLBACK':'PRIMITIVE ALMAR');}
 end(){for(const [actor,item] of this.instances)if(!item.seen){this.disposeInstance(item);this.instances.delete(actor);}}
 disposeInstance(item){
  // The cloned entry owns its animation groups, skeletons and meshes. The
  // material clones are kept separate from shared atlas textures.
  item.entry.dispose();item.root.dispose();
  for(const mat of item.materials)mat.dispose(false,false);
 }
 dispose(){for(const item of this.instances.values())this.disposeInstance(item);this.instances.clear();for(const {container} of this.assets.values())container.dispose();this.assets.clear();}
}
