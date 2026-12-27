import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,updateCombat,selectTarget,attackPreview} from '../src/combat.js';
import {player} from '../src/player.js';
import {baRadius,reachableTarget} from '../src/engagement.js';
import {normalCameraTarget} from '../src/fluidity.js';
import {separation,attackLane} from '../src/enemy-tactics.js';
const idle={x:0,y:0},dt=1/120;
function setup(key='duel'){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0,baRadius:3.2});resetCombat(key);combat.grace=100;return combat.enemies[0];}
function step(t,input=idle){for(let i=0;i<Math.round(t*120);i++)updateCombat(dt,input);}
test('persistent selection is independent of inclusive temporary assistance range',()=>{
 const e=setup('wall');e.x=0;e.z=3.2;
 assert.equal(baRadius(player),3.2);assert.equal(attackPreview().target,e);
 e.z=7;assert.equal(attackPreview().target,null);
 assert.ok(selectTarget(e));step(dt);assert.equal(combat.selectedTarget,e);
 assert.equal(attackPreview().target,e);assert.ok(!reachableTarget(player,e,()=>true));
 assert.ok(reachableTarget({x:0,z:0,baRadius:12},e,()=>true));
});
test('lock leaves ordinary movement and its momentum unchanged',()=>{
 function run(focused){
  const e=setup('wall');Object.assign(e,{x:0,z:2});
  if(focused)assert.ok(selectTarget(e));
  step(.35,{x:Math.SQRT1_2,y:Math.SQRT1_2});step(.12,{x:0,y:-1});
  return [player.x,player.z,player.vx,player.vz,player.yaw];
 }
 assert.deepEqual(run(true),run(false));
});
test('target leaving during a swing stops tracking, not the committed swing',()=>{const e=setup();Object.assign(e,{x:0,z:2});assert.ok(cast('attack',null));step(.1);e.x=6;step(.15);assert.equal(combat.selectedTarget,null);assert.equal(combat.action.target,null);assert.equal(combat.action.travelActual,0);assert.ok(Math.abs(combat.action.dir.x)<.001);step(.8);assert.equal(e.hp,e.maxHP);});
test('normal camera target never depends on combat or aim state',()=>{const p={x:2,z:-3,yaw:2};for(const selectedTarget of [null,{x:4,z:0,hp:95}])for(const aiming of [false,true])assert.deepEqual(normalCameraTarget(p,{selectedTarget,aiming}),{x:2,z:-3,zoom:1});});
test('predicted converging allies separate before they overlap',()=>{const a={id:0,type:'swordsman',hp:95,x:-1,z:0,vx:2,vz:0},b={id:1,type:'swordsman',hp:95,x:1,z:0,vx:-2,vz:0};assert.ok(separation(a,[a,b]).x<0);assert.ok(separation(b,[a,b]).x>0);});
test('only physical obstruction closes a firing lane',()=>{
 const p={x:0,z:0},e={type:'gunner',x:0,z:6,hp:12},other={type:'swordsman',x:0,z:2,hp:14,mode:'recovery'};
 assert.equal(attackLane(e,p,[other]),false);
 other.x=2;other.mode='windup';assert.equal(attackLane(e,p,[other]),true);
});
test('packed swordsmen spread while staying near moving player',()=>{setup('baseline');combat.grace=0;for(let i=0;i<3;i++)Object.assign(combat.enemies[i],{x:(i-1)*.92,z:2.5,yaw:Math.PI,moveYaw:Math.PI,vx:0,vz:0,attackCD:100});step(4);const min=()=>Math.min(...combat.enemies.flatMap((e,i)=>combat.enemies.slice(i+1).map(o=>Math.hypot(e.x-o.x,e.z-o.z))));assert.ok(min()>1.65);assert.ok(combat.enemies.every(e=>Math.hypot(e.x-player.x,e.z-player.z)<3.7));step(1,{x:.3,y:.1});step(4);assert.ok(min()>1.65);assert.ok(combat.enemies.every(e=>Math.hypot(e.x-player.x,e.z-player.z)<3.7));});
