import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,requestCast,updateCombat,selectTarget,attackPreview} from '../src/combat.js';
import {player} from '../src/player.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
const f={x:0,z:1},idle={x:0,y:0};
function setup(z=3,key='duel'){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});resetCombat(key);combat.grace=100;world.dynamic=newPropWorld([]);const e=combat.enemies[0];Object.assign(e,{x:0,z,yaw:Math.PI,moveYaw:Math.PI,parryCD:100,attackCD:100});for(const [i,t] of combat.enemies.slice(1).entries())Object.assign(t,{x:-5+i,z:-5,attackCD:100,parryCD:100});return e;}
function step(t,input=idle){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,input);}
test('retain in-range target, hand off to eligible nearby enemy, do not redirect current action',()=>{const e=setup(2,'baseline'),b=combat.enemies[1];b.x=2;b.z=0;selectTarget(e);assert.equal(attackPreview().target,e);player.vx=.8;assert.ok(requestCast('attack',null,{x:1,y:0}));assert.equal(combat.action.target,e);step(.1);e.z=4;step(.02);assert.equal(combat.selectedTarget,b);assert.equal(combat.action.target,e);});
test('explicit distant drag overrides nearby enemy for this request',()=>{const e=setup(5.5,'baseline'),b=combat.enemies[1];b.x=2;b.z=0;assert.ok(requestCast('attack',f,idle));assert.equal(combat.pursuit.target,e);step(.2);assert.equal(combat.pursuit.target,e);for(let i=0;i<500&&combat.pursuit;i++)step(1/120);assert.equal(combat.action.target,e);step(1.2);assert.equal(e.hp,77);assert.equal(b.hp,95);});
test('distant lock without replacement retained; filtered movement cancels pursuit',()=>{const e=setup(5);selectTarget(e);step(.05);assert.equal(combat.selectedTarget,e);assert.ok(requestCast('attack',null,idle));assert.ok(combat.pursuit);step(.2);assert.equal(combat.v.strain,0);step(.025,{x:.03,y:0});assert.equal(combat.pursuit,null);assert.equal(combat.selectedTarget,e);});
test('untargeted BA rejects movement input or residual velocity; idle attack works',()=>{setup(7);assert.equal(requestCast('attack',null,{x:1,y:0}),false);assert.equal(cast('attack',f,{x:1,y:0}),false);player.vx=.2;assert.equal(requestCast('attack',null,idle),false);assert.equal(combat.action,null);player.vx=0;assert.ok(requestCast('attack',null,idle));assert.equal(combat.action.target,null);});
test('idle handoff occurs without button press when current lock leaves BA range',()=>{const e=setup(2,'baseline'),b=combat.enemies[1];b.x=2;b.z=0;selectTarget(e);e.z=3.5;assert.equal(attackPreview().target,b);step(.025);assert.equal(combat.selectedTarget,b);assert.ok(requestCast('attack',null,idle));assert.equal(combat.action.target,b);});
