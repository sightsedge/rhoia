import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
import {practitionerAttack,committedPractitionerAttack,practitionerIndicator} from '../src/practitioner.js';
const idle={x:0,y:0},dir={x:0,z:1};
function setup(){resetCombat('practitioner');Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});combat.grace=100;const e=combat.enemies[0];Object.assign(e,{x:0,z:1.2});return e;}
function step(t){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,idle);}
test('ordinary sword damage builds enemy Strain, not HP',()=>{const e=setup();cast('attack',dir);step(.62);assert.equal(e.v.strain,6);assert.equal(e.hp,100);assert.equal(practitionerIndicator(e).level,1);});
test('enemy threshold repels Almar without transferring Strain',()=>{
 const e=setup();e.v.strain=20;combat.v.strain=80;
 assert.ok(cast('attack',dir));
 // Pierce advances before impact. Measure from the frame the impulse starts.
 for(let i=0;i<120&&!player.physics;i++)step(1/120);
 assert.ok(player.physics);
 assert.ok(player.physics.vz<0);
 const impactZ=player.z;
 assert.equal(combat.discharges.length,1);
 assert.equal(e.v.strain,26);
 assert.equal(combat.v.strain,83);
 assert.equal(combat.action,null);
 assert.ok(combat.playerStagger>0);
 for(let i=0;i<120&&player.physics;i++){
  step(1/120);
  assert.equal(combat.v.strain,83);
 }
 assert.ok(!player.physics,'impulse should settle within one simulation second');
 assert.ok(player.z<impactZ-.1);
});
test('collapse changes indicator to HP; further damage reduces HP',()=>{const e=setup();e.v.strain=95;cast('attack',dir);step(1.10);assert.ok(e.v.collapsed);assert.equal(e.hp,100);assert.ok(practitionerIndicator(e).collapsed);cast('attack',dir);step(.65);assert.equal(e.hp,78);assert.equal(practitionerIndicator(e).progress,.78);});
test('enemy refocus preserves HP, interruption leaves Strain intact',()=>{let e=setup();Object.assign(e,{z:4,mode:'focus',timer:.05,focusDuration:2});Object.assign(e.v,{strain:100,collapsed:true,hp:60});e.hp=60;combat.grace=0;step(.1);assert.equal(e.v.strain,75);assert.equal(e.hp,60);e=setup();Object.assign(e,{mode:'focus',timer:1,focusDuration:1});e.v.strain=60;cast('attack',dir);step(.65);assert.notEqual(e.mode,'focus');assert.equal(e.v.strain,66);});
test('shared Arnaga skill scales at own level and is disabled in Collapse',()=>{const e=setup();e.v.strain=60;e.z=3;const a=practitionerAttack(e,player,{id:'focus'});assert.equal(a.strain,20);assert.equal(committedPractitionerAttack(e,a).damage,30);assert.equal(committedPractitionerAttack(e,a).strainDamage,49);e.v.collapsed=true;assert.equal(practitionerAttack(e,player),null);});
