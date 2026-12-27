import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,requestCast,updateCombat,available,selectTarget,attackPreview} from '../src/combat.js';
import {player} from '../src/player.js';
import {SKILLS,ATTACKS} from '../src/skills.js';
import {separation,attackLane} from '../src/enemy-tactics.js';
import {applyImpulse} from '../src/body-physics.js';
const dt=1/120,idle={x:0,y:0};
function setup(type='duel',z=1.5,grace=100){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});resetCombat(type);const e=combat.enemies[0];Object.assign(e,{x:0,z,yaw:Math.PI,moveYaw:Math.PI,vx:0,vz:0,attackCD:100});combat.grace=grace;return e;}
function step(t,input=idle){for(let i=0;i<Math.round(t*120);i++)updateCombat(dt,input);}
test('spend at impact then defer burst until recovery ends, even on a miss',()=>{setup('practitioner',7);combat.v.strain=180;cast('makeWay',null);assert.equal(combat.v.strain,180);step(.45);assert.equal(combat.v.strain,180);assert.equal(combat.discharges.length,0);step(.05);assert.equal(combat.v.strain,235);assert.ok(player.pendingDischarge);assert.equal(combat.discharges.length,0);assert.equal(combat.action.power,1.15);step(1.15);assert.equal(combat.discharges.length,1);assert.ok(player.attackLock>0&&!player.pendingDischarge);});
test('stagger before windup completes costs nothing',()=>{setup();combat.v.strain=180;cast('makeWay',null);step(.2);combat.playerStagger=.3;step(.5);assert.equal(combat.v.strain,180);assert.ok(!combat.action&&!player.pendingDischarge&&!combat.discharges.length);assert.equal(combat.cooldowns.makeWay,0);});
test('ragdoll during windup cancels without cost',()=>{setup();combat.v.strain=180;cast('makeWay',null);step(.2);applyImpulse(player,'almar',4,{x:0,z:-1},1,3.35);step(.05);assert.equal(combat.v.strain,180);assert.ok(!combat.action&&!player.pendingDischarge);});
test('post-impact interruption releases already paid pending threshold',()=>{setup('duel',7);combat.v.strain=180;cast('makeWay',null);step(.51);assert.ok(player.pendingDischarge);combat.playerStagger=.25;step(.025);assert.equal(combat.v.strain,235);assert.ok(!player.pendingDischarge&&!combat.action);assert.equal(combat.discharges.length,1);});
function enemyWindup(e){e.v.strain=45;Object.assign(e,{mode:'windup',timer:.40,committedAttack:{...SKILLS.edge,id:'edge',recovery:.45},special:true,attackDir:{x:0,z:1},attackOrigin:{x:e.x,z:e.z},lungeRemaining:0});}
test('enemy expenditure delayed and deferred after recovery',()=>{const e=setup('practitioner',1.5,0);enemyWindup(e);step(.30);assert.equal(e.v.strain,45);step(.15);assert.equal(e.v.strain,55);assert.ok(e.pendingDischarge);assert.equal(combat.discharges.length,0);step(.5);assert.ok(!e.pendingDischarge&&e.attackLock>0);assert.equal(combat.discharges.length,1);});
test('enemy preimpact stagger cancels with no cost',()=>{const e=setup('practitioner',1.5,0);enemyWindup(e);step(.2);e.stagger=.3;step(.4);assert.equal(e.v.strain,45);assert.ok(!e.committedAttack&&!e.pendingDischarge);});
test('a persistent selection survives changes in spacing, but not removal from the encounter',()=>{
 const e=setup('baseline');e.classification='conventionalOfficer';assert.ok(selectTarget(e));
 player.z=-5;step(.1);assert.equal(attackPreview().target,e);
 combat.enemies.shift();step(.1);assert.equal(combat.selectedTarget,null);
 assert.ok(!selectTarget(e));
});
test('a legacy drag direction cannot select or transfer a target through Attack',()=>{
 const e=setup('baseline'),b=combat.enemies[1];Object.assign(b,{x:1.5,z:0,classification:'conventionalOfficer'});
 assert.ok(requestCast('attack',{x:1,z:.1},idle));assert.equal(combat.selectedTarget,null);
 assert.equal(combat.action.target,e);assert.ok(Math.abs(combat.action.dir.x)<.001);
});
test('mutual clash pushes both back and does no damage',()=>{const e=setup('practitioner',1.5,0);e.parryCD=100;cast('attack',null);combat.action.t=.48;Object.assign(e,{mode:'windup',timer:.12,special:false,attackDir:{x:0,z:-1},attackOrigin:{x:0,z:1.5}});step(.45);assert.equal(e.hp,100);assert.equal(combat.v.strain,0);assert.ok(player.z<.25&&e.z>1.75);assert.ok(!player.physics&&!e.physics);});
test('spacing avoids packed enemies and obstructed attack lanes',()=>{const e=setup('baseline');const b=combat.enemies[1];Object.assign(b,{x:0,z:2.4});assert.ok(separation(e,[e,b]).z<0);assert.equal(attackLane(b,player,[e,b]),false);});
test('heavier timings are authored and defence retains quicker windup',()=>{assert.deepEqual(ATTACKS.map(a=>a.duration),[1,1.05,1.35]);assert.equal(SKILLS.edge.duration,.85);assert.equal(SKILLS.arc.duration,1.2);assert.ok(SKILLS.beat.windup<ATTACKS[0].windup);});

test('crowded group spreads out without abandoning melee range',()=>{setup('baseline',1.5,0);for(let i=0;i<3;i++){const e=combat.enemies[i];Object.assign(e,{x:(i-1)*.92,z:2.5,yaw:Math.PI,moveYaw:Math.PI,vx:0,vz:0,attackCD:100});}const minGap=()=>Math.min(...combat.enemies.flatMap((e,i)=>combat.enemies.slice(i+1).map(o=>Math.hypot(e.x-o.x,e.z-o.z))));const initial=minGap();step(5);assert.ok(minGap()>initial+.25);assert.ok(combat.enemies.every(e=>Math.hypot(e.x-player.x,e.z-player.z)<3.6));});
