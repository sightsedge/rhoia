import {durableTargets} from './targets.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,requestCast,pressAttack,releaseAttack,clearCombatBuffer,
  updateCombat,playerPose,nextAttackStage,selectTarget} from '../src/combat.js';
import {player} from '../src/player.js';
import {ALMAR_ATTACKS,manifestationVisuals,strikePoint} from '../src/manifestation.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
import {newVitals} from '../src/combat-math.js';
import {strikeSample} from '../src/flow.js';

const q=Math.SQRT1_2,forward={x:0,z:1},idle={x:0,y:0},up={x:-q,y:q},right={x:q,y:q};
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
function setup(key='duel'){
  Object.assign(player,{x:0,z:0,vx:0,vz:0,phase:0,distance:0,yaw:0});
  resetCombat(key);durableTargets(combat);combat.grace=100;
  for(const e of combat.enemies)Object.assign(e,{x:-6,z:5});
  return combat.enemies;
}
function tick(t,input=idle,hz=60){
  for(let left=t;left>1e-8;left-=1/hz)updateCombat(Math.min(left,1/hz),input);
}
function start(stage){
  combat.combo=stage-1;combat.comboTimer=stage===1?0:1;
  assert.ok(cast('attack',forward));return combat.action;
}

for(const s of ALMAR_ATTACKS){
  test(s.label+' plants through wind-up, steps only with live input, and never retracts',()=>{
    for(const hz of [20,30,60,120]){
      for(const move of [idle,up,right]){
        setup();player.vz=2;
        const a=start(s.stage);
        tick(s.windup-.001,move,hz);
        near(player.distance,0);near(combat.v.strain,0);
        tick(.001,move,hz);near(player.distance,0);assert.equal(a.phase,'bap');
        tick(s.bap,move,hz);
        assert.equal(playerPose().phase,'recovery');
        near(player.x,move===right?s.step:0);near(player.z,move===up?s.step:0);
        near(a.travelActual,move===idle?0:s.step);
        near(combat.v.strain,s.strain*4);
      }
    }
  });
  test(s.label+' can strafe, brake and reverse without redirecting the strike',()=>{
    setup();const a=start(s.stage);
    tick(s.windup+s.bap*.25,right);const x=player.x;assert.ok(x>.05);
    tick(s.bap*.15,idle);near(player.x,x);near(player.z,0);
    tick(s.bap*.2,{x:-q,y:-q});assert.ok(player.x<x);
    tick(s.bap*.2,up);assert.ok(player.z>0);
    near(a.dir.x,0);near(a.dir.z,1);near(player.yaw,0);
    const stop=player.distance;tick(s.bap*.20,idle);near(player.distance,stop);
  });
  test(s.label+' recovery moves freely, resumes its successor, then expires to Pierce',()=>{
    for(const move of [idle,right]){
      setup();start(s.stage);tick(s.duration);
      assert.equal(combat.action,null);assert.equal(playerPose().phase,'recovery');
      tick(.1,move);assert.equal(player.x>0,move===right);
      const x=player.x;
      assert.ok(requestCast('attack',null,move));
      assert.equal(combat.action.combo,s.stage%3+1);
      assert.equal(combat.baRecovery,null);tick(.1,move);near(player.x,x);
      setup();start(s.stage);tick(s.duration+s.recovery,move);
      assert.equal(playerPose(),null);assert.equal(nextAttackStage(),1);
    }
  });
  test(s.label+' evaluates the moving weapon and charges once across HP, Strain and props',()=>{
    const [a,b,c]=setup('baseline');
    Object.assign(a,{x:0,z:1.15});
    Object.assign(b,{x:0,z:2.4,v:newVitals(),hp:100});
    Object.assign(c,{x:0,z:3.63});
    world.dynamic=newPropWorld([['barrel',.46,2.75]]);
    const attack=start(s.stage);
    tick(s.duration+.12,up,24);
    assert.equal(a.hp,95-s.damage);assert.equal(b.v.strain,s.strainDamage);
    assert.equal(b.hp,100);assert.equal(c.hp,95-s.damage);
    assert.equal(attack.struck.size,4);
    assert.equal(world.dynamic.props[0].durability,28);
    assert.equal(combat.v.strain,s.strain*4);
  });
  test(s.label+' follows its rendered strike path at every phase',()=>{
    setup();const a=start(s.stage);tick(s.windup);
    for(let i=0;i<20;i++){
      const blades=manifestationVisuals(player,a),sample=strikeSample(a,player,a.u);
      assert.equal(blades.length,s.stage===3?3:1);
      if(!sample.active){
        assert.equal(s.stage,3);assert.equal(a.struck.size,0);
        assert.ok(blades[1].base[1]>blades[0].base[1]);
      }else if(s.stage===3){
        blades.forEach((blade,k)=>strikePoint(sample,k-1).forEach((v,n)=>near(v,blade.base[n])));
      }else{
        const [blade]=blades;
        near(blade.base[0]+blade.reach*blade.dir.x,player.x+sample.reach*sample.dir.x);
        near(blade.base[2]+blade.reach*blade.dir.z,player.z+sample.reach*sample.dir.z);
      }
      tick(s.bap/20,right);
    }
  });
}
test('held BA spans multiple chains without an idle frame, even on uneven mobile frames',()=>{
  for(const hz of [20,30,59,120]){
    setup();pressAttack(up);
    const duration=ALMAR_ATTACKS.reduce((n,s)=>n+s.duration,0);
    let old,sequence=[];
    for(let i=0;i<Math.floor((duration*3-.05)*hz);i++){
      updateCombat(1/hz,up);assert.equal(combat.baRecovery,null);
      const a=combat.action;assert.ok(a);
      if(a!==old){sequence.push(a.combo);old=a;}
    }
    assert.deepEqual(sequence,[1,2,3,1,2,3,1,2,3]);
    releaseAttack();tick(.13,up,hz);assert.equal(playerPose().phase,'recovery');
    assert.equal(combat.v.strain,48);assert.equal(combat.buffer,null);
    tick(.5);assert.equal(playerPose(),null);
  }
});
test('one follow-up tap at any point reserves one strike, using the current stick at initiation',()=>{
  for(const when of [.03,.38,.41,.70]){
    setup();pressAttack(up);releaseAttack();tick(when);
    pressAttack(idle);releaseAttack();
    assert.equal(combat.buffer.id,'attack');tick(.73-when,right);
    assert.equal(combat.action.combo,2);near(combat.action.dir.x,1);near(combat.action.dir.z,0);
    tick(.86);assert.equal(playerPose().phase,'recovery');assert.equal(combat.v.strain,8);
  }
});
test('pause and cancellation clear both the held command and any follow-up',()=>{
  setup();pressAttack(up);requestCast('attack',null,up);clearCombatBuffer();
  tick(.8);assert.equal(combat.baRecovery.combo,1);assert.equal(combat.attackHeld,false);
  assert.equal(combat.v.strain,3);
});
test('Reave only hits the side reached so far and never hits behind the wielder',()=>{
  const [a,b,c]=setup('baseline');
  Object.assign(a,{x:2,z:0});Object.assign(b,{x:-2,z:0});Object.assign(c,{x:0,z:-2});
  const s=start(2).spec;tick(s.windup+.09);
  assert.deepEqual([a.hp,b.hp,c.hp],[73,95,95]);
  tick(s.bap);assert.deepEqual([a.hp,b.hp,c.hp],[73,73,95]);
});
test('Impale fills the spaces between daggers and excludes the exterior of the fan',()=>{
  const [a,b,c]=setup('baseline');
  Object.assign(a,{x:.49,z:3.08});Object.assign(b,{x:-.49,z:3.08});Object.assign(c,{x:1.63,z:2.5});
  const s=start(3).spec;tick(s.windup+.1);
  assert.deepEqual([a.hp,b.hp,c.hp],[95,95,95]);
  tick(s.bap);assert.deepEqual([a.hp,b.hp,c.hp],[67,67,95]);
});
test('a held attack cannot defer a threshold, even if a tap is queued too',()=>{
  for(const strain of [98,198,298,398]){
    setup();combat.v.strain=strain;pressAttack(idle);requestCast('attack',null);
    tick(.41);assert.ok(player.pendingDischarge);assert.equal(combat.discharges.length,0);
    tick(.32);assert.equal(combat.action,null);assert.equal(combat.baRecovery,null);
    assert.equal(combat.buffer,null);assert.equal(combat.discharges.length,1);
    assert.ok(player.attackLock>0);assert.equal(nextAttackStage(),1);
    if(strain===398){tick(2.1);assert.equal(combat.action,null);assert.ok(combat.v.collapsed);}
    releaseAttack();
  }
});
test('stagger before or after commitment clears queued BA with the correct payment',()=>{
  for(const s of ALMAR_ATTACKS)for(const before of [true,false]){
    setup();start(s.stage);requestCast('attack',null);
    tick(s.windup+(before?-.05:.05));combat.playerStagger=.3;tick(.1);
    assert.equal(combat.action,null);assert.equal(combat.buffer,null);
    assert.equal(combat.v.strain,before?0:s.strain*4);
    assert.equal(nextAttackStage(),1);
  }
});
test('classification controls the lock and never the victims',()=>{
  for(const classification of ['arnagaOfficer','conventionalOfficer','rankAndFile']){
    const [a,b,c]=setup('baseline');
    Object.assign(a,{x:0,z:1.1});Object.assign(b,{x:0,z:2,classification});Object.assign(c,{x:0,z:3});
    const lock=classification==='rankAndFile'?null:b;
    assert.equal(selectTarget(b),!!lock);assert.equal(combat.selectedTarget,lock);
    requestCast('attack',forward);tick(.95);
    assert.deepEqual([a.hp,b.hp,c.hp],[77,77,77]);assert.equal(combat.selectedTarget,lock);
  }
});

test('a prop blocks the intercepted part of Impale while the exposed lanes stay live',()=>{
  const [center,left,right]=setup('baseline');
  Object.assign(center,{x:0,z:3});Object.assign(left,{x:.96,z:2.9});Object.assign(right,{x:-.96,z:2.9});
  world.dynamic=newPropWorld([['crate',0,1.8]]);
  start(3);tick(.98);
  assert.equal(world.dynamic.props[0].durability,13);
  assert.deepEqual([center.hp,left.hp,right.hp],[95,67,67]);
});
