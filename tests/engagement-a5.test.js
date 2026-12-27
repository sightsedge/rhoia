import {durableTargets} from './targets.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,requestCast,updateCombat,selectTarget,attackPreview,nextAttackStage,resolveReflex,clearCombatBuffer} from '../src/combat.js';
import {player} from '../src/player.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
import {almarAttackSpec} from '../src/manifestation.js';
import {baRadius} from '../src/engagement.js';
const f={x:0,z:1},idle={x:0,y:0},near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
function setup(z=7,key='duel'){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0,manifestationHand:null});resetCombat(key);durableTargets(combat);combat.grace=100;const e=combat.enemies[0];Object.assign(e,{x:0,z,yaw:Math.PI,moveYaw:Math.PI,parryCD:100,attackCD:100});return e;}
function step(t,input=idle,hz=120){for(let i=0;i<Math.round(t*hz);i++)updateCombat(1/hz,input);}
function incoming(e,t,special){Object.assign(e,{mode:'windup',timer:t,special,committedAttack:{id:'attack',reflex:special,damage:18,range:1.85,angle:Math.PI*.66,windup:.6}, attackDir:{x:0,z:-1},attackOrigin:{x:e.x,z:e.z}});}
test('a blocked step loses distance without a correction or forced retreat',()=>{
 const e=setup(.75),up={x:-Math.SQRT1_2,y:Math.SQRT1_2};
 cast('attack',f);step(.6,up);assert.ok(player.z>.01&&player.z<=.11+1e-8);
 const z=player.z;e.z=7;step(.6);near(player.z,z);assert.equal(combat.action,null);
});
test('a battlefield tap well beyond reach cannot extend a 3.2m strike',()=>{
 const e=setup(7);e.classification='conventionalOfficer';
 assert.equal(baRadius(player),3.2);
 assert.ok(selectTarget(e));
 assert.equal(attackPreview().target,e);assert.ok(requestCast('attack',null,idle));
 step(1.2);near(player.z,0);assert.equal(e.hp,95);assert.equal(combat.v.strain,3);
 e.z=7.9;step(.025);assert.equal(combat.selectedTarget,e);
});
test('field selection excludes props, dead targets and ordinary infantry',()=>{
 const e=setup(5);world.dynamic=newPropWorld([['crate',0,2]]);
 assert.equal(selectTarget(world.dynamic.props[0]),false);assert.equal(selectTarget(e),false);
 e.classification='conventionalOfficer';assert.ok(selectTarget(e));
 e.hp=0;step(.02);assert.equal(combat.selectedTarget,null);assert.equal(selectTarget(e),false);
});
test('a distant officer lock survives a miss and never starts pursuit',()=>{
 const e=setup(5);e.classification='conventionalOfficer';selectTarget(e);combat.combo=1;combat.comboTimer=.06;
 assert.ok(requestCast('attack',f,idle));assert.equal(combat.action.combo,2);
 step(1.2);near(player.z,0);assert.equal(combat.v.strain,5);assert.equal(e.hp,95);
 assert.equal(combat.selectedTarget,e);clearCombatBuffer();resetCombat();durableTargets(combat);assert.equal(combat.selectedTarget,null);
});
test('a wall blocks soft assistance and contact, including while manually locked',()=>{
 const e=setup(2.7),wall={x:0,z:1.3,hx:.6,hz:.4};e.classification='conventionalOfficer';world.colliders.push(wall);
 try{
  assert.equal(attackPreview().target,null);assert.ok(selectTarget(e));assert.ok(requestCast('attack',null,idle));
  step(.7,{x:-Math.SQRT1_2,y:Math.SQRT1_2});assert.ok(player.z<.58);
  assert.equal(e.hp,95);assert.equal(combat.v.strain,3);
 }finally{world.colliders.pop();}
});
test('same-frame clash wins over Reflex even for eligible special',()=>{for(const special of [false,true]){const e=setup(1.5,'practitioner');combat.grace=0;cast('attack',null);combat.action.t=combat.action.windup-.005;incoming(e,.004,special);step(.01);assert.equal(e.hp,100);assert.equal(combat.v.strain,0);assert.ok(combat.texts.some(t=>t.value==='CLASH'));assert.equal(combat.reflex,null);}});
test('missed simultaneous clash (Impale) opens Reflex at I and II before payment',()=>{for(const strain of [0,110]){const e=setup(1.5,'practitioner');combat.grace=0;combat.v.strain=strain;combat.combo=2;combat.comboTimer=1;cast('attack',f);combat.action.t=almarAttackSpec(3).windup-.005;incoming(e,.004,true);step(.01);assert.ok(combat.reflex);assert.equal(e.hp,100);assert.equal(combat.v.strain,strain);assert.equal(combat.action.hit,false);combat.reflex.lead=0;resolveReflex(combat.reflex.route.name);assert.equal(combat.action.id,'reflex');assert.equal(combat.v.strain,strain+32);}});
test('missed clash at III follows ordinary damage, no Reflex',()=>{const e=setup(1.5,'practitioner');combat.grace=0;combat.v.strain=210;cast('attack',null);incoming(e,.02,true);step(.05);assert.equal(combat.reflex,null);assert.ok(combat.v.strain>210);});
test('ordinary parry advances and costs once',()=>{const e=setup(1.5,'practitioner');combat.grace=0;cast('attack',f);combat.action.t=combat.action.windup-.005;Object.assign(e,{mode:'parry',timer:.3,yaw:Math.PI});step(.01);assert.equal(nextAttackStage(),2);assert.equal(combat.v.strain,3);assert.equal(e.hp,100);});
