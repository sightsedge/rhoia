import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,updateCombat,nextAttackStage,available} from '../src/combat.js';
import {player} from '../src/player.js';
import {almarAttackSpec} from '../src/manifestation.js';
const f={x:0,z:1},idle={x:0,y:0};
function setup(){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});resetCombat('practitioner');combat.grace=0;const e=combat.enemies[0];Object.assign(e,{x:0,z:1.5,yaw:Math.PI,moveYaw:Math.PI,parryCD:100,attackCD:100,skillCD:{dodge:100}});return e;}
function step(t){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,idle);}
function parry(e,stage){assert.ok(cast('attack',f));assert.equal(combat.action.combo,stage);combat.action.t=almarAttackSpec(stage).windup-.005;Object.assign(e,{mode:'parry',timer:.3,yaw:Math.PI});step(.01);assert.equal(combat.action,null);assert.ok(combat.texts.some(t=>t.value==='PARRIED'));assert.ok(combat.playerStagger>0);assert.equal(e.hp,100);assert.equal(e.mode,'counter');assert.equal(available('attack'),false);}
function wait(e){Object.assign(e,{mode:'guard',timer:0,attackCD:100,parryCD:100});step(.36);assert.ok(available('attack'));}
test('parried Pierce and Reave pay exactly once, preserve counter/stagger, and lead to Impale',()=>{const e=setup();parry(e,1);assert.equal(combat.v.strain,3);assert.equal(nextAttackStage(),2);wait(e);parry(e,2);assert.equal(combat.v.strain,8);assert.equal(nextAttackStage(),3);wait(e);assert.ok(cast('attack',f));assert.equal(combat.action.combo,3);step(1.6);assert.equal(combat.v.strain,16);assert.equal(e.v.strain,12);assert.equal(nextAttackStage(),1);});
test('parry combo still expires normally',()=>{const e=setup();parry(e,1);wait(e);step(1.3);assert.equal(nextAttackStage(),1);});
test('mutual clash resets a mid-combo strike before payment',()=>{const e=setup();combat.combo=1;combat.comboTimer=1;assert.ok(cast('attack',f));combat.action.t=almarAttackSpec(2).windup-.12;Object.assign(e,{mode:'windup',timer:.12,special:false,attackDir:{x:0,z:-1},attackOrigin:{x:0,z:1.5}});step(.45);assert.equal(e.hp,100);assert.equal(combat.v.strain,0);assert.equal(nextAttackStage(),1);assert.ok(combat.texts.some(t=>t.value==='CLASH'));});
test('actual damage after a parry still breaks the chain',()=>{const e=setup();parry(e,1);wait(e);Object.assign(e,{mode:'windup',timer:.03,special:false,attackDir:{x:0,z:-1},attackOrigin:{x:0,z:1.5}});step(.12);assert.ok(combat.v.strain>3);assert.equal(nextAttackStage(),1);});
test('parry crossing collapse threshold pays and discharges, never unlocks BA',()=>{const e=setup();combat.v.strain=398;parry(e,1);assert.equal(combat.v.strain,400);assert.ok(combat.v.collapsed);assert.ok(combat.discharges.some(d=>d.level===5));assert.equal(available('attack'),false);});
