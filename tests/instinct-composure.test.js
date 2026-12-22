import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDischargeCinema,advanceCinema,cinemaSample,burstSample,simulationScale,CHAIN_LIMIT,DISCHARGE_CINEMA} from '../src/fluidity.js';
import {practitionerAttack,playerThreat,escapeRoute,wantsRefocus} from '../src/practitioner.js';
import {combat,resetCombat,cast,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
import {SKILLS} from '../src/skills.js';
const idle={x:0,y:0};
function setup(){resetCombat('practitioner');Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});combat.grace=0;return combat.enemies[0];}
test('all four dramatic timings and phases',()=>{for(const [l,s] of Object.entries(DISCHARGE_CINEMA)){let e=startDischargeCinema([+l]);assert.equal(e.duration,s.duration);assert.equal(simulationScale(e,false),s.speed);assert.equal(burstSample(e.bursts[0],s.duration*.30).phase,'suspend');assert.equal(burstSample(e.bursts[0],s.duration*.55).phase,'erupt');assert.equal(simulationScale(e,true),.15);assert.equal(advanceCinema(e,s.duration),null);}});
test('chain accumulates ordered bursts and never exceeds three seconds',()=>{const a={x:0,z:0},b={x:0,z:2};let e=startDischargeCinema([2,3],null,a);e=startDischargeCinema([4,5],e,b);assert.equal(e.level,5);assert.ok(e.duration<=CHAIN_LIMIT);assert.equal(e.bursts.length,4);assert.ok(e.bursts.every((b,i)=>!i||b.start>=e.bursts[i-1].start));assert.equal(e.source,b);});
test('AI uses contextual shared skills, not a rotation',()=>{const e=setup();e.z=1.5;assert.equal(practitionerAttack(e,player,{id:'focus'}).id,'beat');e.z=3;assert.equal(practitionerAttack(e,player).id,'edge');e.v.strain=60;assert.equal(practitionerAttack(e,player,{id:'focus'}).id,'arc');e.skillCD.arc=8;assert.equal(practitionerAttack(e,player,{id:'focus'}).id,'edge');});
test('collapsed practitioner dodges for separation without spending strain',()=>{const e=setup();e.z=1.5;Object.assign(e.v,{strain:100,collapsed:true});updateCombat(1/60,idle);assert.equal(e.mode,'dodge');assert.equal(e.skillCD.dodge,SKILLS.dodge.cd);const before=e.z;for(let i=0;i<16;i++)updateCombat(1/60,idle);assert.ok(e.z>before+2.35);assert.equal(e.v.strain,100);assert.ok(!wantsRefocus(e,1.5));});
test('committed sword windup can be evaded but not read before reaction delay',()=>{const e=setup();e.z=1.5;cast('attack',{x:0,z:1});assert.equal(playerThreat(e,player,combat.action),false);combat.action.t=.12;assert.equal(playerThreat(e,player,combat.action),true);assert.ok(escapeRoute(e,player,combat.action,()=>true,()=>true));});
