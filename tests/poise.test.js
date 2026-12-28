import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat as c,resetCombat,updateCombat,cast,pressAttack,releaseAttack,clearCombatBuffer} from '../src/combat.js';
import {player} from '../src/player.js';
import {conventionalAttack} from '../src/enemy-types.js';
import {committedPractitionerAttack} from '../src/practitioner.js';
import {attackSpec} from '../src/swordsmanship.js';

const right={x:Math.SQRT1_2,y:Math.SQRT1_2};
function setup(){
 Object.assign(player,{x:0,z:0,vx:0,vz:0,yaw:0});
 resetCombat('instinct','baseline');
 const [,,,v,m]=c.enemies;
 c.enemies=[v,m];c.grace=0;
 for(const [e,z] of [[v,1.4],[m,-1.4]])Object.assign(e,{x:0,z,attackCD:10,parryCD:10,order:{intent:'hold'},dodgeChance:0});
 return [v,m];
}
function strike(e){
 const attack=e.v?committedPractitionerAttack(e,{...attackSpec(1),id:'attack'}):conventionalAttack(e);
 Object.assign(e,{mode:'windup',timer:.005,committedAttack:attack,attackDir:{x:-e.x/Math.hypot(e.x,e.z),z:-e.z/Math.hypot(e.x,e.z)},strikeTarget:player,special:false});
 updateCombat(.005,right);
}
function tick(t,hz=60,input=right){
 for(let left=t;left>1e-8;left-=1/hz)updateCombat(Math.min(left,1/hz),input);
}
test('alternating officers share one 1.2s window after control returns, with no renewal',()=>{
 for(const hz of [30,60,120]){
  const [v,m]=setup();
  strike(v);assert.ok(c.playerStagger>0);
  tick(.1,hz,{x:0,y:0});assert.equal(c.action,null);
  player.attackLock=.32;
  tick(.33,hz,{x:0,y:0});
  const until=player.staggerUntil;
  assert.ok(Math.abs(until-c.clock-1.2)<1/hz+.001);
  strike(m);assert.equal(c.playerStagger,0);
  tick(.53,hz,{x:0,y:0});strike(v);assert.equal(c.playerStagger,0);
  tick(until-c.clock-.02,hz,{x:0,y:0});strike(m);
  assert.equal(c.playerStagger,0);assert.equal(player.staggerUntil,until);
  assert.equal(c.v.strain,60);
  tick(.025,hz,{x:0,y:0});strike(v);assert.ok(c.playerStagger>0);
 }
});
test('a stagger tap starts once with live steering and a hold keeps chaining',()=>{
 for(const held of [false,true]){
  const [v,m]=setup();strike(v);
  assert.ok(pressAttack({x:0,y:0}));if(!held)releaseAttack();
  tick(.26);assert.equal(c.action?.combo,1);assert.ok(c.action.dir.x>.99);
  strike(m);tick(.41);
  assert.equal(c.action.phase,'bap');assert.equal(c.v.strain,33);
  tick(.35);assert.equal(c.action?.combo,held?2:undefined);
 }
});
test('canceling a stagger tap clears it and reset clears resistance',()=>{
 const [v]=setup();strike(v);pressAttack(right);releaseAttack();clearCombatBuffer();
 tick(.6);assert.equal(c.action,null);assert.equal(c.v.strain,24);
 const [,m]=setup();strike(m);assert.ok(c.playerStagger>0);
});
test('only conventional stagger is suppressed during each BAP, without granting post-stagger resistance',()=>{
 for(const stage of [1,2,3]){
  const [v,m]=setup();c.combo=stage-1;c.comboTimer=1;
  if(stage===2){v.x=m.x=-1.2;v.z=.7;m.z=-.7;}
  assert.ok(cast('attack',null,right));tick(c.action.windup+.025);
  const a=c.action,paid=c.v.strain;
  strike(v);assert.equal(c.action,a);assert.equal(c.playerStagger,0);assert.equal(c.v.strain,paid+24);
  strike(m);assert.equal(c.action,null);assert.ok(c.playerStagger>0);assert.equal(c.v.strain,paid+30);
 }
});
test('Recovery is vulnerable and mandatory Discharge interrupts a protected strike',()=>{
 const [v]=setup();cast('attack',null,right);tick(.79);assert.ok(c.baRecovery);
 strike(v);assert.ok(c.playerStagger>0);assert.equal(c.baRecovery,null);
 const [other]=setup();c.v.strain=80;cast('attack',null,right);tick(.45);strike(other);
 assert.ok(c.dischargeCinema);assert.equal(c.action,null);assert.equal(c.v.strain,107);
});
