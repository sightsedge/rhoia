import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat,resetCombat,cast,updateCombat,selectTarget,highlightTarget,available} from '../src/combat.js';
import {player} from '../src/player.js';
import {almarAttackSpec,ALMAR_BA_RADIUS,WEAPON_RELEASE_HEIGHT,newSpearheads,manifestationPose,manifestationVisuals,projectilePresentation} from '../src/manifestation.js';
import {martialPose,martialQuaternion,meleeForm} from '../src/martial-motion.js';
import {world} from '../src/world.js';
import {newPropWorld} from '../src/prop-definitions.js';
const f={x:0,z:1},idle={x:0,y:0},near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
function setup(z=7){Object.assign(player,{x:0,z:0,yaw:0,vx:0,vz:0,phase:0,distance:0,manifestationHand:null});resetCombat('duel');combat.grace=100;const e=combat.enemies[0];Object.assign(e,{x:0,z});return e;}
function step(t,input=idle,hz=120){for(let i=0;i<Math.round(t*hz);i++)updateCombat(1/hz,input);}
function stage(i,dir=f){combat.combo=i-1;combat.comboTimer=1;assert.ok(cast('attack',dir));}
test('unified 3.2m attack range and every stage lands at its exact boundary',()=>{for(let i=1;i<=3;i++){const e=setup(3.2);assert.equal(ALMAR_BA_RADIUS,3.2);assert.equal(player.baRadius,3.2);assert.equal(almarAttackSpec(i).range,3.2);assert.equal(highlightTarget(f),e);assert.ok(selectTarget(e));stage(i,null);step(almarAttackSpec(i).duration+.15);assert.equal(e.hp,95-[18,22,28][i-1]);assert.equal(combat.v.strain,[3,5,8][i-1]);}const e=setup(3.2);selectTarget(e);e.z=6.001;step(.025);assert.equal(combat.selectedTarget,null);});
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
 near(player.x,0);near(player.z,0);
 step(.25,held);
 assert.equal(combat.action,null);
 assert.ok(player.x>.01);
});
test('authored movement exact at 30/60/120 fps',()=>{for(const hz of [30,60,120])for(const i of [1,2,3]){setup();stage(i);step(almarAttackSpec(i).duration+.1,idle,hz);near(player.z,[0,0,-.8][i-1],1e-6);near(player.x,0);}});
test('Impale launches at the pre-leap origin and stays level',()=>{setup();stage(3);step(.77);assert.equal(combat.projectiles.length,3);for(const p of combat.projectiles){near(p.x,0);near(p.z,0);assert.equal(projectilePresentation(p).base[1],WEAPON_RELEASE_HEIGHT);}step(.4);near(player.z,-.8);});
test('all stages follow an eligible moving lock during windup',()=>{for(let i=1;i<=3;i++){const e=setup(2.8);selectTarget(e);stage(i,null);step(.23);e.x=1.65;e.z=2.45;step(1.25);assert.equal(e.hp,95-[18,22,28][i-1]);}});
test('step and leap obey actor, prop and wall collisions',()=>{setup(.75);stage(1);step(1.1);assert.ok(player.z<=.12+1e-8);setup();world.dynamic=newPropWorld([['crate',0,.8]]);stage(1);step(1.1);assert.ok(player.z<.6);setup();player.z=-world.bounds.z+.34;const before=player.z;stage(3);step(1.4);assert.ok(player.z>=-world.bounds.z+.33-1e-8&&player.z<=before+1e-8);});
test('Reave arc is circular, level and continuous at midpoint; impact does not freeze it',()=>{const s=almarAttackSpec(2),h=s.windup,d=.0001,fm=t=>meleeForm(2,t,h,s.duration,s.impactTime),left=(fm(h).angle-fm(h-d).angle)/d,right=(fm(h+d).angle-fm(h).angle)/d;assert.ok(left<-400&&right<-400);near(left,right,.001);const {sweepStart,sweepEnd}=fm(h);assert.equal(fm(sweepStart).angle,60);near(fm(sweepEnd).angle,-60);for(let i=0;i<=100;i++){const t=sweepStart+(sweepEnd-sweepStart)*i/100,p=manifestationPose({x:0,z:0},{id:'attack',spec:s,dir:f,t,windup:h,duration:s.duration,hit:t>=h,origin:{x:0,z:0}});near(Math.hypot(p.base[0]+p.dir.x*p.reach,p.base[2]+p.dir.z*p.reach),3.2);near(p.base[1],WEAPON_RELEASE_HEIGHT);}const e=setup(2);stage(2);step(.625);assert.equal(e.hp,73);assert.equal(combat.hitstop,0);const before=combat.action.t;step(.025);assert.ok(combat.action.t>before+.024);});
test('melee weapons stay level through execution even as hand height changes',()=>{for(let i=1;i<=2;i++){const s=almarAttackSpec(i);for(let j=0;j<100;j++){const t=s.windup*.65+(s.duration-s.windup*.65)*j/100,pose=manifestationPose({x:0,z:0,rigPose:{points:{handL:[-.25,.8+j*.01,0]}}},{id:'attack',spec:s,dir:f,t,windup:s.windup,duration:s.duration,hit:t>=s.windup,origin:{x:0,z:0}});near(pose.base[1],WEAPON_RELEASE_HEIGHT);}}});
test('full-body joint poses preserve limb lengths and finite quaternions',()=>{for(let i=1;i<=3;i++){const s=almarAttackSpec(i);for(let j=0;j<=120;j++){const q=martialPose(i,s.duration*j/120,s.windup,s.duration,s.impactTime);for(const k of ['hipL','hipR','kneeL','kneeR','ankleL','ankleR','handL','handR'])assert.ok(q.rotations[k],k);for(const v of Object.values(q.rotations))near(Math.hypot(...martialQuaternion(v)),1);for(const side of ['L','R']){near(Math.hypot(...q.legs[side].knee),Math.hypot(.010,.392,.012));near(Math.hypot(...q.legs[side].foot.map((x,k)=>x-q.legs[side].knee[k])),Math.hypot(.005,.388,.018));}assert.ok(q.pelvisDrop>0);if(j===0||j===120)assert.equal(q.weight,0);}}});
test('Impale both-hand gathering, full extension and visual airborne arc',()=>{const s=almarAttackSpec(3),g=martialPose(3,s.windup*.7,s.windup,s.duration,s.impactTime),h=martialPose(3,s.windup,s.windup,s.duration,s.impactTime),j=martialPose(3,s.windup+.18,s.windup,s.duration,s.impactTime);assert.ok(g.hands.L[0]>.1&&g.hands.R[0]<-.1);assert.ok(h.hands.L[2]>.49&&h.hands.R[2]>.49);near(j.rootLift,.23);assert.equal(g.hand,'both');const p={x:0,z:0},a={id:'attack',spec:s,dir:f,t:s.windup,windup:s.windup,duration:s.duration,hit:false};manifestationVisuals(p,a).forEach((q,i)=>assert.deepEqual(q.base,projectilePresentation(newSpearheads(p,f,s)[i]).base));});
test('interruption cancels movement and retains free windup drop',()=>{setup();stage(1);step(.3);combat.playerStagger=.3;step(.025);assert.equal(combat.action,null);assert.equal(combat.v.strain,0);near(player.z,0);assert.ok(combat.manifestationFade);});
