import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,pressAttack,releaseAttack,requestCast,selectTarget,updateCombat,stayPreview} from '../src/combat.js';
import {ALMAR_ATTACKS} from '../src/manifestation.js';
import {player} from '../src/player.js';
import {bindTargetTaps,pickEnemy} from '../src/target-input.js';

const q=Math.SQRT1_2,neutral={x:0,y:0},east={x:q,y:q},west={x:-q,y:-q};
const north={x:-q,y:q},south={x:q,y:-q};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
function setup(key='wall'){
 Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,distance:0,phase:0});
 resetCombat(key,'baseline');
 combat.grace=100;
 return combat.enemies;
}
function tick(time,input=neutral,hz=60){
 for(let t=time;t>1e-8;t-=1/hz)updateCombat(Math.min(t,1/hz),input);
}
function boots(a){
 return a.feet.steps.map(({x,z})=>[player.x+x*a.dir.z+z*a.dir.x,player.z-x*a.dir.x+z*a.dir.z]);
}

for(const s of ALMAR_ATTACKS){
 test(s.label+' can advance, retreat, step either way or stay planted while locked',()=>{
  // Face world +X to catch accidental use of the world axes as local axes.
  for(const hz of [24,60,120])for(const [stick,x,z] of [
   [neutral,0,0],[east,1,0],[west,-1,0],[north,0,1],[south,0,-1]
  ]){
   const [e]=setup();Object.assign(e,{x:7,z:0});
   assert.ok(selectTarget(e));combat.combo=s.stage-1;combat.comboTimer=1;
   assert.ok(pressAttack(stick));releaseAttack();
   const a=combat.action;
   tick(s.windup,stick,hz);
   near(player.distance,0);assert.equal(a.phase,'bap');near(a.dir.x,1);near(a.dir.z,0);
   const before=boots(a);
   tick(s.bap*.13,stick,hz);
   if(stick!==neutral){
    const foot=1-a.feet.lead,planted=boots(a)[foot];
    near(planted[0],before[foot][0]);near(planted[1],before[foot][1]);
    assert.ok(a.feet.steps[a.feet.lead].lift>0);
   }else assert.deepEqual(boots(a),before);
   tick(s.bap*.87,stick,hz);
   near(player.x,s.step*x);near(player.z,s.step*z);
   near(a.localX,-s.step*z);near(a.localZ,s.step*x);
   near(player.yaw,Math.PI/2);assert.equal(e.hp,e.maxHP);
   assert.equal(combat.selectedTarget,e);assert.equal(combat.baRecovery.combo,s.stage);
   near(combat.v.strain,s.strain*4);
  }
 });
}

test('track a moving lock on planted feet, then freeze the strike and reacquire on chain',()=>{
 const [,v,,p]=setup('proving');
 Object.assign(v,{x:0,z:5});Object.assign(p,{x:-5,z:0});
 selectTarget(v);pressAttack(east);
 const a=combat.action,before=boots(a);
 tick(.18,east);v.x=1;tick(.22,east);
 assert.equal(a.phase,'bap');near(a.dir.x,1/Math.sqrt(26));
 for(const [i,boot] of boots(a).entries())boot.forEach((n,j)=>near(n,before[i][j]));
 const heading={...a.dir};
 Object.assign(v,{x:0,z:-3});tick(.08,north);
 assert.deepEqual(a.dir,heading);
 selectTarget(p);tick(.12,west);assert.deepEqual(a.dir,heading);
 const {x,z}=player;tick(.12);
 near(player.x,x);near(player.z,z);
 const b=combat.action;
 assert.equal(b.combo,2);assert.equal(b.phase,'windup');assert.equal(b.target,p);
 near(b.dir.x,(p.x-x)/Math.hypot(p.x-x,p.z-z));
 releaseAttack();
});

test('unlocking in wind-up restores stick control, then a new manual lock wins',()=>{
 const [,v,,p]=setup('proving');
 Object.assign(v,{x:-3,z:0});Object.assign(p,{x:0,z:5});
 selectTarget(v);pressAttack(east);releaseAttack();tick(.1,east);
 near(combat.action.dir.x,-1);selectTarget(v);tick(.1,east);
 near(combat.action.dir.x,1);assert.equal(combat.selectedTarget,null);
 selectTarget(p);tick(.2,west);near(combat.action.dir.z,1);
 tick(.32,west);near(player.x,-.72);
 tick(.1,west);assert.ok(player.x<-.72);near(player.z,0);
 pressAttack(west);releaseAttack();
 assert.equal(combat.action.combo,2);assert.equal(combat.action.target,p);
});

test('an evading lock can miss while two other enemies take one spatial hit apiece',()=>{
 const [a,v,b]=setup('proving');
 Object.assign(a,{x:0,z:1});Object.assign(b,{x:0,z:2});Object.assign(v,{x:0,z:2.95});
 selectTarget(v);pressAttack(neutral);releaseAttack();tick(.4);
 const strike=combat.action;
 Object.assign(v,{x:2.5,z:0});tick(.5);
 assert.equal(v.hp,v.maxHP);assert.equal(combat.selectedTarget,v);
 assert.equal(strike.struck.size,2);
 for(const victim of [a,b])assert.equal(victim.hp,Math.max(0,victim.maxHP-strike.spec.damage));
 near(combat.v.strain,3);
});

