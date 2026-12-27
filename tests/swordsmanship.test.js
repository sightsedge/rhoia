import {durableTargets} from './targets.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,updateCombat,cast,attackPreview,nextAttackStage} from '../src/combat.js';
import {player} from '../src/player.js';
import {attackSpec,selectAttack,attackVictims,swordSwing} from '../src/swordsmanship.js';
const forward={x:0,z:1},idle={x:0,y:0},clear=()=>true;
function setup(){resetCombat();durableTargets(combat);Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0});combat.grace=100;const [a,b,c]=combat.enemies;Object.assign(a,{x:0,z:1.2});Object.assign(b,{x:.5,z:1.4});Object.assign(c,{x:1,z:1});return [a,b,c];}
function step(t,input=idle){for(let n=0;n<Math.round(t*120);n++)updateCombat(1/120,input);}
test('active stick skips aim assistance while neutral selects the nearest visible enemy',()=>{const [a,b]=setup();assert.equal(attackPreview({x:-1,y:1}).target,null);assert.equal(attackPreview().target,a);const aim=selectAttack(attackSpec(1),player,[a,b],null,(_x,_z,tx)=>tx!==0);assert.ok(aim.dir.x>0&&aim.dir.z>0);});
test('a target outside Pierce can still be hit by the next Reave',()=>{
 const [a,b,c]=setup();assert.ok(cast('attack',forward));step(.39);assert.equal(a.hp,95);step(.02);
 assert.deepEqual([a.hp,b.hp,c.hp],[77,95,95]);step(.45);
 assert.equal(nextAttackStage(),2);cast('attack',forward);step(.91);
 assert.deepEqual([a.hp,b.hp,c.hp],[55,73,73]);assert.equal(nextAttackStage(),3);
});
test('enemies leaving or dying before impact do not prevent hits on others',()=>{let [a,b]=setup();b.x=.25;cast('attack',forward);a.z=4;step(.8);assert.equal(a.hp,95);assert.equal(b.hp,77);[a,b]=setup();b.x=.25;cast('attack',forward);a.hp=0;step(.8);assert.equal(b.hp,77);});
test('enemy entering empty committed corridor before impact is hit',()=>{const [a,b,c]=setup();a.z=b.z=c.z=4;cast('attack',forward);a.z=1.2;step(.8);assert.equal(a.hp,77);assert.equal(b.hp,95);});
test('walls, dead enemies and enemies behind strike are excluded',()=>{const [a,b,c]=setup();c.x=0;c.z=-1;a.hp=0;assert.deepEqual(attackVictims(attackSpec(1),player,forward,[a,b,c],clear),[b]);assert.deepEqual(attackVictims(attackSpec(1),player,forward,[a,b,c],()=>false),[]);});
test('third strike launches three daggers with flight delay',()=>{const e=setup();Object.assign(e[0],{x:-.9,z:2.8});Object.assign(e[1],{x:0,z:3.2});Object.assign(e[2],{x:.9,z:2.8});combat.combo=2;combat.comboTimer=1.2;cast('attack',forward);step(.54);assert.ok(e.every(x=>x.hp===95));assert.equal(combat.fan,combat.action);step(.725);assert.ok(e.every(x=>x.hp===67));assert.equal(nextAttackStage(),1);});
test('Recovery expires even without a second input and Refocus resets the chain',()=>{
 setup();cast('attack',forward);step(.84);assert.equal(nextAttackStage(),2);
 step(.3);assert.equal(nextAttackStage(),1);
 cast('attack',forward);step(.84);assert.equal(nextAttackStage(),2);
 combat.v.strain=100;cast('focus',null);assert.equal(nextAttackStage(),1);
});
test('combo expires and sword animation returns to neutral',()=>{setup();cast('attack',forward);step(1.1);step(1.3);assert.equal(nextAttackStage(),1);for(let i=1;i<=3;i++){assert.ok(Math.abs(swordSwing(attackSpec(i).duration,i))<1e-9);assert.ok(Math.abs(swordSwing(attackSpec(i).windup*.75,i))>1);}});
