import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,available,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
import {LEVELS} from '../src/strain-config.js';
const idle={x:0,y:0},dir={x:0,z:1};
function setup(encounter='practitioner'){resetCombat(encounter);Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});combat.grace=100;const e=combat.enemies[0];Object.assign(e,{x:0,z:1.2});return e;}
function step(t,input=idle){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,input);}
test('all discharge levels are pure force, with unchanged displacement',()=>{for(const [i,n] of [1.5,2.5,3.5].entries()){const e=setup();e.v.strain=49;combat.v.strain=20+i*25;assert.ok(cast('edge',dir));assert.equal(e.v.strain,49);assert.equal(e.hp,100);assert.ok(Math.abs(e.z-1.2-n)<1e-8);assert.equal(combat.discharges.length,1);assert.ok(!combat.texts.some(t=>t.kind));assert.ok(e.stagger>0);assert.equal(combat.action.id,'edge');}});
test('collapsed targets keep HP and dodging targets are repelled',()=>{let e=setup();Object.assign(e.v,{strain:100,collapsed:true,hp:40});e.hp=40;combat.v.strain=20;cast('edge',dir);assert.equal(e.hp,40);assert.ok(e.z>2.69);e=setup();Object.assign(e,{mode:'dodge',timer:.2});e.v.strain=30;combat.v.strain=20;cast('edge',dir);assert.equal(e.v.strain,30);assert.ok(e.z>2.69);assert.equal(e.mode,'guard');});
test('repulsion interrupts enemy focus without changing strain or granting HP',()=>{const e=setup();Object.assign(e,{mode:'focus',timer:1,focusDuration:1});e.v.strain=65;e.v.hp=70;e.hp=70;combat.v.strain=20;cast('edge',dir);assert.equal(e.mode,'guard');assert.equal(e.v.strain,65);assert.equal(e.hp,70);assert.ok(combat.texts.some(t=>t.value==='INTERRUPTED'));});
test('wall-blocked discharge still interrupts without damage',()=>{const e=setup();player.z=6.9;e.z=7.9;e.v.strain=49;e.mode='windup';combat.v.strain=20;cast('edge',dir);assert.ok(e.z<=8.4-.33+1e-8);assert.equal(e.v.strain,49);assert.equal(e.mode,'guard');assert.ok(e.stagger>0);assert.equal(combat.discharges.length,1);});
test('enemy discharge interrupts Almar, prevents casting and movement until stagger ends',()=>{const e=setup();e.v.strain=20;combat.v.strain=49;cast('attack',dir);step(.42);assert.equal(combat.v.strain,49);assert.equal(combat.v.hp,100);assert.equal(combat.action,null);assert.ok(!available('edge'));const z=player.z;step(.15,{x:0,y:1});assert.equal(player.z,z);step(.6);assert.ok(available('edge'));});
test('Collapse itself stays non-repulsive and does not damage',()=>{const e=setup();combat.v.strain=95;cast('edge',dir);assert.equal(combat.v.collapsed,true);assert.equal(e.z,1.2);assert.equal(e.v.strain,0);assert.equal(e.hp,100);assert.equal(combat.discharges.length,1);assert.equal(combat.dischargeCinema.level,5);});
test('reset clears player stagger',()=>{setup();combat.playerStagger=1;resetCombat();assert.equal(combat.playerStagger,0);});
