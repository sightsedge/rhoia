// Single transparent world-space mesh. Default rendering group: opaque
// scenery and skinned characters populate depth first; this mesh tests that
// same depth buffer and does not write depth, avoiding overlay-style bleed.
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,n)=>a.map(v=>v*n),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),norm=a=>mul(a,1/(length(a)||1));
export function rgba(hex,opacity=1){const s=hex.replace('#','');return [parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255,(s.length===8?parseInt(s.slice(6,8),16)/255:1)*Math.max(0,Math.min(1,opacity))];}
export class EffectGeometry{
 constructor(){this.positions=[];this.colors=[];this.eye=[0,10,10];}
 begin(eye){this.eye=eye;this.positions.length=0;this.colors.length=0;}
 triangle(a,b,c,color){if(color[3]<=0)return;this.positions.push(...a,...b,...c);this.colors.push(...color,...color,...color);}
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
export class BabylonEffects extends EffectGeometry{
 constructor(B,scene){
  super();this.B=B;this.mesh=new B.Mesh('world-combat-effects',scene);this.mesh.isPickable=false;this.mesh.alwaysSelectAsActiveMesh=true;this.mesh.renderingGroupId=0;this.mesh.alphaIndex=10;
  this.material=new B.ShaderMaterial('world-effect-color',scene,{vertexSource:'precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 worldViewProjection; varying vec4 vColor; void main(){vColor=color;gl_Position=worldViewProjection*vec4(position,1.0);}',fragmentSource:'precision mediump float; varying vec4 vColor; void main(){gl_FragColor=vColor;}'},{attributes:['position','color'],uniforms:['worldViewProjection'],needAlphaBlending:true});
  this.material.backFaceCulling=false;this.material.disableDepthWrite=true;this.material.alphaMode=B.Engine.ALPHA_COMBINE;this.mesh.material=this.material;this.capacity=0;this.mesh.setEnabled(false);
 }
 flush(){
  const B=this.B,mesh=this.mesh,n=this.positions.length/3;if(!n){mesh.setEnabled(false);return;}
  if(n>this.capacity){this.capacity=Math.max(1024,2**Math.ceil(Math.log2(n)));const cap=this.capacity;
   mesh.setVerticesData(B.VertexBuffer.PositionKind,new Float32Array(cap*3),true,3);mesh.setVerticesData(B.VertexBuffer.ColorKind,new Float32Array(cap*4),true,4);
   const Index=cap<=65535?Uint16Array:Uint32Array;mesh.setIndices(Index.from({length:cap},(_,i)=>i),cap,true);
  }
  mesh.getVertexBuffer(B.VertexBuffer.PositionKind).updateDirectly(Float32Array.from(this.positions),0);
  mesh.getVertexBuffer(B.VertexBuffer.ColorKind).updateDirectly(Float32Array.from(this.colors),0);
  // One submesh, limited to written triangles; unused buffer capacity is never drawn.
  const submesh=mesh.subMeshes[0];submesh.indexCount=n;submesh.verticesCount=n;
  mesh.setEnabled(true);
 }
 dispose(){this.mesh.dispose();this.material.dispose();}
}
