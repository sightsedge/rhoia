import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,requestCast,updateCombat,selectTarget,attackPreview} from '../src/combat.js';
import {player} from '../src/player.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
const f={x:0,z:1},idle={x:0,y:0};
function setup(z=3,key='duel'){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});resetCombat(key);combat.grace=100;world.dynamic=newPropWorld([]);const e=combat.enemies[0];Object.assign(e,{x:0,z,yaw:Math.PI,moveYaw:Math.PI,parryCD:100,attackCD:100});for(const [i,t] of combat.enemies.slice(1).entries())Object.assign(t,{x:-5+i,z:-5,attackCD:100,parryCD:100});return e;}
function step(t,input=idle){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,input);}
test('a deliberate lock survives closer infantry entering BA range',()=>{
 const e=setup(2,'baseline'),b=combat.enemies[1];e.classification='conventionalOfficer';b.x=2;b.z=0;
 selectTarget(e);assert.equal(attackPreview().target,e);player.vx=.8;
 assert.ok(requestCast('attack',null,{x:1,y:0}));assert.equal(combat.action.target,e);
 step(.1);e.z=4;step(.02);assert.equal(combat.selectedTarget,e);assert.equal(combat.action.target,e);
});
test('a distant lock overrides nearby assistance without moving the actor',()=>{
 const e=setup(5.5,'baseline'),b=combat.enemies[1];e.classification='conventionalOfficer';b.x=2;b.z=0;assert.ok(selectTarget(e));
 assert.ok(requestCast('attack',f,idle));assert.equal(combat.action.target,e);
 step(1.2);assert.equal(player.distance,0);assert.equal(e.hp,e.maxHP);assert.equal(b.hp,b.maxHP);
 assert.equal(combat.v.strain,3);
});
test('unlocked joystick direction takes priority over a closer enemy behind it',()=>{
 const e=setup(1.6);const right={x:Math.SQRT1_2,y:Math.SQRT1_2};
 assert.ok(requestCast('attack',null,right));assert.equal(combat.action.target,null);
 assert.ok(combat.action.dir.x>.99);step(1,right);assert.equal(e.hp,e.maxHP);
});
test('an attack can begin while coasting and immediately plants the wind-up',()=>{
 setup(7);player.vx=.2;assert.ok(requestCast('attack',null,idle));
 assert.equal(combat.action.target,null);step(.3);assert.equal(player.distance,0);
});
test('temporary assistance is sampled again at the next attack, never at a prior tap',()=>{
 const a=setup(2,'baseline'),b=combat.enemies[1];b.x=2.6;b.z=0;
 requestCast('attack',null);assert.equal(combat.action.target,a);
 requestCast('attack',null);step(.48);b.x=1.2;
 step(.35);assert.equal(combat.action.combo,2);assert.equal(combat.action.target,b);
 assert.equal(combat.selectedTarget,null);
});
