import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHARACTER_ROLES} from '../src/character-state.js';
import {mapAnatomy} from '../src/anatomy.js';
import {layout} from '../src/almar-secondary.js';
import {bindAlmarCollapse,createAlmarSampler} from '../src/almar-collapse.js';
import {dodgeName,actionSample} from '../src/almar-animation.js';
import {SKILLS,ATTACKS} from '../src/skills.js';
import {combat,resetCombat,requestCast,updateCombat,playerPose} from '../src/combat.js';
import {player} from '../src/player.js';

const manifest=JSON.parse(readFileSync(new URL('../assets/characters/manifest.json',import.meta.url),'utf8'));
const bytes=readFileSync(new URL('../assets/characters/Almar.glb',import.meta.url));
const j=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
const binStart=28+bytes.readUInt32LE(12);
test('Almar GLB contains the textured skin, hair cutout, anatomy and spring chains',()=>{
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  assert.equal(bytes.length,manifest.Almar.bytes);
  const names=j.skins[0].joints.map(i=>j.nodes[i].name);
  assert.equal(names.length,81);
  assert.deepEqual(names,manifest.Almar.bones);
  assert.equal(mapAnatomy(names.map(n=>'rig:almar:1|'+n)).valid,true);
  assert.equal(Object.values(layout).length,14);
  for(const {keys} of Object.values(layout))for(const key of keys) assert.ok(names.includes(key),key);
  assert.equal(j.meshes.length,2);
  assert.ok(j.materials.some(m=>m.alphaMode==='MASK'));
  assert.equal(j.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+j.accessors[p.indices].count/3,0),26846);
  assert.ok(j.bufferViews.every(v=>v.byteOffset+v.byteLength<=j.buffers[0].byteLength));
});
function read(i) {
  const a=j.accessors[i], v=j.bufferViews[a.bufferView];
  assert.equal(a.componentType,5126);
  return new Float32Array(bytes.buffer,bytes.byteOffset+binStart+(v.byteOffset||0)+(a.byteOffset||0),
    a.count*({VEC3:3,VEC4:4,SCALAR:1}[a.type]));
}
const vector=()=>({copyFromFloats(x,y,z,w){Object.assign(this,{x,y,z,w});}});
const targets=j.nodes.map(n=>({name:'rig:almar:1|'+n.name,rotationQuaternion:vector(),position:vector()}));
// Feed the actual authored tracks into the same sampler used by the Babylon adapter.
const groups=j.animations.map(a=>{
  let to=0;
  const targetedAnimations=a.channels.map(({target,sampler})=>{
    const s=a.samplers[sampler], t=read(s.input), data=read(s.output), size=data.length/t.length;
    to=Math.max(to,t.at(-1)*60);
    const getKeys=()=>Array.from(t,(v,i)=>({frame:v*60,value:{
      x:data[i*size],y:data[i*size+1],z:data[i*size+2],w:size===4?data[i*size+3]:undefined
    }}));
    return {target:targets[target.node],animation:{framePerSecond:60,getKeys,
      targetProperty:target.path==='rotation'?'rotationQuaternion':'position'}};
  });
  return {name:'rig:almar:1|'+a.name,from:0,to,targetedAnimations};
});
test('49 complete clips with a single actor-relative hip translation and 81 rotations',()=>{
  assert.equal(new Set(j.animations.map(a=>a.name)).size,49);
  assert.deepEqual(manifest.Almar.clips,j.animations.map(a=>a.name));
  const bank=createAlmarSampler(groups,true), buf=bank.buffer();
  for(const a of j.animations) {
    const rot=a.channels.filter(c=>c.target.path==='rotation').map(c=>c.target.node);
    assert.deepEqual(new Set(rot),new Set(j.skins[0].joints));
    const pos=a.channels.filter(c=>c.target.path==='translation');
    assert.equal(pos.length,1);
    assert.equal(j.nodes[pos[0].target.node].name,'mixamorig:Hips');
    assert.ok(bank.frames[a.name]>0);
    for(let f=0;f<=bank.frames[a.name];f++) {
      bank.sample(buf,a.name,f);
      assert.ok(buf.every(Number.isFinite),a.name);
      assert.ok(Math.hypot(buf[0],buf[2])<1.1,a.name);
    }
  }
});
test('moving Refocus keeps both feet on the distance clock and cancels cleanly',()=>{
  const control=bindAlmarCollapse(groups), actual=bindAlmarCollapse(groups);
  const legs=targets.filter(t=>/Hips|Leg|Foot|ToeBase|SM_Coat|SM_Sash/.test(t.name));
  const lower=()=>legs.flatMap(t=>{const q=t.rotationQuaternion;return [q.x,q.y,q.z,q.w];});
  const dt=1/60;
  for(const run of [control,actual])run.reset({walking:true,phase:.23});
  for(let i=0;i<115;i++){
    const speed=i<18?1.755:.945, input={speed,moving:true,collapsed:true,distance:speed*dt};
    const expected=control.update(dt,input), feet=lower();
    const state=actual.update(dt,{...input,held:i<18||i>80?null:(i-18)*dt});
    assert.equal(state.mode,'walk');
    assert.equal(state.phase,expected.phase);
    assert.deepEqual(lower(),feet);
    if(i===52)assert.equal(state.weight,1);
    if(i===114)assert.equal(state.weight,0);
  }
  let state;
  for(let i=0;i<14;i++)state=actual.update(dt,{speed:1.2,moving:true,collapsed:false});
  assert.equal(state.finished,true);
  assert.equal(state.active,false);
});
test('stopping allows a half-second restart, then a kneeling channel or moving rise',()=>{
  const p=bindAlmarCollapse(groups),tick=(n,options={})=>{
    let state;for(let i=0;i<n;i++)state=p.update(1/30,{collapsed:true,speed:0,moving:false,...options});
    return state.mode;
  };
  p.reset({walking:true});
  assert.equal(tick(14),'stand');
  assert.equal(tick(1,{speed:.4,moving:true}),'walk');
  assert.equal(tick(37),'kneel');
  assert.equal(tick(1,{held:0}),'kneelFocus');
  assert.equal(tick(1,{held:.03,speed:.2,moving:true}),'rise');
  assert.equal(tick(20,{held:.7,speed:.9,moving:true}),'walk');
});
test('release and sweep markers stay aligned at longer recovery speeds',()=>{
  for(const [n,spec] of [...ATTACKS,SKILLS.stay,SKILLS.makeWay].entries()){
    const {windup,duration}=spec;
    const pose={id:['attack','attack','attack','stay','makeWay'][n],combo:n+1,windup,t:windup,
      duration:windup+(duration-windup)*1.25,key:{spec}};
    assert.deepEqual(actionSample(pose),[['Pierce',18],['Reave',19],['Impale',23],['Stay',15],['Make_Way',15]][n]);
    if(n===4)assert.equal(actionSample({...pose,t:windup+.6})[1],33);
  }
  for(const sign of [1,-1])assert.deepEqual(actionSample({id:'dominance',t:1.15,duration:1.5,key:{sign}}),
    [sign>0?'Dominance_CW':'Dominance_CCW',35]);
  const yaw=.72;
  const names=Array.from({length:8},(_,i)=>dodgeName(yaw,{x:Math.sin(yaw+i*Math.PI/4),z:Math.cos(yaw+i*Math.PI/4)}));
  assert.equal(new Set(names).size,8);
  for(const name of names)assert.ok(manifest.Almar.clips.includes(name));
});
test('manual dodge holds facing through release, travel and landing at arbitrary yaw',()=>{
  const yaw=.37, idle={x:0,y:0};
  const names=['Forward','Forward_Left','Left','Back_Left','Back','Back_Right','Right','Forward_Right'];
  for(const hz of [24,60,120])for(const [i,direction] of names.entries()){
    resetCombat();
    combat.grace=60;
    combat.enemies=[];
    Object.assign(player,{x:0,z:0,yaw,vx:0,vz:0,phase:0,distance:0});
    const dir={x:Math.sin(yaw+i*Math.PI/4),z:Math.cos(yaw+i*Math.PI/4)};
    assert.ok(requestCast('dodge',dir,idle));
    assert.equal(player.yaw,yaw);
    assert.equal(combat.reflex,null);
    const ticks=hz/4;
    for(let n=1;n<=ticks;n++){
      updateCombat(1/hz,idle);
      assert.equal(player.yaw,yaw);
      if(n===ticks)break;
      const [clip,frame]=actionSample(playerPose());
      assert.equal(clip,'Dodge_'+direction);
      if(n===ticks/2)assert.ok(Math.abs(frame-4)<1e-6);
    }
    assert.equal(playerPose(),null);
    assert.ok(Math.hypot(player.x-dir.x*2.5,player.z-dir.z*2.5)<1e-6);
    updateCombat(1/hz,idle);
    assert.equal(player.yaw,yaw);
    assert.ok(!requestCast('dodge',dir,idle));
  }
});
test('the dodge asset has a tucked flight and a compressed landing in all eight directions',()=>{
  const actions=j.animations.filter(a=>a.name.startsWith('Dodge_'));
  assert.equal(actions.length,8);
  for(const action of actions){
    const hips=action.channels.find(c=>c.target.path==='translation');
    const y=read(action.samplers[hips.sampler].output).filter((_,i)=>i%3===1);
    assert.ok(y[4]-y[1]>.12 && y[4]-y[6]>.14,action.name);
  }
});
test('dragging across dodge directions cannot change the planted pose or rewind on commit',()=>{
  const bank=createAlmarSampler(groups,true),ready=bank.buffer(),actual=bank.buffer();
  bank.sample(ready,'Dodge_Forward',1);
  for(let i=0;i<8;i++){
    const dir={x:Math.sin(i*Math.PI/4),z:Math.cos(i*Math.PI/4)};
    const [name,start]=actionSample({id:'dodge',dir,progress:0});
    assert.equal(start,1);
    bank.sample(actual,name,start);
    // Spring channels have their own runtime simulation. Compare skeletal joints.
    bank.write(ready);
    const joints=targets.filter(t=>t.name.includes('mixamorig:')&&!t.name.includes('SM_'));
    const snapshot=()=>joints.map(t=>{const q=t.rotationQuaternion;return [q.x,q.y,q.z,q.w]});
    const rest=snapshot();
    bank.write(actual);
    const posed=snapshot();
    for(let k=0;k<joints.length;k++){
      const dot=rest[k].reduce((a,v,j)=>a+v*posed[k][j],0);
      assert.ok(Math.abs(dot)>.99999,name+' '+joints[k].name);
    }
    assert.ok(Math.abs(actual[1]-ready[1])<1e-5);
  }
});
test('Dominance shares a two-finger rest pose across sweeps and preserves the flight base',()=>{
  const bank=createAlmarSampler(groups,true),base=bank.buffer(),cast=bank.buffer(),rest=bank.buffer();
  assert.equal(bank.leftArm.length,19);
  bank.sample(rest,'Dominance_CW',0);
  for(const clip of ['Dominance_CW','Dominance_CCW']){
    for(const frame of [0,12,21,29,45]){
      bank.sample(cast,clip,frame);
      bank.write(cast);
      const bend=digit=>2*Math.acos(Math.abs(targets.find(t=>t.name.endsWith(':LeftHand'+digit+'2')).rotationQuaternion.w));
      assert.ok(bend('Index')<.35 && bend('Middle')<.35);
      assert.ok(bend('Ring')>1.2 && bend('Pinky')>1.2);
    }
    for(const frame of [0,45]){
      bank.sample(cast,clip,frame);
      for(const i of bank.leftArm){
        let dot=0;for(let k=i;k<i+4;k++)dot+=rest[k]*cast[k];
        assert.ok(Math.abs(dot)>.99999);
      }
    }
    for(const flight of ['Witness_Hover','Witness_Glide']){
      bank.sample(base,flight,13);
      const before=base.slice();
      bank.sample(cast,clip,19);
      bank.layer(base,cast,bank.mask);
      for(let i=0;i<base.length;i+=4)if(!bank.mask.includes(i))assert.deepEqual(base.slice(i,i+4),before.slice(i,i+4));
    }
  }
});
test('Reflex retains its own clip and clock even when presented as a dodge',()=>{
  assert.deepEqual(actionSample({id:'dodge',key:{id:'reflex'},progress:.5}),['Reflex_Dodge',3]);
});
test('all roles point to packaged rigs, with fallback for Almar',()=>{
  for(const r of Object.values(CHARACTER_ROLES))assert.ok(manifest[r.model]);
  assert.ok(manifest[CHARACTER_ROLES.almar.fallback]);
});