test('unlocked attacks use exact stick aim, nearby assistance or current facing, in that order',()=>{
 const [e]=setup('duel');Object.assign(e,{x:2,z:.3});
 assert.ok(requestCast('attack',{x:-1,z:0},east));
 const a=combat.action;assert.equal(a.target,null);near(a.dir.x,1);near(a.dir.z,0);
 tick(.1,north);near(a.dir.z,1);tick(.1);assert.equal(a.target,e);
 assert.equal(combat.selectedTarget,null);near(player.distance,0);
 setup('duel');player.yaw=.7;pressAttack(neutral);releaseAttack();tick(.45);
 assert.equal(combat.action.target,null);near(player.yaw,.7);near(player.distance,0);
});

test('invalidated or despawned locks clear without selecting a replacement, even in hitstop',()=>{
 for(const invalidate of [
  e=>{e.hp=0;}, e=>{e.v.dead=true;}, e=>{e.targetable=false;},
  e=>{combat.enemies[3]={...e};}, ()=>{combat.enemies.pop();}
 ]){
  const [,v,,p]=setup('proving');Object.assign(v,{x:1,z:0});
  selectTarget(p);pressAttack(neutral);releaseAttack();
  combat.hitstop=.1;invalidate(p);tick(.01);
  assert.equal(combat.selectedTarget,null);assert.equal(combat.action.target,null);
  tick(.2);assert.equal(combat.action.target,null);assert.equal(combat.selectedTarget,null);
 }
});

test('Stay and Dodge prefer a lock on tap, respect manual aim and leave self casts alone',()=>{
 for(const [skill,dir] of [['stay',null],['stay',{x:0,z:1}],['dodge',null],['dodge',{x:-1,z:0}],['makeWay',null]]){
  const [a,v]=setup('proving');Object.assign(a,{x:0,z:1});Object.assign(v,{x:3,z:0});
  selectTarget(v);assert.ok(requestCast(skill,dir,west));
  if(skill==='stay')assert.equal(combat.action.target,dir?a:v);
  const expected=skill==='makeWay'?{x:0,z:1}:dir||{x:1,z:0};
  near(combat.action.dir.x,expected.x);near(combat.action.dir.z,expected.z);
  assert.equal(combat.selectedTarget,v);
  v.x=4; // The arena pillar blocks this line.
  assert.equal(stayPreview().target,a);assert.equal(combat.selectedTarget,v);
  Object.assign(v,{x:0,z:7});assert.equal(stayPreview().target,a);assert.equal(combat.selectedTarget,v);
 }
});

test('lock preserves stagger, payment, mandatory Discharge and Collapse priority',()=>{
 for(const strain of [0,98,398]){
  const [e]=setup();selectTarget(e);combat.v.strain=strain;
  pressAttack(west);requestCast('attack',null,west);tick(.2,west);
  if(!strain)combat.playerStagger=.3;
  tick(strain ? .54 : .05,west);
  assert.equal(combat.action,null);assert.equal(combat.buffer,null);
  assert.equal(combat.selectedTarget,e);
  if(strain)assert.equal(combat.discharges.length,1);
  else near(combat.v.strain,0);
  if(strain===398){tick(2.1);assert.ok(combat.v.collapsed);assert.equal(combat.action,null);}
  releaseAttack();
 }
});

test('projected silhouettes and labels resolve direct contacts before eligibility',()=>{
 const [inf,v,,p]=setup('proving');Object.assign(v,{x:110,z:200});Object.assign(p,{x:180,z:200});
 const pick=(x,y)=>pickEnemy(x,y,combat.enemies,(x,h,z)=>[x,z-30*h],()=>undefined,420);
 assert.equal(pick(110,189),v);assert.equal(pick(110,123),v);
 assert.equal(pick(180,114),p);assert.equal(pick(180,175),p);
 Object.assign(inf,{x:112,z:205});assert.equal(pick(112,175),null);
 assert.equal(pick(10,170),null);p.hp=0;assert.equal(pick(180,175),null);
});

test('battlefield taps reject returning drags, long holds, canceled contacts, HUD and pause',t=>{
 const old={window:globalThis.window,document:globalThis.document};
 t.after(()=>Object.assign(globalThis,old));
 globalThis.window=new EventTarget();globalThis.document=new EventTarget();
 const picked=[],enable=bindTargetTaps(x=>x>=100?x:null,x=>picked.push(x));
 function send(type,x,time,id=1,zone='panZone',samples=[]){
  document.id=zone;
  const e=Object.assign(new Event('pointer'+type,{cancelable:true}),{pointerId:id,pointerType:'touch',clientX:x,clientY:120,
   getCoalescedEvents:()=>samples.map(clientX=>({clientX,clientY:120,timeStamp:time}))});
  Object.defineProperty(e,'timeStamp',{value:time});
  document.dispatchEvent(e);
 }
 enable(true);
 send('down',120,0);send('move',136,30);send('up',120,100);
 send('down',120,0);send('move',121,40,1,'panZone',[140]);send('up',122,90);
 send('down',120,0);send('up',120,500);
 send('down',120,0);send('cancel',120,10);send('up',120,50);
 send('down',120,0,1,'attack');send('up',120,10);
 send('down',120,0);enable(false);enable(true);send('up',120,20);
 send('down',120,0);window.dispatchEvent(new Event('blur'));send('up',120,50);
 assert.deepEqual(picked,[]);
 send('down',120,0);send('down',190,20,2,'moveZone');
 send('move',165,40);send('up',192,70,2,'moveZone');send('up',120,90);
 send('down',122,0);send('move',124,20);send('up',121,75);
 assert.deepEqual(picked,[190,122]);
});
