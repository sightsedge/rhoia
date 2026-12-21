import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,debugDischarge,updateCombat,cast} from '../src/combat.js';
import {player} from '../src/player.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
import {kickProp} from '../src/prop-physics.js';
const idle={x:0,y:0};
function setup(){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});resetCombat('proving');combat.grace=100;}
function step(t){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,idle);}
test('Proving Grounds spawns all roles and debug blast is scoped and non-damaging',()=>{setup();assert.equal(combat.enemies.length,4);assert.equal(world.dynamic.props.length,12);const hp=combat.enemies.map(e=>e.hp);assert.ok(debugDischarge(4));assert.equal(combat.v.strain,0);assert.ok(world.dynamic.props.some(p=>Math.hypot(p.vx,p.vz)>0));step(.4);assert.deepEqual(combat.enemies.map(e=>e.hp),hp);assert.equal(combat.v.hp,100);resetCombat('baseline');assert.equal(world.dynamic.props.length,0);assert.equal(debugDischarge(4),false);});
test('ordinary attack can break a pot without hurting distant actors',()=>{setup();world.dynamic=newPropWorld([['pot',0,1]]);assert.ok(cast('attack',{x:0,z:1}));step(.65);assert.equal(world.dynamic.props[0].broken,true);assert.equal(combat.v.strain,0);assert.equal(combat.kills,0);});
test('prop impact interrupts combat without HP or Strain loss',()=>{setup();world.dynamic=newPropWorld([['barrel',0,1.1]]);kickProp(world.dynamic.props[0],0,-180);step(.3);assert.ok(player.physics);assert.ok(combat.playerStagger>0);assert.equal(combat.v.hp,100);assert.equal(combat.v.strain,0);});
