import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mapAnatomy} from '../src/anatomy.js';
import {CHARACTER_ROLES,enemyCharacterState} from '../src/character-state.js';
import {combat,resetCombat,updateCombat,createCombatant} from '../src/combat.js';
import {conventionalAttack,unitConfig,WEAPONS} from '../src/enemy-types.js';
import {player} from '../src/player.js';
import {rankSample,strikeSample} from '../src/zentian-motion.js';
import {gunMuzzle} from '../src/world-effects.js';
import {drawEquipment} from '../src/infantry-visuals.js';

const assets=new URL('../assets/characters/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',assets)));
const kits={swordsman:'sword',pikeman:'pike',gunner:'gun'};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
function model(role){
 const spec=manifest[CHARACTER_ROLES[role].model],file=new URL(spec.file,assets);
 const data=readFileSync(file);
 assert.equal(data.toString('ascii',0,4),'glTF');
 assert.equal(data.readUInt32LE(4),2);
 assert.equal(data.readUInt32LE(8),data.length);
 assert.equal(data.length,spec.bytes);
 const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
 const clip=name=>gltf.animations.find(a=>a.name===name);
 const seconds=name=>Math.max(...clip(name).samplers.map(s=>gltf.accessors[s.input].max[0]));
 return {spec,file,gltf,clip,seconds};
}

for(const [role,weapon] of Object.entries(kits)){
 test(role+' ships battle-ready with a mapped rig, shared maps and optional back standard',()=>{
  const {spec,file,gltf:g,clip}=model(role);
  assert.equal(unitConfig(role).visual,role);
  assert.equal(CHARACTER_ROLES[role].weapon,weapon);
  assert.equal(spec.animationSet,'Zentian');
  assert.equal(spec.height,CHARACTER_ROLES[role].height);
  assert.deepEqual(spec.clips,g.animations.map(a=>a.name));
  assert.ok(clip(spec.ready)&&!clip('Idle'));
  assert.ok(mapAnatomy(g.nodes.map(n=>n.name)).valid);
  const mount=g.nodes.find(n=>n.name==='SOCKET_Standard');
  assert.ok(mount.children.some(i=>g.nodes[i].name==='Standard_Mount'));
  assert.equal(g.meshes[1].name,'Zentian_Standard');
  assert.deepEqual(g.meshes.map(m=>g.accessors[m.primitives[0].indices].count/3),
   [spec.triangles,spec.standardTriangles]);
  assert.ok(spec.triangles<=4100);
  assert.equal(spec.standardTriangles,168);
  for(const take of g.animations){
   assert.ok(take.channels.some(ch=>g.nodes[ch.target.node].name==='Standard_Mast'));
   if(take.name.startsWith('Death_')){
    near(take.extras.standardReleaseSeconds,4/30);
    near(take.extras.releaseSeconds,(role==='swordsman'?6:4)/30);
   }
  }
  const maps=g.images.map(image=>image.uri);
  assert.deepEqual(maps,['Field.jpg','MetalRough.png','Normal.png','Linen.jpg','Fittings.png']);
  for(const name of [...maps,g.materials[0].extras.dyeMask])assert.ok(readFileSync(new URL(name,file)).length>0);
 });
 test(role+' matches the authored contact frame at execution and completes the follow-through',()=>{
  const {gltf:g,clip,seconds}=model(role);
  const e=createCombatant(role,0,0,4);
  const a=e.committedAttack=conventionalAttack(e);
  for(const take of g.animations.filter(t=>t.extras.contactSeconds||t.extras.shotSeconds)){
   e.clips={attack:take.name};e.mode='windup';e.timer=.01;
   const start=strikeSample(e,role);
   e.mode='execution';e.timer=a.execution;
   const hit=strikeSample(e,role);
   assert.equal(hit.clip,take.name);
   assert.ok(start.progress<hit.progress);
   near(hit.progress*seconds(hit.clip),take.extras.contactSeconds??take.extras.shotSeconds);
   e.mode='recovery';e.timer=0;
   near(strikeSample(e,role).progress,1);
  }
  e.clips={attack:role==='pikeman'?'Chop':'Jab'};
  assert.ok(clip(strikeSample(e,role).clip));
 });
}

