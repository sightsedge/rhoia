import {durableTargets} from './targets.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,updateCombat,selectTarget,available} from '../src/combat.js';
import {player} from '../src/player.js';
import {almarAttackSpec,ALMAR_BA_RADIUS,WEAPON_RELEASE_HEIGHT,strikePoint,manifestationPose,manifestationVisuals} from '../src/manifestation.js';
import {strikeSample,THROW} from '../src/flow.js';
import {martialPose,martialQuaternion,meleeForm} from '../src/martial-motion.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
const f={x:0,z:1},idle={x:0,y:0},near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
function setup(z=7){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0,manifestationHand:null});resetCombat('duel');durableTargets(combat);combat.grace=100;const e=combat.enemies[0];Object.assign(e,{x:0,z});return e;}
function step(t,input=idle,hz=120){for(let i=0;i<Math.round(t*hz);i++)updateCombat(1/hz,input);}
function stage(i,dir=f){combat.combo=i-1;combat.comboTimer=1;assert.ok(cast('attack',dir));}
test('unified 3.2m attack range and every stage lands at its exact boundary',()=>{for(let i=1;i<=3;i++){const e=setup(3.2);assert.equal(ALMAR_BA_RADIUS,3.2);assert.equal(player.baRadius,3.2);assert.equal(almarAttackSpec(i).range,3.2);e.classification='conventionalOfficer';assert.ok(selectTarget(e));stage(i,null);step(almarAttackSpec(i).duration+.15);assert.equal(e.hp,95-[18,22,28][i-1]);assert.equal(combat.v.strain,[3,5,8][i-1]);}const e=setup(3.2);e.classification='conventionalOfficer';selectTarget(e);e.z=7;step(.025);assert.equal(combat.selectedTarget,e);});
test('targeted attacks stop momentum and held movement resumes after Reave',()=>{
 for(let i=1;i<=3;i++){
  const enemy=setup(2);
  player.vx=2;player.vz=1;
  stage(i,null);
  assert.equal(combat.action.target,enemy);
  assert.equal(combat.action.combo,i);
  assert.equal(player.vx,0);assert.equal(player.vz,0);
  step(almarAttackSpec(i).windup*.6,{x:1,y:0});
  near(player.x,0);near(player.z,0);
 }
 setup(2);stage(2,null);
 const held={x:1,y:0};
 step(almarAttackSpec(2).duration-.05,held);
 assert.ok(player.x>.25&&player.z<-.25);
 step(.25,held);
 assert.equal(combat.action,null);
 assert.ok(player.x>.01);
});
test('no implicit motion at 30/60/120 fps',()=>{
 for(const hz of [30,60,120])for(const i of [1,2,3]){
  setup();stage(i);step(almarAttackSpec(i).duration+.1,idle,hz);near(player.z,0);near(player.x,0);
 }
});
test('Impale gathers at the hand, then throws all three daggers from the moving caster',()=>{
 setup();stage(3);const s=almarAttackSpec(3);
 step(s.windup+.025,{x:1,y:0});
 const a=combat.action,held=manifestationVisuals(player,a);
 assert.ok(a.u<THROW&&held[1].base[1]>held[0].base[1]&&held[1].base[1]>held[2].base[1]);
 const heights=[];
 for(const dt of [.10,.125]){
  step(dt,{x:1,y:0});
  const blades=manifestationVisuals(player,a),sample=strikeSample(a,player,a.u);
  assert.ok(sample.active);assert.equal(blades.length,3);
  blades.forEach((p,k)=>strikePoint(sample,k-1).forEach((value,j)=>near(value,p.base[j])));
  near(blades[1].base[0],player.x);assert.ok(player.x>0);
  heights.push(blades[1].base[1]);
 }
 assert.ok(heights[1]<heights[0]);
});
test('all stages follow an eligible moving lock during windup',()=>{for(let i=1;i<=3;i++){const e=setup(2.8);e.classification='conventionalOfficer';selectTarget(e);stage(i,null);step(.23);e.x=1.65;e.z=2.45;step(1.25);assert.equal(e.hp,95-[18,22,28][i-1]);}});
test('advancing attacks respect actor, prop and wall collisions',()=>{
 const move={x:-Math.SQRT1_2,y:Math.SQRT1_2};
 setup(.75);stage(1);step(.7,move);assert.ok(player.z<=.12+1e-8);
 setup();world.dynamic=newPropWorld([['crate',0,.85]]);stage(1);step(.52,move);assert.ok(player.z<.12);
 setup();player.z=world.bounds.z-.34;const before=player.z;stage(3);step(.8,move);
 assert.ok(player.z<=world.bounds.z-.33+1e-8&&player.z>=before);
});
test('Reave sweeps continuously through the midpoint with no hitstop',()=>{
 const s=almarAttackSpec(2),h=s.windup+.47*s.bap,d=.0001,fm=t=>meleeForm(2,t,s.windup,s.duration);
 const left=(fm(h).angle-fm(h-d).angle)/d,right=(fm(h+d).angle-fm(h).angle)/d;
 assert.ok(left<-400&&right<-400);near(left,right,.001);
 const {sweepStart,sweepEnd}=fm(h);near(fm(sweepStart).angle,100);near(fm(sweepEnd).angle,-100);
 for(let i=0;i<=100;i++){
  const t=sweepStart+(sweepEnd-sweepStart)*i/100,p=manifestationPose({x:0,z:0},{id:'attack',combo:2,spec:s,dir:f,t,windup:s.windup,duration:s.duration,hit:true});
  near(Math.hypot(p.base[0]+p.dir.x*p.reach,p.base[2]+p.dir.z*p.reach),3.2);near(p.base[1],WEAPON_RELEASE_HEIGHT);
 }
 const e=setup(2);stage(2);step(.65);assert.equal(e.hp,73);assert.equal(combat.hitstop,0);
 const before=combat.action.t;step(.025);assert.ok(combat.action.t>before+.024);
});
test('a moving grip keeps the full 3D blade tip on its simulated strike path',()=>{
 for(const i of [1,2]){
  const s=almarAttackSpec(i);
  for(let j=0;j<=100;j++){
   const u=j/100,t=s.windup+s.bap*u,handL=[-.25,.8+u,.1];
   const actor={x:.22*u,z:-.18*u,rigPose:{points:{handL,handR:[1,1,1]}}};
   const a={id:'attack',combo:i,spec:s,dir:f,t,windup:s.windup,duration:s.duration};
   const p=manifestationPose(actor,a),tip=strikePoint(strikeSample(a,actor,u));
   assert.deepEqual(p.base,handL);
   const radial=Math.cos(p.pitch)*p.front;
   near(p.base[0]+p.dir.x*radial,tip[0]);
   near(p.base[1]+Math.sin(p.pitch)*p.front,tip[1]);
   near(p.base[2]+p.dir.z*radial,tip[2]);
  }
 }
});
test('full-body joint poses preserve limb lengths and finite quaternions',()=>{for(let i=1;i<=3;i++){const s=almarAttackSpec(i);for(let j=0;j<=120;j++){const q=martialPose(i,s.duration*j/120,s.windup,s.duration,s.impactTime);for(const k of ['hipL','hipR','kneeL','kneeR','ankleL','ankleR','handL','handR'])assert.ok(q.rotations[k],k);for(const v of Object.values(q.rotations))near(Math.hypot(...martialQuaternion(v)),1);for(const side of ['L','R']){near(Math.hypot(...q.legs[side].knee),Math.hypot(.010,.392,.012));near(Math.hypot(...q.legs[side].foot.map((x,k)=>x-q.legs[side].knee[k])),Math.hypot(.005,.388,.018));}assert.ok(q.pelvisDrop>0);if(j===0)assert.equal(q.weight,0);if(j===120)assert.equal(q.weight,1);}}});
test('Impale gathers both hands, then extends from a planted stance',()=>{
 const s=almarAttackSpec(3),g=martialPose(3,s.windup,s.windup,s.duration),h=martialPose(3,s.windup+.32*s.bap,s.windup,s.duration);
 assert.ok(g.hands.L[0]>.1&&g.hands.R[0]<-.1);assert.ok(h.hands.L[2]>.49&&h.hands.R[2]>.45);
 near(h.rootLift,0);assert.equal(g.hand,'both');
});
test('interruption cancels movement and retains free windup drop',()=>{setup();stage(1);step(.3);combat.playerStagger=.3;step(.025);assert.equal(combat.action,null);assert.equal(combat.v.strain,0);near(player.z,0);assert.ok(combat.manifestationFade);});
