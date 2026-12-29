// Babylon.js adapter: preserves the original Y-up, right-handed geometry and draw interface.
import { M, cube, cylinder, sphere } from './geometry.js';
import { cameraFrame } from './control-math.js';
import {RiggedCharacters} from './rigged-characters.js';
import {BabylonEffects} from './babylon-effects.js';

export const BABYLON_VERSION = '8.47.2';
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/babylonjs/' + BABYLON_VERSION + '/babylon.js';
export async function loadBabylon() {
  if (globalThis.BABYLON?.Engine) return globalThis.BABYLON;
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src=CDN; tag.async=true; tag.crossOrigin='anonymous';
    const fail=()=>{clearTimeout(timer);tag.remove();reject(new Error('Babylon.js could not load'));};
    const timer=setTimeout(fail,12000);
    tag.onload=()=>{clearTimeout(timer);if(globalThis.BABYLON?.Engine)resolve(globalThis.BABYLON);else fail();};
    tag.onerror=fail;
    document.head.appendChild(tag);
  });
}

export class BabylonRenderer {
  constructor(canvas,B) {
    this.B=B;this.canvas=canvas;this.pool=[];this.templates=new Map();this.materials=new Map();
    this.engine=new B.Engine(canvas,true,{preserveDrawingBuffer:false,stencil:false,powerPreference:'high-performance'},false);
    try {
      this.engine.setHardwareScalingLevel(1/Math.min(window.devicePixelRatio||1,1.5));
      const scene=this.scene=new B.Scene(this.engine);
      scene.useRightHandedSystem=true;
      scene.clearColor=new B.Color4(.064,.091,.089,1);
      scene.skipPointerMovePicking=true;
      scene.autoClear=true;
      const camera=this.camera=new B.FreeCamera('elevated-perspective',new B.Vector3(13,17,13),scene);
      camera.mode=B.Camera.PERSPECTIVE_CAMERA;camera.fovMode=B.Camera.FOVMODE_VERTICAL_FIXED;camera.minZ=.1;camera.maxZ=100;
      camera.setTarget(new B.Vector3(0,.6,0));scene.activeCamera=camera;
      const ambient=new B.HemisphericLight('sky',new B.Vector3(0,1,0),scene);
      ambient.intensity=.58;ambient.groundColor=new B.Color3(.38,.39,.36);
      const sun=new B.DirectionalLight('sun',new B.Vector3(.55,-1,-.35),scene);sun.intensity=.55;
      const shapes={cube:cube(),cyl:cylinder(),cone:cylinder(9,0,.5),taper:cylinder(8,.29,.5),sphere:sphere(),disc:cylinder(24,.5,.5)};
      for(const [name,raw] of Object.entries(shapes)){
        const mesh=new B.Mesh('template:'+name,scene);
        const data=new B.VertexData();data.positions=[];data.normals=[];data.indices=[];
        for(let i=0;i<raw.length;i+=6){
          data.indices.push(i/6);data.positions.push(raw[i],raw[i+1],raw[i+2]);data.normals.push(raw[i+3],raw[i+4],raw[i+5]);
        }
        data.applyToMesh(mesh);mesh.setEnabled(false);mesh.isPickable=false;this.templates.set(name,mesh);
      }
      this.width=0;this.height=0;this.cursor=0;this.characters=new RiggedCharacters(B,scene);this.effects=new BabylonEffects(B,scene);
    }catch(error){this.engine.dispose();throw error;}
  }
  async loadCharacters(){return this.characters.load();}
  drawCharacter(actor,role,state,time){return this.characters.draw(actor,role,state,time);}
  integratedEquipment(actor){return !!this.characters.instances.get(actor)?.zentian;}
  characterHeight(actor){return this.characters.headHeight(actor);}
  characterStatus(actor){return this.characters.status(actor)+' · '+(this.effects.failed?'FX OFF':'WORLD FX');}
  begin(cam){
    const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);
    if(w!==this.width||h!==this.height){this.width=w;this.height=h;this.engine.resize();}
    const frame=cam.menuFrame??cameraFrame(cam,w/h);
    this.camera.fov=frame.fov;
    this.camera.position.set(...frame.eye);
    this.camera.setTarget(new this.B.Vector3(...frame.target));
    this.cursor=0;this.characters.begin(cam.menuFrame?null:frame);this.effects.begin(frame.eye);
  }
  material(color,glow){
    const key=color.join(',')+':'+glow;
    if(this.materials.has(key))return this.materials.get(key);
    const B=this.B,mat=new B.StandardMaterial('surface:'+key,this.scene);
    mat.diffuseColor=new B.Color3(...color);mat.specularColor=new B.Color3(0,0,0);
    mat.emissiveColor=new B.Color3(...color.map(v=>v*glow*.75));
    mat.backFaceCulling=false;mat.freeze();this.materials.set(key,mat);return mat;
  }
  draw(o,parent=null){
    const B=this.B,i=this.cursor++,shape=o.mesh||'cube';
    let slot=this.pool[i];
    if(!slot||slot.shape!==shape){
      if(slot)slot.mesh.dispose();
      const mesh=this.templates.get(shape).clone('object:'+i,null,true);
      mesh.setEnabled(true);mesh.isPickable=false;mesh.rotationQuaternion=B.Quaternion.Identity();
      slot=this.pool[i]={mesh,shape,previous:null};
    }
    const mesh=slot.mesh;mesh.setEnabled(true);
    // Static scenery is emitted by identity on every frame; skip its transform work.
    if(!parent&&slot.previous===o)return;
    let model=M.trs(o.x||0,o.y||0,o.z||0,o.sx??1,o.sy??1,o.sz??1,o.ry||0,o.rx||0,o.rz||0);
    if(parent)model=M.mul(parent,model);
    const matrix=B.Matrix.FromArray(model);
    matrix.decompose(mesh.scaling,mesh.rotationQuaternion,mesh.position);
    mesh.material=this.material(o.color,o.glow||0);
    slot.previous=parent?null:o;
  }
  end(){
    for(let i=this.cursor;i<this.pool.length;i++)this.pool[i].mesh.setEnabled(false);
    this.characters.end();this.effects.flush();this.effects.renderScene(()=>this.scene.render());
  }
  dispose(){this.effects?.dispose();this.characters?.dispose();this.scene?.dispose();this.engine.dispose();}
}
