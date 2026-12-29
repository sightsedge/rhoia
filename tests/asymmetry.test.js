import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ASYMMETRY} from '../src/asymmetry.js';
import {combat as c,createCombatant,resetCombat,updateCombat,cast,selectTarget} from '../src/combat.js';
import {player} from '../src/player.js';
import {valid,world} from '../src/world.js';
import {propBlocked} from '../src/prop-physics.js';
import {CLASS,hostileToPlayer,permits,reflexAttack} from '../src/combatants.js';
import {canLock} from '../src/engagement.js';
import {enemyType,conventionalAttack} from '../src/enemy-types.js';
import {perceive,decide,Neighbours} from '../src/enemy-tactics.js';
import {updateSquadrons} from '../src/cohesion.js';
import {strikeSample} from '../src/zentian-motion.js';
import {rankView} from '../src/rank-visibility.js';
import {cameraFrame} from '../src/control-math.js';
import {startDeath,applyImpulse} from '../src/body-physics.js';

function start(name,arena='baseline'){
 Object.assign(player,{x:0,z:0,vx:0,vz:0,yaw:0,phase:0,distance:0});
 resetCombat(name,arena);c.grace=0;
 return c.squadrons;
}
function tick(seconds,hz=60){
 for(let i=0;i<Math.round(seconds*hz);i++)updateCombat(1/hz);
}
const scene={player,visible:()=>true,time:1,events:[]};

const mixes={infantryLine:[6,0,0],pincer:[12,0,0],officerLine:[6,0,1],escort:[6,0,1],
 relief:[12,6,2],asymmetry:[12,12,2]};
for(const [key,[hostiles,allies,locks]] of Object.entries(mixes)){
 test(key+' deploys its full ranks on both battlegrounds with a bounded preview',()=>{
  const {preview,types}=ASYMMETRY[key];
  assert.ok(preview.length<=7&&preview.every(i=>types[i]));
  for(const arena of ['baseline','proving']){
   const squads=start(key,arena);
   assert.deepEqual(squads.flatMap(s=>s.members),c.enemies);
   assert.equal(c.hostileCount,hostiles);assert.equal(c.enemies.length,hostiles+allies);
   assert.equal(c.enemies.filter(canLock).length,locks);
   for(const s of squads){
    assert.equal(s.members.filter(a=>a.attachments.length).length,1);
    assert.ok(s.bearer&&!canLock(s.bearer));
    for(const a of s.members){
     assert.equal(hostileToPlayer(a),a.id<hostiles);
     assert.equal(selectTarget(a),a===s.officer&&a.id<hostiles);
     const r=enemyType(a).radius;
     assert.ok(valid(a.x,a.z,r)&&!propBlocked(world.dynamic,a.x,a.z,r),arena+' '+a.id);
     for(const b of c.enemies.slice(0,a.id)){
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>r+enemyType(b).radius);
     }
    }
   }
  }
 });
}

test('standing orders move both ranks inward without granting a bearer command powers',()=>{
 const [north,south]=start('pincer');player.x=9;
 tick(1);
 assert.ok(north.anchor.z<north.home.z&&south.anchor.z>south.home.z);
 assert.ok(north.members[0].z<5&&south.members[0].z>-5);
 north.bearer.hp=0;tick(.35);assert.equal(north.command,'hold');
 assert.equal(south.command,'advance');
 const [led]=start('officerLine');
 led.officer.hp=0;tick(.35);
 assert.equal(led.command,'hold');assert.deepEqual(led.anchor,led.home);
});

test('practitioners on opposite sides keep distinct Focus and Reflex permissions in matching armour',()=>{
 start('asymmetry');
 const [enemy,ally]=c.enemies.filter(a=>a.v);
 assert.ok(enemy&&ally&&enemy.dyes.cloth!==ally.dyes.cloth);
 for(const a of [enemy,ally]){
  assert.equal(a.visual,'vanguard');assert.equal(a.classification,CLASS.endowed);
  assert.ok(permits(a,'clash')&&permits(a,'parry'));
  a.special=true;
  assert.equal(reflexAttack(a,{reflex:true}),a===enemy);
  for(const [stage,clip] of [[1,'Thrust'],[2,'Slash'],[3,'Thrust']]){
   Object.assign(a,{mode:'windup',timer:.3,committedAttack:{id:'attack',stage,windup:.6,recovery:.5}});
   assert.equal(strikeSample(a,a.visual).clip,clip);
  }
 }
 assert.ok(selectTarget(enemy));assert.equal(selectTarget(ally),false);assert.equal(c.selectedTarget,enemy);
});

