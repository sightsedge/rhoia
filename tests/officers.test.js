import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BODY_HEIGHT,BODY_MASS,mapAnatomy} from '../src/anatomy.js';
import {CLASS,permits} from '../src/combatants.js';
import {CHARACTER_ROLES,enemyCharacterState} from '../src/character-state.js';
import {combat,createCombatant,resetCombat,selectTarget,updateCombat} from '../src/combat.js';
import {valid,world} from '../src/world.js';
import {propBlocked} from '../src/prop-physics.js';
import {conventionalAttack,unitConfig,WEAPONS,ENCOUNTERS,enemyType} from '../src/enemy-types.js';
import {drawEquipment} from '../src/infantry-visuals.js';
import {player} from '../src/player.js';
import {gunMuzzle} from '../src/world-effects.js';
import {rankSample} from '../src/zentian-motion.js';

const assets=new URL('../assets/characters/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',assets)));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
const sample=a=>rankSample(a,a.visual,enemyCharacterState(a,combat.clock),combat.clock);
const roles={
 vanguard:['heavy','Chop','Slash','Thrust'],
 halberdier:['halberd','Hew','Sweep','Point'],
 fusilier:['sabrePistol','Sabre_Cut','Sabre_Sweep','Pistol_Shot']
};
function model(role){
 const style=CHARACTER_ROLES[role],spec=manifest[style.model],file=new URL(spec.file,assets);
 const b=readFileSync(file);
 assert.equal(b.length,spec.bytes);
 const end=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,end));
 function attribute(name){
  const a=g.accessors[g.meshes[0].primitives[0].attributes[name]],v=g.bufferViews[a.bufferView];
  const Type=a.componentType===5126?Float32Array:Uint8Array;
  return new Type(b.buffer,b.byteOffset+end+8+v.byteOffset,v.byteLength/Type.BYTES_PER_ELEMENT);
 }
 return {style,spec,file,g,attribute};
}
function start(id){
 Object.assign(player,{x:0,z:0,vx:0,vz:0,yaw:0,phase:0,distance:0});
 resetCombat(id,'baseline');combat.grace=0;
 return combat.enemies;
}

for(const [role,[weapon,...actions]] of Object.entries(roles)){
 test(role+' carries one short-sleeved LOD1 mesh and a complete officer rig',()=>{
  const {style,spec,file,g,attribute}=model(role);
  assert.equal(style.weapon,weapon);
  assert.equal(style.height,BODY_HEIGHT[role]);assert.equal(spec.height,style.height);
  assert.ok(BODY_MASS[role]>0&&mapAnatomy(g.nodes.map(n=>n.name)).valid);
  assert.equal(g.meshes.length,1);assert.equal(g.meshes[0].primitives.length,1);
  assert.equal(g.accessors[g.meshes[0].primitives[0].indices].count,spec.triangles*3);
  assert.ok(spec.triangles<6000);
  assert.deepEqual(g.images.map(i=>i.uri),['Command.jpg','CommandMetalRough.png','CommandNormal.png']);
  assert.equal(g.materials[0].extras.dyeMask,'CommandDye.png');
  for(const name of [...g.images.map(i=>i.uri),'CommandDye.png'])assert.ok(readFileSync(new URL(name,file)).length);
  assert.equal(spec.clips.length,25);assert.deepEqual(spec.clips,g.animations.map(a=>a.name));
  assert.ok(spec.clips.includes('Ready_A')&&spec.clips.includes('Ready_B')&&!spec.clips.includes('Idle'));
  for(const clip of g.animations.filter(a=>a.name.startsWith('Death_')))near(clip.extras.releaseSeconds,.20);
  // The cropped shirt exposes the same skin UV islands as the 1.77 m soldier.
  const p=attribute('POSITION'),j=attribute('JOINTS_0'),uv=attribute('TEXCOORD_0'),c=attribute('COLOR_0');
  const soldier=model('swordsman'),pos=soldier.attribute('POSITION'),st=soldier.attribute('TEXCOORD_0');
  const exposed=new Set();
  for(let i=0;i<p.length/3;i++){
   if(![9,10,14,15].includes(j[i*4])||p[i*3+1]<1.21||p[i*3+1]>1.39)continue;
   if(uv[2*i+1]*1600>=960)continue;
   assert.equal(c[3*i],1);
   exposed.add(Math.sign(p[3*i]));
   const vertex=pos.findIndex((x,k)=>k%3===0&&Math.abs(x*1.083-p[i*3])<1e-5&&
    Math.abs(pos[k+1]*1.083-p[i*3+1])<1e-5&&Math.abs(pos[k+2]*1.083-p[i*3+2])<1e-5&&
    Math.abs(st[2*k/3]-uv[2*i])<1e-5&&Math.abs(st[2*k/3+1]*1152-uv[2*i+1]*1600)<.001);
   assert.ok(vertex>=0,'arm must use the original short sleeve');
  }
  assert.deepEqual(exposed,new Set([-1,1]));
 });
 test(role+' follows the authored contacts, eight dodge headings and both ready stances',()=>{
  const {g}=model(role),actor=createCombatant(role,0,0,3);
  assert.equal(sample(actor).clip,'Ready_A');actor.id=1;assert.equal(sample(actor).clip,'Ready_B');
  actor.vz=1;assert.equal(sample(actor).clip,'Walk');actor.vz=0;
  for(const [i,clip] of actions.entries()){
   actor.attackCount=i;
   const a=actor.committedAttack=conventionalAttack(actor,i===2?5:1);
   actor.attackCount++;actor.special=a.power;
   actor.mode='windup';actor.timer=a.windup;near(sample(actor).progress,0);
   actor.mode='execution';actor.timer=a.execution;
   const pose=sample(actor);assert.equal(pose.clip,clip);
   const take=g.animations.find(t=>t.name===clip);
   const seconds=Math.max(...take.samplers.map(s=>g.accessors[s.input].max[0]));
   near(pose.progress*seconds,take.extras.contactSeconds??take.extras.fireSeconds);
   near(seconds,a.windup+a.execution+a.recovery);
   actor.mode='recovery';actor.timer=0;near(sample(actor).progress,1);
  }
  actor.mode='dodge';actor.timer=.125;actor.dodgeVisualYaw=.72;
  const dodges=g.animations.filter(a=>a.name.startsWith('Dodge_'));
  assert.equal(dodges.length,8);
  for(const take of dodges){
   const yaw=actor.dodgeVisualYaw+take.extras.headingDegrees*Math.PI/180;
   actor.attackDir={x:Math.sin(yaw),z:Math.cos(yaw)};
   const pose=sample(actor);assert.equal(pose.clip,take.name);
   near(pose.yaw,actor.dodgeVisualYaw);near(pose.progress,.5);
  }
 });
}