test('changing equipment selects its rig but keeps the simulation profile and explicit visual overrides',()=>{
 const p=unitConfig('swordsman',{weapon:'pike',attachments:[{kind:'standard'}]});
 assert.equal(p.type,'swordsman');
 assert.equal(p.visual,'pikeman');
 assert.equal(p.loadout,WEAPONS.pike);
 assert.equal(unitConfig('gunner',{visual:'vanguard'}).visual,'vanguard');
 assert.equal(unitConfig('practitioner').visual,'practitioner');
 assert.equal(unitConfig('vanguard').visual,'vanguard');
 resetCombat('infantry');
 const bearers=combat.enemies.filter(e=>e.attachments.some(a=>a.kind==='standard'));
 assert.equal(bearers.length,1);
 assert.equal(bearers[0].weapon,'sword');
 const objects=[],renderer={draw:obj=>objects.push(obj)};
 for(const actor of combat.enemies)drawEquipment(renderer,actor,true);
 assert.equal(objects.length,0);
 for(const actor of combat.enemies)drawEquipment(renderer,actor,false);
 assert.ok(objects.length>2);
});

function firingDrill(){
 Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0});
 resetCombat('gun');combat.grace=0;
 const e=combat.enemies[0];
 Object.assign(e,{mode:'windup',timer:.01,attackDir:{x:0,z:-1},strikeTarget:player,
  attackOrigin:{x:e.x,z:e.z},attackCount:1,attackCD:0,committedAttack:conventionalAttack(e)});
 return e;
}
function tick(t,hz=60){
 for(let left=t;left>1e-8;left-=1/hz)updateCombat(Math.min(left,1/hz));
}
const sample=e=>rankSample(e,e.visual,enemyCharacterState(e,combat.clock),combat.clock);

test('the ramrod finishes at 3.60 s and the shot comes from the muzzle after raising and aiming',()=>{
 const {clip,seconds}=model('gunner');
 near(seconds('Reload'),3.60);
 near(clip('Reload').extras.loadedSeconds,WEAPONS.gun.reload);
 near(seconds('Reload'),WEAPONS.gun.reload);
 const e=createCombatant('gunner',0,0,7);
 e.ready=.21;
 assert.equal(sample(e).clip,'Raise');
 near(sample(e).progress,.3);
 e.committedAttack=conventionalAttack(e);e.mode='windup';e.timer=.4;
 assert.equal(sample(e).clip,'Aim');
 e.timer=.1;assert.equal(sample(e).clip,'Fire');
 assert.equal(clip('Fire').extras.shotSocket,'SOCKET_Muzzle');
 const [x,y,z]=gunMuzzle(e);
 near(x,.17091);near(y,1.46551);near(z,7-1.20976);
});

for(const hz of [30,60,120]){
 test('no early reload credit or second wind-up at '+hz+' Hz',()=>{
  const e=firingDrill();
  tick(.01,hz);
  assert.equal(e.mode,'execution');
  assert.equal(combat.tracers.length,1);
  tick(.09+.33,hz);
  assert.equal(e.mode,'reload');
  near(e.reload,3.6);near(sample(e).progress,0);
  tick(2.60,hz);
  assert.equal(e.mode,'reload');near(e.reload,1);near(e.ready,0);
  near(sample(e).progress,2.6/3.6);
  tick(.999,hz);
  assert.equal(e.attackCount,1);near(e.ready,0);near(e.reload,.001);
  updateCombat(.016);
  near(e.reload,0);near(e.ready,.015);
  tick(.39,hz);assert.equal(e.attackCount,1);
  tick(.05,hz);assert.equal(e.attackCount,2);assert.equal(e.mode,'windup');
  assert.equal(combat.tracers.length,0);
 });
}

test('footwork preserves the reload and stagger suspends it without chambering a round',()=>{
 const e=firingDrill();tick(.43+1.2);
 const atRest=sample(e);
 assert.equal(atRest.clip,'Reload');near(atRest.progress,1/3);
 player.z=5;tick(.35);
 const moving=sample(e);
 assert.equal(moving.clip,'Reload');assert.equal(moving.legs.clip,'Withdraw');
 near(moving.progress,1.55/3.6);
 const left=e.reload;
 e.stagger=.25;tick(.2);
 assert.ok(sample(e).clip.startsWith('Hit_'));near(e.reload,left);
 tick(.25);
 assert.equal(sample(e).clip,'Reload');
 assert.ok(e.reload<left&&e.reload>0);
 assert.equal(e.attackCount,1);
});

test('one tuned gunner can have a longer cycle without changing the shared take',()=>{
 const e=createCombatant('gunner',4,0,6,{tuning:{reload:5}});
 e.mode='reload';e.reload=2.5;
 near(sample(e).progress,.5);
 near(WEAPONS.gun.reload,3.6);
});