test('Pierce crosses allied and hostile ranks, pays once and does not injure the allied practitioner',()=>{
 start('asymmetry');c.grace=10;
 const ally=c.enemies.find(e=>e.v&&!hostileToPlayer(e));
 const victims=c.enemies.slice(0,2);
 for(const [i,e] of [victims[0],ally,victims[1]].entries())Object.assign(e,{x:0,z:.75+i*.92});
 assert.ok(cast('attack',{x:0,z:1}));tick(.68);
 assert.deepEqual(victims.map(e=>e.hp),[0,0]);assert.equal(c.v.strain,3);
 assert.equal(ally.hp,ally.maxHP);assert.equal(ally.v.strain,0);assert.equal(c.kills,2);
});

function contact(type,targetType,lateral=0,step=0){
 start('duel');
 const e=createCombatant(type,0,0,3);e.attackCount=step;
 const t=createCombatant(targetType,1,lateral,4.1,{allegiance:'player',attackCD:10});
 c.enemies=[e,t];
 const a=conventionalAttack(e);
 Object.assign(e,{mode:'windup',attackCount:step+1,timer:.005,committedAttack:a,attackDir:{x:0,z:1},
  attackOrigin:{x:e.x,z:e.z},strikeTarget:t,special:a.power});
 updateCombat(.01);
 return {e,t};
}
test('third sword and Vanguard thrusts miss off-axis targets inside the preceding cut',()=>{
 for(const type of ['swordsman','vanguard']){
  assert.ok(contact(type,'swordsman',.8).t.hp<14);
  const {e,t}=contact(type,'swordsman',.8,2);
  assert.equal(strikeSample(e,type).clip,'Thrust');assert.equal(t.hp,14);
  assert.ok(contact(type,'swordsman',0,2).t.hp<14);
 }
});
test('blade contacts between ordinary ranks take two hits while ranged and officer hits retain force',()=>{
 for(const type of ['swordsman','pikeman']){
  assert.equal(contact(type,'swordsman').t.hp,5);
 }
 for(const type of ['vanguard','gunner'])assert.equal(contact(type,'swordsman').t.hp,0);
 assert.equal(contact('swordsman','practitioner').t.v.strain,18);
 for(const [type,hp] of [['vanguard',108],['halberdier',86],['fusilier',68]]){
  assert.equal(contact('swordsman',type).t.hp,hp-18);
 }
});
test('a posted Fusilier may fire from the line but cannot pursue with an empty pistol',()=>{
 const e=createCombatant('fusilier',0,0,5,{attackCD:0});
 e.order={intent:'station',point:{x:0,z:5},leash:1};
 assert.equal(decide(e,[player],scene,.1).intent,'attack');
 e.rounds=0;assert.equal(decide(e,[player],scene,.1).intent,'advance');
});
test('an allied Discharge reassures witnesses and an allied Collapse frightens them',()=>{
 const observe=(kind,allegiance)=>{
  const e=createCombatant('swordsman',0,0,1,{allegiance});e.fear=.4;
  perceive(e,[player],{...scene,events:[{id:1,source:player,kind,x:0,z:0,time:1}]},0);
  return e.fear;
 };
 assert.ok(observe('burst','player')<.4&&observe('burst','opposition')>.4);
 assert.ok(observe('collapse','player')>.4&&observe('collapse','opposition')<.4);
});
test('simultaneous manifestations affect morale independently of grid order',()=>{
 const morale=reverse=>{
  const [s]=start('escort');
  const other=createCombatant('practitioner',8,0,5,{allegiance:'player'});
  for(const a of [s.officer,other])Object.assign(a,{mode:'windup',special:true,x:0,z:5});
  const units=[...c.enemies,other],grid=new Neighbours();
  grid.rebuild(reverse?units.reverse():units,player);
  updateSquadrons(c,scene,grid);
  return s.morale;
 };
 assert.equal(morale(true),morale(false));
});
test('the camera keeps pole tips and falling bodies visible at the edge of the frame',()=>{
 const view=rankView(cameraFrame({x:0,z:0,zoom:1},1));
 const e=createCombatant('swordsman',0,0,0);
 assert.ok(view.visible(e)&&!view.distant(e));
 e.x=6.6;e.z=-6.6;
 assert.ok(!view.visible(e)&&view.distant(e));
 e.attachments=[{kind:'standard'}];assert.ok(view.visible(e));
 e.x=30;assert.ok(!view.visible(e));
 e.physics={mode:'ragdoll'};assert.ok(view.visible(e));
});
test('simultaneous falls settle and a later Discharge can wake a resting body',()=>{
 start('asymmetry');
 for(const e of c.enemies){e.hp=0;startDeath(e,e.type);}
 tick(4,30);
 assert.ok(c.enemies.every(e=>e.physics.mode==='corpse'&&Number.isFinite(e.x+e.z)));
 const e=c.enemies[0],z=e.z;
 applyImpulse(e,e.type,4,{x:0,z:-1},0,5,true);tick(.1);
 assert.ok(e.physics.mode==='ragdoll'&&e.z<z);
});
