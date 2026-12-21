import {test} from 'node:test';
import assert from 'node:assert/strict';
import {damagePacket,receiveDamage,newVitals} from '../src/combat-math.js';
import {SKILLS,ATTACKS} from '../src/skills.js';
import {LEVELS} from '../src/strain-config.js';
import {reactiveEvasion} from '../src/practitioner.js';
import {combat,resetCombat,cast,updateCombat} from '../src/combat.js';
import {player} from '../src/player.js';
const idle={x:0,y:0},forward={x:0,z:1};
function setup(encounter='practitioner'){resetCombat(encounter);Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});combat.grace=100;return combat.enemies[0];}
function step(t){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,idle);}
test('approved costs and physical/strain values',()=>{assert.deepEqual(ATTACKS.map(s=>[s.damage,s.strainDamage]),[[18,6],[22,8],[28,12]]);assert.deepEqual(['beat','edge','arc'].map(k=>[SKILLS[k].strain,SKILLS[k].damage,SKILLS[k].strainDamage]),[[0,8,10],[10,24,24],[20,30,36]]);assert.deepEqual(LEVELS.slice(1).map(s=>[s.damage,s.strainDamage,s.knockback]),[[4,8,1.5],[8,16,2.5],[12,26,3.5],[0,0,0]]);});
test('only strain scales, collapse threshold does not spill into HP',()=>{const v=newVitals();v.strain=95;const packet=damagePacket(SKILLS.arc,1.6);assert.deepEqual(packet,{hp:30,strain:58});assert.deepEqual(receiveDamage(v,packet),{kind:'strain',amount:5,levels:[5]});assert.equal(v.hp,100);assert.equal(receiveDamage(v,packet).kind,'hp');assert.equal(v.hp,70);});
test('evasion rolls once and is disabled in III IV and Collapse',()=>{const e={v:newVitals()};let action={};assert.equal(reactiveEvasion(e,action,()=>.64),true);assert.equal(reactiveEvasion(e,action,()=>0),false);e.v.strain=25;assert.equal(reactiveEvasion(e,{},()=>.36),false);assert.equal(reactiveEvasion(e,{},()=>.34),true);for(const n of [50,75,100]){e.v.strain=n;e.v.collapsed=n===100;assert.equal(reactiveEvasion(e,{},()=>0),false);}});
test('normal sword damage has physical marker; composed enemy has strain marker',()=>{let e=setup('duel');e.z=1.2;cast('attack',forward);step(.42);assert.ok(combat.texts.some(t=>t.target===e&&t.kind==='hp'&&t.value==='18'));e=setup();e.z=1.2;cast('attack',forward);step(.42);assert.ok(combat.texts.some(t=>t.target===e&&t.kind==='strain'&&t.value==='6'));});
test('chain originates after repulsion, no attenuation',()=>{const e=setup();e.z=1.2;e.v.strain=20;combat.v.strain=20;cast('attack',forward);step(.42);assert.equal(combat.discharges.length,2);assert.equal(e.v.strain,26);assert.equal(combat.v.strain,28);assert.ok(player.z<-1.49);assert.ok(combat.discharges[1].z<-1.49);assert.ok(combat.texts.some(t=>t.target===player&&t.kind==='strain'&&t.value==='8'));});
test('repulsion affects all living enemies, not the caster',()=>{setup('baseline');const [a,b,c]=combat.enemies;Object.assign(a,{x:0,z:1});Object.assign(b,{x:1,z:0});Object.assign(c,{x:0,z:-1});combat.v.strain=20;cast('edge',forward);assert.equal(player.z,0);assert.ok(combat.enemies.every(e=>Math.hypot(e.x,e.z)>2.49&&e.hp===91));});
test('repulsion respects walls',()=>{const e=setup();player.z=6.9;e.z=7.9;e.x=0;combat.v.strain=20;cast('edge',forward);assert.ok(e.z<=8.4-.33+1e-8);assert.ok(e.z>7.9);});