test('Officer Drill uses the three command rigs and preserves weapon and class overrides',()=>{
 const units=start('officers');
 assert.deepEqual(units.map(a=>a.visual),['halberdier','vanguard','fusilier']);
 for(const a of units){
  assert.equal(a.faction,'Zentian');assert.equal(a.classification,CLASS.officer);assert.ok(selectTarget(a)&&permits(a,'dodge'));
  for(const ability of ['parry','block','clash','reflex'])assert.ok(!permits(a,ability));
  const parts=[],r={draw:o=>parts.push(o)};
  drawEquipment(r,a,true);assert.equal(parts.length,0);
  drawEquipment(r,a,false);assert.ok(parts.length>=2);
  const endowed=unitConfig('vanguard',{weapon:a.weapon,classification:CLASS.endowed});
  assert.equal(endowed.visual,a.visual);assert.ok(permits(endowed,'parry'));
 }
 const tuned=unitConfig('fusilier',{faction:'expedition',visual:'vanguard',tuning:{sidearm:{damage:17}}});
 assert.equal(tuned.visual,'vanguard');assert.equal(tuned.faction,'expedition');
 assert.equal(tuned.loadout.sidearm.damage,17);assert.equal(tuned.loadout.sidearm.min,2.75);
 assert.equal(tuned.loadout.sidearm.shot,true);
 assert.equal(WEAPONS.gun.reload,3.6);
});

test('Halberdier cycles from the narrow hew to a longer sweep to a straight thrust',()=>{
 const [a]=start('halberd'),moves=[];
 for(let i=0;i<60*13;i++){
  const mode=a.mode;updateCombat(1/60);
  if(mode!=='windup'&&a.mode==='windup')moves.push([sample(a).clip,a.committedAttack]);
 }
 const [[,hew],[,sweep],[,point]]=moves;
 assert.deepEqual(moves.slice(0,3).map(m=>m[0]),['Hew','Sweep','Point']);
 assert.ok(sweep.angle>hew.angle&&sweep.range>hew.range);
 assert.equal(point.shape,'line');assert.equal(point.shot,false);
});

for(const hz of [30,60,120])test('Fusilier discharges once and closes for both sabre attacks at '+hz+' Hz',()=>{
 const [a]=start('fusilier'),moves=[],shots=new Set();
 for(let i=0;i<hz*14;i++){
  const mode=a.mode;updateCombat(1/hz);
  assert.equal(a.reload,0);
  for(const t of combat.tracers)shots.add(t);
  if(mode!=='execution'&&a.mode==='execution')moves.push(sample(a).clip);
 }
 assert.deepEqual(moves.slice(0,3),['Pistol_Shot','Sabre_Sweep','Sabre_Cut']);
 assert.equal(shots.size,1);assert.equal(a.rounds,0);
 assert.equal(start('fusilier')[0].rounds,1);
});

test('pistol holds fire after interruption or a friendly crossing, but spends a round on a miss',()=>{
 for(const reason of ['stagger','ally','miss']){
  const [a]=start('fusilier');
  Object.assign(a,{x:0,z:5,yaw:Math.PI,mode:'windup',timer:.01,attackDir:{x:0,z:-1},
   strikeTarget:player,attackOrigin:{x:0,z:5},committedAttack:conventionalAttack(a,5)});
  if(reason==='ally')combat.enemies.push(createCombatant('swordsman',1,0,2));
  if(reason==='stagger')a.stagger=.2;
  if(reason==='miss')player.x=2;
  updateCombat(.01);
  assert.equal(a.rounds,reason==='miss'?0:1);
  assert.equal(combat.tracers.length,reason==='miss'?1:0);
  assert.equal(combat.v.strain,0);assert.equal(a.reload,0);
 }
 const [a]=start('fusilier');assert.equal(conventionalAttack(a,1.1).shot,false);
 a.yaw=0;const [x,y,z]=gunMuzzle(a);
 near(x-a.x,.09215932);near(y,1.56451082);near(z-a.z,1.12013676);
});

test('every officer spawns clear of walls and props on both battlegrounds',()=>{
 for(const id of Object.keys(ENCOUNTERS))for(const arena of ['baseline','proving']){
  resetCombat(id,arena);
  for(const a of combat.enemies.filter(e=>e.classification===CLASS.officer)){
   const {radius}=enemyType(a);
   assert.ok(valid(a.x,a.z,radius)&&!propBlocked(world.dynamic,a.x,a.z,radius),id+' / '+arena);
  }
 }
});
