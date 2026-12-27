import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,updateCombat,selectTarget,attackPreview} from '../src/combat.js';
import {player} from '../src/player.js';
import {baRadius,reachableTarget} from '../src/engagement.js';
import {normalCameraTarget} from '../src/fluidity.js';
import {personalDistance,tacticalPositions,separation,selectAttackers} from '../src/enemy-tactics.js';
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
test('target leaving during a swing stops tracking, not the committed swing',()=>{const e=setup();Object.assign(e,{x:0,z:2});assert.ok(cast('attack',null));step(.1);e.x=6;step(.15);assert.equal(combat.selectedTarget,null);assert.equal(combat.action.target,null);assert.equal(combat.action.travelActual,0);assert.ok(Math.abs(combat.action.dir.x)<.001);step(.8);assert.equal(e.hp,95);});
test('normal camera target never depends on combat or aim state',()=>{const p={x:2,z:-3,yaw:2};for(const selectedTarget of [null,{x:4,z:0,hp:95}])for(const aiming of [false,true])assert.deepEqual(normalCameraTarget(p,{selectedTarget,aiming}),{x:2,z:-3,zoom:1});});
test('predicted converging allies separate before they overlap',()=>{const a={id:0,type:'swordsman',hp:95,x:-1,z:0,vx:2,vz:0},b={id:1,type:'swordsman',hp:95,x:1,z:0,vx:-2,vz:0};assert.ok(separation(a,[a,b]).x<0);assert.ok(separation(b,[a,b]).x>0);});
test('director reserves separated valid points and avoids a blocked sector',()=>{const p={x:0,z:0,yaw:0},es=[0,1,2].map(id=>({id,type:'swordsman',hp:95,x:(id-1)*.92,z:2.5,vx:0,vz:0,mode:'guard'}));const valid=(e,x,z)=>z<1.6;const goals=tacticalPositions(es,p,1,new Set([0]),valid,()=>true);assert.equal(goals.size,3);for(const q of goals.values())assert.ok(q.z<1.6);for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const a=goals.get(i),b=goals.get(j);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>personalDistance(es[i],es[j])-.2);}});
test('recovering attacker yields opportunity to a different clear lane',()=>{const p={x:0,z:0,yaw:0},a={id:0,hp:95,type:'swordsman',x:0,z:1.4,mode:'recovery',attackCD:1,stagger:0},b={id:1,hp:95,type:'swordsman',x:1.6,z:0,mode:'guard',attackCD:0,stagger:0,wait:2};assert.deepEqual([...selectAttackers([a,b],p,1,()=>true)],[1]);});
test('packed swordsmen spread while staying near moving player',()=>{setup('baseline');combat.grace=0;for(let i=0;i<3;i++)Object.assign(combat.enemies[i],{x:(i-1)*.92,z:2.5,yaw:Math.PI,moveYaw:Math.PI,vx:0,vz:0,attackCD:100});step(4);const min=()=>Math.min(...combat.enemies.flatMap((e,i)=>combat.enemies.slice(i+1).map(o=>Math.hypot(e.x-o.x,e.z-o.z))));assert.ok(min()>1.65);assert.ok(combat.enemies.every(e=>Math.hypot(e.x-player.x,e.z-player.z)<3.7));step(1,{x:.3,y:.1});step(4);assert.ok(min()>1.65);assert.ok(combat.enemies.every(e=>Math.hypot(e.x-player.x,e.z-player.z)<3.7));});
