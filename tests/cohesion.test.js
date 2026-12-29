import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat as c,resetCombat,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
import {Neighbours,signal} from '../src/enemy-tactics.js';
import {updateSquadrons,COHESION} from '../src/cohesion.js';
import {canLock} from '../src/engagement.js';
import {valid,world} from '../src/world.js';
import {propBlocked} from '../src/prop-physics.js';
import {enemyType} from '../src/enemy-types.js';

function start(arena='baseline'){
 Object.assign(player,{x:9,z:0,vx:0,vz:0,yaw:0});
 resetCombat('cohesion',arena);c.grace=0;
 return c.squadrons;
}
function think(extra={}){
 c.clock+=COHESION.interval;
 const grid=new Neighbours();grid.rebuild(c.enemies,player);
 updateSquadrons(c,{player,time:c.clock,events:c.observations,visible:()=>true,...extra},grid);
}
function kill(e){e.hp=0;signal(c,e,'casualty');}
test('two independent commands, flags and sides reset with the lineup',()=>{
 const [a,b]=start();
 assert.equal(c.hostileCount,6);assert.ok(canLock(a.officer)&&!canLock(b.officer));
 assert.ok(!canLock(a.bearer));assert.equal(a.bearer.type,'swordsman');
 assert.equal(a.formation,'line');assert.equal(b.formation,'column');
 a.morale=0;think();assert.equal(a.state,'routed');assert.equal(b.state,'formed');
 resetCombat('duel');assert.equal(c.squadrons.length,0);assert.ok(!c.enemies[0].order);
 assert.equal(start()[0].morale,.82);
});
for(const arena of ['baseline','proving']){
 test('units meet without following Almar on '+arena,()=>{
  const [a,b]=start(arena);
  for(const e of c.enemies){
   const {radius}=enemyType(e);
   assert.ok(valid(e.x,e.z,radius)&&!propBlocked(world.dynamic,e.x,e.z,radius),e.type+' '+e.id);
  }
  let contact=false;
  for(let i=0;i<360;i++){
   updateCombat(1/60);contact ||= a.state==='engaged'&&b.state==='engaged';
  }
  assert.equal(b.formation,'line');assert.ok(a.anchor.z<5&&b.anchor.z> -5);
  assert.ok(contact);
  for(const s of [a,b]){
   assert.ok(s.members.some(e=>e.attackCount>0));
   assert.ok(s.members.some(e=>e.hp<e.maxHP));
  }
  // Cover can block both opening shots. Allow time for the second
  // conventional melee contact after the first exchange.
  for(let i=0;i<120;i++)updateCombat(1/60);
  assert.ok(c.enemies.some(e=>e.hp===0));
 });
}
test('cohesion measures displacement independently of morale and personal fear',()=>{
 const [s]=start();
 for(const e of s.members)e.x+=5;
 think();assert.equal(s.state,'disrupted');assert.equal(s.cohesion,0);
 assert.ok(s.morale>.7);assert.ok(s.members.every(e=>e.fear===0));
});
test('officer loss stops advance and the surviving standard can rally a rout',()=>{
 const [s]=start();kill(s.officer);think();
 assert.equal(s.command,'hold');assert.deepEqual(s.anchor,s.home);
 const first=s.morale;think();assert.ok(Math.abs(first-s.morale)<.03);
 s.morale=.1;think();assert.equal(s.state,'routed');
 assert.ok(s.members.filter(e=>e.hp).every(e=>e.order.intent==='rout'));
 for(let i=0;i<9;i++)think();
 assert.equal(s.state,'routed');
 for(let i=0;i<48&&s.state==='routed';i++)think();
 assert.equal(s.state,'regrouping');assert.ok(c.texts.some(t=>t.value==='RALLY'));
});
test('losing both command and standard prevents spontaneous rally',()=>{
 const [s]=start();kill(s.bearer);kill(s.officer);kill(s.members[0]);think();
 assert.equal(s.state,'routed');
 for(let i=0;i<48;i++)think();
 assert.equal(s.state,'routed');
});
test('visible Witness encourages allies and shakes enemies, Collapse reverses the response',()=>{
 const [a,b]=start();player.x=0;
 think({witness:true,visible:()=>false});const before=a.morale;
 think({witness:true});assert.ok(a.morale<before&&b.morale>before);
 const [oldA,oldB]=[a.morale,b.morale];
 signal(c,player,'collapse');think();
 assert.ok(a.morale>oldA&&b.morale<oldB);
});
test('flight orders do not erase a committed attack or change its damage',()=>{
 const [s]=start();const e=s.members[0];
 Object.assign(e,{mode:'windup',timer:.25,attackDir:{x:0,z:-1},committedAttack:{...enemyType(e).regular,tracking:0,execution:.16}});
 player.x=e.x;player.z=e.z-2;s.morale=.05;
 for(let i=0;i<16;i++)updateCombat(1/60);
 assert.equal(s.state,'routed');assert.equal(c.v.strain,17);assert.equal(e.mode,'execution');
});
