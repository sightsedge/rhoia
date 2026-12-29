/**
 * Zentian uniforms • Babylon.js WebGL PBR material plugin
 * Pass BABYLON, the imported PBRMaterial and one shared RGB mask loaded with invertY = false.
 * Create one instance per distinct palette material, before its first draw. Apply the same
 * material to every instance of that unit type. Only the three masked regions are recoloured.
 */
function createZentianDyes(B, material, mask) {
  if (!(material instanceof B.PBRMaterial) || !material.albedoTexture) {
    throw new TypeError("Expected the imported Zentian PBR material with its atlas.");
  }
  mask.gammaSpace = false;
  class Dyes extends B.MaterialPluginBase {
    constructor() {
      super(material, "ZentianDyes", 178, {});
      this.cloth = new B.Color3(1,1,1);
      this.sash = new B.Color3(1,1,1);
      this.edging = new B.Color3(1,1,1);
      this.amount = new B.Vector3(0,0,0);
      this._enable(true);
    }
    getClassName() { return "ZentianDyes"; }
    getSamplers(names) { names.push("ztMask"); }
    getUniforms() {
      const names = ["ztCloth", "ztSash", "ztEdging", "ztAmount"];
      return {
        ubo: names.map(name => ({ name, size: 3, type: "vec3" })),
        fragment: "#ifndef UNIFORMBUFFERS\n" + names.map(n => "uniform vec3 " + n + ";").join("\n") + "\n#endif\n"
      };
    }
    bindForSubMesh(ubo) {
      ubo.setTexture("ztMask", mask);
      ubo.updateColor3("ztCloth", this.cloth);
      ubo.updateColor3("ztSash", this.sash);
      ubo.updateColor3("ztEdging", this.edging);
      ubo.updateVector3("ztAmount", this.amount);
    }
    getCustomCode(stage) {
      if (stage !== "fragment") return null;
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: "uniform sampler2D ztMask;",
        CUSTOM_FRAGMENT_UPDATE_ALPHA: `
          #ifdef ALBEDO
          vec3 ztMaskValue = texture2D(ztMask, vAlbedoUV + uvOffset).rgb * ztAmount;
          float ztY = dot(surfaceAlbedo, vec3(0.2126, 0.7152, 0.0722));
          surfaceAlbedo = mix(surfaceAlbedo, ztCloth * clamp(ztY * 67.0,0.04,2.4), ztMaskValue.r);
          surfaceAlbedo = mix(surfaceAlbedo, ztSash * clamp(ztY * 1.75,0.04,1.8), ztMaskValue.g);
          surfaceAlbedo = mix(surfaceAlbedo, ztEdging * clamp(ztY * 3.05,0.04,2.4), ztMaskValue.b);
          #endif`
      };
    }
    setPalette(cloth = null, sash = null, edging = null) {
      const col = s => B.Color3.FromHexString(s).toLinearSpace();
      if (cloth) this.cloth = col(cloth);
      if (sash) this.sash = col(sash);
      if (edging) this.edging = col(edging);
      this.amount.set(+!!cloth, +!!sash, +!!edging);
      material.markAsDirty(B.Material.MiscDirtyFlag);
    }
  }
  return new Dyes();
}
function paintStandard(source, options={}) {
 const {field='#cdbb9b',accent='#203450',pattern='Plain',crest=null} = options;
 let bitmap=document.createElement('canvas'),w=bitmap.width=source.width,h=bitmap.height=source.height;
 let ctx=bitmap.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(source,0,0);const img=ctx.getImageData(0,0,w,h),d=img.data;
 const rgb=c=>[1,3,5].map(n=>parseInt(c.slice(n,n+2),16)),a=rgb(field),b=rgb(accent);
 const x0=.018*w,y0=.015*h,sw=.717*w,sh=.97*h;
 for(let x=0;x<.753*w;x++)for(let y=0;y<h;y++){
   const u=(x+.5-x0)/sw,v=(y+.5-y0)/sh,edge=Math.min(u,1-u,2.67*v,2.67*(1-v));
   if(edge<.05)continue;
   const idx=4*(x+y*w),q=(d[idx]+d[idx+1]+d[idx+2])/547;
   const band=pattern==='Stripe'&&v>.397&&v<.60||pattern==='Split'&&u>.5||pattern==='Border'&&edge<.125;
   const col=band?b:a;
   for(let j=0;j<3;j++)d[idx+j]=col[j]*q+9*(q-1);
 }
 ctx.putImageData(img,0,0);
 ctx.save();ctx.translate(x0+sw*.5,y0+sh*.361);ctx.scale(sw,sw);
 if(crest==='Sun'){
  const gold='#ecc170',outline='#553a20';
  const path=(pts,fill,stroke,line)=>{
   ctx.beginPath();for(let [x,y]of pts)ctx.lineTo(x,y);ctx.closePath();
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke()}ctx.fillStyle=fill;ctx.fill()
  };
  const ring=(r,width,c)=>{ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.lineWidth=width;ctx.strokeStyle=c;ctx.stroke()};
  ctx.lineJoin='round';
  for(let i=0;i<16;i++){
    let R=i%8===0?.477:i%4===0?.392:i%2?.298:.352;
    path([[-.024,-.209],[0,-R],[.024,-.209]],gold,outline,.009);
    path([[0,-.208],[0,-R],[.02,-.211]],'#c78d3f');
    ctx.rotate(Math.PI/8)
  }
  ring(.206,.049,outline);ring(.206,.034,gold);ring(.165,.007,gold);
  for(let j=0;j<4;j++){
    path([[0,-.18],[.042,-.044],[.098,-.1],[.047,.002],[.043,.04],[0,.042]],gold,outline,.007);
    ctx.rotate(Math.PI/2);
  }
  path([[0,-.089],[.071,0],[0,.089],[-.071,0]],'#a47332',outline,.006);
  path([[0,-.051],[.035,0],[0,.051],[-.035,0]],'#ffe4a8');
  for(let s of [-1,1]){
   ctx.save();ctx.scale(1,s);
   for(let i=0;i<3;i++){
    const y=.51+i*.084,r=i==1?.028:.013;
    path([[0,y-r*1.8],[r,y],[0,y+r*1.8],[-r,y]],gold,outline,.005)
   }
   ctx.restore()
  }
 }else if(crest){
   const k=.72/Math.max(crest.width,crest.height);
   ctx.drawImage(crest,-crest.width*k*.5,-crest.height*k*.5,crest.width*k,crest.height*k)
 }
 ctx.restore();return bitmap
}

