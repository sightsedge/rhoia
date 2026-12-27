import {durableTargets} from './targets.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,available,canBuffer,requestCast,updateCombat,selectTarget} from '../src/combat.js';
import {player} from '../src/player.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
import {strainCost} from '../src/combat-math.js';
import {attackSpec} from '../src/swordsmanship.js';
import {canParry,swordContact} from '../src/engagement.js';
import {almarAttackSpec,manifestationVisuals,manifestationMeshHidden,manifestationPose} from '../src/manifestation.js';
const f={x:0,z:1},idle={x:0,y:0};
function setup(enc='baseline'){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});resetCombat(enc);durableTargets(combat);combat.grace=100;for(const [i,e] of combat.enemies.entries())Object.assign(e,{x:(i-1)*.5,z:2+i*.2});return combat.enemies;}
function step(t,input=idle){for(let i=0;i<Math.round(t*120);i++)updateCombat(1/120,input);}
test('player kit costs, enemy sword unchanged',()=>{setup();assert.equal(player.baRadius,3.2);for(let i=1;i<=3;i++){assert.equal(strainCost(combat.v,almarAttackSpec(i).strain),[3,5,8][i-1]);assert.equal(attackSpec(i).range,1.85);assert.equal(attackSpec(i).strain,0);}});
test('Pierce penetrates its narrow path and misses an adjacent fighter',()=>{
 const es=setup();Object.assign(es[0],{x:0,z:1.6});Object.assign(es[1],{x:.3,z:2.1});Object.assign(es[2],{x:.6,z:2.5});
 assert.ok(cast('attack',f));step(.38);assert.equal(combat.v.strain,0);step(.31);
 assert.equal(combat.v.strain,3);assert.deepEqual(es.map(e=>e.hp),[77,77,95]);
});
test('Reave multi target and costs',()=>{
 const es=setup();combat.combo=1;combat.comboTimer=1;cast('attack',f);step(.8);
 assert.equal(combat.v.strain,5);assert.ok(es.every(e=>e.hp===73));
});
test('Impale flight fans across every valid target',()=>{
 const es=setup();Object.assign(es[0],{x:-.9,z:2.8});Object.assign(es[1],{x:0,z:3.2});Object.assign(es[2],{x:.9,z:2.8});
 combat.combo=2;combat.comboTimer=1;cast('attack',f);step(.52);
 assert.equal(manifestationVisuals(player,combat.action).length,3);assert.equal(combat.v.strain,8);
 assert.ok(es.every(e=>e.hp===95));step(.5);assert.ok(es.every(e=>e.hp===67));
 assert.equal(manifestationVisuals(player,combat.action).length,0);
});
test('Impale cannot triple hit an overlapping target',()=>{
 const [e]=setup('duel');Object.assign(e,{x:0,z:.6});combat.combo=2;combat.comboTimer=1;
 cast('attack',f);step(1.3);assert.equal(e.hp,67);
});
test('Impale impacts a prop and respects static occlusion',()=>{
 const [e]=setup('duel');Object.assign(e,{x:0,z:3});world.dynamic=newPropWorld([['crate',0,1.4]]);
 combat.combo=2;combat.comboTimer=1;const wall={x:0,z:2,hx:.6,hz:.2};
 world.colliders.push(wall);
 try{
  cast('attack',f);step(1.3);assert.equal(e.hp,95);assert.ok(world.dynamic.props[0].durability<27);
 }finally{world.colliders.pop();}
});
test('Pierce hits destructibles on its path without a lock',()=>{
 const [e]=setup('duel');e.z=7;world.dynamic=newPropWorld([['pot',0,2.4]]);const p=world.dynamic.props[0];
 assert.equal(selectTarget(p),false);cast('attack',null);step(.65);assert.ok(p.broken);
});
test('misses pay 3/5/8 and taps in recovery resume the sequence',()=>{
 const [e]=setup('duel');e.z=7;
 for(let i=0;i<3;i++){assert.ok(cast('attack',f));step(almarAttackSpec(i+1).duration+.1);assert.equal(combat.v.strain,[3,8,16][i]);}
 assert.equal(combat.combo,0);
});
test('interrupted wind-up pays nothing and a released fan finishes after stagger',()=>{
 setup();cast('attack',f);step(.2);combat.playerStagger=.3;step(.2);assert.equal(combat.v.strain,0);assert.equal(combat.action,null);
 const [e]=setup('duel');Object.assign(e,{x:0,z:3.2});combat.combo=2;combat.comboTimer=1;
 cast('attack',f);step(.52);combat.playerStagger=.3;step(.4);
 assert.equal(combat.action,null);assert.equal(combat.v.strain,8);assert.equal(e.hp,67);
});
test('own threshold deferred to attack end, collapse locks attack',()=>{const [e]=setup('duel');e.z=7;combat.v.strain=398;cast('attack',f);step(.62);assert.equal(combat.v.strain,400);assert.ok(combat.v.collapsed);assert.ok(player.pendingDischarge);assert.equal(combat.discharges.length,0);step(.5);assert.ok(!player.pendingDischarge);assert.ok(combat.discharges.some(d=>d.level===5));assert.ok(!available('attack'));assert.ok(!canBuffer('attack'));});
test('an officer remains selected outside strike reach until explicitly released',()=>{
 const [e]=setup('duel');Object.assign(e,{x:0,z:3.2,classification:'conventionalOfficer'});
 assert.ok(selectTarget(e));e.z=7;step(.02);assert.equal(combat.selectedTarget,e);
 assert.ok(selectTarget(e));assert.equal(combat.selectedTarget,null);
});
test('Pierce hits at the BA boundary from a stationary stance',()=>{const [e]=setup('duel');Object.assign(e,{x:0,z:3.2});cast('attack',null);step(.55);assert.equal(player.z,0);step(.58);assert.ok(Math.abs(player.z)<1e-8);assert.equal(e.hp,77);});
test('Collapse prevents all BA stages and buffered attacks; Refocus restores them',()=>{setup();combat.v.collapsed=true;combat.v.strain=400;for(let i=0;i<3;i++){combat.combo=i;combat.comboTimer=1;assert.equal(cast('attack',f),false);assert.equal(available('attack'),false);}assert.ok(cast('focus',null));step(2.1);assert.ok(available('attack'));});
test('visual weapon forms during windup and hidden rig meshes',()=>{setup();cast('attack',f);assert.equal(manifestationPose(player,combat.action).kind,'spear');assert.ok(manifestationPose(player,combat.action).scale<1);step(.61);assert.equal(manifestationPose(player,combat.action).kind,'spear');assert.ok(manifestationMeshHidden('almar','Almar','rig:almar:1|Weapon_Skinned'));assert.ok(manifestationMeshHidden('almar','Knight','rig:almar:1|1H_Sword'));assert.equal(manifestationMeshHidden('swordsman','Knight','1H_Sword'),false);});
test('reset clears live projectiles',()=>{setup();combat.combo=2;combat.comboTimer=1;cast('attack',f);step(.56);assert.ok(combat.fan);resetCombat();durableTargets(combat);assert.equal(combat.fan,null);});
test('melee manifestations remain parryable at spear reach, Impale is not a sword clash',()=>{const [e]=setup('practitioner');Object.assign(e,{x:0,z:3,yaw:Math.PI,mode:'guard'});const a={id:'attack',spec:almarAttackSpec(1),dir:f,t:.2,windup:.6,hit:false};assert.ok(canParry(e,player,a,()=>true));a.spec=almarAttackSpec(3);assert.equal(canParry(e,player,a,()=>true),false);Object.assign(e,{z:1.5,mode:'windup',timer:.4,attackDir:{x:0,z:-1}});assert.equal(swordContact(player,e,a,{id:'attack',range:1.65},()=>true),false);});

test('same-frame mutual clash cancels expenditure before any damage',()=>{const [e]=setup('practitioner');combat.grace=0;Object.assign(e,{x:0,z:1.5,yaw:Math.PI,moveYaw:Math.PI,parryCD:100,attackCD:0});assert.ok(cast('attack',null));combat.action.t=combat.action.windup-.12;Object.assign(e,{mode:'windup',timer:.12,special:false,attackDir:{x:0,z:-1},attackOrigin:{x:0,z:1.5}});step(.45);assert.equal(e.hp,100);assert.equal(combat.v.strain,0);assert.ok(player.z<.25&&e.z>1.75);});
