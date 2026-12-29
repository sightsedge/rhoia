// Offline only. Run with the extracted Zentian Standard kit's Mobile directory.
// Keep the original texel density, including a full 64-pixel row per weapon.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {readModel,writeModel} from './glb.mjs';

const input=process.argv[2];
if(!input)throw Error('Expected the Standard kit Mobile directory');
const assets=fileURLToPath(new URL('../../assets/characters/',import.meta.url));
const target=path.join(assets,'Zentian');
fs.mkdirSync(target,{recursive:true});
const manifestPath=path.join(assets,'manifest.json');
const manifest=JSON.parse(fs.readFileSync(manifestPath));
const names=['Field.jpg','MetalRough.png','Normal.png','Linen.jpg','Fittings.png'];
const width=1024, body=960, band=64, height=body+3*band;
const roles=['Swordsman','Pikeman','Gunner'];
const ready=['Ready_A','Ready','Ready'];
const atlases=[[],[],[]];
for(const [i,role] of roles.entries()){
 const {g,view}=readModel(path.join(input,'Zentian_Standard_'+role+'_LOD1.glb'));
 if(g.images.length!==names.length)throw Error('Unexpected textures');
 for(const [index,image] of g.images.entries()){
  const bytes=view(g.bufferViews[image.bufferView]);
  if(index<3)atlases[index].push(bytes);
  else if(i===0)fs.writeFileSync(path.join(target,names[index]),bytes);
  else if(!bytes.equals(fs.readFileSync(path.join(target,names[index]))))throw Error('Different standard textures');
 }
 const bodyMesh=g.meshes[0].primitives[0];
 const uv=g.accessors[bodyMesh.attributes.TEXCOORD_0];
 if(uv.componentType!==5126||uv.type!=='VEC2')throw Error('Expected float UVs');
 const coords=view(g.bufferViews[uv.bufferView]);
 for(let k=0;k<uv.count;k++){
  const p=(uv.byteOffset||0)+8*k+4,v=coords.readFloatLE(p)*width;
  coords.writeFloatLE((v+(v>=body?i*band:0))/height,p);
 }
 delete uv.min;delete uv.max;
 g.materials[0].extras.dyeMask='DyeMask.png';
 const bytes=writeModel(path.join(target,role+'.glb'),g,view,names);
 manifest['Zentian_'+role]={
  file:'Zentian/'+role+'.glb',animationSet:'Zentian',ready:ready[i],height:1.77,minY:0,
  triangles:g.accessors[bodyMesh.indices].count/3,
  standardTriangles:g.accessors[g.meshes[1].primitives[0].indices].count/3,
  clips:g.animations.map(c=>c.name),bytes:bytes.length
 };
}
for(const [index,images] of atlases.entries()){
 const bands=await Promise.all(images.map(image=>sharp(image).extract({left:0,top:body,width,height:band}).png().toBuffer()));
 const map=sharp(images[0]).extend({bottom:band*2,extendWith:'copy'}).composite(
  bands.map((input,i)=>({input,left:0,top:body+i*band})));
 const output=index?map.png({compressionLevel:9}):map.jpeg({quality:96,chromaSubsampling:'4:4:4',mozjpeg:true});
 await output.toFile(path.join(target,names[index]));
}
await sharp(path.join(input,'Zentian_DyeMask.png')).extend({bottom:band*2,background:'#000'})
 .png({compressionLevel:9}).toFile(path.join(target,'DyeMask.png'));
fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