// Share the two dye masks and decoded linen source across every preview and battle.
export async function loadLivery(B,scene,base){
 const linen=new Image();linen.src=new URL('Zentian/Linen.jpg',base).href;
 const livery={linen,variants:new Map()};
 function loadMask(key,file){
  return new Promise((resolve,reject)=>{
   const url=new URL('Zentian/'+file,base).href;
   const map=new B.Texture(url,scene,false,false,B.Texture.TRILINEAR_SAMPLINGMODE,resolve,
    message=>reject(new Error(message)));
   map.gammaSpace=false;livery[key]=map;
  });
 }
 try{await Promise.all([linen.decode(),loadMask('mask','DyeMask.png'),loadMask('command','CommandDye.png')]);}
 catch(error){livery.mask?.dispose();livery.command?.dispose();throw error;}
 return livery;
}

// Keep one material per source atlas and palette. A preview and a live rig
// may overlap during loading, so only the last owner releases its textures.
export function releaseUniforms(livery,uniforms){
 for(const entry of uniforms){
  if(--entry.users===0){
   livery.variants.delete(entry.key);
   entry.material.dispose(false,true);
  }
 }
 uniforms.clear();
}
export function dressZentian(B,scene,root,actor,livery,uniforms,hasStandard){
 const standard=hasStandard&&actor.attachments?.find(a=>a.kind==='standard');

 for(const mesh of root.getChildMeshes(false)){
  let mat=mesh.material;
  if(!mat)continue;
  const banner=mesh.name.endsWith('|Zentian_Standard');
  if(banner&&!standard){mesh.setEnabled(false);continue;}
  const custom=livery&&(banner?standard.color||standard.field||standard.pattern||standard.crest:
   actor.dyes||actor.tint);
  if(custom){
   // Decoded crest images do not serialize their pixels. Keep those
   // attachments private even when the rest of the palette matches.
   const customCrest=banner&&standard.crest&&typeof standard.crest==='object';
   const key=customCrest?Symbol():JSON.stringify([mat.uniqueId,hasStandard,banner?standard:[actor.dyes,actor.tint]]);
   let entry=livery.variants.get(key);
   const reused=!!entry;
   if(!entry){
    entry={key,material:mat.clone(mesh.name+' colours'),users:0};
    livery.variants.set(key,entry);
   }
   if(!uniforms.has(entry)){entry.users++;uniforms.add(entry);}
   mat=mesh.material=entry.material;
   if(reused)continue;
  }
  mat.directIntensity=1.75;
  if(banner&&custom){
   const {field=standard.color,accent,pattern,crest}=standard;
   const canvas=paintStandard(livery.linen,{field,accent,pattern,crest});
   const texture=new B.DynamicTexture('Zentian colours',{width:canvas.width,height:canvas.height},scene,true,
    B.Texture.TRILINEAR_SAMPLINGMODE);
   texture.wrapU=texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
   texture.getContext().drawImage(canvas,0,0);texture.update(false);
   mat.albedoTexture.dispose();
   mat.albedoTexture=texture;
  }else if(custom){
   const dye=createZentianDyes(B,mat,hasStandard?livery.mask:livery.command);
   const {cloth,sash,edging}=actor.dyes||{};
   dye.setPalette(cloth||(actor.tint&&new B.Color3(...actor.tint).toHexString()),sash,edging);
  }
  // Keep detail in shaded metal on the arena's non-IBL lighting setup.
  mat.emissiveTexture=mat.albedoTexture;
  mat.emissiveColor=new B.Color3(.26,.26,.26);
 }
 return {bearer:!!standard};
}
