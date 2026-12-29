// Run after pack.mjs, with the Vanguard, Halberdier and Fusilier Mobile directories.
// Use the shipped short-sleeved infantry as the body source, even for long-sleeved kits.
import {strict as assert} from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {readModel,writeModel} from './glb.mjs';

const roles=['Vanguard','Halberdier','Fusilier'],dirs=process.argv.slice(2);
assert.equal(dirs.length,3,'Expected Vanguard, Halberdier and Fusilier Mobile directories');
const assets=fileURLToPath(new URL('../../assets/characters/',import.meta.url));
const target=path.join(assets,'Zentian'),manifestPath=path.join(assets,'manifest.json');
const manifest=JSON.parse(fs.readFileSync(manifestPath));
const maps=['Command.jpg','CommandMetalRough.png','CommandNormal.png'];
const width=1024,height=1536,band=64,weaponTop=960;
const components={VEC2:2,VEC3:3,VEC4:4,SCALAR:1};
const format={5126:Float32Array,5123:Uint16Array,5121:Uint8Array};
function mesh(file){
 const {g,view}=readModel(file),{primitives:[p],extras}=g.meshes[0];
 const streams={...p.attributes,indices:p.indices};
 const data={};
 for(const [key,id] of Object.entries(streams)){
  const a=g.accessors[id],v=g.bufferViews[a.bufferView],bytes=view(v);
  assert(!a.byteOffset&&!v.byteStride);
  const Type=format[a.componentType];
  data[key]=new Type(bytes.buffer,bytes.byteOffset,a.count*components[a.type]);
 }
 const images=g.images.filter(i=>i.bufferView!==undefined).map(i=>view(g.bufferViews[i.bufferView]));
 const faces=[];
 for(let i=0;i<data.indices.length;i+=3)faces.push([...data.indices.subarray(i,i+3)]);
 return {g,view,streams,data,faces,extras,images};
}
const rank=mesh(path.join(target,'Swordsman.glb'));
const kits=roles.map((role,i)=>mesh(path.join(dirs[i],'Zentian_'+role+'_LOD1.glb')));
const [base,halberd,fusilier]=kits;
const joint=(m,index)=>m.data.JOINTS_0[4*index];
const indices=rank.data.POSITION.length/3;
assert.equal(rank.faces.length,base.extras.capeFirstTriangle-base.extras.plumeAndArmour);
assert.equal(indices,3972);
// The first 4,070 faces share the infantry bind layout. The officer sword,
// scabbard and gloves have bespoke proportions or vertex colours.
base.faces.splice(0,rank.faces.length,...rank.faces);
for(let i=0;i<indices;i++){
 if([30,31].includes(joint(rank,i)))continue;
 for(const key of Object.keys(rank.streams)){
  if(key==='indices')continue;
  const n=components[rank.g.accessors[rank.streams[key]].type];
  for(let c=0;c<n;c++){
   const scale=key==='POSITION'?1.083:key==='TEXCOORD_0'&&c===1?1152/height:1;
   base.data[key][i*n+c]=rank.data[key][i*n+c]*scale;
  }
 }
 if([9,10,14,15].includes(joint(rank,i)))base.data.COLOR_0.fill(1,i*3,i*3+3);
}
// Remove both separate cloth cuffs under the fitted pauldrons. Check their
// UV islands so an unexpected export fails instead of cutting into the arm.
const cuff=i=>{
 if(i<indices||![9,10,14,15].includes(joint(base,i)))return false;
 const x=base.data.TEXCOORD_0[i*2]*width,y=base.data.TEXCOORD_0[i*2+1]*height;
 return (x>=454.9&&x<=481.1&&y>=774.9&&y<=815.1)||
        (x>=117.9&&x<=144.1&&y>=1206.9&&y<=1259.1);
};
const cape=base.faces.slice(base.extras.capeFirstTriangle);
const body=base.faces.slice(0,base.extras.capeFirstTriangle).filter(f=>!f.every(cuff));
assert.equal(base.extras.capeFirstTriangle-body.length,48);
assert(!body.some(f=>f.some(cuff)));
const leftHand=m=>f=>f.every(i=>joint(m,i)===11);
const uniform=body.filter(f=>!leftHand(base)(f)&&!f.every(i=>[30,31].includes(joint(base,i))));
for(const [k,source] of kits.entries()){
 const {g,view,streams,extras}=source,role=roles[k];
 const arrays=Object.fromEntries(Object.keys(streams).map(n=>[n,[]]));
 const remap=new Map();
 function append(m,faces,weapon=false){
  for(const f of faces)for(const i of f){
   const key=(m===base?'base':'kit')+i;
   if(!remap.has(key)){
    remap.set(key,remap.size);
    for(const [name,id] of Object.entries(streams)){
     if(name==='indices')continue;
     const n=components[g.accessors[id].type],out=arrays[name];
     out.push(...m.data[name].subarray(i*n,(i+1)*n));
     if(name==='TEXCOORD_0'){
      const y=out.at(-1)*height;
      if(weapon)assert(y>=weaponTop&&y<weaponTop+band);
      out[out.length-1]=(y+(weapon?height-weaponTop:0))/(height+band);
     }
    }
   }
   arrays.indices.push(remap.get(key));
  }
 }
 if(k===0){
  append(base,body);
  extras.plumeAndArmour-=48;
 }else{
  assert.deepEqual(g.skins[0].joints.slice(0,41),base.g.skins[0].joints);
  append(base,uniform);
  append(source,source.faces.filter(leftHand(source)));
  for(const piece of Object.values(extras.equipment)){
   const faces=source.faces.slice(piece.firstTriangle,piece.firstTriangle+piece.triangles);
   assert(faces.every(f=>f.every(i=>g.skins[0].joints[joint(source,i)]===piece.node)));
   piece.firstTriangle=arrays.indices.length/3;
   append(source,faces,true);
  }
 }
 extras.capeFirstTriangle=arrays.indices.length/3;
 append(base,cape);
 const replacements=new Map();
 for(const [name,id] of Object.entries(streams)){
  const a=g.accessors[id],Type=format[a.componentType],data=Type.from(arrays[name]);
  a.count=data.length/components[a.type];
  if(name==='POSITION'){
   const axes=[0,1,2].map(c=>data.filter((_,i)=>i%3===c));
   a.min=axes.map(axis=>Math.min(...axis));a.max=axes.map(axis=>Math.max(...axis));
  }else{delete a.min;delete a.max;}
  replacements.set(a.bufferView,Buffer.from(data.buffer));
 }
 g.materials[0].extras.dyeMask='CommandDye.png';
 const bytes=writeModel(path.join(target,role+'.glb'),g,view,maps,replacements);
 manifest['Zentian_'+role]={
  file:'Zentian/'+role+'.glb',animationSet:'Zentian',ready:'Ready_A',height:1.917,minY:0,
  triangles:arrays.indices.length/3,clips:g.animations.map(c=>c.name),bytes:bytes.length
 };
}
// Preserve the original sword row. All three new weapons share a second row.
for(const [i,map] of maps.entries()){
 assert(halberd.images[i].equals(fusilier.images[i]));
 const row=await sharp(halberd.images[i]).extract({left:0,top:weaponTop,width,height:band}).png().toBuffer();
 const atlas=sharp(base.images[i]).extend({bottom:band,extendWith:'copy'}).composite([{input:row,left:0,top:height}]);
 const output=i?atlas.png({compressionLevel:9}):atlas.jpeg({quality:96,chromaSubsampling:'4:4:4',mozjpeg:true});
 await output.toFile(path.join(target,map));
}
await sharp(path.join(dirs[0],'Zentian_DyeMask.png')).extend({bottom:band,background:'#000'})
 .png({compressionLevel:9}).toFile(path.join(target,'CommandDye.png'));
fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
