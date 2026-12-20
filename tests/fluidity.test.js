import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attackFootwork,panStartAllowed,startDischargeCinema,advanceCinema,cinemaSample,simulationScale} from '../src/fluidity.js';
import {attackSpec} from '../src/swordsmanship.js';
import {combat,resetCombat,cast,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
function setup(){resetCombat();Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});combat.grace=100;const [a,b,c]=combat.enemies;Object.assign(a,{x:0,z:1.8});Object.assign(b,{x:.8,z:1.6});c.hp=0;return [a,b];}
test('pan starts only above cluster',()=>{assert.ok(panStartAllowed(500,80,800,160,350));assert.ok(!panStartAllowed(500,160,800,160,350));assert.ok(!panStartAllowed(500,220,800,160,350));assert.ok(!panStartAllowed(399,80,800,160,350));});
test('phase speed limits and recovery',()=>{const s=attackSpec(1);assert.equal(attackFootwork(.2,s),.4);assert.equal(attackFootwork(.45,s),.15);assert.ok(Math.abs(attackFootwork(.6,s)-.575)<1e-9);assert.ok(Math.abs(attackFootwork(.7,s)-1)<1e-9);});
test('moving origin reaches enemy without rotating',()=>{const [a,b]=setup();a.z=2.1;cast('attack',{x:0,z:1});for(let i=0;i<49;i++)updateCombat(1/120,{x:-Math.SQRT1_2,y:Math.SQRT1_2});assert.ok(player.z>.2);assert.equal(player.yaw,0);assert.equal(a.hp,77);assert.equal(b.hp,95);});
test('empty committed attack hits enemy entering moving area',()=>{const [a,b]=setup();a.z=b.z=3;cast('attack',{x:0,z:1});a.z=1.3;for(let i=0;i<50;i++)updateCombat(1/120,{x:-Math.SQRT1_2,y:Math.SQRT1_2});assert.equal(a.hp,77);assert.equal(b.hp,95);});
test('cinema selects strongest crossing, does not stack with Reflex, expires independently',()=>{let e=startDischargeCinema([2,3,4]);assert.equal(e.level,4);assert.equal(simulationScale(e,false),.10);assert.equal(simulationScale(e,true),.15);assert.equal(cinemaSample(e).zoom,.70);e=advanceCinema(e,1.0);assert.ok(e);e=advanceCinema(e,2.0);assert.equal(e,null);assert.equal(simulationScale(e,false),1);});
test('discharge and Collapse trigger distinct cinematics; reset clears state',()=>{setup();combat.v.strain=20;cast('edge',{x:0,z:1});assert.equal(combat.dischargeCinema.level,2);resetCombat();assert.equal(combat.dischargeCinema,null);setup();combat.v.strain=95;cast('edge',{x:0,z:1});assert.ok(combat.v.collapsed);assert.equal(combat.dischargeCinema.level,5);assert.equal(simulationScale(combat.dischargeCinema,false),.05);});
