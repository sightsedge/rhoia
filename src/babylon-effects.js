// Single transparent world-space mesh. Default rendering group: opaque
// scenery and skinned characters populate depth first; this mesh tests that
// same depth buffer and does not write depth, avoiding overlay-style bleed.
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,n)=>a.map(v=>v*n),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),norm=a=>mul(a,1/(length(a)||1));
export function rgba(hex,opacity=1){const s=hex.replace('#','');return [parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255,(s.length===8?parseInt(s.slice(6,8),16)/255:1)*Math.max(0,Math.min(1,opacity))];}
export class EffectGeometry{
 constructor(){this.positions=[];this.colors=[];this.eye=[0,10,10];}
 begin(eye){this.eye=eye;this.positions.length=0;this.colors.length=0;}
 triangle(a,b,c,color){if(color[3]<=0||![...a,...b,...c,...color].every(Number.isFinite))return;this.positions.push(...a,...b,...c);this.colors.push(...color,...color,...color);}
 ribbon(a,b,color,width,ground=false){const dir=sub(b,a);if(length(dir)<1e-6)return;const view=ground?[0,1,0]:sub(this.eye,mul(add(a,b),.5));let side=norm(cross(dir,view));if(length(side)<.001)side=norm(cross(dir,[1,0,0]));side=mul(side,width*.5);const p=add(a,side),q=sub(a,side),r=sub(b,side),s=add(b,side);this.triangle(p,q,r,color);this.triangle(p,r,s,color);}
 line(a,b,color,alpha=1,width=.025){this.ribbon(a,b,rgba(color,alpha),width);}
 polygon(points,fill,stroke,alpha=1,dash=false){
  if(points.length<3)return;
  // All authored shapes are convex (or a sector fan rooted at its apex,
  // including the vanguard's wide cone), so fan triangulation is valid.
  if(fill){const c=rgba(fill,alpha);for(let i=1;i<points.length-1;i++)this.triangle(points[0],points[i],points[i+1],c);}
  if(stroke){const c=rgba(stroke,alpha);for(let i=0;i<points.length;i++){if(dash&&i%2)continue;this.ribbon(points[i],points[(i+1)%points.length],c,.026,true);}}
 }
}
// Use public mesh/VertexData APIs; allocate a complete indexed triangle
// buffer before enabling the mesh. Unused triangles are degenerate and
// transparent. No submesh internals or direct GPU buffer writes.
export class BabylonEffects extends EffectGeometry{
 constructor(B,scene){
  super();this.B=B;this.mesh=new B.Mesh('world-combat-effects',scene);this.mesh.isPickable=false;this.mesh.alwaysSelectAsActiveMesh=true;this.mesh.renderingGroupId=0;this.mesh.alphaIndex=10;
  this.failed=false;this.error=null;this.capacity=0;this.positionData=null;this.colorData=null;
  this.material=new B.ShaderMaterial('world-effect-color',scene,{vertexSource:'precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 worldViewProjection; varying mediump vec4 vColor; void main(){vColor=color;gl_Position=worldViewProjection*vec4(position,1.0);}',fragmentSource:'precision mediump float; varying mediump vec4 vColor; void main(){gl_FragColor=vColor;}'},{attributes:['position','color'],uniforms:['worldViewProjection'],needAlphaBlending:true});
  this.material.backFaceCulling=false;this.material.disableDepthWrite=true;this.material.alphaMode=B.Engine.ALPHA_COMBINE;this.mesh.material=this.material;this.mesh.setEnabled(false);
  this.material.onError=(_effect,error)=>this.disable(error||'Effect shader compilation failed');
 }
 disable(error){
  if(this.failed)return;
  this.failed=true;this.error=String(error?.message||error||'Unknown effect error');this.mesh.setEnabled(false);
  console.warn('World effects disabled; gameplay remains active:',this.error);
 }
 collect(emit){
  if(this.failed)return false;
  try{emit(this);return true;}catch(error){this.disable(error);return false;}
 }
 flush(){
  if(this.failed)return false;
  try{
   const B=this.B,mesh=this.mesh,n=this.positions.length/3;
   if(!n){mesh.setEnabled(false);return true;}
   if(n%3||this.colors.length!==n*4||n>60000)throw Error('Invalid effect geometry');
   const grow=n>this.capacity;
   if(grow){
    // Round capacity to full triangles, staying within mobile 16-bit indices.
    this.capacity=Math.min(60000,3*Math.ceil(Math.max(1024,2**Math.ceil(Math.log2(n)))/3));
    this.positionData=new Float32Array(this.capacity*3);
    this.colorData=new Float32Array(this.capacity*4);
   }else{this.positionData.fill(0);this.colorData.fill(0);}
   this.positionData.set(this.positions);this.colorData.set(this.colors);
   if(grow){
    mesh.setEnabled(false);
    const data=new B.VertexData();data.positions=this.positionData;data.colors=this.colorData;
    data.indices=Uint16Array.from({length:this.capacity},(_,i)=>i);
    data.applyToMesh(mesh,true);
   }else{
    mesh.updateVerticesData(B.VertexBuffer.PositionKind,this.positionData,false,false);
    mesh.updateVerticesData(B.VertexBuffer.ColorKind,this.colorData,false,false);
   }
   if(!this.failed)mesh.setEnabled(true);
   return !this.failed;
  }catch(error){this.disable(error);return false;}
 }
 renderScene(render){
  // If Babylon throws while submitting the effect mesh, retry the scene
  // once with effects disabled. Unrelated scene failures are not swallowed.
  const active=!this.failed&&this.mesh.isEnabled();
  try{render();}catch(error){
   if(!active)throw error;
   this.disable(error);render();
  }
 }
 dispose(){this.mesh.dispose();this.material.dispose();}
}
