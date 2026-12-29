// The offline Zentian exports use dense, non-interleaved accessors.
import fs from 'node:fs';

export function readModel(path){
 const file=fs.readFileSync(path);
 const end=20+file.readUInt32LE(12);
 const g=JSON.parse(file.subarray(20,end)),data=file.subarray(end+8);
 const view=v=>data.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
 return {g,view};
}

const pad4=n=>(n+3)&~3;

function glb(g,bin){
 const text=Buffer.from(JSON.stringify(g));
 const size=pad4(text.length);
 const data=Buffer.alloc(28+size+bin.length);
 data.write('glTF');data.writeUInt32LE(2,4);data.writeUInt32LE(data.length,8);
 data.writeUInt32LE(size,12);data.write('JSON',16);
 data.fill(32,20,20+size);text.copy(data,20);
 data.writeUInt32LE(bin.length,20+size);data.write('BIN',24+size);bin.copy(data,28+size);
 return data;
}

// Store only mesh, skin and animation data in each GLB. Replace texture
// views with shared URIs and repack any resized geometry views on 4B bounds.
export function writeModel(path,g,view,names,replacements=new Map()){
 const images=new Set(g.images.map(image=>image.bufferView));
 g.images=names.map(uri=>({name:uri,uri}));
 const offsets=new Map(),views=[],parts=[];
 let length=0;
 for(const [id,v] of g.bufferViews.entries()){
  if(images.has(id))continue;
  const bytes=replacements.get(id)??view(v);
  offsets.set(id,views.length);
  views.push({...v,byteOffset:length,byteLength:bytes.length});
  parts.push(bytes);length+=pad4(bytes.length);
 }
 const buf=Buffer.alloc(length);
 parts.forEach((part,i)=>part.copy(buf,views[i].byteOffset));
 for(const a of g.accessors){
  if(!offsets.has(a.bufferView))throw Error('Unmapped accessor');
  a.bufferView=offsets.get(a.bufferView);
 }
 g.bufferViews=views;g.buffers=[{byteLength:length}];
 const bytes=glb(g,buf);
 fs.writeFileSync(path,bytes);
 return bytes;
}
